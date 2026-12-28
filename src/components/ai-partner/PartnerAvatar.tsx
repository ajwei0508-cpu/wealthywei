'use client';

import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { AURA_HEX_MAP, AZIT_OFFICIAL_MASCOT } from "@/lib/partnerCharacterCatalog";
import type { PartnerAvatarConfig } from "@/types/aiPartner";

export type PartnerAvatarState = "idle" | "listening" | "thinking" | "speaking";

interface PartnerAvatarProps {
  avatar: PartnerAvatarConfig;
  state?: PartnerAvatarState;
  audioLevel?: number;
  size?: "xs" | "sm" | "md" | "lg";
  preferMotion?: boolean;
  interactiveWink?: boolean;
  winkTrigger?: number;
  className?: string;
}

const SIZE_MAP = {
  xs: "w-9 h-9",
  sm: "w-14 h-14",
  md: "w-28 h-28",
  lg: "w-56 h-56 sm:w-64 sm:h-64",
};

export default function PartnerAvatar({
  avatar,
  state = "idle",
  audioLevel = 0,
  size = "md",
  preferMotion,
  interactiveWink = true,
  winkTrigger = 0,
  className = "",
}: PartnerAvatarProps) {
  const aura = AURA_HEX_MAP[avatar?.auraColor || "emerald"] || AURA_HEX_MAP.emerald;
  const clampedLevel = Math.max(0, Math.min(1, audioLevel));
  const showRings = size === "md" || size === "lg";
  const allowMotion =
    preferMotion ??
    (interactiveWink ||
      size !== "xs" ||
      state === "speaking" ||
      state === "thinking" ||
      state === "listening");

  const posterUrl = avatar?.imageUrl || AZIT_OFFICIAL_MASCOT.imageUrl;
  const winkVideoUrl = avatar?.videoUrl || AZIT_OFFICIAL_MASCOT.videoUrl;
  const listeningVideoUrl =
    avatar?.listeningVideoUrl || AZIT_OFFICIAL_MASCOT.listeningVideoUrl;
  const thinkingVideoUrl =
    avatar?.thinkingVideoUrl || AZIT_OFFICIAL_MASCOT.thinkingVideoUrl;
  const speakingVideoUrl =
    avatar?.speakingVideoUrl || AZIT_OFFICIAL_MASCOT.speakingVideoUrl;

  const isListening = state === "listening";
  const isThinking = state === "thinking";
  const isSpeaking = state === "speaking";
  const isIdle = !isListening && !isThinking && !isSpeaking;

  const [isWinking, setIsWinking] = useState(false);
  const winkVideoRef = useRef<HTMLVideoElement | null>(null);
  const listeningVideoRef = useRef<HTMLVideoElement | null>(null);
  const thinkingVideoRef = useRef<HTMLVideoElement | null>(null);
  const speakingVideoRef = useRef<HTMLVideoElement | null>(null);

  const triggerWink = () => {
    if (!allowMotion || !isIdle) return;
    setIsWinking(true);
    const vid = winkVideoRef.current;
    if (vid) {
      try {
        vid.currentTime = 0;
        const p = vid.play();
        if (p && typeof p.catch === "function") {
          p.catch(() => setIsWinking(false));
        }
      } catch {
        setIsWinking(false);
      }
    }
  };

  // External wink trigger (e.g., clicking "기본 (윙크)" button in settings modal)
  const prevTriggerRef = useRef(winkTrigger);
  useEffect(() => {
    if (winkTrigger !== prevTriggerRef.current) {
      prevTriggerRef.current = winkTrigger;
      if (winkTrigger > 0 && isIdle) {
        triggerWink();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [winkTrigger, isIdle]);

  // Cancel wink immediately if avatar enters an active state (listening / thinking / speaking)
  useEffect(() => {
    if (!isIdle && isWinking) {
      setIsWinking(false);
      try {
        winkVideoRef.current?.pause();
      } catch {}
    }
  }, [isIdle, isWinking]);

  // Play only the active state video & pause hidden videos for crisp 60fps and low CPU/battery use
  useEffect(() => {
    if (!allowMotion) return;
    const syncVideo = (el: HTMLVideoElement | null, active: boolean) => {
      if (!el) return;
      if (active) {
        try {
          const p = el.play();
          if (p && typeof p.catch === "function") p.catch(() => {});
        } catch {}
      } else {
        try {
          el.pause();
        } catch {}
      }
    };
    syncVideo(listeningVideoRef.current, isListening);
    syncVideo(thinkingVideoRef.current, isThinking);
    syncVideo(speakingVideoRef.current, isSpeaking);
  }, [allowMotion, isListening, isThinking, isSpeaking]);

  const showWinkVideo = allowMotion && isIdle && isWinking;

  return (
    <div
      onClick={() => {
        if (interactiveWink && isIdle) {
          triggerWink();
        }
      }}
      title={interactiveWink && isIdle ? "클릭하면 윙크해요!" : undefined}
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${
        interactiveWink && isIdle ? "cursor-pointer" : ""
      } ${SIZE_MAP[size]} ${className}`}
    >
      {/* Ambient Aura */}
      <motion.div
        className="absolute inset-0 rounded-full blur-xl pointer-events-none"
        style={{ background: aura.glow }}
        animate={
          isSpeaking
            ? { scale: 1.05 + clampedLevel * 0.25, opacity: 0.7 + clampedLevel * 0.25 }
            : isListening
            ? { scale: [1, 1.15, 1], opacity: [0.45, 0.75, 0.45] }
            : isThinking
            ? { scale: [1, 1.12, 1], opacity: [0.4, 0.72, 0.4] }
            : isWinking
            ? { scale: 1.08, opacity: 0.55 }
            : { scale: 1, opacity: 0.35 }
        }
        transition={{
          duration: isSpeaking ? 0.12 : 1.8,
          repeat: isSpeaking || isWinking ? 0 : Infinity,
        }}
      />

      {/* Reactive Muse Rings */}
      {showRings && (isSpeaking || isListening || isThinking) && (
        <>
          <motion.div
            className="absolute -inset-2 rounded-full border-2 pointer-events-none"
            style={{
              borderColor:
                isListening
                  ? "#34D399"
                  : isThinking
                  ? "#FBBF24"
                  : aura.primary,
            }}
            animate={{
              scale: isSpeaking ? 1 + clampedLevel * 0.18 : [1, 1.1, 1],
              opacity: isSpeaking ? 0.4 + clampedLevel * 0.45 : [0.3, 0.75, 0.3],
            }}
            transition={{
              duration: isSpeaking ? 0.1 : 1.3,
              repeat: isSpeaking ? 0 : Infinity,
            }}
          />
          {size === "lg" && (
            <motion.div
              className="absolute -inset-5 rounded-full border pointer-events-none"
              style={{ borderColor: aura.primary }}
              animate={{ scale: [1, 1.14, 1], opacity: [0.15, 0.42, 0.15] }}
              transition={{ duration: 2.2, repeat: Infinity }}
            />
          )}
        </>
      )}

      {/* Official Azit Mascot Circle: Crisp Static Image by Default + Click-to-Wink + 3 Active Motions */}
      <motion.div
        className="relative w-full h-full rounded-full overflow-hidden border-2 shadow-xl bg-[#ECE9E2]"
        style={{
          borderColor:
            isListening
              ? "#34D399"
              : isThinking
              ? "#FBBF24"
              : aura.primary,
        }}
        animate={
          isSpeaking
            ? { y: [0, -2 - clampedLevel * 4, 0], scale: 1 + clampedLevel * 0.045 }
            : isListening
            ? { y: [0, -2, 0] }
            : isThinking
            ? { y: [0, -3, 0] }
            : isWinking
            ? { scale: [1, 1.04, 1] }
            : { y: 0, scale: 1 }
        }
        transition={{
          duration: isSpeaking ? 0.25 : isWinking ? 0.45 : 1.8,
          repeat: isSpeaking || isListening || isThinking ? Infinity : 0,
          ease: "easeInOut",
        }}
      >
        {/* Base Static Official Mascot Portrait (Always visible when idle & not winking) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={posterUrl}
          alt="아지트 공식 마스코트"
          draggable={false}
          className={`absolute inset-0 w-full h-full object-cover select-none pointer-events-none transition-opacity duration-200 ${
            showWinkVideo || isListening || isThinking || isSpeaking
              ? "opacity-0"
              : "opacity-100"
          }`}
        />

        {allowMotion && (
          <>
            {/* Click-triggered One-Shot Wink Motion */}
            <video
              ref={winkVideoRef}
              src={winkVideoUrl}
              poster={posterUrl}
              preload="auto"
              muted
              playsInline
              onEnded={() => setIsWinking(false)}
              onError={() => setIsWinking(false)}
              className={`absolute inset-0 w-full h-full object-cover scale-[1.24] translate-y-[7%] select-none pointer-events-none transition-opacity duration-200 ${
                showWinkVideo ? "opacity-100" : "opacity-0"
              }`}
            />
            {/* Listening Motion (perks up ears when listening / user typing) */}
            <video
              ref={listeningVideoRef}
              src={listeningVideoUrl}
              poster={posterUrl}
              preload="auto"
              loop
              muted
              playsInline
              className={`absolute inset-0 w-full h-full object-cover scale-[1.24] translate-y-[7%] select-none pointer-events-none transition-opacity duration-250 ${
                isListening ? "opacity-100" : "opacity-0"
              }`}
            />
            {/* Thinking Motion */}
            <video
              ref={thinkingVideoRef}
              src={thinkingVideoUrl}
              poster={posterUrl}
              preload="auto"
              loop
              muted
              playsInline
              className={`absolute inset-0 w-full h-full object-cover scale-[1.24] translate-y-[7%] select-none pointer-events-none transition-opacity duration-250 ${
                isThinking ? "opacity-100" : "opacity-0"
              }`}
            />
            {/* Speaking Motion */}
            <video
              ref={speakingVideoRef}
              src={speakingVideoUrl}
              poster={posterUrl}
              preload="auto"
              loop
              muted
              playsInline
              className={`absolute inset-0 w-full h-full object-cover scale-[1.24] translate-y-[7%] select-none pointer-events-none transition-opacity duration-250 ${
                isSpeaking ? "opacity-100" : "opacity-0"
              }`}
            />
          </>
        )}
      </motion.div>
    </div>
  );
}
