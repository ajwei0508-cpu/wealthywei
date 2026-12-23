import { NextRequest, NextResponse } from "next/server";
import { verifyFirstVisitAccess } from "@/lib/firstVisitServerAuth";
import { model } from "@/lib/gemini";
import { AiColumnMappingHint } from "@/lib/firstVisitEngine";

export async function POST(req: NextRequest) {
  const auth = await verifyFirstVisitAccess(null);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const headers: string[] = Array.isArray(body.headers) ? body.headers : [];
    const sampleRows: any[][] = Array.isArray(body.sampleRows) ? body.sampleRows.slice(0, 12) : [];

    if (headers.length === 0) {
      return NextResponse.json({ hint: {} as AiColumnMappingHint });
    }

    // 개인정보(PIPA 제23조·제28조의8 국외이전) 보호를 위한 철저한 비식별화 마스킹
    // 성명·차트번호·주민번호·전화번호·이메일을 해외 LLM 전송 전 완전 치환 (컬럼 인덱스 매핑 정확도는 100% 유지)
    const isNameHeader = (h: string) =>
      /(이름|성명|환자명|수진자명|고객명|보호자명|담당|소개자)/.test(String(h || "").replace(/\s+/g, ""));
    const isChartHeader = (h: string) =>
      /(차트|챠트|등록번호|병록번호|환자번호|고객번호)/.test(String(h || "").replace(/\s+/g, ""));
    const isPhoneHeader = (h: string) =>
      /(전화|휴대|핸드폰|연락처|mobile|phone|tel)/i.test(String(h || "").replace(/\s+/g, ""));
    const isBirthOrRrnHeader = (h: string) =>
      /(주민|생년|birth|rrn)/i.test(String(h || "").replace(/\s+/g, ""));

    const maskedSample = sampleRows.map((row, rowIdx) =>
      (row || []).map((cell, colIdx) => {
        const s = String(cell ?? "").trim();
        if (!s) return "";
        const h = headers[colIdx] || "";

        if (/^\d{6}[-\s]?[1-8]\d{6}$/.test(s) || (isBirthOrRrnHeader(h) && /\d{6}/.test(s))) {
          return "******-*******";
        }
        if (/^0\d{1,2}[-\s.]?\d{3,4}[-\s.]?\d{4}$/.test(s) || (isPhoneHeader(h) && /\d{4,}/.test(s))) {
          return "010-****-****";
        }
        if (/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(s)) {
          return "[email_masked]";
        }
        if (isNameHeader(h) && s.length >= 2 && s.length <= 10 && !isNameHeader(s)) {
          return `환자_${String(rowIdx + 1).padStart(2, "0")}`;
        }
        if (isChartHeader(h) && /\d+/.test(s) && !isChartHeader(s)) {
          return `CHART_${String(rowIdx + 1).padStart(2, "0")}`;
        }
        // Fallback: mask standalone 2~4 char Korean personal names outside known clinical keywords
        const clinicalTerms = /^(초진|재진|재초진|신환|구환|건보|자보|비급여|일반|산재|남|여|남성|여성|유|무|한약|침|부항|추나|약침|뜸|요통|두통|어깨|무릎|목|허리|소화|불면|비염|다이어트|성장|탈모)$/;
        if (/^[가-힣]{2,4}$/.test(s) && !clinicalTerms.test(s) && !/(동|구|시|읍|면|치료|검사|상담|처방|결제|예약|내원|청구|급여|본인|합계|성명|이름)$/.test(s)) {
          return `[텍스트_${s.length}자]`;
        }
        return s
          .replace(/\b\d{6}[-\s]?[1-8]\d{6}\b/g, "******-*******")
          .replace(/\b0\d{1,2}[-\s.]?\d{3,4}[-\s.]?\d{4}\b/g, "010-****-****")
          .slice(0, 40);
      })
    );

    const indexedHeaders = headers.map((h, i) => `[${i}] "${h}"`).join(", ");

    const prompt = `
당신은 대한민국 한의원 전자의무기록(EMR: 한차트, 오케이차트, 한의사랑, 동의보감, 이지스 등) 데이터 구조 분석 전문가입니다.
업로드된 일일 환자 리스트의 열(헤더) 목록과 샘플 행을 분석하여, 표준 초진 시트(19개 열) 및 보조 식별키에 정확히 대응되는 열 번호(0부터 시작하는 인덱스 배열)와 용어 정규화 사전을 JSON으로 반환하세요.

[업로드 파일 헤더 목록]
${indexedHeaders}

[상위 샘플 데이터 행 (최대 12행)]
${JSON.stringify(maskedSample, null, 2)}

[매핑 규칙 - 매우 중요]
1. 파일에 실제로 존재하는 항목만 매핑하세요. 파일에 해당 의미의 열이 없다면 반드시 빈 배열 []로 두어야 합니다 (억지로 다른 열을 연결하지 마세요!).
2. 각 표준 키의 의미:
   - chartNo: 차트번호/등록번호/병록번호/환자번호
   - phone: 휴대폰/휴대번호/핸드폰/연락처/전화번호 (실제 번호 값이 채워진 열 포함)
   - birthOrRrn: 생년월일/주민등록번호 (나이 계산 보조용)
   - visitDate: 진료일/수진일/내원일/최근내원/접수일/일자 (단, 다음예약일·차트등록일·생년월일 제외)
   - patientName: 환자명/수진자명/성명/이름 (담당원장/소개자 제외)
   - gender: 성별/남녀 구분 열
   - age: 나이/만나이/연령/성별나이
   - visitType: 초진/재초진/재진/신환/구환 구분 열
   - insuranceType: 환자구분/보험유형/급여구분/종별/자격 (건보, 자보, 비급여/일반 등)
   - treatmentDetail: 주소증/상병명/진료내역/치료내역/약침/추나/첩약/한약 관련 열들 (복수 열 가능)
   - nextReservation: 다음 진료 예약 유무 또는 차기 예약일자 열
   - firstVisitDate: 1회 초진일 전용 열이 따로 있는 경우만 지정
   - secondVisitDate: 2회 재내원일 전용 열이 따로 있는 경우만 지정
   - thirdVisitDate: 3회 재내원일 전용 열이 따로 있는 경우만 지정
   - visitRoute: 내원경로/방문경로/유입경로/소개자
   - nonCoveredList: 비급여 품목/목록 내역 열 (단순 금액 합계 열은 제외, 품목명이 적힌 열만)
   - nonCoveredCount: 비급여 목록별 판매 건수 열
   - immediatePaymentCount: 상담후 즉시 결제 건수 열
   - herbalMonthlySummary: 한약 월총 건수 및 처방목적 열
   - packageCount: 패키지 건수 열
   - herbalFollowupPayment: 1제 복용후 추가결제(연복유무) 열
   - packageRenewal: 패키지 종료후 연장 결제유무 열
   - delayedPaymentWithinMonth: 상담후 1달이내 결제 건수 열
3. valueNormalizations에는 샘플에서 발견된 특수 단어가 있을 때만 매핑하세요:
   - visitTypeMap: 값을 "초진" | "재초진" | "재진" | "" 중 하나로 매핑
   - insuranceTypeMap: 값을 "건보" | "자보" | "비급여" | "" 중 하나로 매핑
   - reservationMap: 값을 "유" | "무" | "" 중 하나로 매핑

반드시 아래 순수 JSON 형식으로만 응답하세요:
{
  "detectedEmr": "감지된 차트 프로그램명 (예: 오케이차트, 한차트, 한의사랑, 동의보감, 자체 시트 등)",
  "columnMap": {
    "chartNo": [],
    "phone": [],
    "birthOrRrn": [],
    "visitDate": [],
    "patientName": [],
    "gender": [],
    "age": [],
    "visitType": [],
    "insuranceType": [],
    "treatmentDetail": [],
    "nextReservation": [],
    "firstVisitDate": [],
    "secondVisitDate": [],
    "thirdVisitDate": [],
    "visitRoute": [],
    "nonCoveredList": [],
    "nonCoveredCount": [],
    "immediatePaymentCount": [],
    "herbalMonthlySummary": [],
    "packageCount": [],
    "herbalFollowupPayment": [],
    "packageRenewal": [],
    "delayedPaymentWithinMonth": []
  },
  "valueNormalizations": {
    "visitTypeMap": {},
    "insuranceTypeMap": {},
    "reservationMap": {}
  }
}
`;

    try {
      const result = await model.generateContent({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json" },
      });
      const text = result.response.text();
      const parsed = JSON.parse(text) as AiColumnMappingHint;
      return NextResponse.json({ hint: parsed });
    } catch (aiErr) {
      // AI 한도/네트워크 이슈 시 규칙 기반 파서 단독으로도 완벽 동작하도록 빈 힌트 반환
      console.warn("AI Column Mapping fallback to deterministic engine:", aiErr);
      return NextResponse.json({ hint: {} as AiColumnMappingHint });
    }
  } catch (err: any) {
    console.error("FirstVisit Parse Route Error:", err);
    return NextResponse.json({ hint: {} as AiColumnMappingHint });
  }
}
