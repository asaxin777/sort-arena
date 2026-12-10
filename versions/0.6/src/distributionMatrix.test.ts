import { describe, expect, it } from "vitest";
import { ALGORITHM_IDS, buildTape } from "./engine";
import { calculateDistributionMatrix, MATRIX_DISTRIBUTIONS, matrixMetricValue, summarizeMatrixTape } from "./distributionMatrix";

describe("algorithm by distribution matrix", () => {
  it("calculates every algorithm/distribution pair using shared input data", () => {
    const cells = calculateDistributionMatrix(16, "review-seed");
    expect(cells).toHaveLength(32);

    for (const distribution of MATRIX_DISTRIBUTIONS) {
      const column = cells.filter((cell) => cell.distribution === distribution.id);
      expect(column).toHaveLength(ALGORITHM_IDS.length);
      expect(new Set(column.map((cell) => cell.input)).size).toBe(1);
      expect(column.map((cell) => cell.algorithm)).toEqual([...ALGORITHM_IDS]);
      for (const cell of column) {
        expect(cell.steps).toBe(cell.comparisons + cell.swaps + cell.writes);
        expect(cell.moves).toBe(cell.swaps + cell.writes);
      }
    }
  });

  it("reproduces counts with the same seed and changes random inputs with another seed", () => {
    const first = calculateDistributionMatrix(16, "same-seed");
    expect(calculateDistributionMatrix(16, "same-seed")).toEqual(first);
    const next = calculateDistributionMatrix(16, "new-seed");
    expect(next.find((cell) => cell.distribution === "random")?.input)
      .not.toEqual(first.find((cell) => cell.distribution === "random")?.input);
  });

  it("supports comparison-only and visualized-operation scores", () => {
    const [cell] = calculateDistributionMatrix(16, "metric-seed");
    expect(matrixMetricValue(cell, "comparisons")).toBe(cell.comparisons);
    expect(matrixMetricValue(cell, "steps")).toBe(cell.steps);
  });

  it("uses the same counters for a validated custom algorithm tape", () => {
    const input = [2, 1];
    const custom = summarizeMatrixTape("custom", "My Sort", "random", input, buildTape("merge", input));
    expect(custom).toMatchObject({
      algorithm: "custom",
      algorithmName: "My Sort",
      comparisons: 1,
      swaps: 0,
      writes: 2,
      steps: 3,
    });
  });
});