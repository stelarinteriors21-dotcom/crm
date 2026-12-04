"use client";

import React from "react";

/**
 * Generates an SVG path for the Stelar astroid curve:
 * x(t) = cx + r * cos^3(t), y(t) = cy + r * sin^3(t)
 */
function buildAstroidPath(cx: number, cy: number, r: number, steps = 72): string {
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const c = Math.cos(t);
    const s = Math.sin(t);
    const x = cx + r * c * c * c;
    const y = cy + r * s * s * s;
    pts.push(`${i === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return `${pts.join(" ")} Z`;
}

/**
 * Single-colour Astroid Star Outlines (5 concentric steps: 100%, 82%, 64%, 46%, 28%).
 * Matches Sheet B-01 / Sheet B-02 of Stelar Interiors Brand Guidelines v1.2.
 */
export function StelarAstroidMark({
  size = 28,
  tone = "walnut",
  className = "",
}: {
  size?: number;
  tone?: "walnut" | "paper" | "subtle-light" | "subtle-dark";
  className?: string;
}) {
  const scales = [1, 0.82, 0.64, 0.46, 0.28];
  const color =
    tone === "paper"
      ? "#F8F7F4"
      : tone === "subtle-light"
      ? "#E7E2DA"
      : tone === "subtle-dark"
      ? "rgba(248, 247, 244, 0.14)"
      : "#3D2616";

  const viewBoxSize = 100;
  const center = 50;
  const maxR = 46;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {scales.map((scale, idx) => (
        <path
          key={scale}
          d={buildAstroidPath(center, center, maxR * scale)}
          stroke={color}
          strokeWidth={idx === 0 ? 1.8 : 1.05}
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}

/**
 * Architectural Star Outlines corner ornament (Sheet B-02).
 * Always anchored in an empty corner, cropped off the edge, never behind tables or inputs.
 */
export function StelarCornerPattern({
  surface = "light",
  size = 240,
  className = "",
}: {
  surface?: "light" | "walnut";
  size?: number;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none overflow-hidden ${className}`}
    >
      <StelarAstroidMark
        size={size}
        tone={surface === "walnut" ? "subtle-dark" : "subtle-light"}
      />
    </div>
  );
}

/**
 * Soft-focus staggered headline reveal (Sheet D-02).
 * Plays once when mounted; honors prefers-reduced-motion in globals.css.
 */
export function SoftFocusHeadline({
  text,
  as = "h1",
  className = "",
}: {
  text: string;
  as?: "h1" | "h2";
  className?: string;
}) {
  const words = text.trim().split(/\s+/);
  const Tag = as;
  return (
    <Tag className={`soft play tracking-[-0.01em] ${className}`}>
      {words.map((word, idx) => (
        <React.Fragment key={`${word}-${idx}`}>
          <span className="w" style={{ ["--i" as any]: idx }}>
            {word}
          </span>
          {idx < words.length - 1 ? " " : ""}
        </React.Fragment>
      ))}
    </Tag>
  );
}
