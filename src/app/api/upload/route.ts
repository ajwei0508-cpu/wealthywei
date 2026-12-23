import { NextRequest, NextResponse } from "next/server";
import {
  emailToSafeFolder,
  requireClinicAuth,
  sanitizeStorageSegment,
  supabaseAdmin,
} from "@/lib/serverSecurity";

const PRIVATE_UPLOAD_BUCKET = "survey-private";
const MAX_FILE_BYTES = 50 * 1024 * 1024; // 50MB
const ALLOWED_EXTS = new Set([
  "pdf",
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "xlsx",
  "xls",
  "csv",
  "doc",
  "docx",
  "ppt",
  "pptx",
  "hwp",
  "hwpx",
  "zip",
  "txt",
]);

let bucketReady = false;

async function ensurePrivateUploadBucket() {
  if (bucketReady) return;
  const { data: buckets } = await supabaseAdmin.storage.listBuckets();
  if (!buckets?.some((b) => b.name === PRIVATE_UPLOAD_BUCKET)) {
    await supabaseAdmin.storage.createBucket(PRIVATE_UPLOAD_BUCKET, {
      public: false,
    });
  }
  bucketReady = true;
}

export async function GET(req: NextRequest) {
  const auth = await requireClinicAuth({ allowStaff: false });
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const rawPath = String(searchParams.get("path") || "").trim();

    if (!rawPath || rawPath.includes("..") || rawPath.includes("\\") || rawPath.includes("\0")) {
      return NextResponse.json({ error: "유효하지 않은 파일 경로입니다." }, { status: 400 });
    }

    const parts = rawPath.split("/").filter(Boolean);
    if (parts.length < 2) {
      return NextResponse.json({ error: "유효하지 않은 파일 경로입니다." }, { status: 400 });
    }

    const ownerFolder = parts[0];
    const myFolder = emailToSafeFolder(auth.clinicEmail);
    if (!auth.isMaster && ownerFolder !== myFolder) {
      return NextResponse.json({ error: "본인 한의원 파일만 열람할 수 있습니다." }, { status: 403 });
    }

    await ensurePrivateUploadBucket();
    const { data, error } = await supabaseAdmin.storage
      .from(PRIVATE_UPLOAD_BUCKET)
      .download(parts.join("/"));

    if (error || !data) {
      return NextResponse.json({ error: "파일을 찾을 수 없습니다." }, { status: 404 });
    }

    const safeFileName = sanitizeStorageSegment(parts[parts.length - 1]) || "download";
    const arrayBuffer = await data.arrayBuffer();

    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": data.type || "application/octet-stream",
        "Content-Disposition": `inline; filename="${safeFileName}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err: any) {
    console.error("Private file GET error:", err);
    return NextResponse.json({ error: err?.message || "파일 열람 오류" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireClinicAuth({ allowStaff: false });
  if (!auth.ok) return auth.response;

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const rawPath = String(formData.get("path") || "workbook");

    if (!file) {
      return NextResponse.json({ error: "업로드할 파일이 없습니다." }, { status: 400 });
    }
    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json({ error: "50MB를 초과하는 파일은 업로드할 수 없습니다." }, { status: 400 });
    }

    const safeSection = sanitizeStorageSegment(rawPath);
    if (!safeSection) {
      return NextResponse.json({ error: "허용되지 않은 업로드 경로입니다." }, { status: 400 });
    }

    const origName = String(file.name || "file");
    const ext = (origName.split(".").pop() || "").toLowerCase();
    if (!ext || !ALLOWED_EXTS.has(ext)) {
      return NextResponse.json(
        { error: `허용되지 않은 파일 형식(.${ext || "unknown"})입니다.` },
        { status: 400 }
      );
    }

    const baseSafe = sanitizeStorageSegment(origName.replace(/\.[^.]+$/, "")) || "attachment";
    const ownerFolder = emailToSafeFolder(auth.clinicEmail);
    const storedPath = `${ownerFolder}/${safeSection}/${Date.now()}_${baseSafe}.${ext}`;

    await ensurePrivateUploadBucket();

    const buffer = Buffer.from(await file.arrayBuffer());
    const { data, error } = await supabaseAdmin.storage
      .from(PRIVATE_UPLOAD_BUCKET)
      .upload(storedPath, buffer, {
        contentType: file.type || "application/octet-stream",
        upsert: false,
      });

    if (error) throw error;

    const proxyUrl = `/api/upload?path=${encodeURIComponent(data.path)}`;
    return NextResponse.json({
      success: true,
      url: proxyUrl,
      path: data.path,
    });
  } catch (err: any) {
    console.error("Private upload error:", err);
    return NextResponse.json({ error: err?.message || "업로드 오류" }, { status: 500 });
  }
}
