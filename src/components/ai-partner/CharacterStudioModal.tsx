'use client';

import React, { useEffect, useState } from "react";
import { Check, Loader2, Sparkles, Square, Volume2, X } from "lucide-react";
import toast from "react-hot-toast";
import PartnerAvatar, { type PartnerAvatarState } from "@/components/ai-partner/PartnerAvatar";
import {
  AVATAR_OPTIONS,
  AZIT_SIGNATURE_VOICE,
} from "@/lib/partnerCharacterCatalog";
import { speakPartnerText, stopPartnerSpeech } from "@/lib/partnerVoicePlayer";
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
  const [audioLevel, setAudioLevel] = useState(0);
  const [isPlayingSample, setIsPlayingSample] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setDraft({
        ...initialCharacter,
        name: "아지트",
        voicePresetId: "azit_signature",
        avatar: { ...initialCharacter.avatar },
      });
      setPreviewState("idle");
      setAudioLevel(0);
      setIsPlayingSample(false);
    } else {
      stopPartnerSpeech();
    }
  }, [open, initialCharacter]);

  if (!open) return null;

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
      text: AZIT_SIGNATURE_VOICE.sampleLine,
      voicePresetId: "azit_signature",
      engine: draft.voiceEngine,
      onStart: () => setPreviewState("speaking"),
      onLevel: (lvl) => setAudioLevel(lvl),
      onEnd: () => {
        setIsPlayingSample(false);
        setPreviewState("idle");
        setAudioLevel(0);
      },
      onFallbackNotice: (msg) => toast(msg, { icon: "🔊" }),
    });
  };

  const handleSave = async () => {
    stopPartnerSpeech();
    try {
      setSaving(true);
      await onSave({
        ...draft,
        name: "아지트",
        voicePresetId: "azit_signature",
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
              아지트 공식 마스코트 · 목소리 설정
            </h3>
            <p className="text-[11px] text-emerald-100/65 mt-0.5">
              아지트 전용 모션(윙크 · 생각 중)과 전용 목소리 설정을 미리 보고 바꿀 수 있습니다.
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
            />

            <div>
              <h4 className="text-xl font-black text-white">아지트</h4>
              <p className="text-xs text-emerald-100/70 mt-0.5">
                {AZIT_SIGNATURE_VOICE.tagline}
              </p>
            </div>

            {/* Motion State Tester */}
            <div className="flex items-center gap-1.5 text-[11px] font-bold">
              {(
                [
                  { id: "idle", label: "기본 모션 (윙크)" },
                  { id: "thinking", label: "생각 중 모션" },
                  { id: "listening", label: "듣는 중" },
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

          {/* Voice Engine Selection */}
          <div className="space-y-2.5">
            <p className="text-xs font-black text-emerald-100">아지트 목소리 재생 방식</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDraft((prev) => ({ ...prev, voiceEngine: "gemini_tts" }))}
                className={`p-3.5 rounded-2xl border text-left transition-all ${
                  draft.voiceEngine === "gemini_tts"
                    ? "bg-amber-400/15 border-amber-300 text-white"
                    : "bg-[#041D14] border-white/10 text-white/65"
                }`}
              >
                <p className="text-xs font-black">AI 전용 목소리 (추천)</p>
                <p className="text-[10px] text-white/55 mt-0.5">
                  맑고 따뜻한 아지트 공식 음성 (한도 초과 시 0원 무료 음성 자동 전환)
                </p>
              </button>
              <button
                type="button"
                onClick={() => setDraft((prev) => ({ ...prev, voiceEngine: "browser_free" }))}
                className={`p-3.5 rounded-2xl border text-left transition-all ${
                  draft.voiceEngine === "browser_free"
                    ? "bg-emerald-500/20 border-emerald-400 text-white"
                    : "bg-[#041D14] border-white/10 text-white/65"
                }`}
              >
                <p className="text-xs font-black">브라우저 무료 목소리 (0원)</p>
                <p className="text-[10px] text-white/55 mt-0.5">
                  추가 비용 없이 내 컴퓨터·휴대폰 기본 음성으로 즉시 재생
                </p>
              </button>
            </div>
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
