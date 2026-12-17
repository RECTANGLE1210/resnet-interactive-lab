import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { ablationSchema, confusionSchema, featureSchema, gradientSchema, historySchema, landscapeSchema, probeSchema, summarySchema } from '../../src/types/experiments'
import { formatProbability } from '../../src/lib/data/adapters/experiment'

const source = (path: string): unknown => JSON.parse(readFileSync(new URL('../../public/resnet-data/' + path, import.meta.url), 'utf8'))
const summaries = summarySchema.parse(source('data/model_summary.json'))
const landscape = landscapeSchema.parse(source('data/landscapes/Plain56.json'))
const guided = ablationSchema.parse(source('data/ablations/ResNet56/test_24.json'))
const channel = guided.ablations.find((record) => record.ablation_id === 'conv1:channel:3')!
const prediction = (page: Page) => page.getByTestId('current-prediction')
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

test('home explains shortcuts and navigates to all laboratories without preloading large data', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (request) => requests.push(new URL(request.url()).pathname))
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Why do residual networks work?' })).toBeVisible()
  const toggle = page.getByRole('checkbox', { name: 'Show shortcut connection' })
  await toggle.uncheck()
  await expect(page.getByText('y = F(x)', { exact: true })).toBeVisible()
  await toggle.check()
  await expect(page.getByText('y = F(x) + x', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Play signal flow' }).click()
  await expect(page.locator('animateMotion')).toHaveCount(2)
  await page.getByRole('button', { name: 'Replay', exact: true }).click()
  expect(requests.some((url) => /\/(features|ablations|landscapes)\/|gradient_profiles\.json|plotly\.min/.test(url))).toBe(false)
  for (const [nav, title] of [
    ['Degradation', 'Does a deeper network always perform better?'], ['Gradient Flow', 'How does learning reach the earlier layers?'],
    ['Loss Landscape', 'How does ResNet change the optimization problem?'], ['Feature Learning', 'What does a neural network learn to see?'],
  ]) {
    await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: nav, exact: true }).click()
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
  }
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'How does ResNet change the optimization problem?' })).toBeVisible()
  await page.goForward()
  await expect(page.getByRole('heading', { name: 'What does a neural network learn to see?' })).toBeVisible()
})

test('degradation compares a measured epoch and opens normalized test confusion cells', async ({ page }) => {
  await page.goto('./#lab1')
  await page.getByRole('button', { name: '20 layers', exact: true }).click()
  await expect(page.getByTestId('Plain20-epoch-value')).toBeVisible()
  await page.getByRole('button', { name: '56 layers', exact: true }).click()
  const epoch = page.getByRole('slider', { name: 'Epoch' })
  await epoch.press('End')
  await expect(page.getByTestId('ResNet56-epoch-value')).toBeVisible()
  await page.getByRole('button', { name: 'Test accuracy', exact: true }).click()
  const best = summaries.find((item) => item.model === 'ResNet56')!.final_test.accuracy
  await expect(page.getByTestId('ResNet56-epoch-value')).toHaveText(best + '%')
  await epoch.press('ArrowLeft')
  await expect(epoch).toHaveAttribute('aria-valuetext', 'Epoch 181')
  await expect(page.getByTestId('ResNet56-epoch-value')).toHaveText('Unavailable')
  await page.getByRole('button', { name: 'Training error', exact: true }).click()
  const history = historySchema.parse(source('data/training_history.json'))
  const row = history.find((item) => item.model === 'Plain56' && item.epoch === 181)!
  await expect(page.getByTestId('Plain56-epoch-value')).toHaveText(Number(row.train_curve_error!.toFixed(4)) + '%')
  await page.getByRole('button', { name: 'Restart', exact: true }).click()
  await expect(epoch).toHaveAttribute('aria-valuetext', 'Epoch 1')
  await page.getByRole('button', { name: 'Play history' }).click()
  await expect.poll(() => epoch.getAttribute('aria-valuetext')).not.toBe('Epoch 1')
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  await page.getByRole('button', { name: 'Explore further', exact: true }).click()
  await page.getByLabel('Training metric').selectOption('train_curve_loss')
  const advancedEpoch = page.getByRole('slider', { name: 'Epoch' }).last()
  await advancedEpoch.press('End')
  await advancedEpoch.press('ArrowLeft')
  await expect(page.getByText(row.train_curve_loss.toPrecision(6), { exact: true })).toBeVisible()
  await expect(page.getByRole('row', { name: /ResNet-56/ })).toContainText(best.toFixed(2) + '%')
  const { classes, matrices } = confusionSchema.parse(source('data/confusion_matrices.json'))
  const count = matrices.ResNet56[0][0]
  const denominator = matrices.ResNet56[0].reduce((sum, value) => sum + value, 0)
  await page.getByRole('button', { name: 'Row percentages', exact: true }).click()
  await page.getByRole('button', { name: 'True ' + classes[0] + ', predicted ' + classes[0] + ', ' + count + ' images', exact: true }).click()
  await expect(page.getByText(new RegExp(count + ' images.*' + (100 * count / denominator).toFixed(2) + '% of row'))).toBeVisible()
})

test('gradient inspector shows four checkpoint values and synchronizes heatmap selections', async ({ page }) => {
  const gradients = gradientSchema.parse(source('data/gradient_profiles.json'))
  await page.route('**/gradient_profiles.json', (route) => route.fulfill({
    json: gradients.map((row) => row.model === 'ResNet56' && row.epoch === 1 && row.layer_id === 'layer3.8'
      ? { ...row, weight_grad_l2: null } : row),
  }))
  await page.goto('./#lab2')
  await expect(page.getByRole('slider', { name: 'Epoch' })).toHaveAttribute('aria-valuetext', 'Epoch 0')
  await page.getByRole('button', { name: '20 layers', exact: true }).click()
  await page.getByRole('button', { name: 'Plain-20 layer1.0.conv1', exact: true }).press('Enter')
  await expect(page.getByRole('button', { name: 'ResNet-20 layer1.0.conv1', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: '56 layers', exact: true }).click()
  await page.getByRole('button', { name: 'ResNet-56 conv1', exact: true }).click()
  await page.getByRole('slider', { name: 'Epoch' }).press('End')
  await page.getByRole('button', { name: 'Explore further', exact: true }).click()
  await expect(page.getByLabel('Measured layer', { exact: true })).toHaveValue('conv1')
  const table = page.getByRole('table', { name: 'Selected gradient measurements' })
  const measured = gradientSchema.parse(source('data/gradient_profiles.json')).find((row) => row.model === 'ResNet56' && row.epoch === 182 && row.layer_id === 'conv1')!
  for (const value of [measured.act_grad_l2, measured.act_grad_rms, measured.weight_grad_l2, measured.weight_grad_rms]) {
    await expect(table).toContainText(value!.toExponential(8))
  }
  await page.getByRole('slider', { name: 'Epoch' }).press('ArrowLeft')
  await page.getByRole('button', { name: 'Block', exact: true }).click()
  await expect(page.getByLabel('Measured layer', { exact: true }).locator('option')).toHaveCount(27)

  const heat = page.getByLabel('Gradient history grid of epochs and layers')
  const bounds = (await heat.boundingBox())!
  await heat.click({ position: { x: bounds.width * 1.5 / 183, y: bounds.height * 0.5 / 27 } })
  await expect(page.getByRole('slider', { name: 'Epoch' })).toHaveValue('1')
  await expect(page.getByLabel('Measured layer', { exact: true })).toHaveValue('layer3.8')
  await expect(table.getByRole('row', { name: /Weight L2/ })).toContainText('Unavailable')
})

test('landscape renders real grids, inspects off-center loss, and switches Plotly views', async ({ page }, info) => {
  await page.goto('./#lab3')
  const surface = page.getByRole('button', { name: '3D Surface', exact: true })
  await expect(page.getByText('Plain-56 · 65 × 65', { exact: true }).first()).toBeVisible()
  await page.getByRole('button', { name: '20 layers', exact: true }).click()
  await expect(page.getByText('Plain-20 · 65 × 65', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '56 layers', exact: true }).click()
  await expect(page.getByText(new RegExp(landscape.center_loss.toPrecision(8))).first()).toBeVisible()
  await page.getByRole('button', { name: 'Explore further', exact: true }).click()
  if (await surface.isVisible()) {
    await surface.click()
    await expect(page.getByRole('group', { name: 'Plain-56 loss surface' }).locator('canvas').first()).toBeVisible()
    await expect(page.getByRole('group', { name: 'ResNet-56 loss surface' }).locator('canvas').first()).toBeVisible()
    await expect(page.getByLabel('Synchronize camera')).toBeChecked()
    const camera = { eye: { x: 1.9, y: 1.2, z: 0.8 }, up: { x: 0, y: 0, z: 1 }, center: { x: 0, y: 0, z: 0 } }
    const left = page.getByRole('group', { name: 'Plain-56 loss surface' })
    const right = page.getByRole('group', { name: 'ResNet-56 loss surface' })
    await left.evaluate((element, next) => {
      const plot = element as HTMLElement & { emit: (key: string, data: object) => void }
      plot.emit('plotly_relayout', { 'scene.camera': next })
    }, camera)
    await expect.poll(() => right.evaluate((element) => {
      const plot = element as HTMLElement & { layout?: { scene?: { camera?: { eye?: { x?: number } } } } }
      return plot.layout?.scene?.camera?.eye?.x
    })).toBeCloseTo(camera.eye.x)
    await page.getByLabel('Shared Z scale').uncheck()
    await expect(page.getByText(/Independent scales/)).toBeVisible()
    await page.getByLabel('Shared Z scale').check()
    await page.getByRole('button', { name: 'Reset view', exact: true }).click()
  } else {
    info.annotations.push({ type: 'webgl', description: 'WebGL unavailable; verified contour and slice fallback.' })
    await expect(page.getByText(/WebGL is unavailable/)).toBeVisible()
  }
  await page.getByRole('button', { name: 'Contour', exact: true }).click()
  await expect(page.getByRole('group', { name: 'Plain-56 loss contour' }).locator('.contourlayer')).toBeVisible()
  await page.getByLabel('Alpha coordinate').selectOption('7')
  await page.getByLabel('Beta coordinate').selectOption('14')
  await expect(page.getByText(landscape.loss_grid[14][7].toPrecision(8), { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Cross-section', exact: true }).click()
  await expect(page.getByRole('img', { name: 'Measured one-dimensional loss slice' })).toBeVisible()
  await page.getByRole('button', { name: 'β · fixed α', exact: true }).click()
  await expect(page.getByRole('button', { name: 'β · fixed α', exact: true })).toHaveAttribute('aria-pressed', 'true')
})

test('feature explorer shows recorded channels and a real Grad-CAM overlay', async ({ page }) => {
  await page.goto('./#lab4')
  await page.getByRole('button', { name: 'test_24 dog', exact: true }).click()
  await page.getByRole('button', { name: 'Plain-56', exact: true }).click()
  await page.getByRole('button', { name: 'Stage 1', exact: true }).click()
  await expect(page.getByLabel('Activation layer')).toHaveValue('layer1.0.conv1')
  const data = featureSchema.parse(source('data/features/Plain56/test_24.json'))
  const firstChannel = data.activation_layers.find((layer) => layer.layer_id === 'layer1.0.conv1')!.channels[0].channel
  await page.getByRole('button', { name: 'Channel ' + firstChannel, exact: true }).click()
  await expect(page.getByLabel('Channel ' + firstChannel + ' activation', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Explore further', exact: true }).click()
  await page.getByRole('button', { name: 'Grad-CAM', exact: true }).click()
  await expect(page.getByLabel('Recorded Grad-CAM heatmap', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Grad-CAM overlay', { exact: true })).toBeVisible()
  await page.getByLabel('Overlay opacity').press('End')
  await expect(page.getByLabel('Overlay opacity')).toHaveValue('1')
})

test('guided ablation shows dog-to-cat probability changes and restores the same image', async ({ page }) => {
  await page.goto('./#lab4')
  await page.getByRole('button', { name: 'Guided dog-to-cat example' }).click()
  await expect(prediction(page)).toHaveText('dog · ' + formatProbability(guided.baseline.probabilities[5]))
  const original = page.getByRole('img', { name: 'Original CIFAR-10 dog' }).first()
  const before = await original.getAttribute('src')
  await page.getByRole('button', { name: 'Disable selected channel' }).click()
  await expect(prediction(page)).toHaveText('cat · ' + formatProbability(channel.prob_after[3]))
  await page.getByRole('button', { name: 'Downstream activation changes', exact: true }).click()
  await expect(page.getByLabel('Downstream mean absolute activation change', { exact: true })).toBeVisible()
  await expect(page.getByText(formatProbability(channel.true_class_prob_after), { exact: true }).first()).toBeVisible()
  await expect(original).toHaveAttribute('src', before!)
  await page.getByRole('button', { name: 'Reset intervention' }).click()
  await expect(prediction(page)).toHaveText('dog · ' + formatProbability(guided.baseline.probabilities[5]))
  await expect(original).toHaveAttribute('src', before!)
})

test('residual branch uses the recorded intervention and becomes unavailable on Plain-56', async ({ page }) => {
  await page.goto('./#lab4')
  await page.getByRole('button', { name: 'Guided dog-to-cat example' }).click()
  await page.getByRole('button', { name: 'Explore further', exact: true }).click()
  await page.getByRole('button', { name: 'Select residual branch intervention' }).click()
  await expect(page.getByRole('heading', { name: 'Residual branch ablation', exact: true })).toBeVisible()
  const record = guided.ablations.find((result) => result.ablation_id === 'layer1.0:residual_branch_off')!
  await page.getByRole('button', { name: 'Disable residual branch' }).click()
  await expect(prediction(page)).toHaveText(record.pred_after + ' · ' + formatProbability(record.prob_after[record.pred_after_id]))
  await page.getByRole('button', { name: 'Plain-56', exact: true }).click()
  await expect(page.getByText('Residual branch ablation is unavailable for plain CNNs.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Disable residual branch' })).toBeDisabled()
})

test('linear probe browser switches depth and reports measured probe accuracy', async ({ page }) => {
  await page.goto('./#lab4')
  await page.getByRole('button', { name: 'Explore further', exact: true }).click()
  await page.getByRole('button', { name: 'Linear probes', exact: true }).click()
  await expect(page.getByText('28 measured positions')).toBeVisible()
  await page.getByRole('group', { name: 'Model', exact: true }).last().getByRole('button', { name: 'Plain-20', exact: true }).click()
  await expect(page.getByText('10 measured positions')).toBeVisible()
  await page.getByLabel('Probe position').selectOption('2')
  const probe = probeSchema.parse(source('data/linear_probes.json')).filter((point) => point.model === 'Plain20')[2]
  await expect(page.getByText(probe.validation_accuracy.toFixed(2) + '%', { exact: true }).last()).toBeVisible()
})

test('presentation navigates seven production scenes and runs the measured demonstration', async ({ page }) => {
  await page.goto('./#overview')
  await page.getByRole('button', { name: 'Presentation Mode', exact: true }).click()
  await expect(page.getByText('SCENE 1 / 7')).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('heading', { name: 'What changes when we add a shortcut?' })).toBeVisible()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByRole('img', { name: 'Recorded training subset error by epoch' })).toBeVisible()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByRole('img', { name: 'Measured gradient profile' })).toBeVisible()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByText('Plain-56 · 65 × 65', { exact: true }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(prediction(page)).toContainText('dog')
  await page.getByRole('button', { name: 'Disable selected channel' }).click()
  await expect(prediction(page)).toContainText('cat')
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'What did we learn?' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'Why do residual networks work?' })).toBeVisible()
})

test('production assets and a hash route survive refresh at a GitHub Pages repository subpath', async ({ page }) => {
  await page.goto('./#lab4')
  await expect(page.getByRole('heading', { name: 'What does a neural network learn to see?' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Activation map viewer' })).toBeVisible()
  expect(new URL(page.url()).pathname).toBe('/resnet-interactive-lab/')
  const favicon = await page.locator('link[rel=icon]').getAttribute('href')
  expect(favicon).toBe('/resnet-interactive-lab/favicon.svg')
  expect((await page.request.get(favicon!)).ok()).toBe(true)
  await expect(page.getByRole('img', { name: 'Original CIFAR-10 dog' }).first()).toBeVisible()
})

test('controls stay accessible without horizontal page overflow at requested sizes', async ({ page }) => {
  for (const [width, height] of [[1440, 900], [1280, 800], [768, 1024], [390, 844]]) {
    await page.setViewportSize({ width, height })
    await page.goto('./#lab4')
    await expect(page.getByRole('button', { name: 'Guided dog-to-cat example' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Activation map viewer' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1)
    if (width < 1024) await page.getByRole('button', { name: 'Menu', exact: true }).click()
    await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Gradient Flow', exact: true }).click()
    await expect(page.getByRole('img', { name: 'Measured gradient profile' })).toBeVisible()
    await page.getByRole('button', { name: 'Explore further', exact: true }).click()
    await expect(page.getByRole('table', { name: 'Selected gradient measurements' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1)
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
  await expect(prediction(page)).toHaveText('dog · ' + formatProbability(guided.baseline.probabilities[5]))
})

test('gallery filters recorded images and does not carry an intervention across selections', async ({ page }) => {
  await page.goto('./#lab4')
  await page.getByRole('button', { name: 'Disable selected channel' }).click()
  await expect(prediction(page)).toContainText('cat')
  await page.getByRole('button', { name: 'Dog', exact: true }).click()
  await page.getByRole('button', { name: 'test_12 dog', exact: true }).click()
  const original = ablationSchema.parse(source('data/ablations/ResNet56/test_12.json')).baseline
  await expect(prediction(page)).toHaveText(original.pred_label + ' · ' + formatProbability(original.probabilities[original.pred_id]))
  await expect(page.getByRole('button', { name: 'Reset intervention' })).toBeDisabled()
})
