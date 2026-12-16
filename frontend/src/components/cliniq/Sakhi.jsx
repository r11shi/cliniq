"use client";

import { useId } from "react";

// Sakhi (सखी, "friend"), ClinIQ's assistant: two crossed bandages forming a heart, with a face on
// the centre pad. Pure SVG in the green theme.
// mood: "happy" | "thinking" | "concerned" | "celebrate"
export default function Sakhi({ size = 40, mood = "happy", className = "", bob = false }) {
  const uid = useId().replace(/:/g, "");
  const a = `sk-a-${uid}`, b = `sk-b-${uid}`;
  const lookX = mood === "thinking" ? 1.2 : 0, lookY = mood === "thinking" ? -1.4 : 0;
  // Heart = a 45° square plus two round lobes; each "bandage" is one lobe plus the square.
  const S = 46, H = S / 2, C = 53.5;
  const dots = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) if (!(r === 2 && c === 2)) dots.push([c * 6 - 6, r * 6 - H - 9]);
  const strip = (angle, fill) => (
    <g transform={`translate(50 ${C}) rotate(${angle})`}>
      <path d={`M ${-H} ${H} L ${-H} ${-H} A ${H} ${H} 0 0 1 ${H} ${-H} L ${H} ${H} Z`} fill={`url(#${fill})`} />
      {dots.map(([x, y]) => <circle key={`${x}${y}`} cx={angle < 0 ? -x : x} cy={y} r="2" fill="#0B6B47" opacity="0.35" />)}
    </g>
  );
  return (
    <span className={`inline-block shrink-0 ${bob ? "animate-bob" : ""} ${className}`} style={{ width: size, height: size }} role="img" aria-label="Sakhi">
      <svg viewBox="0 0 100 100" width={size} height={size}>
        <defs>
          <linearGradient id={a} x1="0" y1="0" x2="0.4" y2="1">
            <stop offset="0" stopColor="#8DEBC0" />
            <stop offset="1" stopColor="#1FA571" />
          </linearGradient>
          <linearGradient id={b} x1="1" y1="0" x2="0.5" y2="1">
            <stop offset="0" stopColor="#6FDDAE" />
            <stop offset="1" stopColor="#12895C" />
          </linearGradient>
        </defs>
        {strip(45, b)}
        {strip(-45, a)}
        {/* centre pad */}
        <rect x={50 - 11.5} y={C - 11.5} width="23" height="23" rx="5" transform={`rotate(45 50 ${C})`} fill="#E3FAEF" />
        <g className="asha-blink" style={{ transformOrigin: `50px ${C}px` }}>
          {mood === "celebrate" ? (
            <>
              <path d="M42.5 55 Q45 51 47.5 55" stroke="#0B2A1F" strokeWidth="2.2" fill="none" strokeLinecap="round" />
              <path d="M52.5 55 Q55 51 57.5 55" stroke="#0B2A1F" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            </>
          ) : (
            <>
              <rect x={43 + lookX} y={C - 5 + lookY} width="3.6" height={mood === "concerned" ? 6 : 8} rx="1.8" fill="#0B2A1F" />
              <rect x={53.4 + lookX} y={C - 5 + lookY} width="3.6" height={mood === "concerned" ? 6 : 8} rx="1.8" fill="#0B2A1F" />
            </>
          )}
        </g>
        {mood === "concerned" && <path d="M46 61.5 Q50 59 54 61.5" stroke="#0B2A1F" strokeWidth="1.8" fill="none" strokeLinecap="round" />}
      </svg>
    </span>
  );
}
