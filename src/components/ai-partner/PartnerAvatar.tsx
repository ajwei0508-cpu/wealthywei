'use client';

import React from "react";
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
  className = "",
}: PartnerAvatarProps) {
  const aura = AURA_HEX_MAP[avatar?.auraColor || "emerald"] || AURA_HEX_MAP.emerald;
  const clampedLevel = Math.max(0, Math.min(1, audioLevel));
  const showRings = size === "md" || size === "lg";
  const shouldPlayMotion =
    preferMotion ??
    (size !== "xs" ||
      state === "speaking" ||
      state === "thinking" ||
      state === "listening");

  const posterUrl = avatar?.imageUrl || AZIT_OFFICIAL_MASCOT.imageUrl;
  const winkVideoUrl = avatar?.videoUrl || AZIT_OFFICIAL_MASCOT.videoUrl;
  const listeningVideoUrl =
    avatar?.listeningVideoUrl || AZIT_OFFICIAL_MASCOT.listeningVideoUrl;
  const thinkingVideoUrl =
    avatar?.thinkingVideoUrl || AZIT_OFFICIAL_MASCOT.thinkingVideoUrl;
  const isListening = state === "listening";
  const isThinking = state === "thinking";

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${SIZE_MAP[size]} ${className}`}
    >
      {/* Ambient Aura */}
      <motion.div
        className="absolute inset-0 rounded-full blur-xl pointer-events-none"
        style={{ background: aura.glow }}
        animate={
          state === "speaking"
            ? { scale: 1.05 + clampedLevel * 0.25, opacity: 0.7 + clampedLevel * 0.25 }
            : state === "listening"
            ? { scale: [1, 1.15, 1], opacity: [0.45, 0.75, 0.45] }
            : isThinking
            ? { scale: [1, 1.12, 1], opacity: [0.4, 0.72, 0.4] }
            : { scale: 1, opacity: 0.35 }
        }
        transition={{
          duration: state === "speaking" ? 0.12 : 1.8,
          repeat: state === "speaking" ? 0 : Infinity,
        }}
      />

      {/* Reactive Muse Rings */}
      {showRings && (state === "speaking" || state === "listening" || isThinking) && (
        <>
          <motion.div
            className="absolute -inset-2 rounded-full border-2 pointer-events-none"
            style={{
              borderColor:
                state === "listening"
                  ? "#34D399"
                  : isThinking
                  ? "#FBBF24"
                  : aura.primary,
            }}
            animate={{
              scale: state === "speaking" ? 1 + clampedLevel * 0.18 : [1, 1.1, 1],
              opacity: state === "speaking" ? 0.4 + clampedLevel * 0.45 : [0.3, 0.75, 0.3],
            }}
            transition={{
              duration: state === "speaking" ? 0.1 : 1.3,
              repeat: state === "speaking" ? 0 : Infinity,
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

      {/* Official Azit Mascot Circle (Seamless Wink <-> Listening <-> Thinking Crossfade) */}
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
          state === "speaking"
            ? { y: [0, -2 - clampedLevel * 4, 0], scale: 1 + clampedLevel * 0.045 }
            : isListening
            ? { y: [0, -2, 0] }
            : isThinking
            ? { y: [0, -3, 0] }
            : { y: [0, -2, 0] }
        }
        transition={{
          duration: state === "speaking" ? 0.25 : state === "idle" ? 3.2 : 1.8,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      >
        {shouldPlayMotion ? (
          <>
            {/* Default Winking Motion (idle / speaking) */}
            <video
              src={winkVideoUrl}
              poster={posterUrl}
              autoPlay
              loop
              muted
              playsInline
              className={`absolute inset-0 w-full h-full object-cover scale-[1.24] translate-y-[7%] select-none pointer-events-none transition-opacity duration-300 ${
                isThinking || isListening ? "opacity-0" : "opacity-100"
              }`}
            />
            {/* Listening Motion (perks up ears when listening / user typing) */}
            <video
              src={listeningVideoUrl}
              poster={posterUrl}
              autoPlay
              loop
              muted
              playsInline
              className={`absolute inset-0 w-full h-full object-cover scale-[1.24] translate-y-[7%] select-none pointer-events-none transition-opacity duration-300 ${
                isListening ? "opacity-100" : "opacity-0"
              }`}
            />
            {/* Thinking Motion (automatically crossfades in when state === "thinking") */}
            <video
              src={thinkingVideoUrl}
              poster={posterUrl}
              autoPlay
              loop
              muted
              playsInline
              className={`absolute inset-0 w-full h-full object-cover scale-[1.24] translate-y-[7%] select-none pointer-events-none transition-opacity duration-300 ${
                isThinking ? "opacity-100" : "opacity-0"
              }`}
            />
          </>
        ) : (
          <img
            src={posterUrl}
            alt="아지트 공식 마스코트"
            draggable={false}
            className="w-full h-full object-cover select-none"
          />
        )}
      </motion.div>
    </div>
  );
}
