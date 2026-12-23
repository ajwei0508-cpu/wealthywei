import { NextResponse } from "next/server";
import { requireClinicAuth, requireMaster } from "@/lib/serverSecurity";
import { readPrivateJson, writePrivateJson } from "@/lib/privateJsonStore";

const STORAGE_PATH = "system/notices.json";
const SEED_PATH = "src/data/notices.json";

export async function GET() {
  const auth = await requireClinicAuth({ allowStaff: true });
  if (!auth.ok) return auth.response;

  try {
    const notices = await readPrivateJson<any[]>(STORAGE_PATH, [], SEED_PATH);
    return NextResponse.json(Array.isArray(notices) ? notices : []);
  } catch {
    return NextResponse.json({ error: "Failed to read notices" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireMaster();
  if (!auth.ok) return auth.response;

  try {
    const { title, content, isNew } = await req.json();
    const cleanTitle = String(title || "").trim().slice(0, 150);
    const cleanContent = String(content || "").trim().slice(0, 10000);
    if (!cleanTitle || !cleanContent) {
      return NextResponse.json({ error: "제목과 내용을 모두 입력해주세요." }, { status: 400 });
    }

    const current = await readPrivateJson<any[]>(STORAGE_PATH, [], SEED_PATH);
    const notices = Array.isArray(current) ? [...current] : [];

    const id = notices.length > 0 ? Math.max(...notices.map((n: any) => Number(n.id) || 0)) + 1 : 1;
    const dateStr = new Date(Date.now() + 9 * 60 * 60 * 1000)
      .toISOString()
      .split("T")[0]
      .replace(/-/g, ".");

    const notice = {
      id,
      title: cleanTitle,
      content: cleanContent,
      date: dateStr,
      isNew: isNew ?? true,
    };

    notices.unshift(notice);
    await writePrivateJson(STORAGE_PATH, notices);

    return NextResponse.json(notice);
  } catch {
    return NextResponse.json({ error: "Failed to write notice" }, { status: 500 });
  }
}
