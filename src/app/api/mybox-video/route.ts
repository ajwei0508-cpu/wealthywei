import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireClinicAuth, validateSafeExternalUrl } from "@/lib/serverSecurity";

export const dynamic = "force-dynamic";

const ALLOWED_MYBOX_INPUT_HOSTS = ["naver.me", "mybox.naver.com"];
const ALLOWED_STREAM_HOSTS = ["mybox.naver.com", "naver.com", "pstatic.net", "naver.net"];

const MYBOX_HEADERS = {
  Referer: "https://mybox.naver.com/",
  Origin: "https://mybox.naver.com",
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
};

interface SessionCacheEntry {
  shareKey: string;
  cookieHeader: string;
  propResult: any;
  folderList?: any[];
  authTokenMap: Map<string, string>;
  expiresAt: number;
}

const sessionCache = new Map<string, SessionCacheEntry>();
const SESSION_TTL_MS = 10 * 60 * 1000;

function extractCookies(res: Response): string {
  const rawCookies =
    typeof (res.headers as any).getSetCookie === "function"
      ? (res.headers as any).getSetCookie()
      : [res.headers.get("set-cookie")].filter(Boolean);
  return rawCookies
    .filter(Boolean)
    .map((c: string) => c.split(";")[0])
    .join("; ");
}

function normalizeMyboxInputUrl(raw: string): URL | null {
  const parsed = validateSafeExternalUrl(raw, ALLOWED_MYBOX_INPUT_HOSTS);
  if (!parsed) return null;
  if (parsed.protocol === "http:") {
    parsed.protocol = "https:";
  }
  return parsed;
}

async function getShareSession(safeUrl: URL, forceRefresh = false): Promise<SessionCacheEntry> {
  const cacheKey = safeUrl.toString();
  const now = Date.now();
  const cached = sessionCache.get(cacheKey);
  if (!forceRefresh && cached && cached.expiresAt > now) {
    return cached;
  }

  let shareKey = "";
  if (safeUrl.searchParams.get("shareKey")) {
    shareKey = safeUrl.searchParams.get("shareKey") || "";
  } else {
    const r1 = await fetch(cacheKey, {
      redirect: "follow",
      headers: MYBOX_HEADERS,
    });
    const finalParsed = validateSafeExternalUrl(r1.url, ALLOWED_STREAM_HOSTS);
    if (!finalParsed) {
      throw new Error("허용되지 않은 리다이렉트 주소입니다.");
    }
    shareKey = finalParsed.searchParams.get("shareKey") || "";
  }

  if (!shareKey) {
    throw new Error("유효한 네이버 MYBOX shareKey를 찾을 수 없습니다.");
  }

  const propUrl = `https://api.mybox.naver.com/service/v2/link/property?shareKey=${encodeURIComponent(
    shareKey
  )}&NDriveSvcType=NHN/ND-WEB%20Ver`;
  const propRes = await fetch(propUrl, { headers: MYBOX_HEADERS });
  const cookieHeader = extractCookies(propRes);
  const propJson = await propRes.json();

  if (String(propJson.code) !== "0" || !propJson.result) {
    throw new Error(`MYBOX 링크 속성 조회 실패: ${propJson.message || propJson.code}`);
  }

  const propResult = propJson.result;
  const authTokenMap = new Map<string, string>();

  if (propResult.resourceKey && propResult.authToken) {
    authTokenMap.set(propResult.resourceKey, propResult.authToken);
  }

  let folderList: any[] | undefined;
  if (propResult.resourceType === "folder") {
    const folderUrl = `https://api.mybox.naver.com/service/link/folder/list?shareKey=${encodeURIComponent(
      shareKey
    )}&resourceKey=${encodeURIComponent(
      propResult.resourceKey
    )}&startNum=0&pagingRow=500&sort=create&order=asc&NDriveSvcType=NHN/ND-WEB%20Ver`;
    const folderRes = await fetch(folderUrl, {
      headers: {
        ...MYBOX_HEADERS,
        ...(cookieHeader ? { Cookie: cookieHeader } : {}),
      },
    });
    const folderJson = await folderRes.json();
    if (String(folderJson.code) === "0" && folderJson.result?.list) {
      folderList = folderJson.result.list;
      for (const item of folderList || []) {
        if (item.resourceKey && item.authToken) {
          authTokenMap.set(item.resourceKey, item.authToken);
        }
      }
    }
  }

  const entry: SessionCacheEntry = {
    shareKey,
    cookieHeader,
    propResult,
    folderList,
    authTokenMap,
    expiresAt: now + SESSION_TTL_MS,
  };
  sessionCache.set(cacheKey, entry);
  return entry;
}

/**
 * Anonymize raw video titles server-side so patient names inside source filenames
 * are never exposed to the client or browser dev tools.
 */
function anonymizeVideoLabel(rawName: string, index: number): { title: string; categoryHint: string } {
  const cleaned = String(rawName || "")
    .replace(/^\//, "")
    .replace(/\.(mp4|mov|webm|mkv|avi)$/i, "")
    .trim();

  // Map strictly by clinical keyword without echoing personal names
  if (cleaned.includes("람세이") && cleaned.includes("복용법")) {
    return { title: "람세이헌트 약복용법 설명", categoryHint: "guide" };
  }
  if (cleaned.includes("람세이")) {
    return { title: "람세이헌트 상담 케이스", categoryHint: "case" };
  }
  if (cleaned.includes("공진단")) {
    return { title: "공진단 세트 약상담", categoryHint: "case" };
  }
  if (cleaned.includes("불면")) {
    return { title: "불면 상담 케이스", categoryHint: "case" };
  }
  if (cleaned.includes("내장지방") && cleaned.includes("씨앗")) {
    return { title: "내장지방 씨앗 상담", categoryHint: "case" };
  }
  if (cleaned.includes("내장지방") && cleaned.includes("초진")) {
    return { title: "내장지방 초진 상담", categoryHint: "case" };
  }
  if (cleaned.includes("내장지방")) {
    return { title: "내장지방 약상담", categoryHint: "case" };
  }
  if (cleaned.includes("복용법")) {
    return { title: "한약 복용법 설명", categoryHint: "guide" };
  }
  if (cleaned.includes("진맥")) {
    return { title: "중간 진맥 상담", categoryHint: "case" };
  }
  if (cleaned.includes("다이어트")) {
    return { title: "다이어트 상담 케이스", categoryHint: "case" };
  }

  // Fallback: remove leading potential Korean personal names (2~4 chars + space)
  const stripped = cleaned.replace(/^[가-힣]{2,4}\s+/, "").trim();
  const safeCode = crypto.createHash("sha256").update(cleaned).digest("hex").slice(0, 4).toUpperCase();
  return {
    title: stripped && stripped.length >= 2 && !/^[가-힣]{2,4}$/.test(stripped)
      ? `임상 상담 영상 #${String(index + 1).padStart(2, "0")} (${safeCode})`
      : `임상 상담 영상 #${String(index + 1).padStart(2, "0")}`,
    categoryHint: "case",
  };
}

export async function GET(req: NextRequest) {
  // Require authenticated approved director/master (prevents unauthenticated lecture leak)
  const auth = await requireClinicAuth({ allowStaff: false });
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("mode") || "meta";
  const rawUrl = searchParams.get("url") || "";
  const targetResourceKey = searchParams.get("resourceKey") || "";

  if (!rawUrl) {
    return NextResponse.json({ error: "Missing url parameter" }, { status: 400 });
  }

  const safeUrl = normalizeMyboxInputUrl(rawUrl);
  if (!safeUrl) {
    return NextResponse.json(
      { error: "허용되지 않은 영상 호스트 주소입니다." },
      { status: 400 }
    );
  }

  const canonicalUrl = safeUrl.toString();

  try {
    const session = await getShareSession(safeUrl);
    const { propResult, folderList, cookieHeader, authTokenMap } = session;

    if (mode === "meta") {
      const items: Array<{
        id: string;
        title: string;
        fileName: string;
        resourceKey: string;
        size?: number;
        streamUrl: string;
        thumbUrl: string;
      }> = [];

      if (propResult.resourceType === "file") {
        const rk = propResult.resourceKey;
        const anon = anonymizeVideoLabel(propResult.resourceName || "", 0);
        items.push({
          id: rk,
          title: anon.title,
          fileName: `clinical_${String(rk).slice(0, 8)}.mp4`,
          resourceKey: rk,
          streamUrl: `/api/mybox-video?mode=stream&url=${encodeURIComponent(canonicalUrl)}&resourceKey=${encodeURIComponent(rk)}`,
          thumbUrl: `/api/mybox-video?mode=thumb&url=${encodeURIComponent(canonicalUrl)}&resourceKey=${encodeURIComponent(rk)}`,
        });
      } else if (propResult.resourceType === "folder" && folderList) {
        let idx = 0;
        for (const item of folderList) {
          const isVideo =
            item.resourceType === "file" &&
            (item.fileType === "video" || /\.(mp4|mov|webm|mkv|avi)$/i.test(item.subPath || ""));
          if (isVideo) {
            const rk = item.resourceKey;
            const rawName = (item.subPath || "").replace(/^\//, "");
            const anon = anonymizeVideoLabel(rawName, idx);
            idx += 1;
            items.push({
              id: rk,
              title: anon.title,
              fileName: `clinical_${String(idx).padStart(2, "0")}.mp4`,
              resourceKey: rk,
              size: item.resourceSize,
              streamUrl: `/api/mybox-video?mode=stream&url=${encodeURIComponent(canonicalUrl)}&resourceKey=${encodeURIComponent(rk)}`,
              thumbUrl: `/api/mybox-video?mode=thumb&url=${encodeURIComponent(canonicalUrl)}&resourceKey=${encodeURIComponent(rk)}`,
            });
          }
        }
      }

      return NextResponse.json(
        {
          ok: true,
          resourceType: propResult.resourceType,
          totalCount: items.length,
          items,
        },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const rk = targetResourceKey || propResult.resourceKey;
    let atoken = authTokenMap.get(rk);

    if (!atoken) {
      const refreshed = await getShareSession(safeUrl, true);
      atoken = refreshed.authTokenMap.get(rk);
    }

    if (!rk || !atoken) {
      return NextResponse.json(
        { error: "Video resourceKey or authToken not found" },
        { status: 404 }
      );
    }

    if (mode === "thumb") {
      const thumbApiUrl = `https://files.mybox.naver.com/file/download.api?resourceKey=${encodeURIComponent(
        rk
      )}&atoken=${encodeURIComponent(
        atoken
      )}&resourceType=thumbnail&thumbType=thumbnail.jpg&svcType=NHN/ND-WEB%20Ver`;

      const thumbRes = await fetch(thumbApiUrl, {
        headers: {
          ...MYBOX_HEADERS,
          ...(cookieHeader ? { Cookie: cookieHeader } : {}),
        },
      });

      if (!thumbRes.ok || !thumbRes.body) {
        return new NextResponse(null, { status: thumbRes.status });
      }

      const headers = new Headers();
      headers.set("Content-Type", thumbRes.headers.get("content-type") || "image/jpeg");
      headers.set("Cache-Control", "private, max-age=1800");
      return new NextResponse(thumbRes.body, { status: 200, headers });
    }

    if (mode === "stream") {
      const getStreamApi = `https://files.mybox.naver.com/video/getstreamurl.api?resourceKey=${encodeURIComponent(
        rk
      )}&atoken=${encodeURIComponent(atoken)}&model=pc_web&svcType=NHN/ND-WEB%20Ver`;

      const streamMetaRes = await fetch(getStreamApi, {
        headers: {
          ...MYBOX_HEADERS,
          ...(cookieHeader ? { Cookie: cookieHeader } : {}),
        },
      });
      const streamMetaJson = await streamMetaRes.json();
      const streamingUrls = streamMetaJson.result?.streamingUrls || [];

      if (!streamingUrls.length) {
        return NextResponse.json({ error: "No streaming URL available" }, { status: 404 });
      }

      const chosen =
        streamingUrls.find((s: any) => s.profile === "1080p") ||
        streamingUrls.find((s: any) => s.profile === "720p") ||
        streamingUrls[0];

      const safeStreamUrl = validateSafeExternalUrl(chosen.streamingUrl, ALLOWED_STREAM_HOSTS);
      if (!safeStreamUrl) {
        return NextResponse.json({ error: "허용되지 않은 스트림 주소입니다." }, { status: 502 });
      }

      const rangeHeader = req.headers.get("range");
      const videoRes = await fetch(safeStreamUrl.toString(), {
        headers: {
          ...MYBOX_HEADERS,
          ...(cookieHeader ? { Cookie: cookieHeader } : {}),
          ...(rangeHeader ? { Range: rangeHeader } : {}),
        },
      });

      const responseHeaders = new Headers();
      responseHeaders.set("Content-Type", videoRes.headers.get("content-type") || "video/mp4");
      responseHeaders.set("Accept-Ranges", "bytes");
      responseHeaders.set("Cache-Control", "private, no-store");

      const contentLength = videoRes.headers.get("content-length");
      if (contentLength) responseHeaders.set("Content-Length", contentLength);

      const contentRange = videoRes.headers.get("content-range");
      if (contentRange) responseHeaders.set("Content-Range", contentRange);

      return new NextResponse(videoRes.body, {
        status: videoRes.status,
        headers: responseHeaders,
      });
    }

    return NextResponse.json({ error: "Invalid mode" }, { status: 400 });
  } catch (err: any) {
    console.error("[mybox-video API Error]:", err);
    return NextResponse.json(
      { error: err?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
