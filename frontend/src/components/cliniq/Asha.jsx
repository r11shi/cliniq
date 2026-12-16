"use client";

import { useId } from "react";

// Asha, the ClinIQ mascot: the heart-shaped "Q" from the logo, drawn as SVG in the green theme.
// mood: "happy" | "thinking" | "concerned" | "celebrate"
export default function Asha({ size = 40, mood = "happy", className = "", bob = false }) {
  const uid = useId().replace(/:/g, "");
  const g = `asha-g-${uid}`, hi = `asha-hi-${uid}`;
  const look = mood === "thinking" ? { x: 1.5, y: -2 } : { x: 0, y: 0 };
  const eye = (cx) =>
    mood === "celebrate" ? (
      <path key={cx} d={`M${cx - 3.4} 25.5 Q${cx} 21 ${cx + 3.4} 25.5`} stroke="#0B2A1F" strokeWidth="2.6" fill="none" strokeLinecap="round" />
    ) : (
      <rect key={cx} x={cx - 2.4 + look.x} y={19 + look.y} width="4.8" height={mood === "concerned" ? 7 : 9} rx="2.4" fill="#0B2A1F" />
    );
  return (
    <span className={`inline-block shrink-0 ${bob ? "animate-bob" : ""} ${className}`} style={{ width: size, height: size }} role="img" aria-label="Asha">
      <svg viewBox="0 0 100 100" width={size} height={size}>
        <defs>
          <linearGradient id={g} x1="0.15" y1="0.1" x2="0.85" y2="0.95">
            <stop offset="0" stopColor="#7BE3B4" />
            <stop offset="0.5" stopColor="#25B07A" />
            <stop offset="1" stopColor="#0C7A52" />
          </linearGradient>
          <linearGradient id={hi} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* tail of the Q */}
        <path d="M63 66 L84 87" stroke={`url(#${g})`} strokeWidth="13" strokeLinecap="round" />
        {/* heart ring */}
        <path
          d="M46 80 L20 54 C9 43 11 26 25 22 C35 19.5 42.5 24 46 31 C49.5 24 57 19.5 67 22 C81 26 83 43 72 54 Z"
          fill="none" stroke={`url(#${g})`} strokeWidth="14" strokeLinejoin="round"
        />
        {/* soft highlight */}
        <path d="M18 38 C17 30 21 25 27 24" stroke={`url(#${hi})`} strokeWidth="4" fill="none" strokeLinecap="round" />
        <g className="asha-blink">{[29, 63].map(eye)}</g>
        {mood === "concerned" && <path d="M41 33 Q46 30 51 33" stroke="#0B2A1F" strokeWidth="2.2" fill="none" strokeLinecap="round" />}
      </svg>
    </span>
  );
}
