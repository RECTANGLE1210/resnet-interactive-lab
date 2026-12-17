import type { LossLandscape } from '../../types/experiments'

/** Fraction of the measured grid points with a loss below a threshold. */
export function shareBelow({ loss_grid }: LossLandscape, threshold: number) {
  const values = loss_grid.flat()
  return values.filter((value) => value < threshold).length / values.length
}
