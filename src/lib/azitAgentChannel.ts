import crypto from "crypto";
import { emailToSafeFolder } from "@/lib/serverSecurity";
import {
  readDirectorEncryptedJson,
  writeDirectorEncryptedJson,
} from "@/lib/privateJsonStore";
import {
  AzitAgentChannelPublic,
  AzitAgentChannelStoreData,
  AzitAgentCommandRecord,
  AzitAgentCommandType,
  COMMAND_TTL_MS,
  MAX_COMMAND_HISTORY,
  MAX_QUEUED_COMMANDS,
  computeAdaptivePollHintMs,
  computeAgentPresenceState,
  defaultAgentPresence,
  sanitizeHeartbeatPayload,
  validateAgentCommandInput,
} from "@/lib/azitAgentProtocol";

export * from "@/lib/azitAgentProtocol";

function channelStoragePath(clinicEmail: string): string {
  return `azit-agent/${emailToSafeFolder(clinicEmail)}/channel.json`;
}

function defaultChannelStore(clinicEmail: string): AzitAgentChannelStoreData {
  return {
    clinicEmail: clinicEmail.toLowerCase().trim(),
    presence: defaultAgentPresence(),
    commands: [],
    updatedAt: new Date().toISOString(),
  };
}

function expireStaleCommands(
  commands: AzitAgentCommandRecord[],
  nowMs: number
): AzitAgentCommandRecord[] {
  const nowIso = new Date(nowMs).toISOString();
  return (commands || []).map((cmd) => {
    if (
      cmd.status === "queued" ||
      cmd.status === "claimed" ||
      cmd.status === "running"
    ) {
      const exp = Date.parse(cmd.expiresAt);
      if (Number.isFinite(exp) && nowMs > exp) {
        return {
          ...cmd,
          status: "expired",
          finishedAt: nowIso,
          resultSummary:
            cmd.resultSummary ||
            "한의원 PC 응답 시간이 지나 자동 종료되었습니다. PC의 아지트 아이콘을 확인해 주세요.",
        };
      }
    }
    return cmd;
  });
}

function toPublicChannel(
  data: AzitAgentChannelStoreData,
  nowMs = Date.now()
): AzitAgentChannelPublic {
  const commands = expireStaleCommands(data.commands || [], nowMs);
  const { onlineState, secondsAgo } = computeAgentPresenceState(
    data.presence?.lastHeartbeatAt,
    nowMs
  );

  const activeCommand =
    commands.find(
      (c) =>
        c.status === "queued" ||
        c.status === "claimed" ||
        c.status === "running" ||
        c.status === "awaiting_user_save"
    ) || null;

  return {
    presence: {
      ...(data.presence || defaultAgentPresence()),
      onlineState,
      secondsAgo,
    },
    activeCommand,
    recentCommands: commands.slice(0, 12),
  };
}

/**
 * 원장님 전용 암호화 원격 채널 상태 조회 (<4 KB, happycallStore와 완전 분리)
 */
export async function readAzitAgentChannel(
  clinicEmail: string
): Promise<AzitAgentChannelPublic> {
  const cleanEmail = clinicEmail.toLowerCase().trim();
  const data = await readDirectorEncryptedJson<AzitAgentChannelStoreData>(
    cleanEmail,
    channelStoragePath(cleanEmail),
    defaultChannelStore(cleanEmail)
  );
  return toPublicChannel(data);
}

/**
 * 휴대폰·웹에서 한의원 PC 아지트로 화이트리스트 원격 명령 등록 (원장님 전용)
 */
export async function enqueueAzitAgentCommand(
  clinicEmail: string,
  rawType: unknown,
  rawParams: unknown,
  requestedBy = "원장님"
): Promise<
  | {
      ok: true;
      command: AzitAgentCommandRecord;
      coalesced: boolean;
      channel: AzitAgentChannelPublic;
    }
  | { ok: false; error: string }
> {
  const validated = validateAgentCommandInput(rawType, rawParams);
  if (!validated.ok) {
    return { ok: false, error: validated.error };
  }

  const cleanEmail = clinicEmail.toLowerCase().trim();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const data = await readDirectorEncryptedJson<AzitAgentChannelStoreData>(
    cleanEmail,
    channelStoragePath(cleanEmail),
    defaultChannelStore(cleanEmail)
  );

  const commands = expireStaleCommands(data.commands || [], nowMs);

  // Coalesce identical active command so rapid double-taps never stack
  const existingActive = commands.find(
    (c) =>
      c.type === validated.type &&
      (c.status === "queued" || c.status === "claimed" || c.status === "running")
  );
  if (existingActive) {
    return {
      ok: true,
      command: existingActive,
      coalesced: true,
      channel: toPublicChannel({ ...data, commands }, nowMs),
    };
  }

  const activeCount = commands.filter(
    (c) => c.status === "queued" || c.status === "claimed" || c.status === "running"
  ).length;
  if (activeCount >= MAX_QUEUED_COMMANDS) {
    return {
      ok: false,
      error: "진행 중인 원격 요청이 많습니다. 잠시 후 다시 시도해 주세요.",
    };
  }

  const newCmd: AzitAgentCommandRecord = {
    id: `cmd_${crypto.randomBytes(8).toString("hex")}`,
    type: validated.type,
    params: validated.params,
    status: "queued",
    createdAt: nowIso,
    expiresAt: new Date(nowMs + COMMAND_TTL_MS).toISOString(),
    claimedAt: null,
    finishedAt: null,
    requestedBy: String(requestedBy || "원장님").slice(0, 24),
  };

  const nextData: AzitAgentChannelStoreData = {
    clinicEmail: cleanEmail,
    presence: data.presence || defaultAgentPresence(),
    commands: [newCmd, ...commands].slice(0, MAX_COMMAND_HISTORY),
    updatedAt: nowIso,
  };

  await writeDirectorEncryptedJson(
    cleanEmail,
    channelStoragePath(cleanEmail),
    nextData
  );

  return {
    ok: true,
    command: newCmd,
    coalesced: false,
    channel: toPublicChannel(nextData, nowMs),
  };
}

/**
 * 한의원 PC 아지트가 15초마다 호출하는 아웃바운드 하트비트 + 명령 수신 처리
 */
export async function processAzitAgentHeartbeat(
  clinicEmail: string,
  rawPayload: unknown
): Promise<{
  ok: true;
  serverTime: string;
  commands: AzitAgentCommandRecord[];
  pollHintMs: number;
}> {
  const cleanEmail = clinicEmail.toLowerCase().trim();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const { presence, acks } = sanitizeHeartbeatPayload(rawPayload, nowIso);
  const data = await readDirectorEncryptedJson<AzitAgentChannelStoreData>(
    cleanEmail,
    channelStoragePath(cleanEmail),
    defaultChannelStore(cleanEmail)
  );

  let commands = expireStaleCommands(data.commands || [], nowMs);

  // 1. Apply ACKs from clinic PC
  if (acks.length > 0) {
    const ackMap = new Map(acks.map((a) => [a.id, a]));
    commands = commands.map((cmd) => {
      const ack = ackMap.get(cmd.id);
      if (!ack) return cmd;
      return {
        ...cmd,
        status: ack.status,
        resultSummary: ack.resultSummary ?? cmd.resultSummary,
        errorCode: ack.errorCode ?? cmd.errorCode,
        finishedAt: ack.finishedAt ?? cmd.finishedAt,
      };
    });
  }

  // 2. Claim queued commands for delivery
  const toDeliver: AzitAgentCommandRecord[] = [];
  commands = commands.map((cmd) => {
    if (cmd.status === "queued") {
      const claimed: AzitAgentCommandRecord = {
        ...cmd,
        status: "claimed",
        claimedAt: nowIso,
      };
      toDeliver.push(claimed);
      return claimed;
    }
    return cmd;
  });

  const hasActive = commands.some(
    (c) =>
      c.status === "queued" ||
      c.status === "claimed" ||
      c.status === "running" ||
      c.status === "awaiting_user_save"
  );

  const nextData: AzitAgentChannelStoreData = {
    clinicEmail: cleanEmail,
    presence,
    commands: commands.slice(0, MAX_COMMAND_HISTORY),
    updatedAt: nowIso,
  };

  await writeDirectorEncryptedJson(
    cleanEmail,
    channelStoragePath(cleanEmail),
    nextData
  );

  return {
    ok: true,
    serverTime: nowIso,
    commands: toDeliver,
    pollHintMs: computeAdaptivePollHintMs(hasActive, nowMs),
  };
}

/**
 * 폴더 업로드가 성공했을 때 'awaiting_user_save' 대기 중이던 원격 요청이 있으면 자동 완료 처리
 */
export async function resolveAwaitingSaveCommandsOnUpload(
  clinicEmail: string,
  summaryText: string
): Promise<void> {
  try {
    const cleanEmail = clinicEmail.toLowerCase().trim();
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const data = await readDirectorEncryptedJson<AzitAgentChannelStoreData>(
      cleanEmail,
      channelStoragePath(cleanEmail),
      defaultChannelStore(cleanEmail)
    );
    const hasAwaiting = (data.commands || []).some(
      (c) => c.status === "awaiting_user_save" || c.status === "running"
    );
    if (!hasAwaiting) return;

    const updated = (data.commands || []).map((c) =>
      c.status === "awaiting_user_save"
        ? {
            ...c,
            status: "completed" as const,
            finishedAt: nowIso,
            resultSummary: summaryText.slice(0, 200),
          }
        : c
    );
    await writeDirectorEncryptedJson(cleanEmail, channelStoragePath(cleanEmail), {
      ...data,
      commands: updated.slice(0, MAX_COMMAND_HISTORY),
      updatedAt: nowIso,
    });
  } catch {
    // Non-fatal
  }
}

export function describeAgentCommandKo(type: AzitAgentCommandType): string {
  switch (type) {
    case "ping":
      return "PC 연결 확인";
    case "scan_folders":
      return "오케이차트 폴더 즉시 확인";
    case "okchart_assist_export":
      return "오케이차트 최신 차트 수집";
    case "sigma_sync":
      return "시그마 차트 즉시 동기화";
    case "status_report":
      return "PC 상태 점검";
  }
}
