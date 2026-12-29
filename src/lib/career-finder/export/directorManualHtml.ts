/**
 * 원장님 나 설명서 HTML 내보내기 (순수 함수 · 외부 CDN 없음 · 모바일/인쇄 완벽 대응)
 * 1) 비밀판 (원장님 전용): 그림(SVG) 5개+, 표 5개+, 수식 3개+, 상세 상담형 설명, 강점 5개 카드
 * 2) 공개판 (직원 협업 카드): 민감정보·매출·방어기제·고민·이메일 완전 제거
 */
import {
  DirectorManualV2,
  StaffCollabCard,
  TRAIT_KOREAN_LABELS,
} from "@/lib/career-finder/engine/directorManualEngine";

function escapeHtml(raw: unknown): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildRadarSvg(traits: Record<string, number>): string {
  const keys = Object.keys(TRAIT_KOREAN_LABELS);
  const size = 340;
  const cx = size / 2;
  const cy = size / 2;
  const r = 104;

  const grid = [25, 50, 75, 100]
    .map((lvl) => {
      const rr = (r * lvl) / 100;
      const pts = keys
        .map((_, i) => {
          const ang = (Math.PI * 2 * i) / keys.length - Math.PI / 2;
          return `${(cx + rr * Math.cos(ang)).toFixed(1)},${(cy + rr * Math.sin(ang)).toFixed(1)}`;
        })
        .join(" ");
      return `<polygon points="${pts}" fill="none" stroke="#cbd5e1" stroke-width="1"/>`;
    })
    .join("");

  const dataPts = keys.map((k, i) => {
    const val = Math.max(0, Math.min(100, Number(traits[k] ?? 50)));
    const ang = (Math.PI * 2 * i) / keys.length - Math.PI / 2;
    const x = cx + ((r * val) / 100) * Math.cos(ang);
    const y = cy + ((r * val) / 100) * Math.sin(ang);
    const lx = cx + (r + 30) * Math.cos(ang);
    const ly = cy + (r + 30) * Math.sin(ang);
    const ex = cx + r * Math.cos(ang);
    const ey = cy + r * Math.sin(ang);
    return { k, val, x, y, lx, ly, ex, ey };
  });

  const axes = dataPts
    .map(
      (p) =>
        `<line x1="${cx}" y1="${cy}" x2="${p.ex.toFixed(1)}" y2="${p.ey.toFixed(1)}" stroke="#cbd5e1" stroke-width="1"/>` +
        `<text x="${p.lx.toFixed(1)}" y="${(p.ly - 4).toFixed(1)}" font-size="11" font-weight="700" fill="#0f172a" text-anchor="middle">${escapeHtml(TRAIT_KOREAN_LABELS[p.k])}</text>` +
        `<text x="${p.lx.toFixed(1)}" y="${(p.ly + 10).toFixed(1)}" font-size="10" font-weight="700" fill="#047857" text-anchor="middle">${Math.round(p.val)}</text>`
    )
    .join("");

  const poly = dataPts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  return `<svg viewBox="0 0 ${size} ${size}" style="width:100%;max-width:360px;height:auto;display:block;margin:0 auto" role="img" aria-label="8가지 성향 그래프">${grid}${axes}<polygon points="${poly}" fill="rgba(16,185,129,0.22)" stroke="#059669" stroke-width="2.5"/></svg>`;
}

function buildHollandSvg(
  scores: DirectorManualV2["sevenLenses"]["holland"]["scores"]
): string {
  const size = 300;
  const cx = size / 2;
  const cy = size / 2;
  const r = 90;

  const grid = [50, 100]
    .map((lvl) => {
      const rr = (r * lvl) / 100;
      const pts = scores
        .map((_, i) => {
          const ang = (Math.PI * 2 * i) / 6 - Math.PI / 2;
          return `${(cx + rr * Math.cos(ang)).toFixed(1)},${(cy + rr * Math.sin(ang)).toFixed(1)}`;
        })
        .join(" ");
      return `<polygon points="${pts}" fill="none" stroke="#cbd5e1" stroke-width="1"/>`;
    })
    .join("");

  const ptsData = scores.map((s, i) => {
    const ang = (Math.PI * 2 * i) / 6 - Math.PI / 2;
    const x = cx + ((r * Math.max(0, Math.min(100, s.score))) / 100) * Math.cos(ang);
    const y = cy + ((r * Math.max(0, Math.min(100, s.score))) / 100) * Math.sin(ang);
    const lx = cx + (r + 28) * Math.cos(ang);
    const ly = cy + (r + 28) * Math.sin(ang);
    return { ...s, x, y, lx, ly };
  });

  const labels = ptsData
    .map(
      (p) =>
        `<text x="${p.lx.toFixed(1)}" y="${p.ly.toFixed(1)}" font-size="11" font-weight="700" fill="#1e293b" text-anchor="middle">${escapeHtml(p.key)} ${Math.round(p.score)}</text>`
    )
    .join("");
  const poly = ptsData.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  return `<svg viewBox="0 0 ${size} ${size}" style="width:100%;max-width:300px;height:auto;display:block;margin:0 auto" role="img" aria-label="홀랜드 육각형">${grid}${labels}<polygon points="${poly}" fill="rgba(217,119,6,0.22)" stroke="#d97706" stroke-width="2.5"/></svg>`;
}

function buildDefenseBarsSvg(dm: DirectorManualV2["sevenLenses"]["defenseMechanisms"]): string {
  const rows = [
    { label: "성숙한 대처", val: dm.maturityAvg, color: "#059669" },
    { label: "긴장·과잉 통제", val: dm.neuroticAvg, color: "#d97706" },
    { label: "회피·충동 반응", val: dm.immatureAvg, color: "#e11d48" },
  ];
  const body = rows
    .map(
      (r, i) =>
        `<text x="0" y="${26 + i * 38}" font-size="12" font-weight="700" fill="#0f172a">${escapeHtml(r.label)}</text>` +
        `<rect x="115" y="${12 + i * 38}" width="240" height="20" rx="10" fill="#e2e8f0"/>` +
        `<rect x="115" y="${12 + i * 38}" width="${Math.round((240 * Math.max(0, Math.min(100, r.val))) / 100)}" height="20" rx="10" fill="${r.color}"/>` +
        `<text x="366" y="${26 + i * 38}" font-size="12" font-weight="800" fill="${r.color}">${r.val}점</text>`
    )
    .join("");
  return `<svg viewBox="0 0 420 128" style="width:100%;max-width:440px;height:auto;display:block" role="img" aria-label="방어 습관 3묶음 평균">${body}</svg>`;
}

function buildConvergenceSvg(conclusions: DirectorManualV2["convergence"]["conclusions"]): string {
  const h = 16 + conclusions.length * 40;
  const body = conclusions
    .map((c, i) => {
      const pct = Math.round((c.agreeingTools / 7) * 100);
      return (
        `<text x="0" y="${22 + i * 40}" font-size="11" font-weight="700" fill="#0f172a">${escapeHtml(c.title.slice(0, 22))}</text>` +
        `<rect x="180" y="${9 + i * 40}" width="180" height="18" rx="9" fill="#e2e8f0"/>` +
        `<rect x="180" y="${9 + i * 40}" width="${Math.round((180 * pct) / 100)}" height="18" rx="9" fill="#0284c7"/>` +
        `<text x="368" y="${22 + i * 40}" font-size="11" font-weight="800" fill="#0369a1">${c.agreeingTools}/7</text>`
      );
    })
    .join("");
  return `<svg viewBox="0 0 410 ${h}" style="width:100%;max-width:430px;height:auto;display:block" role="img" aria-label="7개 도구 수렴도">${body}</svg>`;
}

function buildTrajectorySvg(fp: DirectorManualV2["futureProjection"]): string {
  const yOf = (v: number) => 170 - (Math.max(0, Math.min(100, v)) * 140) / 100;
  const b3 = fp.year3.branches;
  const b5 = fp.year5.branches;
  return `<svg viewBox="0 0 440 200" style="width:100%;max-width:460px;height:auto;display:block" role="img" aria-label="3년 5년 기대값 경로">
    <line x1="50" y1="30" x2="50" y2="175" stroke="#cbd5e1" stroke-width="1"/>
    <line x1="50" y1="175" x2="410" y2="175" stroke="#cbd5e1" stroke-width="1"/>
    <polyline points="60,${yOf(55)} 225,${yOf(b3[0].value)} 390,${yOf(b5[0].value)}" fill="none" stroke="#059669" stroke-width="3"/>
    <polyline points="60,${yOf(55)} 225,${yOf(b3[1].value)} 390,${yOf(b5[1].value)}" fill="none" stroke="#64748b" stroke-width="2" stroke-dasharray="5,4"/>
    <polyline points="60,${yOf(55)} 225,${yOf(b3[2].value)} 390,${yOf(b5[2].value)}" fill="none" stroke="#e11d48" stroke-width="2.5"/>
    <polyline points="60,${yOf(55)} 225,${yOf(fp.year3.expectedValue)} 390,${yOf(fp.year5.expectedValue)}" fill="none" stroke="#d97706" stroke-width="3"/>
    <text x="60" y="192" font-size="11" font-weight="700" fill="#334155" text-anchor="middle">지금</text>
    <text x="225" y="192" font-size="11" font-weight="700" fill="#334155" text-anchor="middle">3년 뒤 (기대 ${fp.year3.expectedValue})</text>
    <text x="390" y="192" font-size="11" font-weight="700" fill="#334155" text-anchor="middle">5년 뒤 (기대 ${fp.year5.expectedValue})</text>
    <text x="394" y="${yOf(b5[0].value) + 4}" font-size="10" font-weight="700" fill="#059669">좋음</text>
    <text x="394" y="${yOf(fp.year5.expectedValue) + 4}" font-size="10" font-weight="700" fill="#d97706">기대</text>
    <text x="394" y="${yOf(b5[2].value) + 4}" font-size="10" font-weight="700" fill="#e11d48">주의</text>
  </svg>`;
}

export function renderPrivateDirectorManualHtml(params: {
  report: any;
  manual: DirectorManualV2;
  directorName?: string;
  clinicName?: string;
}): string {
  const { report, manual } = params;
  const directorName = params.directorName || "원장님";
  const clinicName = params.clinicName || "우리 한의원";
  const effTraits = report?.profilingSummary?.effectiveTraits || {};
  const verdict = report?.chairVerdict || {};
  const archetype =
    verdict?.clinicStrategy?.directorArchetype ||
    verdict?.personalitySummary?.archetypeTitle ||
    "맞춤 경영 원장형";
  const dateStr = new Date(manual.generatedAt || Date.now()).toLocaleDateString("ko-KR");

  const gapRows = manual.realityMirror.gaps
    .map(
      (g) => `<tr>
        <td><strong>${escapeHtml(g.area)}</strong></td>
        <td>${escapeHtml(g.statedBelief)}</td>
        <td>${escapeHtml(g.observedReality)}</td>
        <td><span class="badge ${g.gapSeverity === "높음" ? "bad" : g.gapSeverity === "주의" ? "warn" : "ok"}">${escapeHtml(g.gapSeverity)}</span></td>
      </tr>`
    )
    .join("");

  const impRows = manual.improvement20.items
    .map((item, idx) => {
      const isTop3 = manual.improvement20.weeklyTop3Ids.includes(item.id);
      return `<tr class="${isTop3 ? "top3" : ""}">
        <td>${idx + 1}${isTop3 ? " ★" : ""}</td>
        <td><strong>${escapeHtml(item.title)}</strong><br/><span class="muted">${escapeHtml(item.clinicScene)}</span></td>
        <td>${escapeHtml(item.category)}</td>
        <td><span class="badge ok">${escapeHtml(item.fixType)}</span></td>
        <td>${escapeHtml(item.fixMethod)}<br/><span class="small">오늘 첫 걸음: ${escapeHtml(item.todayFirstStep)}</span></td>
      </tr>`;
    })
    .join("");

  const strengthCards = manual.strengthShadows
    .map(
      (s) => `<div class="card">
        <h4>${escapeHtml(s.title)}</h4>
        <p><strong>근거:</strong> ${escapeHtml(s.evidence)}</p>
        <p><strong>가장 비싸게 쓰이는 자리:</strong> ${escapeHtml(s.highestValueSeat)}</p>
        <p><strong>지나칠 때 그림자:</strong> ${escapeHtml(s.overuseShadow)}</p>
        <p class="small"><em>질문: ${escapeHtml(s.reflectionQuestion)}</em></p>
      </div>`
    )
    .join("");

  const top3TrapsHtml = manual.crisisBrakes.top3CrisisTraps
    .map(
      (t) => `<div class="card warn-border">
        <h4>${escapeHtml(t.automaticHabit)}</h4>
        <p><strong>언제 나오나:</strong> ${escapeHtml(t.trigger)}</p>
        <p><strong>방치 시 손실:</strong> ${escapeHtml(t.costToClinic)}</p>
        <p><strong>잠금장치:</strong> ${escapeHtml(t.lockMechanism)}</p>
        <p><strong>맡길 곳:</strong> ${escapeHtml(t.delegateTo)}</p>
      </div>`
    )
    .join("");

  const diffSection = manual.editionDiff
    ? `<section>
        <h2>7. 지난 ${manual.editionDiff.previousEditionNumber}판 대비 성장 비교표</h2>
        <p>${escapeHtml(manual.editionDiff.growthHighlights.join(" "))}</p>
        <table>
          <thead><tr><th>성향</th><th>${manual.editionDiff.previousEditionNumber}판</th><th>${manual.editionNumber}판</th><th>변화</th></tr></thead>
          <tbody>
            ${manual.editionDiff.traitDeltas
              .map(
                (d) =>
                  `<tr><td>${escapeHtml(d.label)}</td><td>${d.before}점</td><td>${d.after}점</td><td>${d.delta > 0 ? `+${d.delta}` : d.delta}</td></tr>`
              )
              .join("")}
          </tbody>
        </table>
      </section>`
    : "";

  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${escapeHtml(directorName)}님 나 설명서 ${manual.editionNumber}판 (비밀판)</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;padding:24px 16px;background:#f7f4ee;color:#0f172a;font-family:-apple-system,BlinkMacSystemFont,"Malgun Gothic","Apple SD Gothic Neo",sans-serif;line-height:1.68}
  .wrap{max-width:920px;margin:0 auto;display:flex;flex-direction:column;gap:22px}
  .hero{background:linear-gradient(135deg,#06291d,#0b3f2d);color:#fff;padding:28px;border-radius:24px}
  .hero h1{margin:8px 0 10px;font-size:26px;line-height:1.3}
  .pill{display:inline-block;padding:4px 11px;border-radius:999px;background:rgba(251,191,36,0.22);color:#fde68a;font-size:12px;font-weight:800}
  section{background:#fff;border:1px solid #e2e8f0;border-radius:20px;padding:22px}
  h2{margin:0 0 12px;font-size:19px;color:#064e3b;border-bottom:2px solid #ecfdf5;padding-bottom:8px}
  h4{margin:0 0 6px;font-size:14px;color:#0f172a}
  p{margin:6px 0;font-size:13.5px}
  .grid2{display:grid;grid-template-columns:1fr 1fr;gap:14px}
  .card{background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:14px;margin-bottom:10px}
  .warn-border{border-left:4px solid #d97706}
  .formula{background:#ecfdf5;border:1px solid #a7f3d0;padding:10px 14px;border-radius:10px;font-family:ui-monospace,monospace;font-size:12.5px;color:#065f46;margin:8px 0}
  table{width:100%;border-collapse:collapse;font-size:12.5px;margin-top:8px}
  th,td{border:1px solid #e2e8f0;padding:8px 10px;text-align:left;vertical-align:top}
  th{background:#f1f5f9;color:#334155;font-weight:800}
  tr.top3 td{background:#fffbeb}
  .badge{display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:800}
  .badge.ok{background:#d1fae5;color:#065f46}
  .badge.warn{background:#fef3c7;color:#92400e}
  .badge.bad{background:#ffe4e6;color:#9f1239}
  .muted{color:#64748b;font-size:12px}
  .small{color:#047857;font-size:12px}
  .strength-card{background:linear-gradient(135deg,#06291d,#14532d);color:#fff;border-radius:20px;padding:22px;text-align:center}
  .chip{display:inline-block;padding:6px 12px;margin:4px;border-radius:999px;background:rgba(255,255,255,0.14);border:1px solid rgba(253,230,138,0.45);font-size:12.5px;font-weight:800}
  @media(max-width:680px){.grid2{grid-template-columns:1fr}.hero h1{font-size:21px}section{padding:16px}table{display:block;overflow-x:auto}}
  @media print{body{background:#fff;padding:0}section,.hero,.strength-card{break-inside:avoid}}
</style>
</head>
<body>
<div class="wrap">
  <header class="hero">
    <span class="pill">🔒 비밀판 · ${escapeHtml(clinicName)} · ${manual.editionNumber}판 · ${escapeHtml(dateStr)}</span>
    <h1>${escapeHtml(directorName)}님의 경영 · 자기 설명서 (${manual.editionNumber}판)</h1>
    <p style="font-size:15px;color:#ecfdf5">당신의 중심 유형: <strong>${escapeHtml(archetype)}</strong></p>
    <p style="color:#d1fae5;font-size:13px">${escapeHtml(manual.disclaimer)}</p>
    <p style="color:#fde68a;font-size:12.5px;margin-top:8px">사용된 실제 재료: ${escapeHtml(manual.materialsUsed.join(" · "))}</p>
  </header>

  <section>
    <h2>1. 내 생각 vs 실제 한의원 숫자 대조 거울 (피터 드러커 · 레이 달리오)</h2>
    <p><strong>한 줄 진단:</strong> ${escapeHtml(manual.realityMirror.summaryLine)}</p>
    <table>
      <thead><tr><th>점검 영역</th><th>설문에서 생각한 나</th><th>실제 기록·행동</th><th>상태</th></tr></thead>
      <tbody>${gapRows}</tbody>
    </table>
    <div class="grid2" style="margin-top:16px">
      <div>${buildRadarSvg(effTraits)}</div>
      <div>
        <h4>7개 도구 수렴도 (C = 같은 결론 수 ÷ 7)</h4>
        ${buildConvergenceSvg(manual.convergence.conclusions)}
        ${manual.convergence.conclusions.map((c) => `<div class="formula">${escapeHtml(c.ratioFormula)} — ${escapeHtml(c.title)}</div>`).join("")}
      </div>
    </div>
  </section>

  <section>
    <h2>2. 일곱 가지 도구로 살펴본 당신 (AI 추정 · 정식 검사 아님)</h2>
    <div class="grid2">
      <div>
        <h4>홀랜드 직업흥미 육각형 (${escapeHtml(manual.sevenLenses.holland.code3)})</h4>
        ${buildHollandSvg(manual.sevenLenses.holland.scores)}
      </div>
      <div>
        <h4>위기 방어 습관 3묶음 평균</h4>
        ${buildDefenseBarsSvg(manual.sevenLenses.defenseMechanisms)}
        <p class="muted">출처: ${escapeHtml(manual.sevenLenses.defenseMechanisms.source)}</p>
      </div>
    </div>
    <table>
      <thead><tr><th>도구</th><th>핵심 결과</th><th>출처 표기</th></tr></thead>
      <tbody>
        <tr><td>갤럽 강점 34 (상위 5)</td><td>${escapeHtml(manual.sevenLenses.gallup.top5.map((g) => `${g.rank}위 ${g.name}`).join(", "))}</td><td>${escapeHtml(manual.sevenLenses.gallup.source)}</td></tr>
        <tr><td>MBTI</td><td><strong>${escapeHtml(manual.sevenLenses.mbti.code)}</strong> — ${escapeHtml(manual.sevenLenses.mbti.functionStack.join(" → "))}</td><td>${escapeHtml(manual.sevenLenses.mbti.source)}</td></tr>
        <tr><td>성격 5요인 (범위)</td><td>${escapeHtml(manual.sevenLenses.bigFive.ranges.map((r) => `${r.name} ${r.min}~${r.max}`).join(" / "))}</td><td>${escapeHtml(manual.sevenLenses.bigFive.source)}</td></tr>
        <tr><td>다중지능 8가지</td><td>${escapeHtml(manual.sevenLenses.multipleIntelligences.items.slice(0, 4).map((m) => `${m.name} ${m.score}`).join(" · "))}</td><td>${escapeHtml(manual.sevenLenses.multipleIntelligences.source)}</td></tr>
        <tr><td>MMPI</td><td>${escapeHtml(manual.sevenLenses.mmpi.workStyleNotes.join(" "))}</td><td>${escapeHtml(manual.sevenLenses.mmpi.source)}</td></tr>
      </tbody>
    </table>
    <p class="muted">${escapeHtml(manual.sevenLenses.mmpi.professionalNotice)}</p>
  </section>

  <section>
    <h2>3. 위기 때 조심할 브레이크 & 돈·가격 마음 습관 (찰리 멍거)</h2>
    ${top3TrapsHtml}
    <div class="card">
      <h4>돈·가격 마음 습관: ${escapeHtml(manual.crisisBrakes.moneyPsychology.archetype)}</h4>
      <p><strong>가격 습관:</strong> ${escapeHtml(manual.crisisBrakes.moneyPsychology.pricingHabit)}</p>
      <p><strong>지출 습관:</strong> ${escapeHtml(manual.crisisBrakes.moneyPsychology.spendingHabit)}</p>
      <p><strong>이익 누수 주의:</strong> ${escapeHtml(manual.crisisBrakes.moneyPsychology.profitLeakWarning)}</p>
      <div class="formula">${escapeHtml(manual.crisisBrakes.moneyPsychology.concreteRule)}</div>
    </div>
  </section>

  <section>
    <h2>4. 나의 강점 5개와 지나칠 때의 그림자</h2>
    ${strengthCards}
  </section>

  <section>
    <h2>5. 고칠 것 20개 한눈에 보기 (★ 이번 주 먼저 고칠 Top 3)</h2>
    <p>${escapeHtml(manual.improvement20.weeklyTop3Reason)}</p>
    <table>
      <thead><tr><th>#</th><th>항목 · 보이는 장면</th><th>영역</th><th>방식</th><th>고치는 법 & 오늘 첫 걸음</th></tr></thead>
      <tbody>${impRows}</tbody>
    </table>
  </section>

  <section>
    <h2>6. 3년·5년 3갈래 미래 지도 (기대값 E = Σ 확률 × 가치)</h2>
    ${buildTrajectorySvg(manual.futureProjection)}
    <div class="formula">3년 뒤: ${escapeHtml(manual.futureProjection.year3.formulaText)}</div>
    <div class="formula">5년 뒤: ${escapeHtml(manual.futureProjection.year5.formulaText)}</div>
    <table>
      <thead><tr><th>갈래</th><th>3년 확률 / 가치</th><th>5년 확률 / 가치</th><th>한의원 모습(3년)</th></tr></thead>
      <tbody>
        ${[0, 1, 2]
          .map(
            (i) => `<tr>
              <td><strong>${escapeHtml(manual.futureProjection.year3.branches[i].label)}</strong></td>
              <td>${manual.futureProjection.year3.branches[i].probability}% / ${manual.futureProjection.year3.branches[i].value}점</td>
              <td>${manual.futureProjection.year5.branches[i].probability}% / ${manual.futureProjection.year5.branches[i].value}점</td>
              <td>${escapeHtml(manual.futureProjection.year3.branches[i].clinicPicture)}</td>
            </tr>`
          )
          .join("")}
      </tbody>
    </table>
    <h4 style="margin-top:14px">지금 어느 갈래로 가는지 알려 주는 신호 3개</h4>
    <ul>${manual.futureProjection.trajectorySignals.map((s) => `<li><strong>${escapeHtml(s.signal)}</strong> — 좋은 방향: ${escapeHtml(s.goodDirection)} / 주의 신호: ${escapeHtml(s.dangerDirection)} (${escapeHtml(s.currentStatus)})</li>`).join("")}</ul>
    <h4>원장님이 직접 정할 것 5개</h4>
    <ol>${manual.futureProjection.decisionsForDirector.map((d) => `<li>${escapeHtml(d)}</li>`).join("")}</ol>
    <h4>이 분석이 틀릴 수 있는 경우</h4>
    <ul>${manual.futureProjection.whenAnalysisMayBeWrong.map((w) => `<li>${escapeHtml(w)}</li>`).join("")}</ul>
  </section>

  ${diffSection}

  <div class="strength-card">
    <p class="pill">나의 강점 다섯 개 카드</p>
    <h3 style="margin:10px 0 12px">${escapeHtml(directorName)}님의 핵심 힘</h3>
    <div>${manual.staffCollabCard.top5StrengthBadges.map((b) => `<span class="chip">${escapeHtml(b)}</span>`).join("")}</div>
  </div>
</div>
</body>
</html>`;
}

/**
 * 직원 공유용 공개판 1장 카드 (민감정보·방어기제·매출·환자 수·이메일 완전 제거!)
 */
export function renderStaffCollabCardHtml(params: {
  staffCard: StaffCollabCard;
  clinicName?: string;
  editionNumber?: number;
}): string {
  const { staffCard } = params;
  const clinicName = params.clinicName || "우리 한의원";
  const editionNumber = params.editionNumber || 1;

  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${escapeHtml(clinicName)} — ${escapeHtml(staffCard.directorDisplayTitle)}</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;padding:24px 16px;background:#f4f7f5;color:#0f172a;font-family:-apple-system,BlinkMacSystemFont,"Malgun Gothic","Apple SD Gothic Neo",sans-serif;line-height:1.65}
  .sheet{max-width:720px;margin:0 auto;background:#fff;border:1px solid #d1fae5;border-radius:24px;overflow:hidden;box-shadow:0 12px 32px rgba(6,41,29,0.08)}
  .top{background:linear-gradient(135deg,#06291d,#0f5132);color:#fff;padding:26px}
  .badge{display:inline-block;background:rgba(253,230,138,0.22);color:#fde68a;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:800}
  .top h1{margin:8px 0 4px;font-size:22px}
  .body{padding:24px;display:flex;flex-direction:column;gap:18px}
  .box{background:#f8fafc;border:1px solid #e2e8f0;border-radius:16px;padding:16px}
  .box.good{background:#ecfdf5;border-color:#a7f3d0}
  .box.avoid{background:#fff1f2;border-color:#fecdd3}
  h3{margin:0 0 8px;font-size:14px;color:#064e3b}
  .box.avoid h3{color:#9f1239}
  ul{margin:0;padding-left:18px;font-size:13px}
  li{margin:4px 0}
  table{width:100%;border-collapse:collapse;font-size:12.5px}
  th,td{border:1px solid #e2e8f0;padding:8px 10px;text-align:left}
  th{background:#f1f5f9;font-weight:800}
  .chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
  .chip{padding:5px 11px;border-radius:999px;background:#fef3c7;color:#92400e;font-size:12px;font-weight:800}
  @media print{body{background:#fff;padding:0}.sheet{box-shadow:none}}
</style>
</head>
<body>
<div class="sheet">
  <div class="top">
    <span class="badge">직원 공유용 공개판 · ${editionNumber}판</span>
    <h1>${escapeHtml(clinicName)} · ${escapeHtml(staffCard.directorDisplayTitle)}</h1>
    <p style="margin:4px 0 0;font-size:12.5px;color:#d1fae5">서로 오해 없이 편하고 기분 좋게 호흡을 맞추기 위한 1장 약속 카드입니다.</p>
  </div>
  <div class="body">
    <div class="box">
      <h3>우리 원장님은 이런 방식으로 일하실 때 편안해요</h3>
      <ul>${staffCard.styleSummary3Lines.map((l) => `<li>${escapeHtml(l)}</li>`).join("")}</ul>
      <div class="chips">${staffCard.top5StrengthBadges.map((b) => `<span class="chip">${escapeHtml(b)}</span>`).join("")}</div>
    </div>
    <div class="box good">
      <h3>이렇게 보고·소통해 주시면 가장 좋아요</h3>
      <ul>${staffCard.bestReportingTop3.map((l) => `<li>${escapeHtml(l)}</li>`).join("")}</ul>
    </div>
    <div class="box avoid">
      <h3>이런 방식은 조금 힘들어하세요 (함께 피해 주세요)</h3>
      <ul>${staffCard.avoidCommTop3.map((l) => `<li>${escapeHtml(l)}</li>`).join("")}</ul>
    </div>
    <div class="box">
      <h3>역할 나누기 기준표</h3>
      <table>
        <thead><tr><th>영역</th><th>원장님 집중</th><th>직원 주도</th></tr></thead>
        <tbody>${staffCard.roleBoundary.map((r) => `<tr><td><strong>${escapeHtml(r.area)}</strong></td><td>${escapeHtml(r.directorFocus)}</td><td>${escapeHtml(r.staffLead)}</td></tr>`).join("")}</tbody>
      </table>
    </div>
    <div class="box" style="background:#fffbeb;border-color:#fde68a">
      <h3>원장님이 가장 고마워하는 순간</h3>
      <p style="margin:0;font-size:13px">${escapeHtml(staffCard.favoriteAppreciationStyle)}</p>
    </div>
  </div>
</div>
</body>
</html>`;
}
