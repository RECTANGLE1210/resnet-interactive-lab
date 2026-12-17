import { useMemo, useState } from 'react'
import { LineChart } from '../../components/charts/LineChart'
import { EpochControl, Seg } from '../../components/controls/Controls'
import { Empty } from '../../components/layout/Panels'
import { historyCoverage, isTemporal, nearestEpoch } from '../../lib/data/capabilities'
import { MODEL_IDS, type ModelId } from '../../lib/data/modelIds'
import { percentage, compact } from '../../lib/format'
import type { TrainingRecord } from '../../types/experiments'
import { historyMetrics, learningRateChanges, trainingSeries, type HistoryMetric } from './training'

const COMPARISONS = {
  plain: { label: 'Plain: 20 vs 56', models: ['Plain20', 'Plain56'] },
  residual: { label: 'ResNet: 20 vs 56', models: ['ResNet20', 'ResNet56'] },
  deep: { label: 'Both at 56', models: ['Plain56', 'ResNet56'] },
  shallow: { label: 'Both at 20', models: ['Plain20', 'ResNet20'] },
  all: { label: 'All four', models: MODEL_IDS },
} as const satisfies Record<string, { label: string; models: readonly ModelId[] }>
type Comparison = keyof typeof COMPARISONS

const MAIN = [{ v: 'train_curve_error', l: 'Training error' }, { v: 'train_curve_loss', l: 'Training loss' }, { v: 'val_error', l: 'Validation error' }] as const
export const METRIC_NOTES: Record<HistoryMetric, string> = {
  train_curve_loss: 'Loss on a fixed subset of 2,048 training images, without augmentation.',
  train_curve_accuracy: 'Accuracy on a fixed subset of 2,048 training images, without augmentation.',
  train_curve_error: 'Error on a fixed subset of 2,048 training images, without augmentation.',
  train_aug_loss: 'Average loss over the augmented batches used for training.',
  train_aug_accuracy: 'Average accuracy over the augmented batches used for training.',
  val_loss: 'Loss on a fixed subset of 2,000 validation images.',
  val_accuracy: 'Accuracy on a fixed subset of 2,000 validation images.',
  val_error: 'Error on a fixed subset of 2,000 validation images, which are not used for training.',
  val_full_loss: 'Loss on all 5,000 validation images, evaluated every tenth epoch and at the end.',
  val_full_accuracy: 'Accuracy on all 5,000 validation images, evaluated every tenth epoch and at the end.',
  val_full_error: 'Error on all 5,000 validation images, evaluated every tenth epoch and at the end.',
  learning_rate: 'The learning rate schedule. All four networks follow the same one.',
}

/** Recorded curves with their own epoch. Nothing outside this figure reads or changes it. */
export function TrainingHistory({ history, every = false, start = 'plain', height = 420 }: { history: TrainingRecord[]; every?: boolean; start?: Comparison; height?: number }) {
  const [metric, setMetric] = useState<HistoryMetric>('train_curve_error')
  const [comparison, setComparison] = useState<Comparison>(start)
  const [late, setLate] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [requested, setEpoch] = useState(Number.POSITIVE_INFINITY)
  const models = COMPARISONS[comparison].models
  const coverage = useMemo(() => historyCoverage(history, metric), [history, metric])
  const series = useMemo(() => trainingSeries(history, models, metric), [history, models, metric])
  const changes = useMemo(() => learningRateChanges(history, models[0]), [history, models])
  if (!isTemporal(coverage)) return <Empty text="This metric has no recorded history." />
  const last = coverage.epochs[coverage.epochs.length - 1]
  const epoch = nearestEpoch(coverage, Math.min(requested, last))
  const from = late && changes[0] ? changes[0] : 1
  const isPercent = metric.endsWith('error') || metric.endsWith('accuracy')
  const name = historyMetrics.find(({ v }) => v === metric)!.l
  const chooseMetric = (value: HistoryMetric) => { setPlaying(false); setMetric(value) }
  const shownCoverage = late ? { ...coverage, epochs: coverage.epochs.filter((value) => value >= from) } : coverage
  return <div>
    <div className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-3">
      {every ? <label className="flex items-center gap-2.5 text-sm text-tx2">Measurement <select aria-label="Training measurement" className="field text-tx" value={metric} onChange={(event) => chooseMetric(event.target.value as HistoryMetric)}>
        {historyMetrics.map(({ v, l }) => <option key={v} value={v}>{l}</option>)}</select></label>
        : <Seg label="Show" hideLabel value={metric} onChange={chooseMetric} options={[...MAIN]} />}
      <Seg label="Compare" value={comparison} onChange={setComparison} options={Object.entries(COMPARISONS).map(([v, { label }]) => ({ v: v as Comparison, l: label }))} />
    </div>
    <LineChart series={series} domain={[from, last]} height={height} cursor={Math.max(epoch, from)} onCursor={(value) => { setPlaying(false); setEpoch(value) }} fade
      marks={metric === 'learning_rate' ? [] : changes.map((x) => ({ x, label: x === from ? '' : 'learning rate ÷ 10', short: x === from ? '' : 'rate ÷ 10' }))} xLabel="Epoch" yLabel={name} unit={isPercent ? '%' : ''}
      xTicks={late ? [from, 100, 120, 140, 160, last] : [1, 25, 50, 75, 100, 125, 150, last]} format={isPercent ? percentage : compact} summary={name + ' by epoch'} />
    <div className="mt-4 border-t border-line pt-4">
      <EpochControl coverage={shownCoverage} epoch={Math.max(epoch, from)} setEpoch={setEpoch} playing={playing} setPlaying={setPlaying} replay="Replay training history" />
    </div>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
      <p className="text-sm text-tx3">{METRIC_NOTES[metric]}</p>
      <Seg label="Epochs" value={late ? 1 : 0} onChange={(value) => { setPlaying(false); setLate(Boolean(value)) }} options={[{ v: 0, l: 'All' }, { v: 1, l: 'From ' + (changes[0] ?? 1) + ' on' }]} />
    </div>
  </div>
}
