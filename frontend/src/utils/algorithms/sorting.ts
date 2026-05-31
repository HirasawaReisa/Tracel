/**
 * 排序算法
 */

/**
 * 通用 Top K（堆），compare 约定：
 * - compare(a, b) > 0 表示 a 应排在 b 前（a 更优）
 * - compare(a, b) < 0 表示 a 应排在 b 后（a 更差）
 * 复杂度：O(n log k) + O(k log k)
 */
export function topKBy<T>(
  arr: T[],
  compare: (a: T, b: T) => number,
  k: number
): T[] {
  if (k <= 0 || arr.length === 0) return [];
  if (k >= arr.length) return [...arr].sort((a, b) => compare(b, a));

  const heap: T[] = [];

  const siftUp = (index: number) => {
    let idx = index;
    while (idx > 0) {
      const parent = Math.floor((idx - 1) / 2);
      if (compare(heap[idx], heap[parent]) >= 0) break;
      [heap[idx], heap[parent]] = [heap[parent], heap[idx]];
      idx = parent;
    }
  };

  const siftDown = (index: number) => {
    let idx = index;
    while (true) {
      const left = idx * 2 + 1;
      const right = left + 1;
      let smallest = idx;

      if (left < heap.length && compare(heap[left], heap[smallest]) < 0) {
        smallest = left;
      }
      if (right < heap.length && compare(heap[right], heap[smallest]) < 0) {
        smallest = right;
      }
      if (smallest === idx) break;
      [heap[idx], heap[smallest]] = [heap[smallest], heap[idx]];
      idx = smallest;
    }
  };

  for (const item of arr) {
    if (heap.length < k) {
      heap.push(item);
      siftUp(heap.length - 1);
      continue;
    }

    if (compare(item, heap[0]) > 0) {
      heap[0] = item;
      siftDown(0);
    }
  }

  return heap.sort((a, b) => compare(b, a));
}

/**
 * 堆排序 Top K（仅对前K个元素排序，时间复杂度 O(n + k log n)）
 * @param arr 数组
 * @param compare 比较函数
 * @param k 返回前k个（默认全部）
 */
export function heapSort<T>(
  arr: T[],
  compare: (a: T, b: T) => number,
  k?: number
): T[] {
  const n = arr.length;
  if (n <= 1) return [...arr];

  // 构建最大堆（根据compare定义）
  const heap = [...arr];
  
  // 从最后一个非叶子节点开始向下调整
  for (let i = Math.floor(n / 2) - 1; i >= 0; i--) {
    heapify(heap, n, i, compare);
  }

  const result: T[] = [];
  const limit = k ?? n;

  // 逐个取出堆顶元素
  for (let i = n - 1; i >= 0 && result.length < limit; i--) {
    // 交换堆顶和当前末尾
    [heap[0], heap[i]] = [heap[i], heap[0]];
    result.push(heap[i]);
    
    // 对剩余部分重新堆化
    heapify(heap, i, 0, compare);
  }

  return k ? result.slice(0, k) : result;
}

/**
 * 堆化（最大堆）
 */
function heapify<T>(
  arr: T[],
  size: number,
  root: number,
  compare: (a: T, b: T) => number
): void {
  let largest = root;
  const left = 2 * root + 1;
  const right = 2 * root + 2;

  if (left < size && compare(arr[left], arr[largest]) > 0) {
    largest = left;
  }
  if (right < size && compare(arr[right], arr[largest]) > 0) {
    largest = right;
  }

  if (largest !== root) {
    [arr[root], arr[largest]] = [arr[largest], arr[root]];
    heapify(arr, size, largest, compare);
  }
}

/**
 * Top K 热度榜（基于hotScore降序）
 */
export function getTopKByHotScore<T extends { hotScore: number }>(
  items: T[],
  k: number = 10
): T[] {
  return topKBy(items, (a, b) => (a.hotScore ?? -1) - (b.hotScore ?? -1), k);
}

/**
 * Top K 好评榜（基于rating降序，rating相同时ratingCount降序）
 */
export function getTopKByRating<T extends { rating: number | null; ratingCount: number | null }>(
  items: T[],
  k: number = 10
): T[] {
  return topKBy(items, (a, b) => {
    const ar = a.rating ?? -1;
    const br = b.rating ?? -1;
    if (ar !== br) return ar - br;
    return (a.ratingCount ?? 0) - (b.ratingCount ?? 0);
  }, k);
}
