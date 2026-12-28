'use client';

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { AURA_HEX_MAP } from "@/lib/partnerCharacterCatalog";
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
  const [blinking, setBlinking] = useState(false);

  useEffect(() => {
    if (size === "xs") return;
    const interval = window.setInterval(() => {
      setBlinking(true);
      const t = window.setTimeout(() => setBlinking(false), 140);
      return () => window.clearTimeout(t);
    }, 3400 + Math.random() * 1400);
    return () => window.clearInterval(interval);
  }, [size]);

  const aura = AURA_HEX_MAP[avatar.auraColor] || AURA_HEX_MAP.emerald;
  const clampedLevel = Math.max(0, Math.min(1, audioLevel));
  const mouthOpen =
    state === "speaking" ? 3 + clampedLevel * 12 : state === "listening" ? 2.2 : 0;

  const showRings = size === "md" || size === "lg";
  const eyeShiftY = state === "thinking" ? -2.2 : 0;
  const eyeShiftX = state === "thinking" ? 2 : 0;

  // Head outline path based on faceShape ("chubby" has distinctive cute cartoon cheek bulge like 짱구!)
  const renderFaceShape = () => {
    if (avatar.faceShape === "robot") {
      return (
        <rect
          x="52"
          y="44"
          width="96"
          height="84"
          rx="28"
          fill={avatar.skinTone}
          stroke="#0F172A"
          strokeWidth="3.5"
        />
      );
    }
    if (avatar.faceShape === "chubby") {
      return (
        <path
          d="M54 78 C54 42, 146 42, 146 78 C154 90, 152 114, 136 124 C121 133, 79 133, 64 124 C46 114, 46 90, 54 78 Z"
          fill={avatar.skinTone}
          stroke="#2A1E17"
          strokeWidth="3.5"
        />
      );
    }
    if (avatar.faceShape === "round") {
      return (
        <ellipse
          cx="100"
          cy="86"
          rx="47"
          ry="44"
          fill={avatar.skinTone}
          stroke="#2A1E17"
          strokeWidth="3"
        />
      );
    }
    return (
      <ellipse
        cx="100"
        cy="86"
        rx="42"
        ry="46"
        fill={avatar.skinTone}
        stroke="#2A1E17"
        strokeWidth="3"
      />
    );
  };

  const renderHairBack = () => {
    if (avatar.hairStyle === "long_wave") {
      return (
        <path
          d="M46 84 C44 40, 156 40, 154 84 L160 144 C150 149, 138 145, 135 138 L65 138 C62 145, 50 149, 40 144 Z"
          fill={avatar.hairColor}
        />
      );
    }
    if (avatar.hairStyle === "bob") {
      return (
        <path
          d="M48 84 C46 40, 154 40, 152 84 L154 122 C148 128, 138 126, 134 118 L66 118 C62 126, 52 128, 46 122 Z"
          fill={avatar.hairColor}
        />
      );
    }
    if (avatar.hairStyle === "bun") {
      return (
        <g>
          <circle cx="100" cy="30" r="18" fill={avatar.hairColor} stroke="#1F1916" strokeWidth="2.5" />
          <path d="M54 80 C52 40, 148 40, 146 80 Z" fill={avatar.hairColor} />
        </g>
      );
    }
    return null;
  };

  const renderHairFront = () => {
    switch (avatar.hairStyle) {
      case "buzz_kid":
        return (
          <path
            d="M55 76 C56 38, 144 38, 145 76 C135 60, 118 55, 100 58 C82 55, 65 60, 55 76 Z"
            fill={avatar.hairColor}
          />
        );
      case "spiky_hero":
        return (
          <path
            d="M53 76 L44 52 L66 56 L72 28 L94 46 L112 24 L122 48 L152 40 L144 64 L158 76 L142 74 C132 58, 68 58, 58 74 Z"
            fill={avatar.hairColor}
          />
        );
      case "parted_detective":
        return (
          <path
            d="M52 78 C52 38, 148 38, 148 78 L138 66 C126 56, 116 56, 108 66 L104 54 C94 64, 72 60, 56 76 Z"
            fill={avatar.hairColor}
          />
        );
      case "antenna_bot":
        return (
          <g>
            <line x1="100" y1="44" x2="100" y2="23" stroke={avatar.hairColor} strokeWidth="4.5" strokeLinecap="round" />
            <motion.circle
              cx="100"
              cy="19"
              r="7.5"
              fill={state === "speaking" ? "#FBBF24" : state === "listening" ? "#34D399" : avatar.hairColor}
              animate={state === "thinking" || state === "speaking" ? { scale: [1, 1.35, 1] } : { scale: 1 }}
              transition={{ duration: 0.7, repeat: Infinity }}
            />
          </g>
        );
      case "bob":
      case "long_wave":
        return (
          <path
            d="M55 78 C56 39, 144 39, 145 78 C134 62, 118 58, 102 68 C88 58, 68 62, 55 78 Z"
            fill={avatar.hairColor}
          />
        );
      case "bun":
        return (
          <path
            d="M56 74 C58 42, 142 42, 144 74 C128 58, 72 58, 56 74 Z"
            fill={avatar.hairColor}
          />
        );
      case "short_clean":
      default:
        return (
          <path
            d="M54 78 C54 38, 146 38, 146 78 C138 64, 120 58, 102 62 C82 56, 62 62, 54 78 Z"
            fill={avatar.hairColor}
          />
        );
    }
  };

  const renderEyebrows = () => {
    const browY = state === "listening" ? 66 : state === "thinking" ? 65 : 68;
    const strokeCol = avatar.hairStyle === "antenna_bot" ? "#1E293B" : avatar.hairColor;
    if (avatar.eyebrows === "thick_cartoon") {
      return (
        <g stroke="#18181B" strokeLinecap="round" fill="none">
          <path d={`M67 ${browY + 3} Q78 ${browY - 6} 90 ${browY + 2}`} strokeWidth="8.5" />
          <path d={`M110 ${browY + 2} Q122 ${browY - 6} 133 ${browY + 3}`} strokeWidth="8.5" />
        </g>
      );
    }
    if (avatar.eyebrows === "sharp") {
      return (
        <g stroke={strokeCol} strokeWidth="4.2" strokeLinecap="round" fill="none">
          <line x1="69" y1={browY - 1} x2="89" y2={browY + 4} />
          <line x1="111" y1={browY + 4} x2="131" y2={browY - 1} />
        </g>
      );
    }
    if (avatar.eyebrows === "gentle") {
      return (
        <g stroke={strokeCol} strokeWidth="3.2" strokeLinecap="round" fill="none">
          <path d={`M70 ${browY + 2} Q79 ${browY - 3} 89 ${browY + 1}`} />
          <path d={`M111 ${browY + 1} Q121 ${browY - 3} 130 ${browY + 2}`} />
        </g>
      );
    }
    return (
      <g stroke={strokeCol} strokeWidth="3.5" strokeLinecap="round" fill="none">
        <line x1="70" y1={browY + 1} x2="89" y2={browY + 1} />
        <line x1="111" y1={browY + 1} x2="130" y2={browY + 1} />
      </g>
    );
  };

  const renderEyes = () => {
    if (avatar.eyeStyle === "visor") {
      return (
        <g>
          <rect x="64" y="74" width="72" height="22" rx="11" fill="#0F172A" />
          <motion.circle
            cx={82 + eyeShiftX}
            cy={85 + eyeShiftY}
            r={blinking ? 1.5 : 5}
            fill="#38BDF8"
            animate={state === "speaking" ? { scale: [1, 1.25, 1] } : undefined}
            transition={{ duration: 0.35, repeat: Infinity }}
          />
          <motion.circle
            cx={118 + eyeShiftX}
            cy={85 + eyeShiftY}
            r={blinking ? 1.5 : 5}
            fill="#38BDF8"
            animate={state === "speaking" ? { scale: [1, 1.25, 1] } : undefined}
            transition={{ duration: 0.35, repeat: Infinity }}
          />
        </g>
      );
    }

    if (blinking || avatar.eyeStyle === "smile") {
      return (
        <g stroke="#18181B" strokeWidth="3.5" strokeLinecap="round" fill="none">
          <path d="M72 86 Q80 79 88 86" />
          <path d="M112 86 Q120 79 128 86" />
        </g>
      );
    }

    if (avatar.eyeStyle === "round_comic") {
      return (
        <g>
          <circle cx="80" cy="84" r="9.5" fill="#FFFFFF" stroke="#18181B" strokeWidth="2.8" />
          <circle cx="120" cy="84" r="9.5" fill="#FFFFFF" stroke="#18181B" strokeWidth="2.8" />
          <circle cx={80 + eyeShiftX} cy={84 + eyeShiftY} r="4.6" fill="#18181B" />
          <circle cx={120 + eyeShiftX} cy={84 + eyeShiftY} r="4.6" fill="#18181B" />
          <circle cx={78 + eyeShiftX} cy={82 + eyeShiftY} r="1.7" fill="#FFFFFF" />
          <circle cx={118 + eyeShiftX} cy={82 + eyeShiftY} r="1.7" fill="#FFFFFF" />
        </g>
      );
    }

    if (avatar.eyeStyle === "sparkle") {
      return (
        <g>
          <ellipse cx={80 + eyeShiftX} cy={84 + eyeShiftY} rx="6.2" ry="7.2" fill="#18181B" />
          <ellipse cx={120 + eyeShiftX} cy={84 + eyeShiftY} rx="6.2" ry="7.2" fill="#18181B" />
          <circle cx={78 + eyeShiftX} cy={81.5 + eyeShiftY} r="2.6" fill="#FFFFFF" />
          <circle cx={118 + eyeShiftX} cy={81.5 + eyeShiftY} r="2.6" fill="#FFFFFF" />
          <circle cx={82.5 + eyeShiftX} cy={86.5 + eyeShiftY} r="1.2" fill="#FFFFFF" />
          <circle cx={122.5 + eyeShiftX} cy={86.5 + eyeShiftY} r="1.2" fill="#FFFFFF" />
        </g>
      );
    }

    return (
      <g>
        <ellipse cx={80 + eyeShiftX} cy={84 + eyeShiftY} rx="5.2" ry="5.8" fill="#18181B" />
        <ellipse cx={120 + eyeShiftX} cy={84 + eyeShiftY} rx="5.2" ry="5.8" fill="#18181B" />
        <circle cx={78.5 + eyeShiftX} cy={82 + eyeShiftY} r="1.8" fill="#FFFFFF" />
        <circle cx={118.5 + eyeShiftX} cy={82 + eyeShiftY} r="1.8" fill="#FFFFFF" />
      </g>
    );
  };

  const renderMouth = () => {
    if (mouthOpen > 1.5) {
      return (
        <g>
          <ellipse
            cx="100"
            cy="108"
            rx={9 + clampedLevel * 3}
            ry={mouthOpen}
            fill="#881337"
            stroke="#2A1E17"
            strokeWidth="2.2"
          />
          <ellipse cx="100" cy={108 + mouthOpen * 0.45} rx={5.5} ry={Math.max(1.5, mouthOpen * 0.35)} fill="#FB7185" />
        </g>
      );
    }
    if (state === "thinking") {
      return <circle cx="104" cy="108" r="3.6" fill="#B45309" opacity="0.7" />;
    }
    return (
      <path
        d="M89 106 Q100 115 111 106"
        stroke="#7C2D12"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
    );
  };

  const renderOutfit = () => {
    switch (avatar.outfit) {
      case "red_tshirt_kid":
        return (
          <g>
            <path d="M40 198 C44 148, 72 134, 100 134 C128 134, 156 148, 160 198 Z" fill="#EF4444" stroke="#7F1D1D" strokeWidth="2.5" />
            <ellipse cx="100" cy="138" rx="18" ry="8" fill={avatar.skinTone} stroke="#7F1D1D" strokeWidth="2" />
          </g>
        );
      case "navy_suit":
        return (
          <g>
            <path d="M38 198 C42 146, 70 132, 100 132 C130 132, 158 146, 162 198 Z" fill="#1E293B" />
            <path d="M84 132 L100 164 L116 132 Z" fill="#F8FAFC" />
            <path d="M97 142 L103 142 L105 170 L100 176 L95 170 Z" fill="#F59E0B" />
          </g>
        );
      case "detective_bowtie":
        return (
          <g>
            <path d="M40 198 C44 146, 72 132, 100 132 C128 132, 156 146, 160 198 Z" fill="#1D4ED8" />
            <path d="M82 132 L100 154 L118 132 Z" fill="#FFFFFF" />
            <path d="M87 141 L100 147 L87 153 Z M113 141 L100 147 L113 153 Z" fill="#EF4444" />
            <circle cx="100" cy="147" r="3.5" fill="#B91C1C" />
          </g>
        );
      case "hoodie":
        return (
          <g>
            <path d="M38 198 C42 146, 70 132, 100 132 C130 132, 158 146, 162 198 Z" fill="#0F766E" />
            <path d="M76 132 Q100 152 124 132" fill="none" stroke="#99F6E4" strokeWidth="4" />
            <line x1="88" y1="145" x2="88" y2="170" stroke="#F8FAFC" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="112" y1="145" x2="112" y2="170" stroke="#F8FAFC" strokeWidth="2.5" strokeLinecap="round" />
          </g>
        );
      case "hanbok":
        return (
          <g>
            <path d="M38 198 C42 146, 70 132, 100 132 C130 132, 158 146, 162 198 Z" fill="#312E81" />
            <path d="M74 132 L102 168 L126 132" fill="none" stroke="#F8FAFC" strokeWidth="9" strokeLinecap="round" />
            <path d="M92 158 L112 166 L104 190" fill="#F59E0B" opacity="0.9" />
          </g>
        );
      case "robot_shell":
        return (
          <g>
            <path d="M40 198 C44 148, 72 134, 100 134 C128 134, 156 148, 160 198 Z" fill="#E0F2FE" stroke="#0284C7" strokeWidth="3" />
            <circle cx="100" cy="158" r="10" fill="#38BDF8" stroke="#0369A1" strokeWidth="2.5" />
            <circle cx="100" cy="158" r="4" fill="#FBBF24" />
          </g>
        );
      case "hanui_gown":
      default:
        return (
          <g>
            <path d="M38 198 C42 146, 70 132, 100 132 C130 132, 158 146, 162 198 Z" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="2.5" />
            <path d="M84 132 L100 166 L116 132 Z" fill="#064E3B" />
          </g>
        );
    }
  };

  const renderAccessory = () => {
    switch (avatar.accessory) {
      case "blush":
        return (
          <g opacity="0.55">
            <ellipse cx="68" cy="100" rx="10" ry="6" fill="#FB7185" />
            <ellipse cx="132" cy="100" rx="10" ry="6" fill="#FB7185" />
          </g>
        );
      case "glasses":
        return (
          <g stroke="#1E293B" strokeWidth="3.5" fill="rgba(255,255,255,0.12)">
            <rect x="65" y="74" width="28" height="19" rx="5" />
            <rect x="107" y="74" width="28" height="19" rx="5" />
            <line x1="93" y1="83" x2="107" y2="83" />
          </g>
        );
      case "round_glasses":
        return (
          <g stroke="#3F3F46" strokeWidth="3" fill="rgba(255,255,255,0.12)">
            <circle cx="80" cy="84" r="13" />
            <circle cx="120" cy="84" r="13" />
            <line x1="93" y1="84" x2="107" y2="84" />
          </g>
        );
      case "stethoscope":
        return (
          <g fill="none" stroke="#334155" strokeWidth="4" strokeLinecap="round">
            <path d="M78 134 C72 152, 74 166, 90 168" />
            <path d="M122 134 C128 152, 126 168, 114 170" />
            <circle cx="92" cy="168" r="6" fill="#94A3B8" stroke="#334155" strokeWidth="2.5" />
          </g>
        );
      case "headset":
        return (
          <g fill="none" stroke="#0F172A" strokeWidth="4" strokeLinecap="round">
            <path d="M52 80 C50 40, 150 40, 150 80" strokeOpacity="0.85" />
            <rect x="44" y="76" width="12" height="22" rx="6" fill="#334155" />
            <rect x="144" y="76" width="12" height="22" rx="6" fill="#334155" />
            <path d="M148 96 Q138 112 114 111" strokeWidth="2.8" />
            <circle cx="111" cy="111" r="3" fill="#FBBF24" stroke="none" />
          </g>
        );
      case "ribbon":
        return (
          <g transform="translate(132, 46) rotate(18)">
            <path d="M0 0 L-14 -8 L-14 8 Z M0 0 L14 -8 L14 8 Z" fill="#EC4899" stroke="#831843" strokeWidth="1.8" />
            <circle cx="0" cy="0" r="4" fill="#FBCFE8" />
          </g>
        );
      case "crown":
        return (
          <path
            d="M78 44 L83 24 L94 36 L100 20 L106 36 L117 24 L122 44 Z"
            fill="#FBBF24"
            stroke="#92400E"
            strokeWidth="2.2"
          />
        );
      default:
        return null;
    }
  };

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
            ? { scale: 1.05 + clampedLevel * 0.25, opacity: 0.72 + clampedLevel * 0.25 }
            : state === "listening"
            ? { scale: [1, 1.15, 1], opacity: [0.45, 0.75, 0.45] }
            : state === "thinking"
            ? { scale: [1, 1.1, 1], opacity: [0.35, 0.65, 0.35] }
            : { scale: 1, opacity: 0.38 }
        }
        transition={{
          duration: state === "speaking" ? 0.12 : 1.8,
          repeat: state === "speaking" ? 0 : Infinity,
        }}
      />

      {/* Reactive Muse Rings */}
      {showRings && (state === "speaking" || state === "listening") && (
        <>
          <motion.div
            className="absolute -inset-2 rounded-full border-2 pointer-events-none"
            style={{ borderColor: state === "listening" ? "#34D399" : aura.primary }}
            animate={{
              scale: state === "speaking" ? 1 + clampedLevel * 0.18 : [1, 1.12, 1],
              opacity: state === "speaking" ? 0.4 + clampedLevel * 0.45 : [0.35, 0.8, 0.35],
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
              animate={{
                scale: [1, 1.14, 1],
                opacity: [0.15, 0.45, 0.15],
              }}
              transition={{ duration: 2.2, repeat: Infinity }}
            />
          )}
        </>
      )}

      {/* Main Avatar Circle */}
      <motion.div
        className="relative w-full h-full rounded-full overflow-hidden border-2 shadow-2xl bg-[#F3F1EB]"
        style={{
          borderColor: state === "listening" ? "#34D399" : aura.primary,
        }}
        animate={
          state === "speaking"
            ? {
                y: [0, -2 - clampedLevel * 4, 0],
                scale: 1 + clampedLevel * 0.045,
              }
            : state === "listening"
            ? { rotate: [0, 2.2, -2.2, 0] }
            : state === "thinking"
            ? { y: [0, -3.5, 0] }
            : { y: [0, -2.5, 0] }
        }
        transition={{
          duration: state === "speaking" ? 0.25 : state === "idle" ? 3.2 : 1.5,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      >
        {avatar.videoUrl && (preferMotion ?? (size !== "xs" || state === "speaking")) ? (
          <video
            src={avatar.videoUrl}
            poster={avatar.imageUrl || "/avatars/dodum-mascot.jpg"}
            autoPlay
            loop
            muted
            playsInline
            className="w-full h-full object-cover scale-[1.24] translate-y-[7%] select-none pointer-events-none"
          />
        ) : avatar.imageUrl ? (
          <img
            src={avatar.imageUrl}
            alt="AI 파트너 아바타"
            draggable={false}
            className="w-full h-full object-cover select-none"
          />
        ) : (
          <svg viewBox="0 0 200 200" className="w-full h-full">
            {/* Subtle inner glow background */}
            <defs>
              <radialGradient id={`avbg_${avatar.auraColor}`} cx="50%" cy="38%" r="65%">
                <stop offset="0%" stopColor={aura.primary} stopOpacity="0.28" />
                <stop offset="100%" stopColor="#041D14" stopOpacity="0.95" />
              </radialGradient>
            </defs>
            <rect width="200" height="200" fill={`url(#avbg_${avatar.auraColor})`} />

            {renderHairBack()}

            {/* Ears (skip for robot) */}
            {avatar.faceShape !== "robot" && (
              <g>
                <circle cx="53" cy="89" r="9" fill={avatar.skinTone} stroke="#2A1E17" strokeWidth="2.5" />
                <circle cx="147" cy="89" r="9" fill={avatar.skinTone} stroke="#2A1E17" strokeWidth="2.5" />
              </g>
            )}

            {/* Neck */}
            <rect x="86" y="116" width="28" height="28" rx="10" fill={avatar.skinTone} />

            {renderOutfit()}
            {renderFaceShape()}
            {renderHairFront()}
            {avatar.accessory === "blush" && renderAccessory()}
            {renderEyebrows()}
            {renderEyes()}
            {/* Cute tiny nose */}
            <path d="M99 95 Q102 98 99 100" stroke="#A16247" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.65" />
            {renderMouth()}
            {avatar.accessory !== "blush" && renderAccessory()}
          </svg>
        )}

        {/* Subtle Thinking Sparkle Badge */}
        {state === "thinking" && size !== "xs" && (
          <div className="absolute top-1.5 right-1.5 flex gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-400 text-[#031C13] text-[9px] font-black shadow">
            ···
          </div>
        )}
      </motion.div>
    </div>
  );
}
