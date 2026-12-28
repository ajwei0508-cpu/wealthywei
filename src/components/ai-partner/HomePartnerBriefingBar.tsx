'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ArrowRight, MailCheck, Repeat, Sparkles, Target, UserCheck } from 'lucide-react';
import PartnerAvatar from '@/components/ai-partner/PartnerAvatar';
import { DEFAULT_PARTNER_CHARACTER } from '@/lib/partnerCharacterCatalog';
import type { AiPartnerStoreData } from '@/types/aiPartner';

export default function HomePartnerBriefingBar() {
  const router = useRouter();
  const [store, setStore] = useState<AiPartnerStoreData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/ai-partner', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.ok && data?.store) {
          setStore(data.store);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading || !store) return null;

  const openIssues = (store.issues || []).filter(
    (i) => i.status === 'open' || i.status === 'in_progress'
  );
  const repeatedCount = openIssues.filter((i) => i.mentionCount >= 2).length;
  const pendingApprovals = (store.approvalQueue || []).filter((b) => b.status === 'pending').length;
  const pendingMissions = (store.missions || []).filter(
    (m) => m.status === 'pending' || m.status === 'in_progress'
  ).length;
  const topIssue = openIssues[0];
  const archetype =
    store.careerDna?.archetypeTitle || store.personality?.archetype || null;

  const character = store.character || DEFAULT_PARTNER_CHARACTER;

  return (
    <div className="rounded-3xl bg-gradient-to-r from-[#083021] via-[#0B3A28] to-[#062419] border border-amber-300/30 p-5 shadow-2xl flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
      <div className="flex items-start sm:items-center gap-4 min-w-0">
        <button
          type="button"
          onClick={() => router.push('/ai-partner')}
          className="shrink-0 hover:scale-105 transition-transform"
          title={`${character.name} 작업실 열기`}
        >
          <PartnerAvatar avatar={character.avatar} size="sm" preferMotion />
        </button>
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-400 text-[#031C13] text-[10px] font-black">
              <Sparkles size={11} /> {character.name} · 오늘의 경영 동반자
            </span>
          {archetype ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-100 text-[10px] font-bold">
              <UserCheck size={11} /> {store.careerDna?.linked ? '직업찾기 연동 · ' : ''}
              {archetype}
            </span>
          ) : (
            <button
              type="button"
              onClick={() => router.push('/career-finder')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-amber-200 text-[10px] font-bold"
            >
              직업 찾기 성향 연동하기 →
            </button>
          )}
        </div>

        <p className="text-sm font-black text-white leading-snug truncate">
          {topIssue
            ? `${topIssue.severity === '긴급' ? '🚨 ' : '🔍 '}${topIssue.title}`
            : '✨ 현재 급한 이탈·매출 경고 없이 안정적으로 운영 중입니다.'}
        </p>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-rose-500/15 text-rose-200 border border-rose-400/25">
            <AlertTriangle size={12} /> 미해결 {openIssues.length}건
            {repeatedCount > 0 && (
              <span className="ml-1 inline-flex items-center gap-0.5 text-amber-300">
                <Repeat size={10} /> 반복 {repeatedCount}
              </span>
            )}
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-400/15 text-amber-200 border border-amber-300/30">
            <MailCheck size={12} /> 문자 결재 대기 {pendingApprovals}건
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-500/15 text-emerald-200 border border-emerald-400/25">
            <Target size={12} /> 진행 미션 {pendingMissions}건
          </span>
        </div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => router.push('/ai-partner')}
        className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-[#031C13] text-xs font-black shrink-0 transition-all shadow-lg"
      >
        동반자 작업실 열기 <ArrowRight size={14} />
      </button>
    </div>
  );
}
