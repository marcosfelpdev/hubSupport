import React, { useId } from "react";
import type { AvatarConfig } from "./types";
import { renderOuterLayer, renderTopLayer } from "./clothingLayers";
import { renderBackHairLayer, renderFrontHairLayer } from "./hairLayers";

export interface Character2DProps {
  config: AvatarConfig;
  size?: number | string;
  className?: string;
  speaking?: boolean;
  label?: string;
}

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function normalizeHex(color: string | undefined, fallback: string): string {
  if (color && HEX_RE.test(color.trim())) {
    return color.trim();
  }
  return fallback;
}

function adjustHex(hex: string, delta: number): string {
  const safe = normalizeHex(hex, "#64748b");
  const num = parseInt(safe.slice(1), 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp(((num >> 16) & 255) + delta);
  const g = clamp(((num >> 8) & 255) + delta);
  const b = clamp((num & 255) + delta);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

function mixHex(a: string, b: string, weight = 0.5): string {
  const sa = normalizeHex(a, "#64748b");
  const sb = normalizeHex(b, "#000000");
  const na = parseInt(sa.slice(1), 16);
  const nb = parseInt(sb.slice(1), 16);
  const w = Math.max(0, Math.min(1, weight));
  const blend = (ca: number, cb: number) => Math.round(ca * (1 - w) + cb * w);
  const r = blend((na >> 16) & 255, (nb >> 16) & 255);
  const g = blend((na >> 8) & 255, (nb >> 8) & 255);
  const bl = blend(na & 255, nb & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1)}`;
}

function luminance(hex: string): number {
  const safe = normalizeHex(hex, "#64748b");
  const num = parseInt(safe.slice(1), 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

export const Character2D: React.FC<Character2DProps> = ({
  config,
  size = 120,
  className = "",
  speaking = false,
  label,
}) => {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");

  const skin = normalizeHex(config.skinColor, "#E8BA92");
  const skinShadow = adjustHex(skin, -28);
  const skinDeep = adjustHex(skin, -46);
  const skinHighlight = adjustHex(skin, 18);

  const eyeColor = normalizeHex(config.eyeColor, "#3B2820");
  const eyeHighlight = adjustHex(eyeColor, 48);

  const hair = normalizeHex(config.hairColor, "#2C201B");
  const hairDark = adjustHex(hair, -28);
  const hairLight = adjustHex(hair, luminance(hair) < 0.25 ? 42 : 28);
  const browColor = luminance(hair) > 0.72 ? adjustHex(hair, -65) : adjustHex(hair, -18);

  const top = normalizeHex(config.topColor, "#2563EB");
  const topDark = adjustHex(top, -28);
  const topLight = adjustHex(top, luminance(top) < 0.2 ? 32 : 22);
  const topIsDark = luminance(top) < 0.3;

  const outer = normalizeHex(config.outerColor, "#1E293B");
  const outerDark = adjustHex(outer, -24);
  const outerLight = adjustHex(outer, luminance(outer) < 0.2 ? 30 : 20);
  const outerIsDark = luminance(outer) < 0.3;

  const acc = normalizeHex(config.accessoryColor, "#0F172A");
  const accDark = adjustHex(acc, -26);
  const accLight = adjustHex(acc, luminance(acc) < 0.25 ? 44 : 26);

  const bg = normalizeHex(config.bgColor, "#DBEAFE");
  const bgLight = adjustHex(bg, luminance(bg) < 0.3 ? 34 : 22);
  const bgDark = adjustHex(bg, luminance(bg) < 0.3 ? -14 : -22);

  const mouthColor = mixHex(skin, "#8B2C2C", 0.52);
  const lipHighlight = mixHex(skin, "#C25959", 0.32);

  const isSpeaking = Boolean(speaking);
  const sizeValue = typeof size === "number" ? `${size}px` : size;

  const showEarTopAccessories =
    config.accessoryStyle !== "cap" && config.accessoryStyle !== "beanie";

  const renderBackHair = () => renderBackHairLayer({ hairStyle: config.hairStyle, hair, hairDark, hairLight, acc, adjustHex });
  const renderTop = () => renderTopLayer({ topStyle: config.topStyle, top, topDark, topLight, topIsDark, skin, skinShadow, adjustHex });
  const renderOuter = () => renderOuterLayer({ outerStyle: config.outerStyle, outer, outerDark, outerLight, outerIsDark, adjustHex });
  const renderFrontHair = () => renderFrontHairLayer({ hairStyle: config.hairStyle, hair, hairDark, hairLight, skinHighlight });
  const renderNecklace = () => {
    if (config.accessoryStyle !== "necklace") return null;
    return (
      <g>
        <path
          d="M80 144 C85 160, 115 160, 120 144"
          fill="none"
          stroke={acc}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle cx="100" cy="161" r="4.5" fill={accLight} stroke={accDark} strokeWidth="1" />
        <circle cx="99" cy="159.5" r="1.4" fill="#FFFFFF" opacity="0.8" />
      </g>
    );
  };

  const renderEarrings = () => {
    if (config.accessoryStyle !== "earrings") return null;
    return (
      <g fill="none" stroke={acc} strokeWidth="2.8" strokeLinecap="round">
        <circle cx="54" cy="113" r="5" />
        <circle cx="146" cy="113" r="5" />
        <circle cx="52.5" cy="111.5" r="1" fill="#FFFFFF" stroke="none" opacity="0.8" />
        <circle cx="144.5" cy="111.5" r="1" fill="#FFFFFF" stroke="none" opacity="0.8" />
      </g>
    );
  };

  const renderEyes = () => {
    const leftX = 80;
    const rightX = 120;
    const eyeY = 95;

    switch (config.eyeStyle) {
      case "happy":
        return (
          <g>
            {/* Eyebrows raised happily */}
            <path
              d={`M${leftX - 10} ${eyeY - 14} Q${leftX} ${eyeY - 20} ${leftX + 9} ${eyeY - 14}`}
              stroke={browColor}
              strokeWidth="3.2"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d={`M${rightX - 9} ${eyeY - 14} Q${rightX} ${eyeY - 20} ${rightX + 10} ${eyeY - 14}`}
              stroke={browColor}
              strokeWidth="3.2"
              strokeLinecap="round"
              fill="none"
            />
            {/* Smiling crescent eyes */}
            <path
              d={`M${leftX - 9} ${eyeY + 2} Q${leftX} ${eyeY - 9} ${leftX + 9} ${eyeY + 2}`}
              stroke="#1E293B"
              strokeWidth="3.8"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d={`M${rightX - 9} ${eyeY + 2} Q${rightX} ${eyeY - 9} ${rightX + 9} ${eyeY + 2}`}
              stroke="#1E293B"
              strokeWidth="3.8"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        );
      case "almond":
        return (
          <g>
            {/* Eyebrows */}
            <path
              d={`M${leftX - 11} ${eyeY - 13} Q${leftX - 1} ${eyeY - 17} ${leftX + 10} ${eyeY - 12}`}
              stroke={browColor}
              strokeWidth="3.2"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d={`M${rightX - 10} ${eyeY - 12} Q${rightX + 1} ${eyeY - 17} ${rightX + 11} ${eyeY - 13}`}
              stroke={browColor}
              strokeWidth="3.2"
              strokeLinecap="round"
              fill="none"
            />
            {/* Left & Right almond sclera */}
            {[leftX, rightX].map((cx) => (
              <g key={cx}>
                <path
                  d={`M${cx - 10} ${eyeY} Q${cx} ${eyeY - 8.5} ${cx + 10} ${eyeY} Q${cx} ${eyeY + 7.5} ${cx - 10} ${eyeY} Z`}
                  fill="#FFFFFF"
                />
                <circle cx={cx} cy={eyeY} r="5.2" fill={eyeColor} />
                <circle cx={cx} cy={eyeY} r="2.7" fill="#0F172A" />
                <circle cx={cx - 1.8} cy={eyeY - 2} r="1.7" fill="#FFFFFF" />
                <circle cx={cx + 1.8} cy={eyeY + 1.6} r="0.9" fill={eyeHighlight} opacity="0.8" />
                <path
                  d={`M${cx - 11} ${eyeY - 0.5} Q${cx} ${eyeY - 9} ${cx + 11} ${eyeY - 0.5}`}
                  stroke="#0F172A"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>
            ))}
          </g>
        );
      case "sharp":
        return (
          <g>
            {/* Confident angled eyebrows */}
            <path
              d={`M${leftX - 11} ${eyeY - 15} L${leftX + 10} ${eyeY - 11}`}
              stroke={browColor}
              strokeWidth="3.6"
              strokeLinecap="round"
            />
            <path
              d={`M${rightX - 10} ${eyeY - 11} L${rightX + 11} ${eyeY - 15}`}
              stroke={browColor}
              strokeWidth="3.6"
              strokeLinecap="round"
            />
            {[leftX, rightX].map((cx) => (
              <g key={cx}>
                <path
                  d={`M${cx - 10} ${eyeY + 0.5} L${cx - 3} ${eyeY - 5.5} L${cx + 8} ${eyeY - 4} L${cx + 10} ${eyeY + 1} Q${cx} ${eyeY + 6.5} ${cx - 10} ${eyeY + 0.5} Z`}
                  fill="#FFFFFF"
                />
                <circle cx={cx} cy={eyeY + 0.2} r="4.6" fill={eyeColor} />
                <circle cx={cx} cy={eyeY + 0.2} r="2.5" fill="#0F172A" />
                <circle cx={cx - 1.5} cy={eyeY - 1.6} r="1.5" fill="#FFFFFF" />
                <path
                  d={`M${cx - 10.5} ${eyeY} L${cx - 3} ${eyeY - 6} L${cx + 9.5} ${eyeY - 4.2}`}
                  stroke="#0F172A"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              </g>
            ))}
          </g>
        );
      case "sleepy":
        return (
          <g>
            {/* Soft relaxed eyebrows */}
            <path
              d={`M${leftX - 10} ${eyeY - 12} Q${leftX} ${eyeY - 14.5} ${leftX + 10} ${eyeY - 12}`}
              stroke={browColor}
              strokeWidth="3"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d={`M${rightX - 10} ${eyeY - 12} Q${rightX} ${eyeY - 14.5} ${rightX + 10} ${eyeY - 12}`}
              stroke={browColor}
              strokeWidth="3"
              strokeLinecap="round"
              fill="none"
            />
            {[leftX, rightX].map((cx) => (
              <g key={cx}>
                <ellipse cx={cx} cy={eyeY + 1} rx="8.5" ry="6.2" fill="#FFFFFF" />
                <circle cx={cx} cy={eyeY + 2} r="4.8" fill={eyeColor} />
                <circle cx={cx} cy={eyeY + 2} r="2.6" fill="#0F172A" />
                <circle cx={cx - 1.4} cy={eyeY + 0.2} r="1.2" fill="#FFFFFF" />
                {/* Half-closed upper lid */}
                <path
                  d={`M${cx - 9.5} ${eyeY + 0.5} Q${cx} ${eyeY - 7.5} ${cx + 9.5} ${eyeY + 0.5} L${cx + 9.5} ${eyeY - 1} L${cx - 9.5} ${eyeY - 1} Z`}
                  fill={skinShadow}
                />
                <path
                  d={`M${cx - 9.5} ${eyeY - 0.5} Q${cx} ${eyeY + 2} ${cx + 9.5} ${eyeY - 0.5}`}
                  stroke="#0F172A"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>
            ))}
          </g>
        );
      case "round":
      default:
        return (
          <g>
            {/* Friendly eyebrows */}
            <path
              d={`M${leftX - 10} ${eyeY - 14} Q${leftX} ${eyeY - 18.5} ${leftX + 9} ${eyeY - 14}`}
              stroke={browColor}
              strokeWidth="3.2"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d={`M${rightX - 9} ${eyeY - 14} Q${rightX} ${eyeY - 18.5} ${rightX + 10} ${eyeY - 14}`}
              stroke={browColor}
              strokeWidth="3.2"
              strokeLinecap="round"
              fill="none"
            />
            {[leftX, rightX].map((cx) => (
              <g key={cx}>
                <ellipse cx={cx} cy={eyeY} rx="8.8" ry="8.5" fill="#FFFFFF" />
                <circle cx={cx} cy={eyeY + 0.5} r="5.6" fill={eyeColor} />
                <circle cx={cx} cy={eyeY + 0.5} r="2.9" fill="#0F172A" />
                <circle cx={cx - 2} cy={eyeY - 2.1} r="2" fill="#FFFFFF" />
                <circle cx={cx + 2} cy={eyeY + 2.2} r="0.95" fill={eyeHighlight} opacity="0.85" />
                <path
                  d={`M${cx - 8.8} ${eyeY - 2} Q${cx} ${eyeY - 10} ${cx + 8.8} ${eyeY - 2}`}
                  stroke="#0F172A"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  fill="none"
                  opacity="0.7"
                />
              </g>
            ))}
          </g>
        );
    }
  };

  const renderMouth = () => {
    if (isSpeaking) {
      return (
        <g>
          <ellipse
            cx="100"
            cy="121"
            rx="9.5"
            ry="6.5"
            fill={mouthColor}
            className={`char2d-mouth-${uid}`}
          />
          <rect
            x="93"
            y="116.5"
            width="14"
            height="3"
            rx="1.5"
            fill="#FFFFFF"
            opacity="0.92"
          />
          <ellipse
            cx="100"
            cy="125"
            rx="5.5"
            ry="2.5"
            fill="#E16B6B"
            opacity="0.85"
          />
        </g>
      );
    }

    return (
      <g>
        <path
          d="M89 119 Q100 128 111 119"
          stroke={mouthColor}
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M95 125.5 Q100 127.5 105 125.5"
          stroke={lipHighlight}
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
          opacity="0.65"
        />
      </g>
    );
  };

  const renderHeadAccessory = () => {
    switch (config.accessoryStyle) {
      case "glasses":
        return (
          <g>
            {/* Subtle lens tint */}
            <rect x="65" y="84" width="28" height="22" rx="7" fill="#FFFFFF" opacity="0.16" />
            <rect x="107" y="84" width="28" height="22" rx="7" fill="#FFFFFF" opacity="0.16" />
            {/* Frames */}
            <rect x="65" y="84" width="28" height="22" rx="7" fill="none" stroke={acc} strokeWidth="3.2" />
            <rect x="107" y="84" width="28" height="22" rx="7" fill="none" stroke={acc} strokeWidth="3.2" />
            {/* Bridge */}
            <path d="M93 93 Q100 89 107 93" stroke={acc} strokeWidth="3" strokeLinecap="round" fill="none" />
            {/* Temples */}
            <line x1="65" y1="91" x2="53" y2="90" stroke={acc} strokeWidth="2.8" strokeLinecap="round" />
            <line x1="135" y1="91" x2="147" y2="90" stroke={acc} strokeWidth="2.8" strokeLinecap="round" />
            {/* Gloss reflection */}
            <line x1="70" y1="98" x2="77" y2="89" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.55" />
            <line x1="112" y1="98" x2="119" y2="89" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.55" />
          </g>
        );
      case "sunglasses":
        return (
          <g>
            <path d="M64 85 L95 85 L92 103 C91 107, 68 107, 66 102 Z" fill="#0F172A" opacity="0.9" stroke={acc} strokeWidth="2.8" strokeLinejoin="round" />
            <path d="M105 85 L136 85 L134 102 C132 107, 109 107, 108 103 Z" fill="#0F172A" opacity="0.9" stroke={acc} strokeWidth="2.8" strokeLinejoin="round" />
            <path d="M94 90 Q100 87 106 90" stroke={acc} strokeWidth="3" strokeLinecap="round" fill="none" />
            <line x1="64" y1="90" x2="53" y2="89" stroke={acc} strokeWidth="2.8" strokeLinecap="round" />
            <line x1="136" y1="90" x2="147" y2="89" stroke={acc} strokeWidth="2.8" strokeLinecap="round" />
            {/* Diagonal glossy shine */}
            <path d="M70 100 L79 88 L84 88 L75 100 Z" fill="#FFFFFF" opacity="0.28" />
            <path d="M111 100 L120 88 L125 88 L116 100 Z" fill="#FFFFFF" opacity="0.28" />
          </g>
        );
      case "headphones":
        return (
          <g>
            {/* Headband arc */}
            <path
              d="M49 92 C48 44, 70 28, 100 28 C130 28, 152 44, 151 92"
              fill="none"
              stroke={acc}
              strokeWidth="8"
              strokeLinecap="round"
            />
            <path
              d="M54 78 C58 46, 76 32, 100 32 C124 32, 142 46, 146 78"
              fill="none"
              stroke={accLight}
              strokeWidth="2.5"
              strokeLinecap="round"
              opacity="0.45"
            />
            {/* Earcups */}
            <rect x="42" y="81" width="16" height="32" rx="7" fill={accDark} />
            <rect x="44" y="84" width="11" height="26" rx="5" fill={acc} />
            <rect x="142" y="81" width="16" height="32" rx="7" fill={accDark} />
            <rect x="145" y="84" width="11" height="26" rx="5" fill={acc} />
            {/* Earcup accent ring */}
            <rect x="46.5" y="92" width="3.5" height="10" rx="1.75" fill={accLight} opacity="0.7" />
            <rect x="150" y="92" width="3.5" height="10" rx="1.75" fill={accLight} opacity="0.7" />
          </g>
        );
      case "cap":
        return (
          <g>
            {/* Cap crown */}
            <path
              d="M54 69 C54 38, 74 28, 100 28 C126 28, 146 38, 146 69 Z"
              fill={acc}
            />
            {/* Panel seam */}
            <path d="M100 28 L100 66" stroke={accLight} strokeWidth="1.5" opacity="0.35" />
            {/* Top button */}
            <circle cx="100" cy="28" r="4" fill={accDark} />
            {/* Visor / brim */}
            <path
              d="M52 67 C68 58, 132 58, 156 70 C158 72, 154 76, 146 75 C126 70, 74 70, 52 74 C49 74, 49 69, 52 67 Z"
              fill={accDark}
            />
          </g>
        );
      case "beanie":
        return (
          <g>
            {/* Knit dome */}
            <path
              d="M53 68 C52 34, 74 24, 100 24 C126 24, 148 34, 147 68 Z"
              fill={acc}
            />
            {/* Vertical ribs */}
            <path
              d="M72 32 L68 62 M86 27 L84 62 M100 25 L100 62 M114 27 L116 62 M128 32 L132 62"
              stroke={accLight}
              strokeWidth="1.8"
              opacity="0.28"
            />
            {/* Folded cuff */}
            <rect
              x="51"
              y="56"
              width="98"
              height="18"
              rx="8"
              fill={accDark}
            />
            <path
              d="M62 57 L62 73 M74 57 L74 73 M86 57 L86 73 M100 57 L100 73 M114 57 L114 73 M126 57 L126 73 M138 57 L138 73"
              stroke={accLight}
              strokeWidth="1.5"
              opacity="0.25"
            />
          </g>
        );
      default:
        return null;
    }
  };

  return (
    <div
      className={[
        "relative inline-flex shrink-0 items-center justify-center rounded-full select-none transition-all duration-300",
        isSpeaking
          ? "ring-[3px] ring-emerald-400/90 shadow-[0_0_20px_rgba(52,211,153,0.45)]"
          : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      style={{ width: sizeValue, height: sizeValue }}
      role="img"
      aria-label={label ?? "Avatar 2D personalizado"}
    >
      {isSpeaking && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1 rounded-full border-2 border-emerald-400/60 animate-ping"
          style={{ animationDuration: "1.6s" }}
        />
      )}

      <svg
        viewBox="0 0 200 200"
        className="h-full w-full overflow-hidden rounded-[inherit]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <radialGradient id={`bg-glow-${uid}`} cx="50%" cy="32%" r="68%">
            <stop offset="0%" stopColor={bgLight} stopOpacity="0.95" />
            <stop offset="72%" stopColor={bg} stopOpacity="1" />
            <stop offset="100%" stopColor={bgDark} stopOpacity="1" />
          </radialGradient>
          <clipPath id={`clip-${uid}`}>
            <rect x="0" y="0" width="200" height="200" />
          </clipPath>
        </defs>

        {isSpeaking && (
          <style>{`
            @keyframes char2d-talk-${uid} {
              0%, 100% { ry: 4.5px; rx: 8.5px; }
              50% { ry: 8.2px; rx: 10px; }
            }
            .char2d-mouth-${uid} {
              animation: char2d-talk-${uid} 0.34s ease-in-out infinite;
            }
          `}</style>
        )}

        <g clipPath={`url(#clip-${uid})`}>
          {/* 1. Background */}
          <rect width="200" height="200" fill={`url(#bg-glow-${uid})`} />

          {/* 2. Back hair layer */}
          {showEarTopAccessories ? renderBackHair() : config.hairStyle !== "bun" ? renderBackHair() : null}

          {/* 3. Neck & clothing base */}
          <rect x="83" y="126" width="34" height="30" rx="12" fill={skin} />
          <path
            d="M83 130 C92 141, 108 141, 117 130 L117 142 C108 149, 92 149, 83 142 Z"
            fill={skinDeep}
            opacity="0.28"
          />

          {/* 4. Top clothing layer */}
          {renderTop()}

          {/* 5. Outer layer */}
          {renderOuter()}

          {/* 6. Necklace (if selected) */}
          {renderNecklace()}

          {/* 7. Ears */}
          <ellipse cx="55" cy="99" rx="10.5" ry="13.5" fill={skinShadow} />
          <ellipse cx="56" cy="99" rx="6" ry="8.5" fill={skinDeep} opacity="0.28" />
          <ellipse cx="145" cy="99" rx="10.5" ry="13.5" fill={skinShadow} />
          <ellipse cx="144" cy="99" rx="6" ry="8.5" fill={skinDeep} opacity="0.28" />

          {/* 8. Earrings (at earlobes) */}
          {renderEarrings()}

          {/* 9. Head */}
          <path
            d="M57 86 C57 52, 76 42, 100 42 C124 42, 143 52, 143 86 C143 118, 126 141, 100 141 C74 141, 57 118, 57 86 Z"
            fill={skin}
          />
          {/* Subtle face highlight */}
          <ellipse cx="88" cy="74" rx="14" ry="8" fill={skinHighlight} opacity="0.16" />

          {/* Soft cheek blush */}
          <ellipse cx="73" cy="111" rx="8.5" ry="4.5" fill="#F472B6" opacity="0.22" />
          <ellipse cx="127" cy="111" rx="8.5" ry="4.5" fill="#F472B6" opacity="0.22" />

          {/* 10. Nose */}
          <path
            d="M100 100 C98 106, 97 109, 100 110 C102.5 110.5, 104 109, 103.5 107"
            stroke={skinDeep}
            strokeWidth="2"
            strokeLinecap="round"
            fill="none"
            opacity="0.52"
          />

          {/* 11. Mouth */}
          {renderMouth()}

          {/* 12. Eyes & eyebrows */}
          {renderEyes()}

          {/* 13. Front hair layer */}
          {renderFrontHair()}

          {/* 14. Head & eye accessories */}
          {renderHeadAccessory()}
        </g>
      </svg>
    </div>
  );
};

export default Character2D;
