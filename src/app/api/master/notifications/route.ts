import { NextResponse } from "next/server";
import { requireClinicAuth, requireMaster } from "@/lib/serverSecurity";
import { readPrivateJson, writePrivateJson } from "@/lib/privateJsonStore";

const STORAGE_PATH = "system/notifications.json";
const SEED_PATH = "src/data/notifications.json";

export async function GET() {
  const auth = await requireMaster();
  if (!auth.ok) return auth.response;

  try {
    const notifications = await readPrivateJson<any[]>(STORAGE_PATH, [], SEED_PATH);
    return NextResponse.json(Array.isArray(notifications) ? notifications : []);
  } catch {
    return NextResponse.json({ error: "Failed to read notifications" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireClinicAuth({ allowStaff: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const month = String(body.month || "").slice(0, 20);
    const emrType = String(body.emrType || "EMR").slice(0, 40);

    // Always bind notification identity to the verified session (prevents spoofing)
    const user = auth.realName || auth.session.user?.name || "사용자";
    const email = auth.loggedInEmail;

    const current = await readPrivateJson<any[]>(STORAGE_PATH, [], SEED_PATH);
    const notifications = Array.isArray(current) ? [...current] : [];

    const id = notifications.length > 0 ? Math.max(...notifications.map((n: any) => Number(n.id) || 0)) + 1 : 1;

    const notification = {
      id,
      user,
      email,
      month,
      emrType,
      message: `${user}(${email})님이 ${month}월 ${emrType} 매출 통계를 업로드했습니다.`,
      createdAt: new Date().toISOString(),
      read: false,
    };

    notifications.unshift(notification);
    await writePrivateJson(STORAGE_PATH, notifications.slice(0, 300));

    // External webhook dispatch (Slack or Telegram)
    const slackWebhook = process.env.SLACK_WEBHOOK_URL;
    const telegramToken = process.env.TELEGRAM_BOT_TOKEN;
    const telegramChatId = process.env.TELEGRAM_CHAT_ID;

    if (slackWebhook) {
      fetch(slackWebhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: `🚀 [바른컨설팅 알림]\n${notification.message}` }),
      }).catch((err) => console.error("Slack notify error", err));
    }

    if (telegramToken && telegramChatId) {
      const url = `https://api.telegram.org/bot${telegramToken}/sendMessage`;
      fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: telegramChatId,
          text: `🚀 [바른컨설팅 알림]\n${notification.message}`,
        }),
      }).catch((err) => console.error("Telegram notify error", err));
    }

    return NextResponse.json(notification);
  } catch {
    return NextResponse.json({ error: "Failed to write notification" }, { status: 500 });
  }
}

export async function PATCH() {
  const auth = await requireMaster();
  if (!auth.ok) return auth.response;

  try {
    const current = await readPrivateJson<any[]>(STORAGE_PATH, [], SEED_PATH);
    const updated = (Array.isArray(current) ? current : []).map((n: any) => ({
      ...n,
      read: true,
    }));
    await writePrivateJson(STORAGE_PATH, updated);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to update notifications" }, { status: 500 });
  }
}
