"use client";

import React from "react";

const SHORT_TRAIT_LABELS: Record<string, string> = {
  analyticalDepth: "분석 깊이",
  extraversion: "사람 소통",
  structurePreference: "계획 선호",
  executionVsPersuasion: "직접 실행",
  riskTolerance: "도전 성향",
  empathyVsObjectivity: "따뜻한 공감",
  convergentVsDivergent: "아이디어",
  craftDepthVsBreadth: "한 우물 깊이",
};

interface TraitDef {
  key: string;
  label: string;
}

export function TraitRadarChart({
  effectiveTraits,
  traitDefinitions = [],
}: {
  effectiveTraits: Record<string, number>;
  traitDefinitions?: TraitDef[];
}) {
  const keys =
    traitDefinitions.length > 0
      ? traitDefinitions.map((d) => d.key)
      : Object.keys(SHORT_TRAIT_LABELS);

  const width = 460;
  const height = 360;
  const cx = width / 2;
  const cy = height / 2 + 4;
  const radius = 112;
  const count = keys.length || 8;
  const levels = [25, 50, 75, 100];

  const dataPoints = keys.map((key, idx) => {
    const angle = (Math.PI * 2 * idx) / count - Math.PI / 2;
    const val = Math.max(0, Math.min(100, Number(effectiveTraits?.[key] ?? 50)));
    const vr = (radius * val) / 100;
    const labelDist = radius + 26;
    const cos = Math.cos(angle);
    const anchor: "middle" | "start" | "end" =
      Math.abs(cos) < 0.2 ? "middle" : cos > 0 ? "start" : "end";

    return {
      key,
      val,
      label: SHORT_TRAIT_LABELS[key] || key,
      xEnd: cx + radius * Math.cos(angle),
      yEnd: cy + radius * Math.sin(angle),
      x: cx + vr * Math.cos(angle),
      y: cy + vr * Math.sin(angle),
      lx: cx + labelDist * Math.cos(angle),
      ly: cy + labelDist * Math.sin(angle),
      anchor,
    };
  });

  const polyPoints = dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full max-w-[460px] h-auto mx-auto text-white"
      role="img"
      aria-label="나의 8가지 성향 그래프"
    >
      {levels.map((lvl) => {
        const r = (radius * lvl) / 100;
        const pts = keys
          .map((_, i) => {
            const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
            return `${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`;
          })
          .join(" ");
        return (
          <g key={lvl}>
            <polygon
              points={pts}
              fill={lvl === 100 ? "rgba(251, 191, 36, 0.05)" : "none"}
              stroke="rgba(148, 163, 184, 0.24)"
              strokeWidth={lvl === 100 ? 1.3 : 1}
            />
            <text x={cx + 4} y={cy - r + 11} fill="#94a3b8" fontSize="10">
              {lvl}
            </text>
          </g>
        );
      })}

      {dataPoints.map((pt) => (
        <g key={pt.key}>
          <line
            x1={cx}
            y1={cy}
            x2={pt.xEnd.toFixed(1)}
            y2={pt.yEnd.toFixed(1)}
            stroke="rgba(148, 163, 184, 0.24)"
            strokeWidth="1"
          />
          <text
            x={pt.lx.toFixed(1)}
            y={(pt.ly - 2).toFixed(1)}
            fill="currentColor"
            fontSize="12"
            fontWeight="700"
            textAnchor={pt.anchor}
            dominantBaseline="central"
          >
            {pt.label}
          </text>
          <text
            x={pt.lx.toFixed(1)}
            y={(pt.ly + 13).toFixed(1)}
            fill="#fbbf24"
            fontSize="11"
            fontWeight="700"
            textAnchor={pt.anchor}
            dominantBaseline="central"
          >
            {Math.round(pt.val)}
          </text>
        </g>
      ))}

      <polygon
        points={polyPoints}
        fill="rgba(251, 191, 36, 0.24)"
        stroke="#fbbf24"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />

      {dataPoints.map((pt) => (
        <circle
          key={`dot-${pt.key}`}
          cx={pt.x.toFixed(1)}
          cy={pt.y.toFixed(1)}
          r="4.2"
          fill="#fde68a"
          stroke="#031C13"
          strokeWidth="1.5"
        />
      ))}
    </svg>
  );
}

export function TraitComparisonBars({
  effectiveTraits,
  rawTraits,
  traitDefinitions = [],
}: {
  effectiveTraits: Record<string, number>;
  rawTraits: Record<string, number>;
  traitDefinitions?: TraitDef[];
}) {
  const keys =
    traitDefinitions.length > 0
      ? traitDefinitions.map((d) => d.key)
      : Object.keys(SHORT_TRAIT_LABELS);

  const width = 460;
  const rowHeight = 36;
  const topPad = 26;
  const height = topPad + keys.length * rowHeight + 14;
  const labelWidth = 100;
  const barMaxWidth = 268;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full max-w-[460px] h-auto mx-auto text-white"
      role="img"
      aria-label="처음 고른 점수와 상황 반영 후 점수 비교"
    >
      <rect x={labelWidth} y={4} width={12} height={8} rx={2} fill="rgba(148,163,184,0.45)" />
      <text x={labelWidth + 18} y={12} fill="#94a3b8" fontSize="11">
        처음 고른 점수
      </text>
      <rect x={labelWidth + 112} y={4} width={12} height={8} rx={2} fill="#fbbf24" />
      <text x={labelWidth + 130} y={12} fill="#fde68a" fontSize="11">
        상황 반영 점수
      </text>

      {keys.map((key, idx) => {
        const y = topPad + idx * rowHeight;
        const eff = Math.max(0, Math.min(100, Math.round(Number(effectiveTraits?.[key] ?? 50))));
        const raw = Math.max(0, Math.min(100, Math.round(Number(rawTraits?.[key] ?? eff))));
        const delta = eff - raw;
        const deltaLabel = delta === 0 ? `${eff}` : `${eff} (${delta > 0 ? `+${delta}` : delta})`;

        return (
          <g key={key}>
            <text x={0} y={y + 15} fill="currentColor" fontSize="12" fontWeight="600">
              {SHORT_TRAIT_LABELS[key] || key}
            </text>
            <rect
              x={labelWidth}
              y={y + 5}
              width={barMaxWidth}
              height={16}
              rx={4}
              fill="rgba(148, 163, 184, 0.14)"
            />
            <rect
              x={labelWidth}
              y={y + 5}
              width={Number(((barMaxWidth * raw) / 100).toFixed(1))}
              height={6}
              rx={2}
              fill="rgba(148, 163, 184, 0.55)"
            />
            <rect
              x={labelWidth}
              y={y + 12}
              width={Number(((barMaxWidth * eff) / 100).toFixed(1))}
              height={9}
              rx={3}
              fill="#fbbf24"
            />
            <text
              x={labelWidth + barMaxWidth + 10}
              y={y + 16}
              fill="currentColor"
              fontSize="11.5"
              fontWeight="700"
            >
              {deltaLabel}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
