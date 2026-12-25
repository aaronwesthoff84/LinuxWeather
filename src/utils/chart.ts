// Monotone Hermite interpolation on equally spaced samples. Flatten local extrema
// so a smooth curve never invents a peak, a dip, or a negative precipitation value.
export function smoothPath(points: number[], x: (i: number) => number) {
  const tangent = points.map((v, i) => {
    const a = v - (points[i - 1] ?? v);
    const b = (points[i + 1] ?? v) - v;
    if (!i) return b;
    if (i === points.length - 1) return a;
    return a * b > 0 ? (2 * a * b) / (a + b) : 0;
  });
  return points
    .map((y, i) => {
      if (!i) return `M${x(0)} ${y}`;
      const dx = (x(i) - x(i - 1)) / 3;
      return `C${x(i - 1) + dx} ${points[i - 1]! + tangent[i - 1]! / 3} ${x(i) - dx} ${y - tangent[i]! / 3} ${x(i)} ${y}`;
    })
    .join(" ");
}

export function chartIndex(fraction: number, count: number) {
  return Math.max(0, Math.min(count - 1, Math.round(fraction * (count - 1))));
}
