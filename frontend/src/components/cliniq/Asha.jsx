// Asha: ClinIQ's assistant character. Pure SVG, no image assets.
// mood: "happy" (default) | "thinking" | "concerned" | "celebrate"
export default function Asha({ size = 40, mood = "happy", ring = true, className = "" }) {
  const mouth = {
    happy: <path d="M41 60 Q50 68 59 60" stroke="#7A2E2A" strokeWidth="3" fill="none" strokeLinecap="round" />,
    celebrate: <path d="M40 58 Q50 72 60 58 Z" fill="#7A2E2A" />,
    thinking: <path d="M44 62 Q50 60 56 62" stroke="#7A2E2A" strokeWidth="3" fill="none" strokeLinecap="round" />,
    concerned: <path d="M42 64 Q50 58 58 64" stroke="#7A2E2A" strokeWidth="3" fill="none" strokeLinecap="round" />,
  }[mood];
  const brows = mood === "concerned"
    ? <><path d="M33 40 L42 37" stroke="#2B1B17" strokeWidth="2.6" strokeLinecap="round" /><path d="M67 40 L58 37" stroke="#2B1B17" strokeWidth="2.6" strokeLinecap="round" /></>
    : mood === "thinking"
      ? <><path d="M33 38 Q38 35 43 37" stroke="#2B1B17" strokeWidth="2.6" fill="none" strokeLinecap="round" /><path d="M57 35 Q62 33 67 36" stroke="#2B1B17" strokeWidth="2.6" fill="none" strokeLinecap="round" /></>
      : <><path d="M33 38 Q38 35 43 38" stroke="#2B1B17" strokeWidth="2.6" fill="none" strokeLinecap="round" /><path d="M57 38 Q62 35 67 38" stroke="#2B1B17" strokeWidth="2.6" fill="none" strokeLinecap="round" /></>;
  return (
    <span
      className={`relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full ${ring ? "ring-2 ring-white shadow-[0_4px_14px_rgba(15,122,85,0.25)] dark:ring-emerald-950" : ""} ${className}`}
      style={{ width: size, height: size }}
      aria-label="Asha"
      role="img"
    >
      <svg viewBox="0 0 100 100" width={size} height={size}>
        <defs>
          <linearGradient id="asha-bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#D9F5E8" />
            <stop offset="1" stopColor="#9FE3C4" />
          </linearGradient>
        </defs>
        <rect width="100" height="100" fill="url(#asha-bg)" />
        {/* hair back + bun */}
        <circle cx="50" cy="16" r="10" fill="#2B1B17" />
        <path d="M22 52 Q20 20 50 18 Q80 20 78 52 L78 70 Q72 60 70 48 L30 48 Q28 60 22 70 Z" fill="#2B1B17" />
        {/* scrubs */}
        <path d="M14 100 Q16 80 36 76 L64 76 Q84 80 86 100 Z" fill="#0F7A55" />
        <path d="M40 76 L50 88 L60 76 Z" fill="#E9F7F0" />
        {/* stethoscope */}
        <path d="M36 78 Q34 92 46 94" stroke="#CBD5D1" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <circle cx="47" cy="94" r="3" fill="#CBD5D1" />
        {/* neck + face */}
        <rect x="43" y="64" width="14" height="14" rx="5" fill="#B9774A" />
        <ellipse cx="50" cy="46" rx="22" ry="24" fill="#C98C5A" />
        {/* fringe */}
        <path d="M28 42 Q32 22 52 24 Q70 25 73 42 Q62 32 50 34 Q38 34 28 42 Z" fill="#2B1B17" />
        {/* bindi */}
        <circle cx="50" cy="36.5" r="1.6" fill="#E0475B" />
        {brows}
        {/* eyes */}
        <g className="asha-blink">
          {mood === "celebrate" ? (
            <>
              <path d="M34 47 Q38.5 42 43 47" stroke="#2B1B17" strokeWidth="2.8" fill="none" strokeLinecap="round" />
              <path d="M57 47 Q61.5 42 66 47" stroke="#2B1B17" strokeWidth="2.8" fill="none" strokeLinecap="round" />
            </>
          ) : (
            <>
              <ellipse cx="38.5" cy="46" rx="3.4" ry={mood === "thinking" ? 3 : 3.8} fill="#2B1B17" />
              <ellipse cx="61.5" cy="46" rx="3.4" ry={mood === "thinking" ? 3 : 3.8} fill="#2B1B17" />
              <circle cx={mood === "thinking" ? 40 : 39.6} cy={mood === "thinking" ? 44.6 : 44.8} r="1.1" fill="#fff" />
              <circle cx={mood === "thinking" ? 63 : 62.6} cy={mood === "thinking" ? 44.6 : 44.8} r="1.1" fill="#fff" />
            </>
          )}
        </g>
        {/* cheeks */}
        <circle cx="33" cy="55" r="3.6" fill="#E8907A" opacity="0.45" />
        <circle cx="67" cy="55" r="3.6" fill="#E8907A" opacity="0.45" />
        {mouth}
      </svg>
    </span>
  );
}
