import { ALGORITHM_IDS, ALGORITHMS, buildTape, generateData, type Algorithm, type Distribution, type SortEvent } from "./engine";

export const MATRIX_DISTRIBUTIONS: readonly { id: Distribution; label: string }[] = [
  { id: "random", label: "隨機" },
  { id: "nearly", label: "接近排序" },
  { id: "reversed", label: "完全反向" },
  { id: "duplicates", label: "大量重複" },
];

export type MatrixMetric = "comparisons" | "steps";

export interface DistributionMatrixCell {
  algorithm: Algorithm;
  algorithmName: string;
  distribution: Distribution;
  input: readonly number[];
  comparisons: number;
  swaps: number;
  writes: number;
  moves: number;
  steps: number;
}

export interface MatrixDataset {
  id: Distribution;
  label: string;
  input: readonly number[];
}

export function createMatrixDatasets(size: number, seed: string): MatrixDataset[] {
  return MATRIX_DISTRIBUTIONS.map(({ id, label }) => ({
    id,
    label,
    input: generateData(size, id, seed),
  }));
}

export function summarizeMatrixTape(
  algorithm: Algorithm,
  algorithmName: string,
  distribution: Distribution,
  input: readonly number[],
  tape: readonly SortEvent[],
): DistributionMatrixCell {
  const comparisons = tape.filter((event) => event.type === "compare").length;
  const swaps = tape.filter((event) => event.type === "swap").length;
  const writes = tape.filter((event) => event.type === "write").length;
  const moves = swaps + writes;
  return {
    algorithm,
    algorithmName,
    distribution,
    input,
    comparisons,
    swaps,
    writes,
    moves,
    steps: comparisons + moves,
  };
}

export function calculateDistributionMatrix(size: number, seed: string): DistributionMatrixCell[] {
  const datasets = createMatrixDatasets(size, seed);

  return ALGORITHM_IDS.flatMap((algorithm) => datasets.map(({ id, input }) => {
    const tape = buildTape(algorithm, input);
    return summarizeMatrixTape(algorithm, ALGORITHMS[algorithm].name, id, input, tape);
  }));
}

export function matrixMetricValue(cell: DistributionMatrixCell, metric: MatrixMetric): number {
  return metric === "comparisons" ? cell.comparisons : cell.steps;
}