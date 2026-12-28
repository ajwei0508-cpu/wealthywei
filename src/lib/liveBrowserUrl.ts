/**
 * SSRF & 내부망 접근 차단 URL 검증 (순수 함수 · 환경변수 의존 없음)
 * 오직 공개 http/https 웹 주소만 허용합니다.
 */
export function validatePublicBrowserUrl(rawUrl: string): {
  ok: boolean;
  url?: string;
  error?: string;
} {
  let trimmed = String(rawUrl || "").trim();
  if (!trimmed) {
    return { ok: false, error: "이동할 인터넷 주소를 입력해 주세요." };
  }
  if (!/^https?:\/\//i.test(trimmed)) {
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
      return { ok: false, error: "보안상 http 또는 https 웹 주소만 열 수 있습니다." };
    }
    trimmed = `https://${trimmed}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: "올바른 웹 주소 형식이 아닙니다." };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, error: "보안상 http 또는 https 웹 주소만 열 수 있습니다." };
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "::1" ||
    host === "0.0.0.0" ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    /^fc[0-9a-f]{2}:/i.test(host) ||
    /^fd[0-9a-f]{2}:/i.test(host) ||
    /^fe80:/i.test(host)
  ) {
    return { ok: false, error: "보안상 내부망·로컬 주소에는 접근할 수 없습니다." };
  }

  return { ok: true, url: parsed.toString() };
}
