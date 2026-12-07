export interface ClientSmsByteInfo {
  bytes: number;
  msgType: "SMS" | "LMS";
  maxBytes: number;
  estimatedCostKrw: number;
  exceedsMax: boolean;
}

export function calcClientSmsBytes(text: string): ClientSmsByteInfo {
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    bytes += text.charCodeAt(i) > 127 ? 2 : 1;
  }
  const msgType: "SMS" | "LMS" = bytes <= 90 ? "SMS" : "LMS";
  return {
    bytes,
    msgType,
    maxBytes: msgType === "SMS" ? 90 : 2000,
    estimatedCostKrw: msgType === "SMS" ? 20 : 50,
    exceedsMax: bytes > 2000,
  };
}

export function isClientNightTimeKST(): boolean {
  const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  const hour = kst.getUTCHours();
  return hour >= 21 || hour < 8;
}

export function buildChartMemoSnippet(params: {
  stage?: string;
  actionLabel: string;
  memo?: string;
}): string {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const stagePart = params.stage ? `${params.stage} ` : "";
  const extra = params.memo?.trim() ? ` / ${params.memo.trim().slice(0, 60)}` : "";
  return `[${mm}/${dd} 해피콜 ${stagePart}${params.actionLabel}${extra}]`;
}

export function formatKrw(num: number): string {
  return new Intl.NumberFormat("ko-KR").format(Math.round(num || 0));
}

export function formatRelativeTimeKo(iso: string | null | undefined): string {
  if (!iso) return "기록 없음";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "기록 없음";
  const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
  if (diffSec < 60) return "방금 전";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}분 전`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}시간 전`;
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes()
  ).padStart(2, "0")}`;
}
