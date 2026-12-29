import React from "react";
import type { OuterStyle, TopStyle } from "./types";

export interface TopLayerProps {
  topStyle: TopStyle;
  top: string;
  topDark: string;
  topLight: string;
  topIsDark: boolean;
  skin: string;
  skinShadow: string;
  adjustHex: (hex: string, delta: number) => string;
}

export function renderTopLayer({
  topStyle,
  top,
  topDark,
  topLight,
  topIsDark,
  skin,
  skinShadow,
  adjustHex,
}: TopLayerProps): React.ReactNode {
  const config = { topStyle };

    const collarStroke = topIsDark ? adjustHex(top, 38) : adjustHex(top, -36);

    switch (config.topStyle) {
      case "shirt":
        return (
          <g>
            {/* Torso base */}
            <path
              d="M36 202 C36 168, 56 150, 82 146 L118 146 C144 150, 164 168, 164 202 Z"
              fill={top}
            />
            {/* Shoulder shading */}
            <path
              d="M36 202 C36 172, 52 154, 72 148 L72 202 Z"
              fill={topDark}
              opacity="0.22"
            />
            <path
              d="M164 202 C164 172, 148 154, 128 148 L128 202 Z"
              fill={topDark}
              opacity="0.22"
            />
            {/* Center button placket */}
            <rect x="96" y="156" width="8" height="46" fill={topLight} opacity="0.28" />
            <line x1="100" y1="156" x2="100" y2="202" stroke={collarStroke} strokeWidth="1" opacity="0.5" />
            <circle cx="100" cy="171" r="2" fill={topIsDark ? "#E2E8F0" : "#FFFFFF"} />
            <circle cx="100" cy="184" r="2" fill={topIsDark ? "#E2E8F0" : "#FFFFFF"} />
            <circle cx="100" cy="196" r="2" fill={topIsDark ? "#E2E8F0" : "#FFFFFF"} />
            {/* Pointed dress collar */}
            <path
              d="M82 145 L100 160 L82 169 L72 152 Z"
              fill={topLight}
              stroke={collarStroke}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M118 145 L100 160 L118 169 L128 152 Z"
              fill={topLight}
              stroke={collarStroke}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </g>
        );
      case "hoodie":
        return (
          <g>
            {/* Hood resting behind neck */}
            <path
              d="M66 154 C64 136, 78 130, 100 130 C122 130, 136 136, 134 154 Z"
              fill={topDark}
            />
            {/* Torso */}
            <path
              d="M34 202 C34 166, 54 148, 80 144 L120 144 C146 148, 166 166, 166 202 Z"
              fill={top}
            />
            {/* Inner hood drape */}
            <path
              d="M72 146 C78 162, 122 162, 128 146 C122 154, 112 168, 100 168 C88 168, 78 154, 72 146 Z"
              fill={topDark}
              opacity="0.5"
            />
            {/* Subtle seams */}
            <path
              d="M64 152 L58 202 M136 152 L142 202"
              stroke={topDark}
              strokeWidth="1.5"
              opacity="0.32"
            />
            {/* Drawstrings */}
            <path
              d="M89 158 C88 170, 88 180, 87 188"
              stroke={topIsDark ? "#E2E8F0" : "#FFFFFF"}
              strokeWidth="2.5"
              strokeLinecap="round"
              opacity="0.88"
            />
            <path
              d="M111 158 C112 170, 112 180, 113 188"
              stroke={topIsDark ? "#E2E8F0" : "#FFFFFF"}
              strokeWidth="2.5"
              strokeLinecap="round"
              opacity="0.88"
            />
            <circle cx="87" cy="189" r="2.2" fill={topIsDark ? "#CBD5E1" : "#E2E8F0"} />
            <circle cx="113" cy="189" r="2.2" fill={topIsDark ? "#CBD5E1" : "#E2E8F0"} />
          </g>
        );
      case "polo":
        return (
          <g>
            <path
              d="M36 202 C36 168, 56 150, 82 146 L118 146 C144 150, 164 168, 164 202 Z"
              fill={top}
            />
            {/* Soft shading */}
            <path
              d="M36 202 C36 172, 54 154, 74 148 L74 202 Z"
              fill={topDark}
              opacity="0.18"
            />
            <path
              d="M164 202 C164 172, 146 154, 126 148 L126 202 Z"
              fill={topDark}
              opacity="0.18"
            />
            {/* Placket */}
            <rect
              x="93"
              y="156"
              width="14"
              height="24"
              rx="3"
              fill={topDark}
              opacity="0.28"
            />
            <circle cx="100" cy="164" r="1.9" fill="#FFFFFF" opacity="0.9" />
            <circle cx="100" cy="173" r="1.9" fill="#FFFFFF" opacity="0.9" />
            {/* Ribbed polo collar */}
            <path
              d="M80 144 C82 156, 90 162, 100 158 C92 154, 86 148, 84 143 Z"
              fill={topLight}
              stroke={collarStroke}
              strokeWidth="1.2"
            />
            <path
              d="M120 144 C118 156, 110 162, 100 158 C108 154, 114 148, 116 143 Z"
              fill={topLight}
              stroke={collarStroke}
              strokeWidth="1.2"
            />
            <path
              d="M81 144 C85 152, 92 155, 100 155 C108 155, 115 152, 119 144"
              fill="none"
              stroke={topDark}
              strokeWidth="1"
              opacity="0.35"
            />
          </g>
        );
      case "sweater":
        return (
          <g>
            <path
              d="M34 202 C34 166, 54 148, 82 145 L118 145 C146 148, 166 166, 166 202 Z"
              fill={top}
            />
            {/* Thick ribbed collar */}
            <path
              d="M74 146 C82 162, 118 162, 126 146 C122 142, 78 142, 74 146 Z"
              fill={topDark}
              opacity="0.45"
            />
            <path
              d="M75 147 C82 160, 118 160, 125 147"
              stroke={topLight}
              strokeWidth="5"
              strokeLinecap="round"
              fill="none"
              opacity="0.55"
            />
            {/* Subtle knit lines */}
            <path
              d="M52 178 C66 182, 82 184, 100 184 C118 184, 134 182, 148 178"
              stroke={topLight}
              strokeWidth="1.5"
              strokeDasharray="4 5"
              fill="none"
              opacity="0.35"
            />
            <path
              d="M46 192 C64 196, 82 197, 100 197 C118 197, 136 196, 154 192"
              stroke={topDark}
              strokeWidth="1.5"
              strokeDasharray="4 5"
              fill="none"
              opacity="0.28"
            />
          </g>
        );
      case "tank":
        return (
          <g>
            {/* Bare shoulders & arms */}
            <path
              d="M36 202 C36 168, 56 150, 82 146 L118 146 C144 150, 164 168, 164 202 Z"
              fill={skin}
            />
            <path
              d="M36 202 C36 172, 52 156, 68 150 L68 202 Z"
              fill={skinShadow}
              opacity="0.22"
            />
            <path
              d="M164 202 C164 172, 148 156, 132 150 L132 202 Z"
              fill={skinShadow}
              opacity="0.22"
            />
            {/* Tank top straps & scoop neck */}
            <path
              d="M62 149 L76 147 C78 164, 88 172, 100 172 C112 172, 122 164, 124 147 L138 149 C136 164, 136 184, 140 202 L60 202 C64 184, 64 164, 62 149 Z"
              fill={top}
            />
            <path
              d="M76 147 C78 164, 88 172, 100 172 C112 172, 122 164, 124 147"
              fill="none"
              stroke={collarStroke}
              strokeWidth="2.5"
              opacity="0.55"
            />
          </g>
        );
      case "tshirt":
      default:
        return (
          <g>
            <path
              d="M36 202 C36 168, 56 150, 82 146 L118 146 C144 150, 164 168, 164 202 Z"
              fill={top}
            />
            {/* Subtle side shadows */}
            <path
              d="M36 202 C36 174, 52 156, 70 150 L70 202 Z"
              fill={topDark}
              opacity="0.18"
            />
            <path
              d="M164 202 C164 174, 148 156, 130 150 L130 202 Z"
              fill={topDark}
              opacity="0.18"
            />
            {/* Crew collar rib */}
            <path
              d="M76 146 C82 161, 118 161, 124 146"
              fill="none"
              stroke={collarStroke}
              strokeWidth="4.2"
              strokeLinecap="round"
              opacity="0.65"
            />
            <path
              d="M76 146 C82 161, 118 161, 124 146"
              fill="none"
              stroke={topLight}
              strokeWidth="1.4"
              strokeLinecap="round"
              opacity="0.4"
            />
          </g>
        );
    }
}

export interface OuterLayerProps {
  outerStyle: OuterStyle;
  outer: string;
  outerDark: string;
  outerLight: string;
  outerIsDark: boolean;
  adjustHex: (hex: string, delta: number) => string;
}

export function renderOuterLayer({
  outerStyle,
  outer,
  outerDark,
  outerLight,
  outerIsDark,
  adjustHex,
}: OuterLayerProps): React.ReactNode {
  const config = { outerStyle };

    const seamColor = outerIsDark ? adjustHex(outer, 40) : adjustHex(outer, -32);

    switch (config.outerStyle) {
      case "jacket":
        return (
          <g>
            {/* Left panel */}
            <path
              d="M34 202 C34 166, 54 148, 82 145 L88 164 L82 202 Z"
              fill={outer}
            />
            {/* Right panel */}
            <path
              d="M166 202 C166 166, 146 148, 118 145 L112 164 L118 202 Z"
              fill={outer}
            />
            {/* Stand collar */}
            <path
              d="M72 145 L82 145 L86 158 L74 156 Z"
              fill={outerDark}
            />
            <path
              d="M128 145 L118 145 L114 158 L126 156 Z"
              fill={outerDark}
            />
            {/* Metallic zipper trim */}
            <line x1="87" y1="164" x2="82" y2="202" stroke={seamColor} strokeWidth="2.5" opacity="0.7" />
            <line x1="113" y1="164" x2="118" y2="202" stroke={seamColor} strokeWidth="2.5" opacity="0.7" />
            {/* Pocket hints */}
            <line x1="56" y1="186" x2="72" y2="186" stroke={outerDark} strokeWidth="2" strokeLinecap="round" opacity="0.55" />
            <line x1="128" y1="186" x2="144" y2="186" stroke={outerDark} strokeWidth="2" strokeLinecap="round" opacity="0.55" />
          </g>
        );
      case "blazer":
        return (
          <g>
            {/* Left panel */}
            <path
              d="M34 202 C34 166, 54 148, 82 145 L95 202 Z"
              fill={outer}
            />
            {/* Right panel */}
            <path
              d="M166 202 C166 166, 146 148, 118 145 L105 202 Z"
              fill={outer}
            />
            {/* Tailored lapels */}
            <path
              d="M82 145 L72 161 L83 166 L93 196 L95 202 L88 164 Z"
              fill={outerLight}
              stroke={seamColor}
              strokeWidth="0.9"
              opacity="0.92"
            />
            <path
              d="M118 145 L128 161 L117 166 L107 196 L105 202 L112 164 Z"
              fill={outerLight}
              stroke={seamColor}
              strokeWidth="0.9"
              opacity="0.92"
            />
            {/* Pocket square accent */}
            <polygon points="126,184 138,184 136,178 128,181" fill="#F8FAFC" opacity="0.88" />
          </g>
        );
      case "vest":
        return (
          <g>
            {/* Sleeveless vest body leaving top sleeves visible */}
            <path
              d="M64 149 L79 146 L100 184 L121 146 L136 149 L140 202 L60 202 Z"
              fill={outer}
            />
            <path
              d="M79 146 L100 184 L121 146"
              fill="none"
              stroke={seamColor}
              strokeWidth="2.5"
              strokeLinejoin="round"
              opacity="0.65"
            />
            <circle cx="100" cy="190" r="2.2" fill={outerLight} opacity="0.9" />
            <circle cx="100" cy="199" r="2.2" fill={outerLight} opacity="0.9" />
          </g>
        );
      case "cardigan":
        return (
          <g>
            {/* Soft draped panels */}
            <path
              d="M35 202 C35 167, 54 148, 80 145 L89 202 Z"
              fill={outer}
            />
            <path
              d="M165 202 C165 167, 146 148, 120 145 L111 202 Z"
              fill={outer}
            />
            {/* Cozy ribbed edge */}
            <path
              d="M80 145 L89 202"
              stroke={outerDark}
              strokeWidth="5"
              strokeLinecap="round"
              opacity="0.4"
            />
            <path
              d="M120 145 L111 202"
              stroke={outerDark}
              strokeWidth="5"
              strokeLinecap="round"
              opacity="0.4"
            />
            {/* Wooden buttons */}
            <circle cx="86" cy="178" r="2.4" fill={outerLight} />
            <circle cx="88" cy="191" r="2.4" fill={outerLight} />
          </g>
        );
      case "none":
      default:
        return null;
    }
}
