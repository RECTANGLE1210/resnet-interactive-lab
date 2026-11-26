import type { z } from 'zod'
import { ablationSchema, catalogSchema, confusionSchema, featureSchema, gradientSchema, historySchema,
  imageSchema, landscapeSchema, probeSchema, summarySchema } from '../../types/experiments'
import { RequestCache } from './cache'
import { manifestSchema, qualitySchema, type EndpointName } from './manifest'
import type { ModelId } from './modelIds'
import { assetUrl, datasetRoot, expandEndpoint } from './paths'
import { indexGradients } from './adapters/experiment'

const standard = new RequestCache(24)
const large = new RequestCache(8)
const root = () => datasetRoot(import.meta.env.BASE_URL, document.baseURI)
export const dataUrl = (path: string) => assetUrl(root(), path).href

async function request<T>(url: string, schema: z.ZodType<T>) {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Request failed (' + response.status + ') for ' + new URL(url).pathname)
  try {
    const raw: unknown = await response.json()
    const result = schema.safeParse(raw)
    if (!result.success) {
      const first = result.error.issues[0]
      throw new Error(first.path.join('.') + ' ' + first.message)
    }
    return result.data
  } catch (error) {
    throw new Error('Invalid data at ' + new URL(url).pathname + ' (' + (error instanceof Error ? error.message : 'invalid JSON') + ')', { cause: error })
  }
}

const getManifest = () => standard.get('manifest', () => request(dataUrl('manifest.json'), manifestSchema))

async function endpoint<T>(name: EndpointName, schema: z.ZodType<T>, values?: { model?: ModelId; image_id?: string }, bounded = false) {
  const manifest = await getManifest()
  const url = dataUrl(expandEndpoint(manifest.endpoints[name], values))
  return (bounded ? large : standard).get(url, () => request(url, schema))
}

async function checkedPair<T extends { model: ModelId; image_id: string; run_id: string }>(
  kind: 'feature_pattern' | 'ablation_pattern', schema: z.ZodType<T>, model: ModelId, image: string,
) {
  const file = await endpoint(kind, schema, { model, image_id: image }, true)
  if (file.model !== model || file.image_id !== image || file.run_id !== (await getManifest()).run_id) {
    throw new Error('Selected model or image does not match the recorded asset.')
  }
  return file
}

export const repository = {
  getManifest,
  getModelSummaries: () => endpoint('summary', summarySchema),
  getTrainingHistory: () => endpoint('history', historySchema),
  getLayerCatalog: () => endpoint('catalog', catalogSchema),
  getGradientProfiles: () => standard.get('gradientIndex', async () => indexGradients(await endpoint('gradients', gradientSchema))),
  getConfusionMatrices: () => endpoint('confusion', confusionSchema),
  getDemoImages: () => endpoint('samples', imageSchema),
  getLandscape: async (model: ModelId) => {
    const landscape = await endpoint('landscape_pattern', landscapeSchema, { model })
    if (landscape.model !== model || landscape.run_id !== (await getManifest()).run_id) throw new Error('Landscape checkpoint does not match the selected model.')
    return landscape
  },
  getFeatures: (model: ModelId, image: string) => checkedPair('feature_pattern', featureSchema, model, image),
  getAblations: (model: ModelId, image: string) => checkedPair('ablation_pattern', ablationSchema, model, image),
  getLinearProbes: () => endpoint('probes', probeSchema),
  getQualityReport: () => endpoint('quality', qualitySchema),
}
