export function datasetRoot(base: string, pageUrl: string) {
  return new URL('resnet-data/', new URL(base, pageUrl))
}

export function assetUrl(root: URL, path: string) {
  const parts = path.split('/')
  if (!path || parts.some((part) => !part || part === '.' || part === '..' || /[\\:%?#]/.test(part))) {
    throw new Error('Invalid dataset path: ' + path)
  }
  return new URL(parts.map(encodeURIComponent).join('/'), root)
}

export function expandEndpoint(pattern: string, values: { model?: string; image_id?: string } = {}) {
  const path = pattern.replace(/\{(model|image_id)\}/g, (_, key: 'model' | 'image_id') => {
    const value = values[key]
    if (!value || !/^[A-Za-z0-9_-]+$/.test(value)) throw new Error('Invalid dataset identifier for ' + key)
    return value
  })
  if (/[{}]/.test(path)) throw new Error('Unknown dataset endpoint placeholder in ' + pattern)
  return path
}
