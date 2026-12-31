import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "바른 아지트 - 한의원 AI 경영 비서",
    short_name: "바른 아지트",
    description:
      "한의원 원장님과 임직원을 위한 AI 경영 분석, 재내원 관리, 채용·직원 교육 전용 업무 앱",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    lang: "ko",
    background_color: "#031C13",
    theme_color: "#031C13",
    categories: ["business", "productivity"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "AI 경영 비서",
        short_name: "AI 비서",
        url: "/ai-partner",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "재내원 시스템",
        short_name: "재내원",
        url: "/happycall",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "나 설명서 & 진화",
        short_name: "직업찾기",
        url: "/career-finder",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}
