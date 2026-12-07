// Taper mark: rows of tiles narrowing to one, faded where letters were
// plucked. Same 48px drawing lives in the hub as TaperIcon.
export function GameLogo({ size = 26 }) {
  const green = '#4ade80';
  const row = (n, y, opacity) => Array.from({ length: n }, (_, i) => {
    const w = 7, gap = 1.6, x = 24 - (n * w + (n - 1) * gap) / 2 + i * (w + gap);
    return <rect key={`${y}-${i}`} x={x} y={y} width={w} height={9} rx={2} fill={green} opacity={opacity} />;
  });
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" style={{ flexShrink: 0 }}>
      {row(5, 7, 0.3)}
      {row(3, 19.5, 0.6)}
      {row(1, 32, 1)}
    </svg>
  );
}
