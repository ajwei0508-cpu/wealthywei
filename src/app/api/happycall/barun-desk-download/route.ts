import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { NextRequest, NextResponse } from "next/server";
import { requireClinicAuth } from "@/lib/serverSecurity";
import {
  decryptSecret,
  issueBarunDeskToken,
  readClinicHappyCallStore,
} from "@/lib/happycallStore";

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

interface ZipEntry {
  name: string;
  data: Buffer;
}

/**
 * Pure Node.js standard ZIP builder with UTF-8 flag (0x0800) for clean Korean filenames on Windows.
 */
function buildZipArchive(entries: ZipEntry[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((Math.floor(now.getSeconds() / 2)) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name.replace(/\\/g, "/"), "utf8");
    const rawBuf = entry.data;
    const compBuf = zlib.deflateRawSync(rawBuf);
    const crc = crc32(rawBuf);
    const flags = 0x0800; // UTF-8 filename encoding

    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(flags, 6);
    lh.writeUInt16LE(8, 8); // deflate
    lh.writeUInt16LE(dosTime, 10);
    lh.writeUInt16LE(dosDate, 12);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(compBuf.length, 18);
    lh.writeUInt32LE(rawBuf.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    lh.writeUInt16LE(0, 28);
    localParts.push(lh, nameBuf, compBuf);

    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(flags, 8);
    cd.writeUInt16LE(8, 10);
    cd.writeUInt16LE(dosTime, 12);
    cd.writeUInt16LE(dosDate, 14);
    cd.writeUInt32LE(crc, 16);
    cd.writeUInt32LE(compBuf.length, 20);
    cd.writeUInt32LE(rawBuf.length, 24);
    cd.writeUInt16LE(nameBuf.length, 28);
    cd.writeUInt16LE(0, 30);
    cd.writeUInt16LE(0, 32);
    cd.writeUInt16LE(0, 34);
    cd.writeUInt16LE(0, 36);
    cd.writeUInt32LE(0, 38);
    cd.writeUInt32LE(offset, 42);
    centralParts.push(cd, nameBuf);

    offset += lh.length + nameBuf.length + compBuf.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

const PACKAGE_FILES = [
  "azit-agent.mjs",
  "barun-desk.mjs",
  "azit-boot.ps1",
  "azit-tray.ps1",
  "okchart-assist.ps1",
  "install-azit.ps1",
  "아지트_원클릭설치.bat",
  "아지트_실행.bat",
  "사용설명서.txt",
  "assets/azit-icon.ico",
  "assets/azit-mascot.png",
];

export async function GET(req: NextRequest) {
  const auth = await requireClinicAuth({ allowStaff: false });
  if (!auth.ok) return auth.response;

  try {
    const store = await readClinicHappyCallStore(auth.clinicEmail);
    let syncToken = store.sync.tokenPlainEnc ? decryptSecret(store.sync.tokenPlainEnc) : "";

    // Auto-issue token if this clinic doesn't have one yet (true 1-click experience)
    if (!syncToken || !store.sync.tokenHash) {
      const issued = await issueBarunDeskToken(auth.clinicEmail);
      syncToken = issued.rawToken;
    }

    const origin =
      req.headers.get("origin") ||
      (req.headers.get("host")
        ? `${req.headers.get("x-forwarded-proto") || "https"}://${req.headers.get("host")}`
        : process.env.NEXTAUTH_URL || "https://wealthywei.vercel.app");

    const prefilledConfig = {
      serverUrl: origin.replace(/\/+$/, ""),
      syncToken,
      emrMode: "okchart",
      watchDir: "",
      watchDownloads: true,
      noSleepEnabled: false,
      pollIntervalMs: 2000,
      sourceLabel: auth.clinicName ? `${auth.clinicName} (아지트 PC)` : "아지트 PC",
      okchartAssist: {
        enabled: false,
        buttonName: "",
        windowTitleHint: "OKChart",
        idleGuardSeconds: 10,
      },
      sigma: {
        enabled: false,
        serverUrl: "https://192.168.45.146:57443",
        apiKey: "",
        lookbackDays: 14,
        futureReservationDays: 14,
        intervalMinutes: 10,
      },
    };

    const baseDir = path.join(process.cwd(), "barun-desk");
    const entries: ZipEntry[] = [];

    for (const rel of PACKAGE_FILES) {
      const abs = path.join(baseDir, rel);
      if (fs.existsSync(abs)) {
        entries.push({
          name: `Azit/${rel}`,
          data: fs.readFileSync(abs),
        });
      }
    }

    entries.push({
      name: "Azit/azit-config.json",
      data: Buffer.from(JSON.stringify(prefilledConfig, null, 2) + "\n", "utf8"),
    });

    const zipBuf = buildZipArchive(entries);
    const encodedName = encodeURIComponent("Azit_원클릭설치.zip");

    return new NextResponse(new Uint8Array(zipBuf), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="Azit-Setup.zip"; filename*=UTF-8''${encodedName}`,
        "Content-Length": String(zipBuf.length),
        "Cache-Control": "private, no-store, max-age=0",
      },
    });
  } catch (err: any) {
    console.error("GET /api/happycall/barun-desk-download error:", err);
    return NextResponse.json(
      { error: err?.message || "아지트 PC 설치 패키지 생성 오류" },
      { status: 500 }
    );
  }
}
