import { createHash } from 'node:crypto'
import { constants, createReadStream } from 'node:fs'
import { copyFile, lstat, mkdir, readdir } from 'node:fs/promises'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const figmaFiles = ['App.tsx', 'data.ts', 'index.css', 'lab3.tsx', 'lab4.tsx', 'labs12.tsx',
  'main.tsx', 'pages.tsx', 'presentation.tsx', 'ui.tsx', 'vite-env.d.ts']

async function inspect(path) {
  try {
    return await lstat(path)
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    return undefined
  }
}

async function list(directory) {
  if (!(await inspect(directory))?.isDirectory()) throw new Error('Missing directory: ' + directory)
  const paths = []
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) paths.push(...await list(path))
    else if (entry.isFile()) paths.push(path)
    else throw new Error('Unsupported source entry: ' + path)
  }
  return paths
}

async function sha256(path) {
  const hash = createHash('sha256')
  for await (const bytes of createReadStream(path)) hash.update(bytes)
  return hash.digest('hex')
}

async function checkParent(path) {
  for (let parent = dirname(path); parent !== root && relative(root, parent); parent = dirname(parent)) {
    const status = await inspect(parent)
    if (status && !status.isDirectory()) throw new Error('Invalid destination directory: ' + parent)
  }
}

async function run() {
  const figma = join(root, '_incoming/figma')
  const kaggle = join(root, '_incoming/kaggle')
  const plans = []
  if (await inspect(join(root, 'src/app/App.tsx'))) {
    console.log('Figma source is already integrated. Preserving the active frontend.')
  } else {
    for (const name of figmaFiles) plans.push([join(figma, name), join(root, 'src', name)])
  }
  if (!(await inspect(join(kaggle, 'manifest.json')))?.isFile()) {
    throw new Error('Expected _incoming/kaggle/manifest.json at the export root.')
  }
  const dataFiles = await list(kaggle)
  for (const source of dataFiles) {
    plans.push([source, join(root, 'public/resnet-data', relative(kaggle, source))])
  }

  const pending = []
  const conflicts = []
  for (const [source, destination] of plans) {
    if (!(await inspect(source))?.isFile()) throw new Error('Missing source file: ' + source)
    await checkParent(destination)
    const status = await inspect(destination)
    if (!status) pending.push([source, destination])
    else if (!status.isFile() || (await sha256(source)) !== (await sha256(destination))) {
      conflicts.push(relative(root, destination))
    }
  }
  if (conflicts.length) throw new Error('Conflicting destination files:\n' + conflicts.join('\n'))
  for (const [source, destination] of pending) {
    await mkdir(dirname(destination), { recursive: true })
    await copyFile(source, destination, constants.COPYFILE_EXCL)
    if ((await sha256(source)) !== (await sha256(destination))) throw new Error('Copy verification failed: ' + destination)
  }
  console.log('Verified ' + plans.length + ' files with SHA-256 (' + pending.length + ' copied, ' + (plans.length - pending.length) + ' already identical).')
}

try {
  await run()
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
