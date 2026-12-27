export const BUCKETS = ['0-5', '6-10', '11+'];
export const bucketOf = runs => (runs <= 5 ? 0 : runs <= 10 ? 1 : 2);
// 10 for the right bucket, 3 for a neighbouring one
export const points = (pick, runs) => [10, 3, 0][Math.abs(BUCKETS.indexOf(pick) - bucketOf(runs))];
// An over is open only until its first delivery
export function openOver(last) {
  if (!last) return { innings: 1, over: 1 };
  if (last.inningsEnd || last.over === 20) return { innings: last.innings + 1, over: 1 };
  return { innings: last.innings, over: last.over + 1 };
}
