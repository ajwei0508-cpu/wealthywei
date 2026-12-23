import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: false,
  },
  outputFileTracingIncludes: {
    "/api/happycall/barun-desk-download": [
      "./barun-desk/barun-desk.mjs",
      "./barun-desk/BarunDesk_실행.vbs",
      "./barun-desk/BarunDesk_실행.bat",
      "./barun-desk/바른데스크_원클릭설치.bat",
      "./barun-desk/install-barun-desk.ps1",
      "./barun-desk/사용설명서.txt",
      "./barun-desk/assets/*",
    ],
  },
  outputFileTracingExcludes: {
    "/api/happycall/barun-desk-download": [
      "./barun-desk/barun-desk-config.json",
    ],
  },
};

export default nextConfig;
