'use client';

import React, { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowUpRight, Loader2, Send, X } from 'lucide-react';
import toast from 'react-hot-toast';
import PartnerAvatar from '@/components/ai-partner/PartnerAvatar';
import { DEFAULT_PARTNER_CHARACTER } from '@/lib/partnerCharacterCatalog';
import type { PartnerCharacterConfig, PartnerChatMessage } from '@/types/aiPartner';

export default function FloatingMiniPartner() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [input, setInput] = useState('');
  const [openCount, setOpenCount] = useState(0);
  const [pendingApprovalCount, setPendingApprovalCount] = useState(0);
  const [messages, setMessages] = useState<PartnerChatMessage[]>([]);
  const [character, setCharacter] = useState<PartnerCharacterConfig>(DEFAULT_PARTNER_CHARACTER);

  const isHidden = pathname?.startsWith('/ai-partner');

  useEffect(() => {
    if (isHidden) return;
    let active = true;
    fetch('/api/ai-partner', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.ok || !data?.store) return;
        const openIssues = (data.store.issues || []).filter(
          (i: any) => i.status === 'open' || i.status === 'in_progress'
        );
        const pendingApr = (data.store.approvalQueue || []).filter(
          (b: any) => b.status === 'pending'
        );
        setOpenCount(openIssues.length);
        setPendingApprovalCount(pendingApr.length);
        setMessages((data.store.messages || []).slice(-6));
        if (data.store.character) setCharacter(data.store.character);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isHidden, pathname]);

  if (isHidden) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;
    setInput('');
    setLoading(true);
    const contextPrefix = `[현재 보는 화면: ${pathname}] `;
    setMessages((prev) => [
      ...prev,
      { id: `tmp_${Date.now()}`, role: 'user', content: text, createdAt: new Date().toISOString() },
    ]);

    try {
      const res = await fetch('/api/ai-partner/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: contextPrefix + text, mode: 'fast' }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || '응답 실패');
      setMessages((data.store?.messages || []).slice(-8));
      const pendingApr = (data.store?.approvalQueue || []).filter(
        (b: any) => b.status === 'pending'
      );
      setPendingApprovalCount(pendingApr.length);
      if (data.reply?.createdApprovalBatchId) {
        toast.success('문자 결재 카드가 올라왔습니다! 작업실에서 승인 발송해 주세요.');
      }
    } catch (err: any) {
      toast.error(err?.message || '대화 오류');
    } finally {
      setLoading(false);
    }
  };

  const badgeTotal = openCount + pendingApprovalCount;

  return (
    <div className="fixed bottom-6 right-6 z-40 print:hidden">
      {open ? (
        <div className="w-[360px] max-w-[calc(100vw-2rem)] h-[460px] rounded-3xl bg-[#06261A] border border-amber-300/35 shadow-2xl flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-white/10 bg-[#041D14] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <PartnerAvatar
                avatar={character.avatar}
                state={loading ? 'thinking' : input.trim() ? 'listening' : 'idle'}
                size="xs"
                preferMotion
              />
              <div className="min-w-0">
                <p className="text-xs font-black text-amber-300 truncate">
                  {character.name || '아지트'}
                </p>
                <p className="text-[10px] text-white/55 mt-0.5">
                  미해결 {openCount}건 · 결재 대기 {pendingApprovalCount}건
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  router.push('/ai-partner');
                }}
                className="text-[10px] font-bold px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white inline-flex items-center gap-0.5"
              >
                전체 <ArrowUpRight size={11} />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-full bg-white/5 hover:bg-white/15 text-white/70"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 custom-scrollbar">
            {messages.length === 0 ? (
              <p className="text-[11px] text-emerald-100/65 text-center py-8 leading-relaxed">
                어느 화면을 보든 편하게 물어보시거나
                <br />
                “VIP 문자 초안 올려줘” 처럼 바로 지시해 보세요!
              </p>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3 py-2 text-[11px] leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-amber-400/20 border border-amber-300/30 text-white'
                        : 'bg-[#041D14] border border-emerald-500/20 text-slate-200'
                    }`}
                  >
                    {m.content.replace(/^\[현재 보는 화면:[^\]]+\]\s*/, '').slice(0, 420)}
                  </div>
                </div>
              ))
            )}
            {loading && (
              <div className="flex items-center gap-1.5 text-[11px] text-emerald-200 px-2">
                <Loader2 size={12} className="animate-spin text-amber-400" /> 생각 중...
              </div>
            )}
          </div>

          <form onSubmit={handleSend} className="p-3 border-t border-white/10 bg-[#041D14] flex gap-1.5">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="궁금한 점이나 지시를 입력..."
              className="flex-1 bg-[#031C13] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-white/35 focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="px-3 py-2 rounded-xl bg-amber-400 text-[#031C13] font-black text-xs disabled:opacity-40"
            >
              <Send size={13} />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="relative inline-flex items-center gap-2 pl-2 pr-4 py-1.5 rounded-full bg-[#06261A] border border-amber-300/60 text-white text-xs font-black shadow-[0_8px_30px_rgba(251,191,36,0.28)] hover:scale-105 transition-transform"
        >
          <PartnerAvatar
            avatar={character.avatar}
            state={loading ? 'thinking' : 'idle'}
            size="xs"
            preferMotion
          />
          <span>{character.name || '아지트'}</span>
          {badgeTotal > 0 && (
            <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black">
              {badgeTotal}
            </span>
          )}
        </button>
      )}
    </div>
  );
}
