import { NextResponse } from "next/server";
import { requireClinicAuth } from "@/lib/serverSecurity";
import { readPrivateJson, writePrivateJson } from "@/lib/privateJsonStore";

const STORAGE_PATH = "system/requests.json";
const SEED_PATH = "src/data/requests.json";

async function getRequests(): Promise<any[]> {
  const data = await readPrivateJson<any[]>(STORAGE_PATH, [], SEED_PATH);
  return Array.isArray(data) ? data : [];
}

async function saveRequests(requests: any[]) {
  await writePrivateJson(STORAGE_PATH, requests);
}

export async function GET() {
  const auth = await requireClinicAuth({ allowStaff: true });
  if (!auth.ok) return auth.response;

  try {
    return NextResponse.json(await getRequests());
  } catch (error) {
    console.error("Error reading requests:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await requireClinicAuth({ allowStaff: true });
  if (!auth.ok) return auth.response;

  try {
    const newRequest = await request.json();
    const title = String(newRequest.title || "").trim().slice(0, 120);
    const content = String(newRequest.content || "").trim().slice(0, 4000);
    if (!title || !content) {
      return NextResponse.json({ error: "제목과 내용을 모두 입력해주세요." }, { status: 400 });
    }

    const requests = await getRequests();
    const id = requests.length > 0 ? Math.max(...requests.map((r: any) => Number(r.id) || 0)) + 1 : 1;
    const date = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().split("T")[0];

    const requestToAdd = {
      id,
      title,
      content,
      author: auth.realName || auth.session.user?.name || "원장님",
      authorEmail: auth.loggedInEmail,
      date,
      status: "pending",
      likes: 0,
      likedBy: [],
      comments: [],
    };

    requests.unshift(requestToAdd);
    await saveRequests(requests);

    return NextResponse.json({ success: true, data: requestToAdd });
  } catch (error) {
    console.error("Error adding request:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const auth = await requireClinicAuth({ allowStaff: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const requests = await getRequests();

    const index = requests.findIndex((r: any) => r.id === body.id);
    if (index === -1) return NextResponse.json({ error: "Not Found" }, { status: 404 });

    if (body.action === "like") {
      // Enforce verified session identity for likes
      const user = auth.loggedInEmail;
      if (!requests[index].likedBy) requests[index].likedBy = [];
      if (!requests[index].likes) requests[index].likes = 0;

      if (requests[index].likedBy.includes(user)) {
        requests[index].likedBy = requests[index].likedBy.filter((u: string) => u !== user);
        requests[index].likes = Math.max(0, requests[index].likes - 1);
      } else {
        requests[index].likedBy.push(user);
        requests[index].likes += 1;
      }
    } else if (body.action === "comment") {
      const commentContent = String(body.comment?.content || "").trim().slice(0, 1500);
      if (!commentContent) {
        return NextResponse.json({ error: "댓글 내용을 입력해주세요." }, { status: 400 });
      }
      if (!requests[index].comments) requests[index].comments = [];
      const commentId =
        requests[index].comments.length > 0
          ? Math.max(...requests[index].comments.map((c: any) => Number(c.id) || 0)) + 1
          : 1;
      requests[index].comments.push({
        id: commentId,
        author: auth.realName || auth.session.user?.name || "원장님",
        authorEmail: auth.loggedInEmail,
        content: commentContent,
        date: new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().split("T")[0],
      });
    } else if (body.action === "status") {
      if (!auth.isMaster) {
        return NextResponse.json({ error: "상태 변경은 마스터 관리자만 가능합니다." }, { status: 403 });
      }
      requests[index].status = String(body.status || "pending").slice(0, 30);
    } else {
      return NextResponse.json({ error: "지원하지 않는 작업입니다." }, { status: 400 });
    }

    await saveRequests(requests);
    return NextResponse.json({ success: true, data: requests[index] });
  } catch (error) {
    console.error("Error updating request:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const auth = await requireClinicAuth({ allowStaff: true });
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const id = parseInt(searchParams.get("id") || "0", 10);

    const requests = await getRequests();
    const target = requests.find((r: any) => r.id === id);
    if (!target) {
      return NextResponse.json({ error: "Not Found" }, { status: 404 });
    }

    const isAuthor =
      Boolean(target.authorEmail) &&
      String(target.authorEmail).toLowerCase() === auth.loggedInEmail;
    if (!auth.isMaster && !isAuthor) {
      return NextResponse.json({ error: "본인 작성 글 또는 관리자만 삭제할 수 있습니다." }, { status: 403 });
    }

    const filtered = requests.filter((r: any) => r.id !== id);
    await saveRequests(filtered);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting request:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
