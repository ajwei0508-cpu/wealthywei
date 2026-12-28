import type { Metadata } from "next";
import "./globals.css";
import "@fontsource/pretendard/index.css";
import { DataProvider } from "@/context/DataContext";
import { VideoHistoryProvider } from "@/context/VideoHistoryContext";
import AuthProvider from "@/components/AuthProvider";
import AnalyticsProvider from "@/components/AnalyticsProvider";
import { Toaster } from "react-hot-toast";


export const metadata: Metadata = {
  title: "아지트 | 한의원 AI 경영 동반자",
  description: "원장님만을 위한 한의원 AI 경영 파트너, 아지트",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="antialiased font-pretendard">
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
