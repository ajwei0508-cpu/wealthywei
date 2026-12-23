"use client";

import React, { useEffect, useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Bell, ChevronRight, Calendar, Plus, Loader2, X } from "lucide-react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";

interface Notice {
  id: number;
  title: string;
  content: string;
  date: string;
  isNew: boolean;
}

export default function NoticePage() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedNotice, setSelectedNotice] = useState<Notice | null>(null);
  const { data: session } = useSession();
  const router = useRouter();

  const masterEmail = process.env.NEXT_PUBLIC_MASTER_EMAIL || "wei0508@naver.com";
  const isMaster = session?.user?.email?.toLowerCase() === masterEmail.toLowerCase();

  useEffect(() => {
    fetch("/api/notices")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setNotices(list);
        setLoading(false);
        if (session?.user?.email && list.length > 0) {
          const latestId = Math.max(...list.map((n: any) => Number(n.id) || 0));
          localStorage.setItem(`read_notice_${session.user.email}`, latestId.toString());
        }
      })
      .catch((err) => {
        console.error(err);
        setLoading(false);
      });
  }, [session?.user?.email]);

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-[#031C13] text-white font-sans p-8 md:p-12 lg:p-20">
        <div className="max-w-5xl mx-auto space-y-12">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-emerald-600/10 rounded-2xl flex items-center justify-center border border-emerald-600/20">
                  <Bell size={24} className="text-amber-400" />
                </div>
                <h1 className="text-4xl font-black tracking-tight">공지사항</h1>
              </div>
              <p className="text-slate-400 font-medium text-lg ml-16">
                바른컨설팅의 새로운 소식과 업데이트를 확인하세요.
              </p>
            </div>

            {isMaster && (
              <button
                onClick={() => router.push("/notice/write")}
                className="flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold transition-all shadow-lg shadow-emerald-500/20 active:scale-95"
              >
                <Plus size={18} />
                공지사항 작성
              </button>
            )}
          </div>

          {/* Notice List */}
          <div className="bg-[#083021]/80 backdrop-blur-2xl border border-white/10 rounded-3xl overflow-hidden shadow-2xl min-h-[400px]">
            {loading ? (
              <div className="h-[400px] flex items-center justify-center">
                <Loader2 size={32} className="text-amber-500 animate-spin" />
              </div>
            ) : notices.length === 0 ? (
              <div className="h-[400px] flex flex-col items-center justify-center text-white/50 gap-4">
                <Bell size={48} className="opacity-20" />
                <p className="font-medium text-lg">등록된 공지사항이 없습니다.</p>
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {notices.map((notice) => (
                  <button
                    key={notice.id}
                    type="button"
                    onClick={() => setSelectedNotice(notice)}
                    className="w-full text-left group flex flex-col md:flex-row md:items-center justify-between p-6 hover:bg-white/5 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-4 mb-2 md:mb-0">
                      <div className="w-12 flex-shrink-0 flex justify-center">
                        {notice.isNew ? (
                          <span className="px-2 py-1 rounded bg-emerald-600/20 text-amber-400 text-[10px] font-black uppercase tracking-wider border border-emerald-600/30">
                            NEW
                          </span>
                        ) : (
                          <span className="text-white/50 text-sm font-bold">{notice.id}</span>
                        )}
                      </div>
                      <h3 className="text-lg font-bold text-slate-200 group-hover:text-white transition-colors">
                        {notice.title}
                      </h3>
                    </div>

                    <div className="flex items-center gap-6 ml-16 md:ml-0 text-slate-400">
                      <div className="flex items-center gap-2 text-sm font-medium">
                        <Calendar size={14} className="opacity-50" />
                        {notice.date}
                      </div>
                      <ChevronRight
                        size={16}
                        className="opacity-40 group-hover:opacity-100 group-hover:translate-x-1 transition-all text-amber-400"
                      />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Notice Detail Modal */}
      {selectedNotice && (
        <div
          className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedNotice(null)}
        >
          <div
            className="w-full max-w-2xl bg-[#083021] border border-white/15 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b border-white/10 bg-[#0B3A28] flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  {selectedNotice.isNew && (
                    <span className="px-2 py-0.5 rounded bg-emerald-600/30 text-amber-300 text-[10px] font-black border border-emerald-500/30">
                      NEW
                    </span>
                  )}
                  <span className="flex items-center gap-1">
                    <Calendar size={12} /> {selectedNotice.date}
                  </span>
                </div>
                <h2 className="text-xl md:text-2xl font-black text-white leading-snug">
                  {selectedNotice.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNotice(null)}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors shrink-0"
                aria-label="닫기"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-6 md:p-8 overflow-y-auto flex-1 bg-[#031C13]/50">
              <div className="text-slate-200 text-[15px] leading-relaxed whitespace-pre-wrap break-keep">
                {selectedNotice.content || "본문 내용이 없습니다."}
              </div>
            </div>
            <div className="p-4 border-t border-white/10 bg-[#0B3A28] flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedNotice(null)}
                className="px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-sm font-bold transition-colors"
              >
                확인
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
