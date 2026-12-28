/**
 * 아지트 PC 도우미 (Azit PC Helper) 원격 통신 프로토콜 (순수 함수 · 환경변수 의존 없음)
 *
 * 보안 불변 원칙:
 * 1. 원격 명령은 아래 5개 화이트리스트만 허용 (임의 문자열·경로·셸 명령 전면 금지).
 * 2. 하트비트·명령 큐에는 오직 PC 작동 메타데이터만 저장 (환자 실명·연락처·차트번호 PII 절대 금지).
 * 3. 모든 명령은 2분 만료(TTL) 및 중복 방지 ID를 가짐.
 */

export const AZIT_AGENT_COMMAND_TYPES = [
  "ping",
  "scan_folders",
  "okchart_assist_export",
  "sigma_sync",
  "status_report",
] as const;

export type AzitAgentCommandType = (typeof AZIT_AGENT_COMMAND_TYPES)[number];

export type AzitAgentCommandStatus =
  | "queued"
  | "claimed"
  | "running"
  | "awaiting_user_save"
  | "completed"
  | "skipped_busy"
  | "failed"
  | "expired";

export type AzitAgentOnlineState = "online" | "stale" | "offline";

export type AzitAgentEmrMode = "okchart" | "sigma" | "dual" | "other";

export interface AzitAgentCommandParams {
  includeDownloads?: boolean;
  scope?: "14" | "30" | "all";
  target?: "visits" | "reservations";
  promptOnly?: boolean;
}

export interface AzitAgentCommandRecord {
  id: string;
  type: AzitAgentCommandType;
  params: AzitAgentCommandParams;
  status: AzitAgentCommandStatus;
  createdAt: string;
  expiresAt: string;
  claimedAt?: string | null;
  finishedAt?: string | null;
  resultSummary?: string;
  errorCode?: string;
  requestedBy?: string;
}

export interface AzitAgentPresenceRecord {
  agentVersion: string;
  pcLabel: string;
  osInfo: string;
  emrMode: AzitAgentEmrMode;
  okchartRunning: boolean;
  okchartAssistEnabled: boolean;
  sigmaReachable: boolean;
  sigmaEnabled: boolean;
  sessionLocked: boolean;
  idleSeconds: number;
  syncing: boolean;
  watchFolderName: string;
  watchDownloadsEnabled: boolean;
  noSleepEnabled: boolean;
  lastHeartbeatAt: string | null;
}

export interface AzitAgentChannelStoreData {
  clinicEmail: string;
  presence: AzitAgentPresenceRecord;
  commands: AzitAgentCommandRecord[];
  updatedAt: string;
}

export interface AzitAgentPresencePublic extends AzitAgentPresenceRecord {
  onlineState: AzitAgentOnlineState;
  secondsAgo: number | null;
}

export interface AzitAgentChannelPublic {
  presence: AzitAgentPresencePublic;
  activeCommand: AzitAgentCommandRecord | null;
  recentCommands: AzitAgentCommandRecord[];
}

export interface AzitAgentCommandAckInput {
  id: string;
  status: Exclude<AzitAgentCommandStatus, "queued" | "expired">;
  resultSummary?: string;
  errorCode?: string;
  finishedAt?: string;
}

export const COMMAND_TTL_MS = 2 * 60 * 1000; // 2 minutes
export const MAX_QUEUED_COMMANDS = 5;
export const MAX_COMMAND_HISTORY = 20;

export function isValidAgentCommandType(value: unknown): value is AzitAgentCommandType {
  return (
    typeof value === "string" &&
    (AZIT_AGENT_COMMAND_TYPES as readonly string[]).includes(value)
  );
}

/**
 * 엄격한 화이트리스트 명령 파라미터 검증 (자유 문자열/경로/URL/스크립트 원천 차단)
 */
export function validateAgentCommandInput(
  rawType: unknown,
  rawParams: unknown
):
  | { ok: true; type: AzitAgentCommandType; params: AzitAgentCommandParams }
  | { ok: false; error: string } {
  if (!isValidAgentCommandType(rawType)) {
    return { ok: false, error: "허용되지 않은 원격 명령입니다." };
  }

  const p =
    rawParams && typeof rawParams === "object" && !Array.isArray(rawParams)
      ? (rawParams as Record<string, unknown>)
      : {};

  switch (rawType) {
    case "ping":
    case "status_report":
      return { ok: true, type: rawType, params: {} };

    case "scan_folders":
      return {
        ok: true,
        type: rawType,
        params: {
          includeDownloads: p.includeDownloads === true,
        },
      };

    case "sigma_sync": {
      const rawScope = String(p.scope || "14").trim();
      const scope: "14" | "30" | "all" =
        rawScope === "30" ? "30" : rawScope === "all" ? "all" : "14";
      return { ok: true, type: rawType, params: { scope } };
    }

    case "okchart_assist_export": {
      const target: "visits" | "reservations" =
        p.target === "reservations" ? "reservations" : "visits";
      return {
        ok: true,
        type: rawType,
        params: {
          target,
          promptOnly: p.promptOnly === true,
        },
      };
    }
  }
}

export function computeAgentPresenceState(
  lastHeartbeatAt: string | null | undefined,
  nowMs = Date.now()
): { onlineState: AzitAgentOnlineState; secondsAgo: number | null } {
  if (!lastHeartbeatAt) {
    return { onlineState: "offline", secondsAgo: null };
  }
  const ts = Date.parse(lastHeartbeatAt);
  if (!Number.isFinite(ts)) {
    return { onlineState: "offline", secondsAgo: null };
  }
  const deltaSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (deltaSec <= 45) return { onlineState: "online", secondsAgo: deltaSec };
  if (deltaSec <= 180) return { onlineState: "stale", secondsAgo: deltaSec };
  return { onlineState: "offline", secondsAgo: deltaSec };
}

function cleanShortText(val: unknown, maxLen: number, fallback = ""): string {
  const s = String(val ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[<>]/g, "")
    .trim();
  if (!s) return fallback;
  return s.slice(0, maxLen);
}

/**
 * 하트비트 페이로드에서 안전한 운영 메타데이터만 추출 (PII 원천 배제)
 */
export function sanitizeHeartbeatPayload(raw: unknown, nowIso: string): {
  presence: AzitAgentPresenceRecord;
  acks: AzitAgentCommandAckInput[];
} {
  const b =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};

  const rawEmr = String(b.emrMode || "okchart").trim().toLowerCase();
  const emrMode: AzitAgentEmrMode =
    rawEmr === "sigma" || rawEmr === "dual" || rawEmr === "other" ? rawEmr : "okchart";

  const idleNum = Number(b.idleSeconds);
  const idleSeconds = Number.isFinite(idleNum)
    ? Math.max(0, Math.min(86400, Math.floor(idleNum)))
    : 0;

  const presence: AzitAgentPresenceRecord = {
    agentVersion: cleanShortText(b.agentVersion, 24, "3.0.0"),
    pcLabel: cleanShortText(b.pcLabel, 48, "한의원 데스크 PC"),
    osInfo: cleanShortText(b.osInfo, 48, "Windows"),
    emrMode,
    okchartRunning: Boolean(b.okchartRunning),
    okchartAssistEnabled: Boolean(b.okchartAssistEnabled),
    sigmaReachable: Boolean(b.sigmaReachable),
    sigmaEnabled: Boolean(b.sigmaEnabled),
    sessionLocked: Boolean(b.sessionLocked),
    idleSeconds,
    syncing: Boolean(b.syncing),
    watchFolderName: cleanShortText(b.watchFolderName, 40, "아지트"),
    watchDownloadsEnabled: Boolean(b.watchDownloadsEnabled),
    noSleepEnabled: Boolean(b.noSleepEnabled),
    lastHeartbeatAt: nowIso,
  };

  const allowedAckStatuses = new Set([
    "claimed",
    "running",
    "awaiting_user_save",
    "completed",
    "skipped_busy",
    "failed",
  ]);
  const acks: AzitAgentCommandAckInput[] = [];
  if (Array.isArray(b.acks)) {
    for (const item of b.acks.slice(0, 10)) {
      if (!item || typeof item !== "object") continue;
      const rec = item as Record<string, unknown>;
      const id = cleanShortText(rec.id, 64);
      const status = String(rec.status || "").trim();
      if (!id || !allowedAckStatuses.has(status)) continue;
      acks.push({
        id,
        status: status as AzitAgentCommandAckInput["status"],
        resultSummary: cleanShortText(rec.resultSummary, 220) || undefined,
        errorCode: cleanShortText(rec.errorCode, 48) || undefined,
        finishedAt:
          status === "completed" || status === "failed" || status === "skipped_busy"
            ? cleanShortText(rec.finishedAt, 40) || nowIso
            : undefined,
      });
    }
  }

  return { presence, acks };
}

export function computeAdaptivePollHintMs(hasActiveCommands: boolean, nowMs = Date.now()): number {
  if (hasActiveCommands) return 3000;
  // KST hour check (UTC+9)
  const kstHour = new Date(nowMs + 9 * 60 * 60 * 1000).getUTCHours();
  if (kstHour >= 22 || kstHour < 7) return 60_000; // Overnight quiet polling
  return 15_000; // Clinic hours standard polling
}

export function defaultAgentPresence(): AzitAgentPresenceRecord {
  return {
    agentVersion: "",
    pcLabel: "",
    osInfo: "",
    emrMode: "okchart",
    okchartRunning: false,
    okchartAssistEnabled: false,
    sigmaReachable: false,
    sigmaEnabled: false,
    sessionLocked: false,
    idleSeconds: 0,
    syncing: false,
    watchFolderName: "아지트",
    watchDownloadsEnabled: false,
    noSleepEnabled: false,
    lastHeartbeatAt: null,
  };
}
