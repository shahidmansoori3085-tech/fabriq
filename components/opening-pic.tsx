/**
 * The 50% / 66% opening drawn (founder 2026-11-25: "drawing ke saath pucho"): the window open as
 * far as it goes, its three glass shutters slid together to one side. 50%: each is half the window,
 * so half opens. 66%: each is a third (with its overlap), so two thirds open.
 */
export default function OpeningPic({ share }: { share: boolean }) {
  // the window open as far as it goes: its three shutters stacked on the right, the open part green
  const W = 120, H = 70, x0 = 2, y0 = 2, f = 5;
  const inner = W - 2 * f;
  const sw = share ? inner / 3 + 3 : inner / 2;
  const openW = inner - sw;
  const top = y0 + f, h = H - 2 * f;
  return (
    <svg viewBox={`0 0 ${W + 4} ${H + 4}`} width={96} height={57} role="img" aria-label={share ? "66% opening" : "50% opening"}>
      <rect x={x0} y={y0} width={W} height={H} rx={2} fill="#cbd5e1" stroke="#475569" strokeWidth={1.4} />
      <rect x={x0 + f} y={top} width={openW} height={h} fill="#dcfce7" stroke="#16a34a" strokeWidth={1} strokeDasharray="3 2" />
      <text x={x0 + f + openW / 2} y={top + h / 2 + 2} textAnchor="middle" fontSize={15} fontWeight={800} fill="#15803d">{share ? "66%" : "50%"}</text>
      <text x={x0 + f + openW / 2} y={top + h / 2 + 14} textAnchor="middle" fontSize={9} fontWeight={700} fill="#15803d">khula</text>
      {[2, 1, 0].map((k) => (
        <g key={k}>
          <rect x={x0 + f + openW + k * 0} y={top} width={sw} height={h} fill={["#93c5fd", "#bfdbfe", "#dbeafe"][k]} stroke="#1d4ed8" strokeWidth={1} opacity={k ? 0.9 : 1} transform={`translate(${-k * 3} 0)`} />
        </g>
      ))}
      <text x={x0 + f + openW + sw / 2} y={top + h / 2 + 3} textAnchor="middle" fontSize={8} fontWeight={700} fill="#1e3a8a">3 shutter</text>
    </svg>
  );
}
