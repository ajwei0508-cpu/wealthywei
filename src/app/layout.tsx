import type { Metadata, Viewport } from "next";
import "./globals.css";
import "@fontsource/pretendard/index.css";
import { DataProvider } from "@/context/DataContext";
import { VideoHistoryProvider } from "@/context/VideoHistoryContext";
import AuthProvider from "@/components/AuthProvider";
import AnalyticsProvider from "@/components/AnalyticsProvider";
import PwaRegistrar from "@/components/PwaRegistrar";
import { Toaster } from "react-hot-toast";

export const viewport: Viewport = {
  themeColor: "#031C13",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "바른 아지트 | 한의원 AI 경영 동반자",
  description: "원장님과 임직원을 위한 한의원 AI 경영 관리 파트너, 바른 아지트",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "바른 아지트",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="antialiased font-pretendard">
        <PwaRegistrar />
        <AuthProvider>
          <VideoHistoryProvider>
            <DataProvider>
              <AnalyticsProvider>
                {children}
                <Toaster position="top-center" />
              </AnalyticsProvider>
            </DataProvider>
          </VideoHistoryProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
