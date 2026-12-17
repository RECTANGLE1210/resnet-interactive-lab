import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { ablationSchema, confusionSchema, featureSchema, gradientSchema, historySchema, landscapeSchema, probeSchema, summarySchema } from '../../src/types/experiments'
import { compact, percentage, probability } from '../../src/lib/format'

const source = (path: string): unknown => JSON.parse(readFileSync(new URL('../../public/resnet-data/' + path, import.meta.url), 'utf8'))
const summaries = summarySchema.parse(source('data/model_summary.json'))
const history = historySchema.parse(source('data/training_history.json'))
const landscape = landscapeSchema.parse(source('data/landscapes/Plain56.json'))
const guided = ablationSchema.parse(source('data/ablations/ResNet56/test_24.json'))
const channel = guided.ablations.find((record) => record.ablation_id === 'conv1:channel:3')!
const prediction = (page: Page) => page.getByTestId('current-prediction')
const channelSwitch = (page: Page) => page.getByRole('switch', { name: 'Channel enabled', exact: true })
const answer = (label: string, value: number) => label + ' ' + probability(value)
const original = answer('dog', guided.baseline.probabilities[5])
const open = (page: Page, title: RegExp) => page.getByRole('region', { name: 'More detail' }).getByRole('button', { name: title }).click()
const failures = new WeakMap<Page, string[]>()
const e2eAsset = '/resnet-data/data/features/ResNet56/test_24.json'

test.beforeEach(({ page }, info) => {
  const errors: string[] = []
  failures.set(page, errors)
  const failureCase = info.title.includes('retries')
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error' && !(failureCase && message.text().includes('503'))) errors.push(message.text())
  })
  page.on('response', (response) => {
    if (response.status() < 400 || (failureCase && response.status() === 503 && response.url().endsWith(e2eAsset))) return
    errors.push('HTTP ' + response.status() + ' ' + response.url())
  })
  page.on('requestfailed', (request) => {
    if (request.failure()?.errorText === 'net::ERR_ABORTED') return
    errors.push('Request failed ' + request.url() + ' ' + request.failure()?.errorText)
  })
})

test.afterEach(({ page }) => {
  expect(failures.get(page)).toEqual([])
})

test('home explains shortcuts and reaches every page without preloading large data', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (request) => requests.push(new URL(request.url()).pathname))
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Why do residual networks work?' })).toBeVisible()
  const toggle = page.getByRole('switch', { name: 'Shortcut connection' })
  await toggle.click()
  await expect(page.getByText('y = F(x)', { exact: true })).toBeVisible()
  await page.getByLabel('Size of F(x)').press('Home')
  await expect(page.getByText(/so the input is lost/)).toBeVisible()
  await toggle.click()
  await expect(page.getByText('y = F(x) + x', { exact: true })).toBeVisible()
  await expect(page.getByText(/the input still arrives intact/)).toBeVisible()
  await page.getByRole('button', { name: 'Send a signal' }).click()
  await expect(page.locator('animateMotion')).toHaveCount(2)
  expect(requests.some((url) => /\/(features|ablations|landscapes)\/|gradient_profiles\.json|plotly\.min/.test(url))).toBe(false)
  for (const [nav, title] of [
    ['Degradation', 'When deeper becomes worse'], ['Gradient Flow', 'How far does learning travel?'],
    ['Loss Landscape', 'Explore the optimization terrain'], ['Feature Learning', 'From pixels to predictions'], ['About', 'How this was measured'],
  ]) {
    const link = page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: nav, exact: true })
    await link.click()
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
    await expect(link).toHaveAttribute('aria-current', 'page')
  }
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'From pixels to predictions' })).toBeVisible()
  await page.goForward()
  await expect(page.getByRole('heading', { name: 'How this was measured' })).toBeVisible()
})

test('final results stay static while the recorded history is replayed', async ({ page }) => {
  await page.goto('./#lab1')
  const finals = summaries.flatMap(({ model, final_train, final_test }) => [
    { id: model + '-final-train', text: percentage(final_train.error) }, { id: model + '-final-test', text: final_test.accuracy.toFixed(2) + '%' }])
  const checkFinals = async () => { for (const { id, text } of finals) await expect(page.getByTestId(id)).toContainText(text) }
  await checkFinals()
  // One slider on the page, and it belongs to the training history.
  const epoch = page.getByRole('slider')
  await expect(epoch).toHaveCount(1)
  await expect(page.getByRole('button', { name: /Test accuracy/ })).toHaveCount(0)
  for (const id of ['Plain20-final-train', 'Plain20-final-test']) {
    const figure = page.locator('figure', { has: page.getByTestId(id) })
    await expect(figure).toHaveCount(1)
    await expect(figure.getByRole('slider')).toHaveCount(0)
    await expect(figure.getByRole('button')).toHaveCount(0)
  }
  await page.getByRole('button', { name: 'Restart', exact: true }).click()
  await expect(epoch).toHaveAttribute('aria-valuetext', 'Epoch 1')
  await page.getByRole('button', { name: 'Replay training history' }).click()
  await expect.poll(() => epoch.getAttribute('aria-valuetext')).not.toBe('Epoch 1')
  await checkFinals()
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  await epoch.press('Home')
  await checkFinals()
})

test('training curves report the recorded value for each metric, comparison and epoch', async ({ page }) => {
  await page.goto('./#lab1')
  const epoch = page.getByRole('slider', { name: 'Epoch', exact: true })
  await epoch.press('End')
  await epoch.press('ArrowLeft')
  await expect(epoch).toHaveAttribute('aria-valuetext', 'Epoch 181')
  const at = (model: string) => history.find((item) => item.model === model && item.epoch === 181)!
  await expect(page.getByTestId('Plain56-value')).toHaveText(percentage(at('Plain56').train_curve_error!))
  await expect(page.getByTestId('Plain20-value')).toHaveText(percentage(at('Plain20').train_curve_error!))
  await expect(page.getByTestId('ResNet56-value')).toHaveCount(0)
  await page.getByRole('button', { name: 'Both at 56', exact: true }).click()
  // A measured zero is a value and must not read as missing.
  expect(at('ResNet56').train_curve_error).toBe(0)
  await expect(page.getByTestId('ResNet56-value')).toHaveText('0%')
  await page.getByRole('button', { name: 'Training loss', exact: true }).click()
  await expect(page.getByTestId('Plain56-value')).toHaveText(compact(at('Plain56').train_curve_loss))
  await page.getByRole('button', { name: 'From 92 on', exact: true }).click()
  await epoch.press('Home')
  await expect(epoch).toHaveAttribute('aria-valuetext', 'Epoch 92')
})

test('changing the metric stops playback', async ({ page }) => {
  await page.goto('./#lab1')
  await page.getByRole('button', { name: 'Restart', exact: true }).click()
  await page.getByRole('button', { name: 'Replay training history' }).click()
  await page.getByRole('button', { name: 'Validation error', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Replay training history' })).toBeVisible()
  const epoch = page.getByRole('slider', { name: 'Epoch', exact: true })
  const stopped = await epoch.getAttribute('aria-valuetext')
  await page.waitForTimeout(400)
  expect(await epoch.getAttribute('aria-valuetext')).toBe(stopped)
})

test('sparse full validation can only be opened at its recorded epochs', async ({ page }) => {
  await page.goto('./#lab1')
  await open(page, /Every recorded training measurement/)
  await page.getByLabel('Training measurement').selectOption('val_full_error')
  const epochs = history.filter((row) => row.model === 'Plain20' && row.val_full_error !== null).map((row) => row.epoch)
  expect(epochs).toHaveLength(19)
  const epoch = page.getByRole('slider', { name: 'Epoch', exact: true }).last()
  await epoch.press('Home')
  await expect(epoch).toHaveAttribute('aria-valuetext', 'Epoch 10')
  await epoch.press('ArrowRight')
  await expect(epoch).toHaveAttribute('aria-valuetext', 'Epoch 20')
  await expect(epoch).toHaveAttribute('max', String(epochs.length - 1))
  await expect(page.getByText(/Measured at 19 of the recorded epochs/)).toBeVisible()
  await page.getByRole('button', { name: 'Replay training history' }).last().click()
  const seen = new Set<string>()
  await expect.poll(async () => { seen.add((await epoch.getAttribute('aria-valuetext'))!); return seen.size }, { intervals: [60] }).toBeGreaterThan(3)
  for (const text of seen) expect(epochs.map((value) => 'Epoch ' + value)).toContain(text)
})

test('detail views list every final measurement and read confusion cells', async ({ page }) => {
  await page.goto('./#lab1')
  await open(page, /All final measurements/)
  const best = summaries.find((item) => item.model === 'ResNet56')!
  await expect(page.getByRole('row', { name: /ResNet-56/ })).toContainText(best.final_test.accuracy.toFixed(2) + '%')
  await open(page, /Which classes get confused/)
  await page.getByRole('button', { name: 'ResNet-56', exact: true }).click()
  const { classes, matrices } = confusionSchema.parse(source('data/confusion_matrices.json'))
  const count = matrices.ResNet56[0][0]
  const total = matrices.ResNet56[0].reduce((sum, value) => sum + value, 0)
  await page.getByRole('button', { name: 'Row percentages', exact: true }).click()
  await page.getByRole('button', { name: 'True ' + classes[0] + ', predicted ' + classes[0] + ', ' + count + ' images', exact: true }).click()
  await expect(page.getByText(`${count} ${classes[0]} images were predicted as ${classes[0]}, ${(100 * count / total).toFixed(2)}% of that class.`)).toBeVisible()
  await open(page, /The four architectures/)
  await expect(page.getByText('Stage 3, 8 × 8, 64 channels')).toHaveCount(2)
})

test('gradient figure shows measured values for both networks and keeps one selection', async ({ page }) => {
  const gradients = gradientSchema.parse(source('data/gradient_profiles.json'))
  const value = (model: string, epoch: number, layer: string) => compact(gradients.find((row) => row.model === model && row.epoch === epoch && row.layer_id === layer)!.act_grad_l2!)
  await page.goto('./#lab2')
  const epoch = page.getByRole('slider', { name: 'Training epoch' })
  await expect(epoch).toHaveAttribute('aria-valuetext', 'Epoch 2')
  await expect(page.getByTestId('Plain56-gradient')).toHaveText(value('Plain56', 2, 'layer1.0'))
  await expect(page.getByTestId('ResNet56-gradient')).toHaveText(value('ResNet56', 2, 'layer1.0'))
  // The conceptual drawing changes nothing that was measured.
  const path = await page.getByTestId('profile-ResNet56').getAttribute('d')
  await page.getByRole('switch', { name: 'Shortcut', exact: true }).click()
  await page.getByRole('button', { name: 'Send a gradient back' }).click()
  expect(await page.getByTestId('profile-ResNet56').getAttribute('d')).toBe(path)
  await expect(page.getByTestId('ResNet56-gradient')).toHaveText(value('ResNet56', 2, 'layer1.0'))

  await page.getByRole('button', { name: /^Plain-56 layer1\.0,/ }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('button', { name: /^ResNet-56 layer1\.1,/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('Plain56-gradient')).toHaveText(value('Plain56', 2, 'layer1.1'))
  await page.getByRole('button', { name: '20 layers', exact: true }).click()
  await expect(page.getByTestId('ResNet20-gradient')).toHaveText(value('ResNet20', 2, 'layer1.1'))
  await epoch.press('End')
  await expect(page.getByTestId('ResNet20-gradient')).toHaveText(value('ResNet20', 182, 'layer1.1'))
  await page.getByRole('button', { name: 'Restart', exact: true }).click()
  await expect(epoch).toHaveAttribute('aria-valuetext', 'Epoch 0')
  await page.getByRole('button', { name: 'Replay across training' }).click()
  await expect.poll(() => epoch.getAttribute('aria-valuetext')).not.toBe('Epoch 0')
})

test('gradient details show missing values as missing and link the epoch map', async ({ page }) => {
  const gradients = gradientSchema.parse(source('data/gradient_profiles.json'))
  await page.route('**/gradient_profiles.json', (route) => route.fulfill({
    json: gradients.map((row) => row.model === 'Plain56' && row.epoch === 182 && row.layer_id === 'layer1.0'
      ? { ...row, act_grad_l2: null, weight_grad_l2: 0 } : row),
  }))
  await page.goto('./#lab2')
  await page.getByRole('slider', { name: 'Training epoch' }).press('End')
  await expect(page.getByTestId('Plain56-gradient')).toHaveText('unavailable')
  await expect(page.getByRole('button', { name: 'Plain-56 layer1.0, unavailable' })).toBeVisible()
  await open(page, /Other measurements/)
  const table = page.getByRole('table', { name: 'Selected gradient measurements' })
  await expect(table.getByRole('row', { name: /^layer1\.0 Plain-56/ })).toContainText('unavailable')
  await page.getByRole('button', { name: 'Weight L2', exact: true }).click()
  await expect(page.getByTestId('Plain56-gradient')).toHaveText('0')
  await page.getByRole('button', { name: 'Convolutions', exact: true }).click()
  await page.getByRole('button', { name: 'Next layer' }).click()
  await expect(page.getByTestId('layer-readout')).toContainText('layer1.0.conv2')
  await page.getByRole('button', { name: 'Blocks', exact: true }).click()
  await open(page, /All epochs at once/)
  const map = page.getByLabel('ResNet-56 gradients by epoch and position')
  const bounds = (await map.boundingBox())!
  await map.click({ position: { x: bounds.width * 60.5 / 183, y: bounds.height * 27.5 / 28 } })
  await expect(page.getByRole('slider', { name: 'Training epoch' })).toHaveAttribute('aria-valuetext', 'Epoch 60')
  await expect(page.getByTestId('layer-readout')).toContainText('layer3.8')
})

test('landscape values come from the recorded grid in every view', async ({ page }, info) => {
  const residual = landscapeSchema.parse(source('data/landscapes/ResNet56.json'))
  await page.goto('./#lab3')
  await expect(page.getByTestId('Plain56-loss')).toHaveText(compact(landscape.center_loss))
  await expect(page.getByTestId('ResNet56-loss')).toHaveText(compact(residual.center_loss))
  await open(page, /Scales, camera/)
  if (await page.getByRole('button', { name: '3D surface', exact: true }).count()) {
    const left = page.getByRole('group', { name: 'Plain-56 loss surface' })
    const right = page.getByRole('group', { name: 'ResNet-56 loss surface' })
    await expect(left.locator('canvas').first()).toBeVisible()
    await expect(right.locator('canvas').first()).toBeVisible()
    await expect(page.getByRole('switch', { name: 'Rotate together' })).toBeChecked()
    const camera = { eye: { x: 1.9, y: 1.2, z: 0.8 }, up: { x: 0, y: 0, z: 1 }, center: { x: 0, y: 0, z: 0 } }
    await left.evaluate((element, next) => {
      const plot = element as HTMLElement & { emit: (key: string, data: object) => void }
      plot.emit('plotly_relayout', { 'scene.camera': next })
    }, camera)
    await expect.poll(() => right.evaluate((element) => {
      const plot = element as HTMLElement & { layout?: { scene?: { camera?: { eye?: { x?: number } } } } }
      return plot.layout?.scene?.camera?.eye?.x
    })).toBeCloseTo(camera.eye.x)
    const shared = page.getByRole('switch', { name: 'Same scale for both plots' })
    await shared.click()
    await expect(page.getByText(/heights and colors cannot be compared/)).toBeVisible()
    await shared.click()
    await expect(page.getByText(/Loss, same scale for both/)).toBeVisible()
  } else info.annotations.push({ type: 'webgl', description: 'WebGL unavailable; only the contour view was tested.' })
  await page.getByRole('button', { name: 'Contour map', exact: true }).click()
  const contour = page.getByRole('group', { name: 'Plain-56 loss contour' })
  await expect(contour.locator('.contourlayer')).toBeVisible()
  // The 3D scene must not stay behind the map.
  expect(await contour.evaluate((element) => Boolean((element as HTMLElement & { layout?: { scene?: unknown } }).layout?.scene))).toBe(false)
  await page.getByLabel('Alpha coordinate').selectOption('7')
  await page.getByLabel('Beta coordinate').selectOption('14')
  await expect(page.getByTestId('Plain56-loss')).toHaveText(compact(landscape.loss_grid[14][7]))
  await expect(page.getByTestId('ResNet56-loss')).toHaveText(compact(residual.loss_grid[14][7]))
  await expect(page.getByRole('table', { name: 'Loss at the selected point' })).toContainText(landscape.loss_grid[14][7].toPrecision(8))
  await expect(page.getByTestId('Plain56-value')).toHaveText(compact(landscape.loss_grid[14][7]))
  await page.getByRole('button', { name: /^β, with α/ }).click()
  await expect(page.getByRole('img', { name: 'Measured one-dimensional loss slice' })).toBeVisible()
  await expect(page.getByTestId('ResNet56-value')).toHaveText(compact(residual.loss_grid[14][7]))
  await page.getByRole('button', { name: 'Reset view', exact: true }).click()
  await expect(page.getByTestId('Plain56-loss')).toHaveText(compact(landscape.center_loss))
  await page.getByRole('button', { name: '20 layers', exact: true }).click()
  const shallow = landscapeSchema.parse(source('data/landscapes/Plain20.json'))
  await expect(page.getByTestId('Plain20-loss')).toHaveText(compact(shallow.center_loss))
})

test('landscape falls back to contour maps without WebGL', async ({ page }) => {
  await page.addInitScript(() => {
    const native = HTMLCanvasElement.prototype.getContext as (...args: unknown[]) => unknown
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return kind.includes('webgl') ? null : native.call(this, kind, ...rest)
    } as typeof HTMLCanvasElement.prototype.getContext
  })
  await page.goto('./#lab3')
  await expect(page.getByText(/WebGL is unavailable/)).toBeVisible()
  await expect(page.getByRole('button', { name: '3D surface' })).toHaveCount(0)
  await expect(page.getByRole('group', { name: 'Plain-56 loss contour' }).locator('.contourlayer')).toBeVisible()
})

test('network view opens recorded channels and a real Grad-CAM overlay', async ({ page }) => {
  await page.goto('./#lab4')
  await page.getByRole('button', { name: 'Plain-56', exact: true }).click()
  const data = featureSchema.parse(source('data/features/Plain56/test_24.json'))
  const layer = data.activation_layers.find((item) => item.layer_id === 'layer1.8.conv2')!
  await page.getByRole('button', { name: 'Stage 1, channel ' + layer.channels[1].channel, exact: true }).click()
  const detail = page.getByTestId('channel-detail')
  await expect(detail.getByRole('heading', { name: 'Channel ' + layer.channels[1].channel, exact: true })).toBeVisible()
  await expect(detail).toContainText('layer1.8.conv2')
  await expect(detail.getByRole('group', { name: 'Recorded channels' }).getByRole('button')).toHaveCount(layer.channels.length)
  await detail.getByRole('button', { name: /^Block 1($|,)/ }).click()
  await detail.getByRole('button', { name: '1st conv', exact: true }).click()
  await expect(detail).toContainText('layer1.0.conv1')
  await open(page, /Grad-CAM/)
  await expect(page.getByLabel('Recorded Grad-CAM heatmap', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Grad-CAM overlay', { exact: true })).toBeVisible()
  await page.getByLabel('Overlay opacity').press('End')
  await expect(page.getByLabel('Overlay opacity')).toHaveValue('1')
})

test('switching off the recorded channel changes dog to cat and back on the same image', async ({ page }) => {
  await page.goto('./#lab4')
  await expect(prediction(page)).toHaveText(original)
  const image = page.getByRole('img', { name: 'Original CIFAR-10 dog' }).first()
  const before = await image.getAttribute('src')
  await channelSwitch(page).click()
  await expect(channelSwitch(page)).not.toBeChecked()
  await expect(prediction(page)).toHaveText(answer('cat', channel.prob_after[3]))
  await expect(page.getByTestId('prediction-note')).toContainText('Originally dog, ' + probability(guided.baseline.probabilities[5]))
  await expect(page.getByRole('button', { name: 'First layer, channel 3, switched off' })).toBeVisible()
  await open(page, /What changed inside/)
  await expect(page.getByLabel('Downstream mean absolute activation change', { exact: true })).toBeVisible()
  await expect(page.getByText(probability(channel.true_class_prob_before) + ' → ' + probability(channel.true_class_prob_after))).toBeVisible()
  await expect(image).toHaveAttribute('src', before!)
  await channelSwitch(page).click()
  await expect(prediction(page)).toHaveText(original)
  await expect(image).toHaveAttribute('src', before!)
})

test('every change of network, image, layer or channel clears the intervention', async ({ page }) => {
  await page.goto('./#lab4')
  const detail = page.getByTestId('channel-detail')
  const restart = async () => {
    await page.goto('./#overview')
    await expect(page.getByRole('heading', { name: 'Four experiments' })).toBeVisible()
    await page.goto('./#lab4')
    await channelSwitch(page).click()
    await expect(prediction(page)).toHaveText(answer('cat', channel.prob_after[3]))
  }
  for (const change of [
    () => detail.getByRole('button', { name: /^Channel 10($|,)/ }).click(),
    () => page.getByRole('button', { name: /^Stage 2, channel/ }).first().click(),
    () => page.getByRole('button', { name: /^test_\d+ frog$/ }).click(),
    () => page.getByRole('button', { name: 'ResNet-20', exact: true }).click(),
  ]) {
    await restart()
    await change()
    await expect(channelSwitch(page)).toBeChecked()
    await expect(page.getByTestId('prediction-note')).not.toContainText('Originally')
  }
  // Coming back to the first selection must not bring the old intervention back.
  await restart()
  await detail.getByRole('button', { name: /^Channel 10($|,)/ }).click()
  await detail.getByRole('button', { name: /^Channel 3($|,)/ }).click()
  await expect(channelSwitch(page)).toBeChecked()
  await expect(prediction(page)).toHaveText(original)
})

test('all images show their own recorded prediction', async ({ page }) => {
  await page.goto('./#lab4')
  await page.getByRole('button', { name: 'All 24', exact: true }).click()
  for (const id of ['test_12', 'test_22', 'test_0']) {
    const { baseline } = ablationSchema.parse(source('data/ablations/ResNet56/' + id + '.json'))
    await page.getByRole('button', { name: new RegExp('^' + id + ' ') }).click()
    await expect(prediction(page)).toHaveText(answer(baseline.pred_label, baseline.probabilities[baseline.pred_id]))
  }
  await page.getByRole('button', { name: 'Back to the first example' }).click()
  await expect(prediction(page)).toHaveText(original)
})

test('residual branch uses its recorded result and cannot run in a plain network', async ({ page }) => {
  await page.goto('./#lab4')
  await open(page, /whole residual branch/)
  await page.getByRole('button', { name: 'Show block 1 of stage 1' }).click()
  const record = guided.ablations.find((result) => result.ablation_id === 'layer1.0:residual_branch_off')!
  const branch = page.getByRole('switch', { name: 'Residual branch enabled' })
  await branch.click()
  await expect(prediction(page)).toHaveText(answer(record.pred_after, record.prob_after[record.pred_after_id]))
  // The shortcut still carries a signal, so no output map may be drawn as switched off.
  await expect(page.getByRole('button', { name: /switched off$/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Plain-56', exact: true }).click()
  await expect(page.getByText(/A plain block has no separate branch/)).toBeVisible()
  await expect(branch).toBeDisabled()
})

test('linear probe browser switches depth and reports measured accuracy without a time control', async ({ page }) => {
  await page.goto('./#lab4')
  await open(page, /Linear probes/)
  const position = page.getByLabel('Probe position')
  await expect(position.locator('option')).toHaveCount(28)
  await page.getByRole('button', { name: '20 layers', exact: true }).click()
  await expect(position.locator('option')).toHaveCount(10)
  await position.selectOption('2')
  const probe = probeSchema.parse(source('data/linear_probes.json')).filter((point) => point.model === 'Plain20')[2]
  await expect(page.getByTestId('Plain20-value')).toHaveText(probe.validation_accuracy.toFixed(2) + '%')
  await expect(page.getByRole('slider', { name: /epoch/i })).toHaveCount(0)
})

test('presentation runs seven scenes with the production figures', async ({ page }) => {
  await page.goto('./#overview')
  await page.getByRole('link', { name: 'Presentation', exact: true }).click()
  const scene = (number: number) => page.getByRole('button', { name: new RegExp('^Scene ' + number + ',') })
  await expect(scene(1)).toHaveAttribute('aria-current', 'step')
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('heading', { name: 'What changes when we add a shortcut?' })).toBeVisible()
  await page.keyboard.press('ArrowLeft')
  await expect(scene(1)).toHaveAttribute('aria-current', 'step')
  await scene(2).click()
  const next = page.getByRole('button', { name: 'Next', exact: true })
  await next.click()
  await expect(page.getByRole('img', { name: 'Training error by epoch' })).toBeVisible()
  // Arrow keys move a focused slider and not the scene.
  await page.getByRole('slider', { name: 'Epoch', exact: true }).press('ArrowLeft')
  await expect(scene(3)).toHaveAttribute('aria-current', 'step')
  await next.click()
  await expect(page.getByRole('group', { name: /Measured gradients/ })).toBeVisible()
  await next.click()
  await expect(page.getByTestId('Plain56-loss')).toHaveText(compact(landscape.center_loss))
  await next.click()
  await expect(prediction(page)).toContainText('dog')
  await channelSwitch(page).click()
  await expect(prediction(page)).toContainText('cat')
  await page.getByRole('button', { name: 'Reset scene' }).click()
  await expect(prediction(page)).toContainText('dog')
  await next.click()
  await expect(page.getByRole('heading', { name: 'What did we learn?' })).toBeVisible()
  await expect(next).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'Why do residual networks work?' })).toBeVisible()
})

test('about page documents coverage, limits, papers and the repository', async ({ page }) => {
  await page.goto('./#method')
  for (const name of ['The four networks', 'Training', 'What was measured, and when', 'How each measurement works', 'Limits of this evidence', 'References']) {
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
  }
  await expect(page.getByRole('row', { name: /test accuracy/ })).toContainText('Final checkpoint only')
  for (const url of ['https://arxiv.org/abs/1512.03385', 'https://arxiv.org/abs/1712.09913', 'https://github.com/RECTANGLE1210/resnet-interactive-lab']) {
    await expect(page.locator('a[href="' + url + '"]')).toBeVisible()
  }
})

test('production assets and a hash route survive refresh at a GitHub Pages repository subpath', async ({ page }) => {
  await page.goto('./#lab4')
  await expect(page.getByRole('heading', { name: 'From pixels to predictions' })).toBeVisible()
  await page.reload()
  await expect(prediction(page)).toHaveText(original)
  expect(new URL(page.url()).pathname).toBe('/resnet-interactive-lab/')
  const favicon = await page.locator('link[rel=icon]').getAttribute('href')
  expect(favicon).toBe('/resnet-interactive-lab/favicon.svg')
  expect((await page.request.get(favicon!)).ok()).toBe(true)
  await expect(page.getByRole('img', { name: 'Original CIFAR-10 dog' }).first()).toBeVisible()
})

test('no page overflows horizontally at the supported sizes and the menu works', async ({ page }) => {
  test.setTimeout(180_000)
  for (const [width, height] of [[1920, 1080], [1440, 900], [1280, 800], [768, 1024], [390, 844], [320, 700]]) {
    await page.setViewportSize({ width, height })
    for (const [route, ready] of [['overview', 'Four experiments'], ['lab1', 'How well do they handle new images?'], ['lab2', 'What to look for'],
      ['lab3', 'Cut through the terrain'], ['lab4', 'One channel is not one concept'], ['method', 'References']]) {
      await page.goto('./#' + route)
      await expect(page.getByRole('heading', { name: ready })).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth), route + ' at ' + width).toBeLessThanOrEqual(width + 1)
    }
    if (width < 1024) await page.getByRole('button', { name: 'Menu', exact: true }).click()
    await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Gradient Flow', exact: true }).click()
    await expect(page.getByTestId('profile-Plain56')).toBeVisible()
    if (width < 1024) await expect(page.getByRole('navigation', { name: 'Primary' })).toBeHidden()
  }
})

test('feature data retries a missing file without showing stale values', async ({ page }) => {
  let attempted = false
  await page.route('**' + e2eAsset, async (route) => {
    if (attempted) await route.continue()
    else {
      attempted = true
      await route.fulfill({ status: 503, body: 'Temporary unavailable' })
    }
  })
  await page.goto('./#lab4')
  await expect(page.getByRole('alert')).toContainText('Request failed (503)')
  await expect(prediction(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Retry', exact: true }).click()
  await expect(prediction(page)).toHaveText(original)
})

test('keyboard reaches the skip link, the network tiles and the switch', async ({ page }) => {
  await page.goto('./#lab4')
  await expect(prediction(page)).toHaveText(original)
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#content')).toBeFocused()
  const tile = page.getByRole('button', { name: /^Stage 3, channel/ }).first()
  await tile.focus()
  await page.keyboard.press('Enter')
  await expect(tile).toHaveAttribute('aria-pressed', 'true')
  await channelSwitch(page).focus()
  await page.keyboard.press('Space')
  await expect(channelSwitch(page)).not.toBeChecked()
})
