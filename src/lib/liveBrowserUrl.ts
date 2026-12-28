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

export interface LiveBrowserChatIntent {
  trigger: boolean;
  url: string;
  goal: string;
  autoRun: boolean;
}

/**
 * 아지트 대화창 입력에서 "직접 브라우저를 열어 실행해야 하는 요청"을 자동 감지 (순수 함수)
 * - 일반 경영 질문·차트 질문·문자 질문은 건드리지 않고, 명시적 웹 접속/브라우저/URL 요청만 감지합니다.
 */
export function detectLiveBrowserChatIntent(rawText: string): LiveBrowserChatIntent {
  const text = String(rawText || "").trim();
  if (!text) return { trigger: false, url: "https://www.naver.com", goal: "", autoRun: false };

  // 1) Explicit URL in message (e.g., https://..., www.naver.com, map.naver.com)
  const urlMatch = text.match(/https?:\/\/[^\s"'<>]+|(?:www\.|map\.)[a-z0-9.-]+\.[a-z]{2,}[^\s"'<>]*/i);
  const explicitUrl = urlMatch ? validatePublicBrowserUrl(urlMatch[0]) : null;

  // 2) Explicit live browser / open website action keywords
  const hasExplicitBrowserWord = /(라이브\s*브라우저|브라우저\s*(열|켜|실행|띄|로)|웹\s*브라우저|직접\s*접속|사이트\s*(열|들어가|접속))/i.test(
    text
  );
  const hasSiteAction =
    /(네이버\s*(플레이스|지도|블로그|검색)?|사람인|바른한의원\s*홈페이지|우리\s*홈페이지|구글|유튜브|심평원|건강보험심사평가원)/i.test(
      text
    ) && /(열어|들어가|접속|찾아봐|검색해|확인해|조사해|띄워|켜줘|가서|보여줘)/i.test(text);

  // Guard against internal Azit / OKChart requests
  if (/(오케이차트|okchart|시그마|이력서|문자|해피콜|아지트\s*메뉴)/i.test(text) && !hasExplicitBrowserWord && !explicitUrl?.ok) {
    return { trigger: false, url: "https://www.naver.com", goal: "", autoRun: false };
  }

  if (!explicitUrl?.ok && !hasExplicitBrowserWord && !hasSiteAction) {
    return { trigger: false, url: "https://www.naver.com", goal: "", autoRun: false };
  }

  let targetUrl = explicitUrl?.ok && explicitUrl.url ? explicitUrl.url : "https://www.naver.com";
  if (!explicitUrl?.ok) {
    if (/(네이버\s*(지도|플레이스)|플레이스)/i.test(text)) {
      targetUrl = "https://map.naver.com";
    } else if (/사람인/i.test(text)) {
      targetUrl = "https://www.saramin.co.kr";
    } else if (/(바른한의원|우리\s*홈페이지)/i.test(text)) {
      targetUrl = "https://www.bareunhaniwon.com";
    } else if (/(구글|google)/i.test(text)) {
      targetUrl = "https://www.google.com";
    } else if (/(유튜브|youtube)/i.test(text)) {
      targetUrl = "https://www.youtube.com";
    } else if (/(심평원|건강보험심사평가원)/i.test(text)) {
      targetUrl = "https://www.hira.or.kr";
    }
  }

  // Only auto-run multi-step AI loop if user asked for an actual task beyond simply opening the site
  const isJustOpen = /^(라이브\s*)?브라우저\s*(열어줘|켜줘|실행해줘|열기|켜기)?[.!?]?$/i.test(text);

  return {
    trigger: true,
    url: targetUrl,
    goal: isJustOpen ? "" : text,
    autoRun: !isJustOpen,
  };
}
