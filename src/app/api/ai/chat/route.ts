import { NextRequest } from "next/server";
import { model } from "@/lib/gemini";
import { getNormalizedDonguibogamTotal } from "@/lib/aiFallback";
import { redactPiiForLlm, requireClinicAuth } from "@/lib/serverSecurity";

// 간단한 인메모리 Rate Limiter (무한 루프 방지용)
const rateLimitMap = new Map<string, { count: number; timestamp: number }>();
const RATE_LIMIT_WINDOW = 60 * 1000;
const MAX_REQUESTS_PER_MINUTE = 5;

function calcMonthTotal(m: any): number {
  if (!m) return 0;
  if (m.donguibogamData) return getNormalizedDonguibogamTotal(m.donguibogamData);
  return (
    m.okchartData?.totalRevenue ||
    m.hanisarangData?.totalRevenue ||
    m.generatedRevenue?.total ||
    0
  );
}

function buildMetricsContext(rawData: any, requestedMonth?: string): string {
  if (!rawData || typeof rawData !== "object") {
    return "업로드된 데이터가 없습니다. 먼저 엑셀 데이터를 업로드해 주세요.";
  }

  // Case 1: Single-month DataMetrics object passed directly (fixes old "version" key bug!)
  const isSingleMonthObj = Boolean(
    rawData.generatedRevenue ||
      rawData.patientMetrics ||
      rawData.okchartData ||
      rawData.hanisarangData ||
      rawData.donguibogamData
  );

  let monthMap: Record<string, any> = {};
  if (isSingleMonthObj) {
    const key = requestedMonth && /^\d{4}-\d{2}$/.test(requestedMonth) ? requestedMonth : "선택월";
    monthMap[key] = rawData;
  } else {
    // Case 2: Multi-month map — strictly filter YYYY-MM keys (never pick "version")
    for (const [k, v] of Object.entries(rawData)) {
      if (/^\d{4}-\d{2}$/.test(k) && v && typeof v === "object") {
        monthMap[k] = v;
      }
    }
  }

  const months = Object.keys(monthMap).sort();
  if (months.length === 0) {
    return "업로드된 월별 데이터가 없습니다. 먼저 EMR 엑셀 데이터를 업로드해 주세요.";
  }

  const targetMonth =
    requestedMonth && monthMap[requestedMonth]
      ? requestedMonth
      : months[months.length - 1];
  const latestData = monthMap[targetMonth];
  const normalizedTotal = calcMonthTotal(latestData);

  const lines: string[] = [
    `선택/최신 월(${targetMonth}) 데이터 요약:`,
    `- 환자 수: ${(latestData.patientMetrics?.total || latestData.okchartData?.totalPatients || latestData.hanisarangData?.totalPatients || latestData.donguibogamData?.totalPatients || 0).toLocaleString()}명 (신환: ${(latestData.patientMetrics?.new || latestData.okchartData?.newPatients || latestData.hanisarangData?.newPatients || latestData.donguibogamData?.newPatients || 0).toLocaleString()}명)`,
    `- 총 매출: ${normalizedTotal.toLocaleString()}원`,
    `- 비급여 매출: ${(latestData.generatedRevenue?.nonCovered || latestData.okchartData?.nonCovered || latestData.hanisarangData?.nonCovered || latestData.donguibogamData?.nonCovered || 0).toLocaleString()}원`,
    `- 보험 매출(본인부담+청구): ${((latestData.generatedRevenue?.insurance || latestData.okchartData?.insuranceClaim || latestData.hanisarangData?.insuranceClaim || latestData.donguibogamData?.insuranceClaim || 0) + (latestData.generatedRevenue?.copay || latestData.okchartData?.copay || latestData.hanisarangData?.copay || latestData.donguibogamData?.copay || 0)).toLocaleString()}원`,
    `- 자동차보험 매출: ${(latestData.generatedRevenue?.auto || latestData.okchartData?.autoClaim || 0).toLocaleString()}원`,
  ];

  // Include recent 6-month trend when multi-month data is available
  if (months.length > 1) {
    lines.push("", "최근 월별 매출 추이:");
    for (const m of months.slice(-6)) {
      const d = monthMap[m];
      const tot = calcMonthTotal(d);
      const nb = d.generatedRevenue?.nonCovered || d.okchartData?.nonCovered || d.hanisarangData?.nonCovered || d.donguibogamData?.nonCovered || 0;
      const pts = d.patientMetrics?.total || d.okchartData?.totalPatients || d.hanisarangData?.totalPatients || d.donguibogamData?.totalPatients || 0;
      lines.push(`- ${m}: 총매출 ${tot.toLocaleString()}원 / 비급여 ${nb.toLocaleString()}원 / 환자 ${pts.toLocaleString()}명`);
    }
  }

  return lines.join("\n");
}

export async function POST(req: NextRequest) {
  const auth = await requireClinicAuth({ allowStaff: false });
  if (!auth.ok) return auth.response;

  const userEmail = auth.loggedInEmail;
  const now = Date.now();
  const userRate = rateLimitMap.get(userEmail);

  if (userRate) {
    if (now - userRate.timestamp < RATE_LIMIT_WINDOW) {
      if (userRate.count >= MAX_REQUESTS_PER_MINUTE) {
        console.warn(`[RateLimit] ${userEmail} exceeded AI request limit.`);
        return new Response(
          JSON.stringify({ error: "비정상적인 과도한 요청이 감지되었습니다. 1분 후 다시 시도해주세요." }),
          { status: 429 }
        );
      }
      userRate.count += 1;
    } else {
      rateLimitMap.set(userEmail, { count: 1, timestamp: now });
    }
  } else {
    rateLimitMap.set(userEmail, { count: 1, timestamp: now });
  }

  try {
    const { query, data, emrType, selectedMonth } = await req.json();
    const safeQuery = redactPiiForLlm(String(query || "")).slice(0, 1500);
    const userName = auth.realName || auth.session.user?.name || "원장님";
    const dataContext = buildMetricsContext(data, selectedMonth);

    const prompt = `
      당신은 대한민국 최고의 한의원 전문 경영 컨설턴트(AI 비서)입니다.
      ${userName} 원장님의 질문에 대해 핵심만 명확하게 답변해 주세요.

      [분석 지침]
      1. 원장님이 입력한 질문(Query)의 의도를 정확히 파악하여 답변합니다.
      2. 질문이 데이터(매출, 환자수 등) 조회를 요구한다면 아래의 [현재 병원 데이터]를 기반으로 정확히 답변하세요.
      3. 질문이 마케팅, 경영 개선, 문제 해결 등 '액션 플랜'을 요구한다면 즉시 실행 가능한 To-Do 리스트 형태로 제안하세요.
      4. 말투는 예의 바르고 전문적인 비서 톤을 유지하세요 (예: "~입니다.", "~을 제안해 드립니다.").
      5. 마크다운(Markdown) 포맷을 적극 활용하여 가독성 있게 작성하세요. (볼드체, 리스트 기호 등)

      [현재 병원 데이터]
      EMR 타입: ${emrType || "지정되지 않음"}
      ${dataContext}

      [원장님 질문]
      ${safeQuery}
    `;

    const result = await model.generateContentStream(prompt);

    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of result.stream) {
            const chunkText = chunk.text();
            controller.enqueue(new TextEncoder().encode(chunkText));
          }
          controller.close();
        } catch (error) {
          console.error("Stream Error:", error);
          let errMsg = "\n\n[안내] 답변을 생성하는 중 일시적인 지연이 발생했습니다.";
          const errStr = String(error);
          if (errStr.includes("429") || errStr.includes("402") || errStr.includes("depleted")) {
            errMsg = "\n\n[오류] Google Gemini API 결제 또는 요청 한도 설정 확인이 필요합니다.";
          }
          controller.enqueue(new TextEncoder().encode(errMsg));
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  } catch (err: any) {
    console.error("Chat API error:", err);
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
}
