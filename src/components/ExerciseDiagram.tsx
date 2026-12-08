"use client";

import React from "react";

interface ExerciseDiagramProps {
  type?: string;
  label: string;
  className?: string;
}

export function ExerciseDiagram({ type = "crunch", label, className = "" }: ExerciseDiagramProps) {
  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden rounded border border-zinc-800 bg-zinc-950 ${className}`}
      aria-label={`${label} posture diagram`}
      role="img"
    >
      <svg viewBox="0 0 120 72" className="h-full w-full" fill="none">
        <rect width="120" height="72" fill="#09090b" />
        <line x1="10" y1="60" x2="110" y2="60" stroke="#27272a" strokeWidth="2" />
        {type === "plank" && (
          <g stroke="#e4e4e7" strokeWidth="3" strokeLinecap="round">
            <circle cx="28" cy="34" r="5" fill="#e10600" stroke="none" />
            <line x1="33" y1="36" x2="72" y2="42" />
            <line x1="36" y1="37" x2="32" y2="58" stroke="#a1a1aa" />
            <line x1="72" y1="42" x2="96" y2="58" />
          </g>
        )}
        {type === "crunch" && (
          <g stroke="#e4e4e7" strokeWidth="3" strokeLinecap="round">
            <circle cx="32" cy="40" r="5" fill="#e10600" stroke="none" />
            <path d="M36 44 Q52 56 68 56" />
            <path d="M68 56 L82 38 L98 56" />
          </g>
        )}
        {type === "tuck" && (
          <g stroke="#e4e4e7" strokeWidth="3" strokeLinecap="round">
            <circle cx="42" cy="28" r="5" fill="#e10600" stroke="none" />
            <line x1="45" y1="34" x2="54" y2="54" />
            <line x1="42" y1="42" x2="32" y2="58" stroke="#a1a1aa" />
            <path d="M54 54 L72 36 L86 48" />
          </g>
        )}
        {type === "twist" && (
          <g stroke="#e4e4e7" strokeWidth="3" strokeLinecap="round">
            <circle cx="60" cy="20" r="5" fill="#e10600" stroke="none" />
            <line x1="60" y1="26" x2="60" y2="46" />
            <path d="M44 34 L76 34" stroke="#e10600" strokeWidth="2.5" />
            <line x1="60" y1="46" x2="48" y2="60" />
            <line x1="60" y1="46" x2="72" y2="60" />
          </g>
        )}
        {type === "leg_raise" && (
          <g stroke="#e4e4e7" strokeWidth="3" strokeLinecap="round">
            <circle cx="28" cy="52" r="5" fill="#e10600" stroke="none" />
            <line x1="34" y1="54" x2="66" y2="54" />
            <line x1="66" y1="54" x2="90" y2="24" stroke="#e10600" />
          </g>
        )}
        {type === "equipment" && (
          <g stroke="#e4e4e7" strokeWidth="3" strokeLinecap="round">
            <circle cx="48" cy="26" r="5" fill="#e10600" stroke="none" />
            <line x1="48" y1="32" x2="56" y2="54" />
            <line x1="56" y1="54" x2="84" y2="54" />
            <circle cx="74" cy="36" r="6" stroke="#e10600" strokeWidth="2" />
          </g>
        )}
        {type === "mobility" && (
          <g stroke="#e4e4e7" strokeWidth="3" strokeLinecap="round">
            <circle cx="34" cy="34" r="5" fill="#e10600" stroke="none" />
            <path d="M40 36 Q60 28 80 38" />
            <line x1="44" y1="38" x2="44" y2="58" stroke="#a1a1aa" />
            <line x1="80" y1="38" x2="82" y2="58" stroke="#a1a1aa" />
          </g>
        )}
      </svg>
    </div>
  );
}
