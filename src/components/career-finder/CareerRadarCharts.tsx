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

export function HollandHexagonChart({
  scores,
}: {
  scores: Array<{ key: string; label: string; score: number }>;
}) {
  const safeScores =
    Array.isArray(scores) && scores.length === 6
      ? scores
      : [
          { key: "R", label: "현실(R)", score: 50 },
          { key: "I", label: "탐구(I)", score: 50 },
          { key: "A", label: "예술(A)", score: 50 },
          { key: "S", label: "사회(S)", score: 50 },
          { key: "E", label: "진취(E)", score: 50 },
          { key: "C", label: "관습(C)", score: 50 },
        ];

  const width = 380;
  const height = 310;
  const cx = width / 2;
  const cy = height / 2 + 4;
  const radius = 98;
  const levels = [25, 50, 75, 100];

  const pts = safeScores.map((item, idx) => {
    const angle = (Math.PI * 2 * idx) / 6 - Math.PI / 2;
    const val = Math.max(0, Math.min(100, Number(item.score ?? 50)));
    const r = (radius * val) / 100;
    const lr = radius + 28;
    const cos = Math.cos(angle);
    const anchor: "middle" | "start" | "end" =
      Math.abs(cos) < 0.2 ? "middle" : cos > 0 ? "start" : "end";
    return {
      ...item,
      val: Math.round(val),
      xEnd: cx + radius * Math.cos(angle),
      yEnd: cy + radius * Math.sin(angle),
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
      lx: cx + lr * Math.cos(angle),
      ly: cy + lr * Math.sin(angle),
      anchor,
    };
  });

  const poly = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full max-w-[380px] h-auto mx-auto text-white"
      role="img"
      aria-label="흥미 유형 6각형 그래프"
    >
      {levels.map((lvl) => {
        const r = (radius * lvl) / 100;
        const gPts = safeScores
          .map((_, idx) => {
            const angle = (Math.PI * 2 * idx) / 6 - Math.PI / 2;
            return `${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`;
          })
          .join(" ");
        return (
          <polygon
            key={lvl}
            points={gPts}
            fill={lvl === 100 ? "rgba(52, 211, 153, 0.05)" : "none"}
            stroke="rgba(148, 163, 184, 0.22)"
            strokeWidth={lvl === 100 ? 1.3 : 1}
          />
        );
      })}
      {pts.map((p) => (
        <g key={p.key}>
          <line
            x1={cx}
            y1={cy}
            x2={p.xEnd.toFixed(1)}
            y2={p.yEnd.toFixed(1)}
            stroke="rgba(148, 163, 184, 0.2)"
            strokeWidth="1"
          />
          <text
            x={p.lx.toFixed(1)}
            y={(p.ly - 4).toFixed(1)}
            fill="currentColor"
            fontSize="11.5"
            fontWeight="700"
            textAnchor={p.anchor}
            dominantBaseline="central"
          >
            {p.label}
          </text>
          <text
            x={p.lx.toFixed(1)}
            y={(p.ly + 11).toFixed(1)}
            fill="#6ee7b7"
            fontSize="11"
            fontWeight="700"
            textAnchor={p.anchor}
            dominantBaseline="central"
          >
            {p.val}점
          </text>
        </g>
      ))}
      <polygon
        points={poly}
        fill="rgba(52, 211, 153, 0.22)"
        stroke="#34d399"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {pts.map((p) => (
        <circle
          key={`hd-${p.key}`}
          cx={p.x.toFixed(1)}
          cy={p.y.toFixed(1)}
          r="4"
          fill="#a7f3d0"
          stroke="#031C13"
          strokeWidth="1.5"
        />
      ))}
    </svg>
  );
}

export function DefenseTierBars({
  maturityAvg,
  neuroticAvg,
  immatureAvg,
}: {
  maturityAvg: number;
  neuroticAvg: number;
  immatureAvg: number;
}) {
  const rows = [
    {
      label: "성숙한 대처",
      hint: "유머 · 계획 · 도움 요청",
      val: Math.max(0, Math.min(100, Math.round(maturityAvg || 0))),
      color: "#34d399",
      textColor: "#6ee7b7",
    },
    {
      label: "주의 대처",
      hint: "합리화 · 속으로 참기",
      val: Math.max(0, Math.min(100, Math.round(neuroticAvg || 0))),
      color: "#fbbf24",
      textColor: "#fde68a",
    },
    {
      label: "위험 대처",
      hint: "회피 · 미루기 · 폭발",
      val: Math.max(0, Math.min(100, Math.round(immatureAvg || 0))),
      color: "#fb7185",
      textColor: "#fda4af",
    },
  ];

  const width = 420;
  const rowH = 54;
  const height = rows.length * rowH + 16;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full max-w-[420px] h-auto mx-auto text-white"
      role="img"
      aria-label="위기 때 대처 습관 3단계 평균 그래프"
    >
      {rows.map((r, i) => {
        const y = 12 + i * rowH;
        const barW = Math.max(4, (240 * r.val) / 100);
        return (
          <g key={r.label}>
            <text x={4} y={y + 14} fill="currentColor" fontSize="12.5" fontWeight="800">
              {r.label}
            </text>
            <text x={4} y={y + 30} fill="#94a3b8" fontSize="10.5">
              {r.hint}
            </text>
            <rect
              x={124}
              y={y + 10}
              width={240}
              height={16}
              rx={8}
              fill="rgba(148, 163, 184, 0.16)"
            />
            <rect x={124} y={y + 10} width={barW} height={16} rx={8} fill={r.color} />
            <text x={374} y={y + 23} fill={r.textColor} fontSize="12.5" fontWeight="800">
              {r.val}점
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function FutureTrajectoryChart({
  year3,
  year5,
}: {
  year3: {
    expectedValue: number;
    branches: Array<{ label: string; probability: number; value: number }>;
  };
  year5: {
    expectedValue: number;
    branches: Array<{ label: string; probability: number; value: number }>;
  };
}) {
  const width = 460;
  const height = 220;
  const x0 = 56;
  const x3 = 235;
  const x5 = 408;
  const yTop = 28;
  const yBot = 178;
  const mapY = (v: number) => {
    const clamped = Math.max(0, Math.min(100, Number(v ?? 50)));
    return yBot - ((yBot - yTop) * clamped) / 100;
  };

  const b3Good = year3.branches.find((b) => b.label === "좋은 경우") || year3.branches[0];
  const b3Flat = year3.branches.find((b) => b.label === "그대로 가는 경우") || year3.branches[1];
  const b3Bad = year3.branches.find((b) => b.label === "나쁜 경우") || year3.branches[2];
  const b5Good = year5.branches.find((b) => b.label === "좋은 경우") || year5.branches[0];
  const b5Flat = year5.branches.find((b) => b.label === "그대로 가는 경우") || year5.branches[1];
  const b5Bad = year5.branches.find((b) => b.label === "나쁜 경우") || year5.branches[2];

  const yStart = mapY(50);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full max-w-[460px] h-auto mx-auto text-white"
      role="img"
      aria-label="3년 뒤와 5년 뒤 세 갈래 미래 기대값 그래프"
    >
      {[20, 50, 80, 100].map((tick) => {
        const y = mapY(tick);
        return (
          <g key={tick}>
            <line
              x1={x0}
              y1={y}
              x2={x5}
              y2={y}
              stroke="rgba(148,163,184,0.16)"
              strokeDasharray="3 4"
            />
            <text x={x0 - 8} y={y + 4} fill="#94a3b8" fontSize="10" textAnchor="end">
              {tick}
            </text>
          </g>
        );
      })}

      {/* 3갈래 경로선 */}
      {b3Good && b5Good && (
        <polyline
          fill="none"
          stroke="#34d399"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={`${x0},${yStart} ${x3},${mapY(b3Good.value)} ${x5},${mapY(b5Good.value)}`}
        />
      )}
      {b3Flat && b5Flat && (
        <polyline
          fill="none"
          stroke="#fbbf24"
          strokeWidth="2.4"
          strokeDasharray="6 4"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={`${x0},${yStart} ${x3},${mapY(b3Flat.value)} ${x5},${mapY(b5Flat.value)}`}
        />
      )}
      {b3Bad && b5Bad && (
        <polyline
          fill="none"
          stroke="#fb7185"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={`${x0},${yStart} ${x3},${mapY(b3Bad.value)} ${x5},${mapY(b5Bad.value)}`}
        />
      )}

      {/* 기대값 E 기준 점 */}
      <circle cx={x0} cy={yStart} r="5" fill="#e2e8f0" stroke="#031C13" strokeWidth="1.5" />
      <circle cx={x3} cy={mapY(year3.expectedValue)} r="6" fill="#fbbf24" stroke="#031C13" strokeWidth="2" />
      <circle cx={x5} cy={mapY(year5.expectedValue)} r="6" fill="#fbbf24" stroke="#031C13" strokeWidth="2" />

      <text x={x3} y={mapY(year3.expectedValue) - 11} fill="#fde68a" fontSize="11" fontWeight="800" textAnchor="middle">
        기대값 {year3.expectedValue}
      </text>
      <text x={x5} y={mapY(year5.expectedValue) - 11} fill="#fde68a" fontSize="11" fontWeight="800" textAnchor="middle">
        기대값 {year5.expectedValue}
      </text>

      {b5Good && (
        <text x={x5 + 6} y={mapY(b5Good.value) + 4} fill="#6ee7b7" fontSize="10" fontWeight="700">
          좋은
        </text>
      )}
      {b5Flat && (
        <text x={x5 + 6} y={mapY(b5Flat.value) + 4} fill="#fde68a" fontSize="10" fontWeight="700">
          유지
        </text>
      )}
      {b5Bad && (
        <text x={x5 + 6} y={mapY(b5Bad.value) + 4} fill="#fda4af" fontSize="10" fontWeight="700">
          나쁜
        </text>
      )}

      {/* X축 */}
      <text x={x0} y={204} fill="#cbd5e1" fontSize="11.5" fontWeight="700" textAnchor="middle">
        지금
      </text>
      <text x={x3} y={204} fill="#cbd5e1" fontSize="11.5" fontWeight="700" textAnchor="middle">
        3년 뒤
      </text>
      <text x={x5} y={204} fill="#cbd5e1" fontSize="11.5" fontWeight="700" textAnchor="middle">
        5년 뒤
      </text>
    </svg>
  );
}

