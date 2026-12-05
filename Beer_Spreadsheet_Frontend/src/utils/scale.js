// Returns the word-scale label for the highest scale point at or below `value`.
export function getWordForValue(points, value) {
  const sorted = [...(points || [])].sort((a, b) => a.value - b.value);
  if (sorted.length === 0) return "";
  let word = sorted[0].label;
  for (const point of sorted) {
    if (point.value <= value) word = point.label;
  }
  return word;
}
