/**
 * 排序算法
 */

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
  return heapSort(items, (a, b) => b.hotScore - a.hotScore, k);
}

/**
 * Top K 好评榜（基于rating降序，rating相同时ratingCount升序）
 */
export function getTopKByRating<T extends { rating: number; ratingCount: number }>(
  items: T[],
  k: number = 10
): T[] {
  return heapSort(items, (a, b) => {
    if (b.rating !== a.rating) return b.rating - a.rating;
    return a.ratingCount - b.ratingCount;
  }, k);
}
