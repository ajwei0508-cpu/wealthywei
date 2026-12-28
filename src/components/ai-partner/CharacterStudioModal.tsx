'use client';

import React, { useEffect, useState } from "react";
import { Check, Loader2, Sparkles, Square, Volume2, X } from "lucide-react";
import toast from "react-hot-toast";
import PartnerAvatar, { type PartnerAvatarState } from "@/components/ai-partner/PartnerAvatar";
import {
  AVATAR_OPTIONS,
  AZIT_OFFICIAL_MASCOT,
  AZIT_SIGNATURE_VOICE,
  buildVoiceSampleLine,
} from "@/lib/partnerCharacterCatalog";
import {
  prefetchPartnerVoice,
  speakPartnerText,
  stopPartnerSpeech,
} from "@/lib/partnerVoicePlayer";
import type { PartnerCharacterConfig } from "@/types/aiPartner";

interface CharacterStudioModalProps {
  open: boolean;
  initialCharacter: PartnerCharacterConfig;
  onClose: () => void;
  onSave: (next: PartnerCharacterConfig) => Promise<void>;
}

export default function CharacterStudioModal({
  open,
  initialCharacter,
  onClose,
  onSave,
}: CharacterStudioModalProps) {
  const [draft, setDraft] = useState<PartnerCharacterConfig>(initialCharacter);
  const [previewState, setPreviewState] = useState<PartnerAvatarState>("idle");
  const [winkTrigger, setWinkTrigger] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [isPlayingSample, setIsPlayingSample] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      const nextName = initialCharacter.name || AZIT_OFFICIAL_MASCOT.name;
      setDraft({
        ...initialCharacter,
        name: nextName,
        voicePresetId: "azit_signature",
        avatar: { ...initialCharacter.avatar },
      });
      setPreviewState("idle");
      setAudioLevel(0);
      setIsPlayingSample(false);
      // Pre-warm signature sample audio silently so clicking preview starts immediately
      prefetchPartnerVoice(buildVoiceSampleLine(nextName), "azit_signature").catch(() => {});
    } else {
      stopPartnerSpeech();
    }
  }, [open, initialCharacter]);

  if (!open) return null;

  const displayName = draft.name.trim() || AZIT_OFFICIAL_MASCOT.name;

  const handleToggleSample = () => {
    if (isPlayingSample) {
      stopPartnerSpeech();
      setIsPlayingSample(false);
      setPreviewState("idle");
      setAudioLevel(0);
      return;
    }

    setIsPlayingSample(true);
    speakPartnerText({
      text: buildVoiceSampleLine(displayName),
      voicePresetId: "azit_signature",
      engine: "gemini_tts",
      onStart: () => setPreviewState("speaking"),
      onLevel: (lvl) => setAudioLevel(lvl),
      onEnd: () => {
        setIsPlayingSample(false);
        setPreviewState("idle");
        setAudioLevel(0);
      },
      onFallbackNotice: (msg) => toast.error(msg),
    });
  };

  const handleSave = async () => {
    stopPartnerSpeech();
    try {
      setSaving(true);
      await onSave({
        ...draft,
        name: displayName.slice(0, 16),
        voicePresetId: "azit_signature",
        voiceEngine: "gemini_tts",
        updatedAt: new Date().toISOString(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleClose = () => {
    stopPartnerSpeech();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-2xl max-h-[90vh] bg-[#062419] border border-emerald-400/25 rounded-3xl shadow-2xl overflow-hidden flex flex-col text-white">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-[#041D14]">
          <div>
            <h3 className="text-base sm:text-lg font-black flex items-center gap-2">
              <Sparkles size={18} className="text-amber-400" />
              마스코트 이름 · 목소리 설정
            </h3>
            <p className="text-[11px] text-emerald-100/65 mt-0.5">
              원장님만의 파트너 이름을 짓고, 4가지 전용 모션(윙크 · 듣는 중 · 생각 중 · 말하는 중)과 목소리를 설정할 수 있습니다.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-2 rounded-full bg-white/5 hover:bg-white/15 text-white/70"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
          {/* Live Dual-Motion Mascot Preview */}
          <div className="rounded-3xl bg-gradient-to-b from-[#083021] to-[#031C13] border border-white/10 p-6 flex flex-col items-center gap-4 text-center">
            <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 text-[10px] font-black">
              아지트 공식 마스코트 · LIVE 모션
            </span>

            <PartnerAvatar
              avatar={draft.avatar}
              state={previewState}
              audioLevel={audioLevel}
              size="md"
              preferMotion
              interactiveWink
              winkTrigger={winkTrigger}
            />

            <div>
              <h4 className="text-xl font-black text-white">{displayName}</h4>
              <p className="text-xs text-emerald-100/70 mt-0.5">
                {AZIT_SIGNATURE_VOICE.tagline} · 평소엔 정지 이미지, 클릭하면 윙크해요
              </p>
            </div>

            {/* Motion State Tester */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-bold">
              {(
                [
                  { id: "idle", label: "기본 (클릭 시 윙크)" },
                  { id: "listening", label: "듣는 중 모션" },
                  { id: "thinking", label: "생각 중 모션" },
                  { id: "speaking", label: "말하는 중 모션" },
                ] as Array<{ id: PartnerAvatarState; label: string }>
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    stopPartnerSpeech();
                    setIsPlayingSample(false);
                    setAudioLevel(0);
                    setPreviewState(st.id);
                    if (st.id === "idle") {
                      setWinkTrigger((n) => n + 1);
                    }
                  }}
                  className={`px-3 py-1.5 rounded-full border transition-all ${
                    previewState === st.id
                      ? "bg-amber-400 border-amber-300 text-[#031C13]"
                      : "bg-white/5 border-white/10 text-white/70 hover:text-white"
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleToggleSample}
              className={`px-6 py-2.5 rounded-full text-xs font-black inline-flex items-center gap-2 transition-all ${
                isPlayingSample
                  ? "bg-rose-500 hover:bg-rose-400 text-white"
                  : "bg-amber-400 hover:bg-amber-300 text-[#031C13]"
              }`}
            >
              {isPlayingSample ? (
                <>
                  <Square size={12} fill="currentColor" /> 아지트 목소리 멈춤
                </>
              ) : (
                <>
                  <Volume2 size={15} /> 아지트 전용 목소리 미리듣기
                </>
              )}
            </button>
          </div>

          {/* Partner Name Editor */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="azit-partner-name" className="text-xs font-black text-emerald-100">
                파트너 이름 (원장님 전용 · 최대 16자)
              </label>
              {draft.name.trim() !== AZIT_OFFICIAL_MASCOT.name && (
                <button
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({ ...prev, name: AZIT_OFFICIAL_MASCOT.name }))
                  }
                  className="text-[11px] font-bold text-amber-300 hover:text-amber-200 underline underline-offset-2"
                >
                  기본 이름(아지트)으로 되돌리기
                </button>
              )}
            </div>
            <div className="relative">
              <input
                id="azit-partner-name"
                type="text"
                maxLength={16}
                value={draft.name}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, name: e.target.value.slice(0, 16) }))
                }
                placeholder="예: 아지트, 바른이, 초롱이"
                className="w-full rounded-2xl bg-[#041D14] border border-white/15 focus:border-amber-400 px-4 py-3 pr-14 text-sm font-bold text-white placeholder-white/35 focus:outline-none transition-colors"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[11px] font-bold text-white/40">
                {draft.name.length}/16
              </span>
            </div>
            <p className="text-[11px] text-emerald-100/60">
              이름을 바꾸면 대화창, 음성 안내, 홈 브리핑까지 모두 원장님이 지은 이름으로 바뀝니다. (원장님 계정에만 비밀 저장)
            </p>
          </div>

          {/* Toggles */}
          <div className="space-y-2">
            <label className="flex items-center justify-between p-3.5 rounded-2xl bg-[#041D14] border border-white/10 cursor-pointer">
              <span className="text-xs font-bold">통화·음성 모드에서 답변이 나오면 자동으로 읽어 주기</span>
              <input
                type="checkbox"
                checked={draft.autoSpeakInVoiceMode}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, autoSpeakInVoiceMode: e.target.checked }))
                }
                className="w-4 h-4 accent-amber-400"
              />
            </label>
          </div>

          {/* Subtle Aura Color */}
          <div className="space-y-2">
            <p className="text-xs font-black text-emerald-100">테두리 빛(오라) 색</p>
            <div className="flex flex-wrap gap-2">
              {AVATAR_OPTIONS.auraColors.map((c) => {
                const active = draft.avatar.auraColor === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        avatar: { ...prev.avatar, auraColor: c.id },
                      }))
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-bold transition-all ${
                      active
                        ? "bg-white/15 border-amber-300 text-white"
                        : "bg-[#041D14] border-white/10 text-white/60 hover:text-white"
                    }`}
                  >
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: c.hex }} />
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-white/10 bg-[#041D14] flex justify-end gap-2">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 rounded-2xl bg-white/5 hover:bg-white/10 text-white/75 text-xs font-bold"
          >
            닫기
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="px-5 py-2 rounded-2xl bg-amber-400 hover:bg-amber-300 text-[#031C13] text-xs font-black inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
            설정 저장
          </button>
        </div>
      </div>
    </div>
  );
}
