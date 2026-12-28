import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: false,
  },
  outputFileTracingIncludes: {
    "/api/happycall/barun-desk-download": [
      "./barun-desk/azit-agent.mjs",
      "./barun-desk/barun-desk.mjs",
      "./barun-desk/azit-boot.ps1",
      "./barun-desk/azit-tray.ps1",
      "./barun-desk/okchart-assist.ps1",
      "./barun-desk/install-azit.ps1",
      "./barun-desk/아지트_원클릭설치.bat",
      "./barun-desk/아지트_실행.bat",
      "./barun-desk/사용설명서.txt",
      "./barun-desk/assets/*",
    ],
  },
  outputFileTracingExcludes: {
    "/api/happycall/barun-desk-download": [
      "./barun-desk/barun-desk-config.json",
      "./barun-desk/azit-config.json",
      "./barun-desk/uploaded-hashes.json",
    ],
  },
};

export default nextConfig;
