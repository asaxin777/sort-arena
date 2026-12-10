export const ALGORITHM_IDS = ['quick', 'bubble', 'selection', 'insertion', 'merge', 'heap', 'shell', 'cocktail'] as const;
export type BuiltinAlgorithm = (typeof ALGORITHM_IDS)[number];
export type Algorithm = BuiltinAlgorithm | 'custom';
export type Distribution = 'random' | 'nearly' | 'reversed' | 'duplicates';

export const ALGORITHMS: Record<Algorithm, { name: string; chinese: string; summary: string; complexity: string }> = {
  custom: { name: 'Custom Sort', chinese: '自訂演算法', summary: '由 Playground 程式產生的排序步驟。', complexity: '依程式而定' },
  quick: { name: 'Quick Sort', chinese: '快速排序', summary: '選擇 pivot 分割區間，再遞迴處理左右兩側。', complexity: 'O(n log n) 平均' },
  bubble: { name: 'Bubble Sort', chinese: '氣泡排序', summary: '比較相鄰元素，將較大的值逐輪推向尾端。', complexity: 'O(n²) 平均' },
  selection: { name: 'Selection Sort', chinese: '選擇排序', summary: '每輪找出未排序區間的最小值，放到區間起點。', complexity: 'O(n²)' },
  insertion: { name: 'Insertion Sort', chinese: '插入排序', summary: '逐一將新元素插入前方已排序的區間。', complexity: 'O(n²) 平均' },
  merge: { name: 'Merge Sort', chinese: '合併排序', summary: '遞迴切半，再將兩個有序區間合併寫回。', complexity: 'O(n log n)' },
  heap: { name: 'Heap Sort', chinese: '堆積排序', summary: '建立最大堆積，反覆將最大值移到尾端。', complexity: 'O(n log n)' },
  shell: { name: 'Shell Sort', chinese: '希爾排序', summary: '逐步縮小間隔，以間隔插入排序整理元素。', complexity: '依間隔序列而異' },
  cocktail: { name: 'Cocktail Sort', chinese: '雞尾酒排序', summary: '交替由左至右、由右至左比較相鄰元素。', complexity: 'O(n²)' },
};

type EventDetails = { line: number; message: string };

export type SortEvent = EventDetails & (
  | { type: 'compare'; indices: [number, number] }
  | { type: 'swap'; indices: [number, number] }
  | { type: 'write'; index: number; value: number }
  | { type: 'pivot'; index: number | null }
  | { type: 'range'; indices: [number, number] }
  | { type: 'markSorted'; indices: number[] }
  | { type: 'done' }
);

/** Zero-based line numbers match the `line` on every emitted event. */
export const PSEUDOCODE: Record<Algorithm, string[]> = {
  custom: [],
  quick: [
    'quickSort(left, right)',
    '  pivot = values[right]',
    '  i = left',
    '  for j = left … right - 1',
    '    if values[j] ≤ pivot',
    '      swap(values[i++], values[j])',
    '  swap(values[i], values[right])',
    '  quickSort(left, i - 1); quickSort(i + 1, right)',
    '  return sorted',
  ],
  bubble: [
    'for end = length - 1 … 1',
    '  swapped = false',
    '  for j = 0 … end - 1',
    '    if values[j] > values[j + 1]',
    '      swap(values[j], values[j + 1])',
    '      swapped = true',
    '  markSorted(end)',
    '  if !swapped: break',
    'return sorted',
  ],
  selection: [
    'for start = 0 … length - 2',
    '  min = start',
    '  for j = start + 1 … length - 1',
    '    if values[j] < values[min]: min = j',
    '  swap(values[start], values[min])',
    'return sorted',
  ],
  insertion: [
    'for i = 1 … length - 1',
    '  j = i',
    '  while j > 0 and values[j - 1] > values[j]',
    '    swap(values[j - 1], values[j])',
    '    j = j - 1',
    'return sorted',
  ],
  merge: [
    'split array into left and right halves',
    'sort(left); sort(right)',
    'while both halves have values',
    '  compare left[i] and right[j]',
    '  write the smaller value back',
    'write remaining values back',
    'return sorted',
  ],
  heap: [
    'build a max heap',
    'for end = length - 1 … 1',
    '  swap(values[0], values[end])',
    '  siftDown(0, end)',
    'return sorted',
  ],
  shell: [
    'gap = floor(length / 2)',
    'while gap > 0',
    '  insertion-sort items gap positions apart',
    '  gap = floor(gap / 2)',
    'return sorted',
  ],
  cocktail: [
    'start = 0; end = length - 1',
    'compare left to right; move maximum right',
    'end = end - 1',
    'compare right to left; move minimum left',
    'start = start + 1; repeat while swapped',
    'return sorted',
  ],
};

const indexRange = (start: number, end: number) =>
  Array.from({ length: Math.max(0, end - start + 1) }, (_, i) => start + i);

/** Lomuto partition with the last element as pivot. The caller's input is never changed. */
export function* quickSort(input: readonly number[]): Generator<SortEvent> {
  const values = [...input];

  function* sort(left: number, right: number): Generator<SortEvent> {
    if (left > right) return;
    if (left === right) {
      yield { type: 'markSorted', indices: [left], line: 7, message: `索引 ${left} 已位於正確位置。` };
      return;
    }

    yield { type: 'range', indices: [left, right], line: 0, message: `處理索引 ${left} 到 ${right} 的區間。` };
    const pivot = values[right];
    yield { type: 'pivot', index: right, line: 1, message: `選擇區間末端的 ${pivot} 作為 pivot。` };
    let boundary = left;

    for (let j = left; j < right; j++) {
      yield { type: 'compare', indices: [j, right], line: 4, message: `比較索引 ${j} 的 ${values[j]} 與 pivot ${pivot}。` };
      if (values[j] <= pivot) {
        if (boundary !== j) {
          const a = values[boundary];
          const b = values[j];
          [values[boundary], values[j]] = [b, a];
          yield { type: 'swap', indices: [boundary, j], line: 5, message: `交換 ${a} 與 ${b}，將較小的值放入左側。` };
        }
        boundary++;
      }
    }

    if (boundary !== right) {
      const displaced = values[boundary];
      [values[boundary], values[right]] = [values[right], values[boundary]];
      yield { type: 'swap', indices: [boundary, right], line: 6, message: `交換 ${displaced} 與 pivot ${pivot}，確定 pivot 的位置。` };
    }

    yield { type: 'markSorted', indices: [boundary], line: 7, message: `pivot ${pivot} 已固定在索引 ${boundary}。` };
    yield { type: 'pivot', index: null, line: 7, message: '接著分別排序 pivot 左右兩側。' };
    yield* sort(left, boundary - 1);
    yield* sort(boundary + 1, right);
  }

  yield* sort(0, values.length - 1);
  yield { type: 'done', line: 8, message: 'Quick Sort 排序完成！所有元素皆已就位。' };
}

/** Bubble Sort exits immediately after a complete pass with no swaps. */
export function* bubbleSort(input: readonly number[]): Generator<SortEvent> {
  const values = [...input];

  for (let end = values.length - 1; end > 0; end--) {
    let swapped = false;
    yield { type: 'range', indices: [0, end], line: 0, message: `新的一輪：將索引 0 到 ${end} 的最大值推向右側。` };

    for (let j = 0; j < end; j++) {
      yield { type: 'compare', indices: [j, j + 1], line: 3, message: `比較相鄰的 ${values[j]} 與 ${values[j + 1]}（索引 ${j}、${j + 1}）。` };
      if (values[j] > values[j + 1]) {
        const a = values[j];
        const b = values[j + 1];
        [values[j], values[j + 1]] = [b, a];
        swapped = true;
        yield { type: 'swap', indices: [j, j + 1], line: 4, message: `交換 ${a} 與 ${b}，將較大的值向右移。` };
      }
    }

    yield { type: 'markSorted', indices: [end], line: 6, message: `索引 ${end} 已就位，本輪完成。` };
    if (!swapped) {
      yield { type: 'markSorted', indices: indexRange(0, end - 1), line: 7, message: '整輪沒有交換，其餘元素已排序，提早完成。' };
      yield { type: 'done', line: 8, message: '本輪沒有交換，Bubble Sort 提早完成！' };
      return;
    }
  }

  if (values.length > 0) {
    yield { type: 'markSorted', indices: [0], line: 8, message: '最後一個元素也已就位。' };
  }
  yield { type: 'done', line: 8, message: 'Bubble Sort 排序完成！所有元素皆已就位。' };
}

export function* selectionSort(input: readonly number[]): Generator<SortEvent> {
  const values = [...input];
  for (let start = 0; start < values.length - 1; start++) {
    let min = start;
    yield { type: 'range', indices: [start, values.length - 1], line: 0, message: `尋找索引 ${start} 到末端的最小值。` };
    for (let j = start + 1; j < values.length; j++) {
      yield { type: 'compare', indices: [j, min], line: 3, message: `比較 ${values[j]} 與目前最小值 ${values[min]}。` };
      if (values[j] < values[min]) min = j;
    }
    if (min !== start) {
      [values[start], values[min]] = [values[min], values[start]];
      yield { type: 'swap', indices: [start, min], line: 4, message: `將最小值 ${values[start]} 放到索引 ${start}。` };
    }
    yield { type: 'markSorted', indices: [start], line: 4, message: `索引 ${start} 已就位。` };
  }
  yield { type: 'markSorted', indices: indexRange(Math.max(0, values.length - 1), values.length - 1), line: 5, message: '所有元素皆已排序。' };
  yield { type: 'done', line: 5, message: 'Selection Sort 排序完成！' };
}

export function* insertionSort(input: readonly number[]): Generator<SortEvent> {
  const values = [...input];
  for (let i = 1; i < values.length; i++) {
    yield { type: 'range', indices: [0, i], line: 0, message: `將索引 ${i} 插入前方已排序區間。` };
    let j = i;
    while (j > 0) {
      yield { type: 'compare', indices: [j - 1, j], line: 2, message: `比較相鄰的 ${values[j - 1]} 與 ${values[j]}。` };
      if (values[j - 1] <= values[j]) break;
      [values[j - 1], values[j]] = [values[j], values[j - 1]];
      yield { type: 'swap', indices: [j - 1, j], line: 3, message: `交換相鄰元素，將 ${values[j - 1]} 向左插入。` };
      j--;
    }
  }
  yield { type: 'markSorted', indices: indexRange(0, values.length - 1), line: 5, message: '所有元素皆已排序。' };
  yield { type: 'done', line: 5, message: 'Insertion Sort 排序完成！' };
}

export function* mergeSort(input: readonly number[]): Generator<SortEvent> {
  const values = [...input];
  function* sort(start: number, end: number): Generator<SortEvent> {
    if (end - start < 2) return;
    const middle = Math.floor((start + end) / 2);
    yield* sort(start, middle);
    yield* sort(middle, end);
    const left = values.slice(start, middle);
    const right = values.slice(middle, end);
    yield { type: 'range', indices: [start, end - 1], line: 2, message: `合併索引 ${start} 到 ${end - 1} 的兩個有序區間。` };
    let i = 0;
    let j = 0;
    const merged: number[] = [];
    while (i < left.length && j < right.length) {
      yield { type: 'compare', indices: [start + i, middle + j], line: 3, message: `比較左右區間的 ${left[i]} 與 ${right[j]}。` };
      merged.push(left[i] <= right[j] ? left[i++] : right[j++]);
    }
    while (i < left.length) merged.push(left[i++]);
    while (j < right.length) merged.push(right[j++]);
    for (let offset = 0; offset < merged.length; offset++) {
      const value = merged[offset];
      const target = start + offset;
      values[target] = value;
      yield { type: 'write', index: target, value, line: 4, message: `將 ${value} 寫回合併區間。` };
    }
  }
  yield* sort(0, values.length);
  yield { type: 'markSorted', indices: indexRange(0, values.length - 1), line: 6, message: '合併完成，所有元素皆已排序。' };
  yield { type: 'done', line: 6, message: 'Merge Sort 排序完成！' };
}

export function* heapSort(input: readonly number[]): Generator<SortEvent> {
  const values = [...input];
  function* siftDown(rootIndex: number, heapSize: number): Generator<SortEvent> {
    let root = rootIndex;
    while (2 * root + 1 < heapSize) {
      const left = 2 * root + 1;
      const right = left + 1;
      let largest = root;
      if (left < heapSize) {
        yield { type: 'compare', indices: [left, largest], line: 3, message: `比較子節點 ${values[left]} 與 ${values[largest]}。` };
        if (values[left] > values[largest]) largest = left;
      }
      if (right < heapSize) {
        yield { type: 'compare', indices: [right, largest], line: 3, message: `比較子節點 ${values[right]} 與 ${values[largest]}。` };
        if (values[right] > values[largest]) largest = right;
      }
      if (largest === root) return;
      [values[root], values[largest]] = [values[largest], values[root]];
      yield { type: 'swap', indices: [root, largest], line: 3, message: `交換 ${values[largest]} 與 ${values[root]}，維持最大堆積。` };
      root = largest;
    }
  }
  for (let root = Math.floor(values.length / 2) - 1; root >= 0; root--) yield* siftDown(root, values.length);
  for (let end = values.length - 1; end > 0; end--) {
    [values[0], values[end]] = [values[end], values[0]];
    yield { type: 'swap', indices: [0, end], line: 2, message: `將最大值 ${values[end]} 移到索引 ${end}。` };
    if (values.length > 0) yield { type: 'markSorted', indices: [end], line: 2, message: `索引 ${end} 已就位。` };
    yield* siftDown(0, end);
  }
  if (values.length) yield { type: 'markSorted', indices: [0], line: 4, message: '堆積排序完成。' };
  yield { type: 'done', line: 4, message: 'Heap Sort 排序完成！' };
}

export function* shellSort(input: readonly number[]): Generator<SortEvent> {
  const values = [...input];
  for (let gap = Math.floor(values.length / 2); gap > 0; gap = Math.floor(gap / 2)) {
    yield { type: 'range', indices: [0, values.length - 1], line: 1, message: `使用間隔 ${gap} 整理元素。` };
    for (let i = gap; i < values.length; i++) {
      let j = i;
      while (j >= gap) {
        yield { type: 'compare', indices: [j - gap, j], line: 2, message: `比較間隔 ${gap} 的 ${values[j - gap]} 與 ${values[j]}。` };
        if (values[j - gap] <= values[j]) break;
        [values[j - gap], values[j]] = [values[j], values[j - gap]];
        yield { type: 'swap', indices: [j - gap, j], line: 2, message: `交換間隔 ${gap} 的元素。` };
        j -= gap;
      }
    }
  }
  yield { type: 'markSorted', indices: indexRange(0, values.length - 1), line: 4, message: '所有元素皆已排序。' };
  yield { type: 'done', line: 4, message: 'Shell Sort 排序完成！' };
}

export function* cocktailSort(input: readonly number[]): Generator<SortEvent> {
  const values = [...input];
  let start = 0;
  let end = values.length - 1;
  let swapped = true;
  while (swapped) {
    swapped = false;
    yield { type: 'range', indices: [start, end], line: 1, message: '由左向右推動最大值。' };
    for (let i = start; i < end; i++) {
      yield { type: 'compare', indices: [i, i + 1], line: 1, message: `比較相鄰的 ${values[i]} 與 ${values[i + 1]}。` };
      if (values[i] > values[i + 1]) {
        [values[i], values[i + 1]] = [values[i + 1], values[i]];
        swapped = true;
        yield { type: 'swap', indices: [i, i + 1], line: 1, message: '交換相鄰元素，較大值向右移。' };
      }
    }
    if (values.length > 0) yield { type: 'markSorted', indices: [end], line: 2, message: `索引 ${end} 已就位。` };
    if (!swapped) break;
    end--;
    swapped = false;
    yield { type: 'range', indices: [start, end], line: 3, message: '由右向左推動最小值。' };
    for (let i = end; i > start; i--) {
      yield { type: 'compare', indices: [i - 1, i], line: 3, message: `比較相鄰的 ${values[i - 1]} 與 ${values[i]}。` };
      if (values[i - 1] > values[i]) {
        [values[i - 1], values[i]] = [values[i], values[i - 1]];
        swapped = true;
        yield { type: 'swap', indices: [i - 1, i], line: 3, message: '交換相鄰元素，較小值向左移。' };
      }
    }
    if (values.length > 0) yield { type: 'markSorted', indices: [start], line: 4, message: `索引 ${start} 已就位。` };
    start++;
  }
  yield { type: 'markSorted', indices: indexRange(start, end), line: 5, message: '中間區間已排序。' };
  yield { type: 'done', line: 5, message: 'Cocktail Sort 排序完成！' };
}

export function buildTape(algorithm: Algorithm, input: readonly number[]): SortEvent[] {
  if (algorithm === 'custom') throw new Error('自訂演算法需要先由 Playground 執行。');
  const sorters: Record<BuiltinAlgorithm, (values: readonly number[]) => Generator<SortEvent>> = {
    quick: quickSort,
    bubble: bubbleSort,
    selection: selectionSort,
    insertion: insertionSort,
    merge: mergeSort,
    heap: heapSort,
    shell: shellSort,
    cocktail: cocktailSort,
  };
  return Array.from(sorters[algorithm](input));
}

/** FNV-1a seed hash followed by Mulberry32; no Math.random or clock dependence. */
function seededRandom(seed: string): () => number {
  let state = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    state = Math.imul(state ^ seed.charCodeAt(i), 16777619);
  }
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let result = Math.imul(state ^ (state >>> 15), state | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffledRanks(size: number, seed: string): number[] {
  const random = seededRandom(seed);
  const ranks = Array.from({ length: size }, (_, index) => index + 1);
  for (let i = ranks.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [ranks[i], ranks[j]] = [ranks[j], ranks[i]];
  }
  if (ranks.length > 1 && ranks.every((rank, index) => rank === index + 1)) {
    [ranks[0], ranks[1]] = [ranks[1], ranks[0]];
  }
  return ranks;
}

export function generateData(size: number, distribution: Distribution, seed: string): number[] {
  if (!Number.isInteger(size) || size < 2 || size > 100) {
    throw new Error('元素數量必須是 2～100 之間的整數。');
  }
  const random = seededRandom(seed);
  const values = Array.from({ length: size }, () => 1 + Math.floor(random() * 100));
  if (distribution === 'random') return values;
  if (distribution === 'duplicates') {
    const palette = [15, 35, 55, 75, 95];
    return values.map(() => palette[Math.floor(random() * palette.length)]);
  }
  values.sort((a, b) => a - b);
  if (distribution === 'reversed') return values.reverse();
  if (distribution === 'nearly') {
    for (let n = 0; n < Math.max(1, Math.floor(size / 12)); n++) {
      const left = Math.floor(random() * (size - 1));
      [values[left], values[left + 1]] = [values[left + 1], values[left]];
    }
  }
  return values;
}

export function parseCustomData(text: string): number[] {
  const tokens = text.trim().split(/[,，]/);
  if (tokens.length < 2 || tokens.length > 100) {
    throw new Error('請輸入 2～100 個整數，以逗號分隔。');
  }
  if (tokens.some((token) => !/^\d+$/.test(token.trim()))) {
    throw new Error('每一項都必須是整數，且逗號之間不能留空。');
  }
  const values = tokens.map((token) => Number(token.trim()));
  if (values.some((value) => !Number.isSafeInteger(value) || value < 1 || value > 100)) {
    throw new Error('每個數值必須介於 1～100。');
  }
  return values;
}
