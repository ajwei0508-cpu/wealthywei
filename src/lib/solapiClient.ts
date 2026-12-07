import crypto from "crypto";
import { SolapiBalanceInfo } from "@/types/happycall";

export interface SmsByteAnalysis {
  bytes: number;
  msgType: "SMS" | "LMS";
  maxBytes: number;
  estimatedCostKrw: number;
  exceedsMax: boolean;
}

/**
 * EUC-KR 기준 문자 바이트 수 계산 (한글 2byte, 영문/숫자/공백 1byte)
 * 90바이트 이하 SMS (~20원), 초과 LMS (~50원, 최대 2000바이트)
 */
export function calcSmsByteLength(text: string): SmsByteAnalysis {
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    bytes += code > 127 ? 2 : 1;
  }
  const msgType: "SMS" | "LMS" = bytes <= 90 ? "SMS" : "LMS";
  const maxBytes = msgType === "SMS" ? 90 : 2000;
  // VAT 포함 체감 단가 (솔라피 SMS 19.8원 / LMS 49.5원 기준)
  const estimatedCostKrw = msgType === "SMS" ? 20 : 50;
  return {
    bytes,
    msgType,
    maxBytes,
    estimatedCostKrw,
    exceedsMax: bytes > 2000,
  };
}

/**
 * 한국 표준시(KST, UTC+9) 기준 야간 발송 제한 시간(21:00 ~ 08:00) 판별
 */
export function getKstHour(date = new Date()): number {
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  return kst.getUTCHours();
}

export function isNightTimeKST(date = new Date()): boolean {
  const hour = getKstHour(date);
  return hour >= 21 || hour < 8;
}

export function normalizeKoreanPhone(phone: string): string {
  return String(phone || "").replace(/[^0-9]/g, "");
}

export function isValidKoreanPhone(phone: string): boolean {
  const clean = normalizeKoreanPhone(phone);
  return clean.length >= 10 && clean.length <= 11 && clean.startsWith("0");
}

export function maskKoreanPhone(phone: string): string {
  const clean = normalizeKoreanPhone(phone);
  if (clean.length === 11) return `${clean.slice(0, 3)}-****-${clean.slice(-4)}`;
  if (clean.length === 10) return `${clean.slice(0, 3)}-***-${clean.slice(-4)}`;
  return phone || "번호없음";
}

export function buildSolapiAuthHeader(apiKey: string, apiSecret: string): string {
  const date = new Date().toISOString();
  const salt = crypto.randomBytes(16).toString("hex");
  const signature = crypto
    .createHmac("sha256", apiSecret)
    .update(date + salt)
    .digest("hex");
  return `HMAC-SHA256 apiKey=${apiKey}, date=${date}, salt=${salt}, signature=${signature}`;
}

/**
 * 솔라피 잔액 조회 (과금 0원 · Read-Only)
 */
export async function getSolapiBalance(
  apiKey: string,
  apiSecret: string
): Promise<SolapiBalanceInfo> {
  if (!apiKey || !apiSecret) {
    return {
      ok: false,
      balance: 0,
      deposit: 0,
      point: 0,
      estimatedLmsCount: 0,
      estimatedSmsCount: 0,
      error: "API 키가 설정되지 않았습니다.",
    };
  }

  try {
    const authHeader = buildSolapiAuthHeader(apiKey, apiSecret);
    const res = await fetch("https://api.solapi.com/cash/v1/balance", {
      method: "GET",
      headers: {
        Authorization: authHeader,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        balance: 0,
        deposit: 0,
        point: 0,
        estimatedLmsCount: 0,
        estimatedSmsCount: 0,
        error: translateSolapiError(data?.errorCode, data?.errorMessage || `HTTP ${res.status}`),
      };
    }

    const balance = Number(data?.balance || 0);
    const deposit = Number(data?.deposit || 0);
    const point = Number(data?.point || 0);
    const usable = balance + point;

    return {
      ok: true,
      balance,
      deposit,
      point,
      estimatedLmsCount: Math.floor(usable / 50),
      estimatedSmsCount: Math.floor(usable / 20),
    };
  } catch (err: any) {
    return {
      ok: false,
      balance: 0,
      deposit: 0,
      point: 0,
      estimatedLmsCount: 0,
      estimatedSmsCount: 0,
      error: err?.message || "솔라피 서버 연결 실패",
    };
  }
}

export interface SolapiOutgoingItem {
  to: string;
  text: string;
  subject?: string;
}

export interface SolapiSendResult {
  ok: boolean;
  groupId?: string;
  failedPhones: Record<string, string>;
  raw?: any;
  error?: string;
}

/**
 * 솔라피 실제 문자 발송 (단건 / 다건 일괄 자동 분기)
 */
export async function sendSolapiMessages(params: {
  apiKey: string;
  apiSecret: string;
  from: string;
  items: SolapiOutgoingItem[];
}): Promise<SolapiSendResult> {
  const { apiKey, apiSecret, from, items } = params;
  const cleanFrom = normalizeKoreanPhone(from);
  if (!cleanFrom) {
    return { ok: false, failedPhones: {}, error: "발신번호가 올바르지 않습니다." };
  }
  if (!items.length) {
    return { ok: false, failedPhones: {}, error: "발송할 대상자가 없습니다." };
  }

  const authHeader = buildSolapiAuthHeader(apiKey, apiSecret);

  try {
    if (items.length === 1) {
      const item = items[0];
      const byteInfo = calcSmsByteLength(item.text);
      const messagePayload: any = {
        to: normalizeKoreanPhone(item.to),
        from: cleanFrom,
        text: item.text,
        type: byteInfo.msgType,
      };
      if (byteInfo.msgType === "LMS" && item.subject) {
        messagePayload.subject = item.subject.slice(0, 40);
      }

      const res = await fetch("https://api.solapi.com/messages/v4/send", {
        method: "POST",
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ message: messagePayload }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = translateSolapiError(data?.errorCode, data?.errorMessage || `HTTP ${res.status}`);
        return {
          ok: false,
          failedPhones: { [normalizeKoreanPhone(item.to)]: msg },
          raw: data,
          error: msg,
        };
      }

      return {
        ok: true,
        groupId: data?.groupId || data?.messageId || "",
        failedPhones: {},
        raw: data,
      };
    }

    // Batch send (2~100 messages)
    const messages = items.map((item) => {
      const byteInfo = calcSmsByteLength(item.text);
      const msg: any = {
        to: normalizeKoreanPhone(item.to),
        from: cleanFrom,
        text: item.text,
        type: byteInfo.msgType,
      };
      if (byteInfo.msgType === "LMS" && item.subject) {
        msg.subject = item.subject.slice(0, 40);
      }
      return msg;
    });

    const res = await fetch("https://api.solapi.com/messages/v4/send-many/detail", {
      method: "POST",
      headers: {
        Authorization: authHeader,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ messages }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = translateSolapiError(data?.errorCode, data?.errorMessage || `HTTP ${res.status}`);
      return { ok: false, failedPhones: {}, raw: data, error: msg };
    }

    const failedPhones: Record<string, string> = {};
    if (Array.isArray(data?.failedMessageList)) {
      for (const f of data.failedMessageList) {
        const phoneKey = normalizeKoreanPhone(f?.to || "");
        if (phoneKey) {
          failedPhones[phoneKey] = translateSolapiError(f?.statusCode, f?.statusMessage || "발송 실패");
        }
      }
    }

    return {
      ok: true,
      groupId: data?.groupInfo?.groupId || "",
      failedPhones,
      raw: data,
    };
  } catch (err: any) {
    return {
      ok: false,
      failedPhones: {},
      error: err?.message || "솔라피 문자 발송 요청 실패",
    };
  }
}

export function translateSolapiError(code?: string, fallback?: string): string {
  const c = String(code || "");
  if (c.includes("NotEnoughBalance") || String(fallback).includes("잔액")) {
    return "솔라피 충전 잔액이 부족합니다. 솔라피에서 충전 후 다시 시도해 주세요.";
  }
  if (c.includes("Unauthorized") || c.includes("InvalidApiKey") || c.includes("Signature")) {
    return "솔라피 API Key 또는 API Secret이 일치하지 않습니다.";
  }
  if (c.includes("NotRegisteredSender") || String(fallback).includes("발신번호")) {
    return "솔라피에 사전 등록되지 않은 발신번호입니다. 솔라피 콘솔에서 발신번호를 먼저 등록해 주세요.";
  }
  return fallback || "문자 발송 중 오류가 발생했습니다.";
}
