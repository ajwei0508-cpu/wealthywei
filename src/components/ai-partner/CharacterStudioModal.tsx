'use client';

import React, { useEffect, useRef, useState } from "react";
import { Check, Loader2, Play, Sparkles, Square, Upload, Volume2, X } from "lucide-react";
import toast from "react-hot-toast";
import PartnerAvatar, { type PartnerAvatarState } from "@/components/ai-partner/PartnerAvatar";
import {
  AVATAR_IMAGE_PRESETS,
  AVATAR_OPTIONS,
  VOICE_CATEGORIES,
  VOICE_PRESETS,
  getVoicePreset,
  type PartnerVoicePreset,
} from "@/lib/partnerCharacterCatalog";
import { speakPartnerText, stopPartnerSpeech } from "@/lib/partnerVoicePlayer";
import type { PartnerAvatarConfig, PartnerCharacterConfig } from "@/types/aiPartner";

interface CharacterStudioModalProps {
  open: boolean;
  initialCharacter: PartnerCharacterConfig;
  onClose: () => void;
  onSave: (next: PartnerCharacterConfig) => Promise<void>;
}

type StudioTab = "preset" | "avatar" | "voice";

export default function CharacterStudioModal({
  open,
  initialCharacter,
  onClose,
  onSave,
}: CharacterStudioModalProps) {
  const [draft, setDraft] = useState<PartnerCharacterConfig>(initialCharacter);
  const [tab, setTab] = useState<StudioTab>("preset");
  const [previewState, setPreviewState] = useState<PartnerAvatarState>("idle");
  const [audioLevel, setAudioLevel] = useState(0);
  const [playingPresetId, setPlayingPresetId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const customImgRef = useRef<HTMLInputElement>(null);

  const handleUploadCustomAvatar = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("PNG, JPG, WEBP 이미지 파일만 올릴 수 있습니다.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 384;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
        setDraft((prev) => ({
          ...prev,
          avatar: { ...prev.avatar, imageUrl: dataUrl, videoUrl: "" },
        }));
        toast.success("내 아바타 이미지를 적용했습니다! 저장 버튼을 눌러 확정해 주세요.");
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
    if (customImgRef.current) customImgRef.current.value = "";
  };

  useEffect(() => {
    if (open) {
      setDraft({
        ...initialCharacter,
        avatar: { ...initialCharacter.avatar },
      });
      setPreviewState("idle");
      setAudioLevel(0);
      setPlayingPresetId(null);
    } else {
      stopPartnerSpeech();
    }
  }, [open, initialCharacter]);

  if (!open) return null;

  const currentPreset = getVoicePreset(draft.voicePresetId);

  const updateAvatar = <K extends keyof PartnerAvatarConfig>(
    key: K,
    val: PartnerAvatarConfig[K]
  ) => {
    setDraft((prev) => ({
      ...prev,
      avatar: { ...prev.avatar, [key]: val },
    }));
  };

  const applyRecommendedPreset = (preset: PartnerVoicePreset) => {
    setDraft((prev) => ({
      ...prev,
      name: preset.recommendedName,
      voicePresetId: preset.id,
      avatar: { ...preset.recommendedAvatar },
    }));
  };

  const handlePlaySample = (preset: PartnerVoicePreset) => {
    if (playingPresetId === preset.id) {
      stopPartnerSpeech();
      setPlayingPresetId(null);
      setPreviewState("idle");
      setAudioLevel(0);
      return;
    }

    setPlayingPresetId(preset.id);
    speakPartnerText({
      text: preset.sampleLine,
      voicePresetId: preset.id,
      engine: draft.voiceEngine,
      onStart: () => setPreviewState("speaking"),
      onLevel: (lvl) => setAudioLevel(lvl),
      onEnd: () => {
        setPlayingPresetId(null);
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
        name: draft.name.trim() || "바른이",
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
    <div className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[92vh] bg-[#062419] border border-emerald-400/25 rounded-3xl shadow-2xl overflow-hidden flex flex-col">
        {/* Top Bar */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-[#041D14]">
          <div>
            <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
              <Sparkles size={18} className="text-amber-400" />
              AI 파트너 캐릭터 · 목소리 꾸미기
            </h3>
            <p className="text-[11px] text-emerald-100/65 mt-0.5">
              이름, 아바타 외형, 목소리(성인 남녀·어린이·짱구 등 만화 모티브)를 마음대로 바꿔 보세요.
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
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 custom-scrollbar">
          {/* Left Preview Stage */}
          <div className="lg:col-span-4 bg-gradient-to-b from-[#083021] to-[#031C13] p-6 flex flex-col items-center justify-between gap-5 border-b lg:border-b-0 lg:border-r border-white/10">
            <div className="w-full text-center space-y-1">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/30 text-amber-300 text-[10px] font-black">
                {currentPreset.badge}
              </span>
              <h4 className="text-xl font-black text-white truncate">
                {draft.name.trim() || "바른이"}
              </h4>
              <p className="text-[11px] text-emerald-100/60">{currentPreset.label}</p>
            </div>

            <div className="py-3 flex flex-col items-center gap-4">
              <PartnerAvatar
                avatar={draft.avatar}
                state={previewState}
                audioLevel={audioLevel}
                size="md"
              />
              <div className="flex items-center gap-1.5 text-[10px] font-bold">
                {(
                  [
                    { id: "idle", label: "평소" },
                    { id: "listening", label: "듣는 중" },
                    { id: "thinking", label: "생각 중" },
                  ] as Array<{ id: PartnerAvatarState; label: string }>
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      stopPartnerSpeech();
                      setPlayingPresetId(null);
                      setAudioLevel(0);
                      setPreviewState(st.id);
                    }}
                    className={`px-2.5 py-1 rounded-full border transition-all ${
                      previewState === st.id
                        ? "bg-emerald-500/30 border-emerald-400/50 text-white"
                        : "bg-white/5 border-white/10 text-white/55 hover:text-white"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="w-full space-y-2.5">
              <button
                type="button"
                onClick={() => handlePlaySample(currentPreset)}
                className={`w-full py-3 rounded-2xl text-xs font-black inline-flex items-center justify-center gap-2 transition-all ${
                  playingPresetId === currentPreset.id
                    ? "bg-rose-500 hover:bg-rose-400 text-white"
                    : "bg-amber-400 hover:bg-amber-300 text-[#031C13]"
                }`}
              >
                {playingPresetId === currentPreset.id ? (
                  <>
                    <Square size={13} fill="currentColor" /> 미리듣기 멈춤
                  </>
                ) : (
                  <>
                    <Volume2 size={15} /> 목소리 미리듣기
                  </>
                )}
              </button>
              <p className="text-[10px] text-center text-white/45 leading-snug">
                &ldquo;{currentPreset.sampleLine}&rdquo;
              </p>
            </div>
          </div>

          {/* Right Controls */}
          <div className="lg:col-span-8 p-5 sm:p-6 space-y-5">
            {/* Tabs */}
            <div className="flex gap-1.5 bg-black/30 p-1 rounded-2xl border border-white/10">
              {(
                [
                  { id: "preset", label: "이름 · 추천 캐릭터" },
                  { id: "avatar", label: "아바타 꾸미기" },
                  { id: "voice", label: "목소리 선택 (10종)" },
                ] as Array<{ id: StudioTab; label: string }>
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`flex-1 py-2 rounded-xl text-xs font-black transition-all ${
                    tab === t.id
                      ? "bg-emerald-600 text-white shadow"
                      : "text-white/55 hover:text-white"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {tab === "preset" && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-black text-emerald-100 block">
                    파트너 이름 (최대 14자)
                  </label>
                  <input
                    type="text"
                    maxLength={14}
                    value={draft.name}
                    onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder="예: 바른짱구, 서윤 실장, 바른봇"
                    className="w-full bg-[#031C13] border border-white/15 rounded-2xl px-4 py-3 text-sm font-bold text-white placeholder-white/30 focus:outline-none focus:border-amber-400"
                  />
                </div>

                <label className="flex items-center justify-between p-3.5 rounded-2xl bg-[#041D14] border border-white/10 cursor-pointer">
                  <div>
                    <p className="text-xs font-black text-white">대화 말투에도 캐릭터 개성 반영</p>
                    <p className="text-[10px] text-white/50 mt-0.5">
                      켜면 고른 캐릭터 성격으로 친근하게 답합니다. (차트 숫자와 의료 안전 원칙은 항상 정확하게 지킵니다.)
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={draft.applySpeechStyle}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, applySpeechStyle: e.target.checked }))
                    }
                    className="w-5 h-5 accent-amber-400 shrink-0 ml-3"
                  />
                </label>

                <div className="space-y-2">
                  <p className="text-xs font-black text-emerald-100">
                    원클릭 추천 캐릭터 (외형 + 목소리 + 이름 한 번에 적용)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {VOICE_PRESETS.map((preset) => {
                      const active = draft.voicePresetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => applyRecommendedPreset(preset)}
                          className={`text-left p-3 rounded-2xl border flex items-center gap-3 transition-all ${
                            active
                              ? "bg-amber-400/15 border-amber-300 shadow-lg"
                              : "bg-[#041D14] border-white/10 hover:bg-white/5"
                          }`}
                        >
                          <PartnerAvatar avatar={preset.recommendedAvatar} size="xs" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-black text-white truncate">
                                {preset.recommendedName}
                              </span>
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-white/10 text-amber-200">
                                {preset.badge}
                              </span>
                            </div>
                            <p className="text-[10px] text-white/55 truncate mt-0.5">
                              {preset.tagline}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {tab === "avatar" && (
              <div className="space-y-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-black text-amber-300">
                      고화질 3D 마스코트 · 캐릭터 선택 (도듬 공식 마스코트 포함)
                    </p>
                    <div>
                      <input
                        ref={customImgRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleUploadCustomAvatar}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => customImgRef.current?.click()}
                        className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#031C13] text-[11px] font-black inline-flex items-center gap-1"
                      >
                        <Upload size={12} /> 내 그림 올리기
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {AVATAR_IMAGE_PRESETS.map((item) => {
                      const active =
                        draft.avatar.imageUrl === item.url &&
                        Boolean(draft.avatar.videoUrl) === Boolean(item.videoUrl);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              avatar: {
                                ...prev.avatar,
                                imageUrl: item.url,
                                videoUrl: item.videoUrl || "",
                              },
                            }))
                          }
                          className={`relative rounded-2xl p-2 border text-center space-y-1.5 transition-all ${
                            active
                              ? "bg-amber-400/20 border-amber-300 shadow-lg"
                              : "bg-[#041D14] border-white/10 hover:bg-white/5"
                          }`}
                        >
                          {item.videoUrl && (
                            <span className="absolute top-3 right-3 z-10 px-1.5 py-0.5 rounded-full bg-emerald-500 text-white text-[8px] font-black shadow">
                              LIVE
                            </span>
                          )}
                          <img
                            src={item.url}
                            alt={item.label}
                            className="w-full aspect-square rounded-xl object-cover"
                          />
                          <p className="text-[10px] font-black text-white truncate">{item.label}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-black text-emerald-100/90">배경 빛(오라) 색</p>
                  <div className="flex flex-wrap gap-2">
                    {AVATAR_OPTIONS.auraColors.map((c) => {
                      const active = draft.avatar.auraColor === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => updateAvatar("auraColor", c.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-bold transition-all ${
                            active
                              ? "bg-white/15 border-amber-300 text-white"
                              : "bg-[#041D14] border-white/10 text-white/60 hover:text-white"
                          }`}
                        >
                          <span
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: c.hex }}
                          />
                          {c.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <details className="rounded-2xl bg-[#041D14] border border-white/10 p-3.5">
                  <summary className="text-[11px] font-bold text-white/75 cursor-pointer select-none">
                    직접 얼굴·머리·의상 조합하기 (커스텀 모드)
                  </summary>
                  <div className="space-y-3.5 pt-3">
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          avatar: { ...p.avatar, imageUrl: "", videoUrl: "" },
                        }))
                      }
                      className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white"
                    >
                      3D 이미지 대신 커스텀 조합 아바타 쓰기
                    </button>
                    <OptionRow
                      label="얼굴형"
                      items={AVATAR_OPTIONS.faceShapes}
                      value={draft.avatar.faceShape}
                      onChange={(v) => setDraft((p) => ({ ...p, avatar: { ...p.avatar, imageUrl: "", faceShape: v } }))}
                    />
                    <ColorRow
                      label="피부 톤"
                      items={AVATAR_OPTIONS.skinTones}
                      value={draft.avatar.skinTone}
                      onChange={(v) => setDraft((p) => ({ ...p, avatar: { ...p.avatar, imageUrl: "", skinTone: v } }))}
                    />
                    <OptionRow
                      label="헤어스타일"
                      items={AVATAR_OPTIONS.hairStyles}
                      value={draft.avatar.hairStyle}
                      onChange={(v) => setDraft((p) => ({ ...p, avatar: { ...p.avatar, imageUrl: "", hairStyle: v } }))}
                    />
                    <ColorRow
                      label="머리 색"
                      items={AVATAR_OPTIONS.hairColors}
                      value={draft.avatar.hairColor}
                      onChange={(v) => setDraft((p) => ({ ...p, avatar: { ...p.avatar, imageUrl: "", hairColor: v } }))}
                    />
                    <OptionRow
                      label="눈썹"
                      items={AVATAR_OPTIONS.eyebrows}
                      value={draft.avatar.eyebrows}
                      onChange={(v) => setDraft((p) => ({ ...p, avatar: { ...p.avatar, imageUrl: "", eyebrows: v } }))}
                    />
                    <OptionRow
                      label="눈 스타일"
                      items={AVATAR_OPTIONS.eyeStyles}
                      value={draft.avatar.eyeStyle}
                      onChange={(v) => setDraft((p) => ({ ...p, avatar: { ...p.avatar, imageUrl: "", eyeStyle: v } }))}
                    />
                    <OptionRow
                      label="의상"
                      items={AVATAR_OPTIONS.outfits}
                      value={draft.avatar.outfit}
                      onChange={(v) => setDraft((p) => ({ ...p, avatar: { ...p.avatar, imageUrl: "", outfit: v } }))}
                    />
                    <OptionRow
                      label="포인트 소품"
                      items={AVATAR_OPTIONS.accessories}
                      value={draft.avatar.accessory}
                      onChange={(v) => setDraft((p) => ({ ...p, avatar: { ...p.avatar, imageUrl: "", accessory: v } }))}
                    />
                  </div>
                </details>
              </div>
            )}

            {tab === "voice" && (
              <div className="space-y-4">
                {/* Engine toggle */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, voiceEngine: "gemini_tts" }))}
                    className={`p-3 rounded-2xl border text-left transition-all ${
                      draft.voiceEngine === "gemini_tts"
                        ? "bg-amber-400/15 border-amber-300 text-white"
                        : "bg-[#041D14] border-white/10 text-white/60"
                    }`}
                  >
                    <p className="text-xs font-black">AI 감성 목소리 (추천)</p>
                    <p className="text-[10px] text-white/55 mt-0.5">
                      짱구·탐정·도사 연기 톤이 살아 있는 자연스러운 음성 (문제 시 무료 음성으로 자동 전환)
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, voiceEngine: "browser_free" }))}
                    className={`p-3 rounded-2xl border text-left transition-all ${
                      draft.voiceEngine === "browser_free"
                        ? "bg-emerald-500/20 border-emerald-400 text-white"
                        : "bg-[#041D14] border-white/10 text-white/60"
                    }`}
                  >
                    <p className="text-xs font-black">브라우저 무료 목소리 (0원)</p>
                    <p className="text-[10px] text-white/55 mt-0.5">
                      내 컴퓨터/휴대폰 기본 음성으로 비용 없이 즉시 재생 (높낮이·속도 조절 적용)
                    </p>
                  </button>
                </div>

                <label className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-[#041D14] border border-white/10 cursor-pointer">
                  <span className="text-xs font-bold text-white">
                    음성·전체화면 대화에서 답변이 나오면 자동으로 읽어 주기
                  </span>
                  <input
                    type="checkbox"
                    checked={draft.autoSpeakInVoiceMode}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, autoSpeakInVoiceMode: e.target.checked }))
                    }
                    className="w-4 h-4 accent-amber-400"
                  />
                </label>

                {VOICE_CATEGORIES.map((category) => (
                  <div key={category} className="space-y-2">
                    <p className="text-[11px] font-black text-amber-300">{category}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {VOICE_PRESETS.filter((p) => p.category === category).map((preset) => {
                        const selected = draft.voicePresetId === preset.id;
                        const playing = playingPresetId === preset.id;
                        return (
                          <div
                            key={preset.id}
                            className={`rounded-2xl border p-3 flex items-center justify-between gap-2 transition-all ${
                              selected
                                ? "bg-amber-400/15 border-amber-300"
                                : "bg-[#041D14] border-white/10"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setDraft((prev) => ({ ...prev, voicePresetId: preset.id }))
                              }
                              className="text-left flex-1 min-w-0"
                            >
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-black text-white truncate">
                                  {preset.label}
                                </span>
                              </div>
                              <p className="text-[10px] text-white/55 truncate mt-0.5">
                                {preset.tagline}
                              </p>
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePlaySample(preset)}
                              className={`w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0 transition-all ${
                                playing
                                  ? "bg-rose-500 text-white"
                                  : "bg-white/10 hover:bg-amber-400 hover:text-[#031C13] text-white"
                              }`}
                              title="목소리 미리듣기"
                            >
                              {playing ? (
                                <Square size={11} fill="currentColor" />
                              ) : (
                                <Play size={12} fill="currentColor" />
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-white/10 bg-[#041D14] flex justify-end gap-2">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2.5 rounded-2xl bg-white/5 hover:bg-white/10 text-white/75 text-xs font-bold"
          >
            취소
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="px-5 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-[#031C13] text-xs font-black inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
            캐릭터 저장하기
          </button>
        </div>
      </div>
    </div>
  );
}

function OptionRow<T extends string>({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: Array<{ id: T; label: string }>;
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-[11px] font-black text-emerald-100/90">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {items.map((item) => {
          const active = value === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold transition-all ${
                active
                  ? "bg-amber-400 text-[#031C13] border-amber-300"
                  : "bg-[#041D14] border-white/10 text-white/70 hover:text-white"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ColorRow({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: Array<{ value: string; label: string }>;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-[11px] font-black text-emerald-100/90">{label}</p>
      <div className="flex flex-wrap gap-2">
        {items.map((c) => {
          const active = value.toLowerCase() === c.value.toLowerCase();
          return (
            <button
              key={c.value}
              type="button"
              onClick={() => onChange(c.value)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[10px] font-bold transition-all ${
                active
                  ? "bg-white/15 border-amber-300 text-white"
                  : "bg-[#041D14] border-white/10 text-white/60 hover:text-white"
              }`}
            >
              <span
                className="w-3.5 h-3.5 rounded-full border border-white/30"
                style={{ backgroundColor: c.value }}
              />
              {c.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
