import { ALGORITHM_IDS, buildTape, generateData, type Algorithm, type Distribution } from "./engine";

export const MATRIX_DISTRIBUTIONS: readonly { id: Distribution; label: string }[] = [
  { id: "random", label: "隨機" },
  { id: "nearly", label: "接近排序" },
  { id: "reversed", label: "完全反向" },
  { id: "duplicates", label: "大量重複" },
];

export type MatrixMetric = "comparisons" | "steps";

export interface DistributionMatrixCell {
  algorithm: Algorithm;
  distribution: Distribution;
  input: readonly number[];
  comparisons: number;
  swaps: number;
  writes: number;
  moves: number;
  steps: number;
}

export function calculateDistributionMatrix(size: number, seed: string): DistributionMatrixCell[] {
  const datasets = MATRIX_DISTRIBUTIONS.map(({ id, label }) => ({
    id,
    label,
    input: generateData(size, id, seed),
  }));

  return ALGORITHM_IDS.flatMap((algorithm) => datasets.map(({ id, input }) => {
    const tape = buildTape(algorithm, input);
    const comparisons = tape.filter((event) => event.type === "compare").length;
    const swaps = tape.filter((event) => event.type === "swap").length;
    const writes = tape.filter((event) => event.type === "write").length;
    const moves = swaps + writes;
    return {
      algorithm,
      distribution: id,
      input,
      comparisons,
      swaps,
      writes,
      moves,
      steps: comparisons + moves,
    };
  }));
}

export function matrixMetricValue(cell: DistributionMatrixCell, metric: MatrixMetric): number {
  return metric === "comparisons" ? cell.comparisons : cell.steps;
}