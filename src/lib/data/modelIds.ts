export const MODEL_IDS = ['Plain20', 'Plain56', 'ResNet20', 'ResNet56'] as const
export type ModelId = (typeof MODEL_IDS)[number]
export type Depth = 20 | 56

export const kaggleModelIds = {
  plain20: 'Plain20',
  plain56: 'Plain56',
  res20: 'ResNet20',
  res56: 'ResNet56',
} as const

export const MODELS: Record<ModelId, { name: string; color: string; depth: Depth; skip: boolean; dash?: string }> = {
  Plain20: { name: 'Plain-20', color: '#EA580C', depth: 20, skip: false, dash: '6 4' },
  Plain56: { name: 'Plain-56', color: '#C2410C', depth: 56, skip: false },
  ResNet20: { name: 'ResNet-20', color: '#2563EB', depth: 20, skip: true, dash: '3 3' },
  ResNet56: { name: 'ResNet-56', color: '#1D4ED8', depth: 56, skip: true, dash: '7 4' },
}

export function modelOf(skip: boolean, depth: Depth): ModelId {
  return skip ? (depth === 20 ? 'ResNet20' : 'ResNet56') : (depth === 20 ? 'Plain20' : 'Plain56')
}
