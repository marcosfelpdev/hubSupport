import React from "react";
import type { HairStyle } from "./types";

export interface BackHairLayerProps {
  hairStyle: HairStyle;
  hair: string;
  hairDark: string;
  hairLight: string;
  acc: string;
  adjustHex: (hex: string, delta: number) => string;
}

export function renderBackHairLayer({
  hairStyle,
  hair,
  hairDark,
  hairLight,
  acc,
  adjustHex,
}: BackHairLayerProps): React.ReactNode {
  const config = { hairStyle };

    switch (config.hairStyle) {
      case "long":
        return (
          <g>
            <path
              d="M48 82 C44 114, 38 150, 42 192 L68 192 C66 154, 62 118, 62 84 Z"
              fill={hairDark}
            />
            <path
              d="M152 82 C156 114, 162 150, 158 192 L132 192 C134 154, 138 118, 138 84 Z"
              fill={hairDark}
            />
            <path
              d="M52 78 C50 112, 46 148, 48 188 L152 188 C154 148, 150 112, 148 78 C148 42, 128 24, 100 24 C72 24, 52 42, 52 78 Z"
              fill={hair}
            />
            <path
              d="M55 128 C52 148, 50 166, 51 182"
              stroke={hairLight}
              strokeWidth="3"
              strokeLinecap="round"
              opacity="0.32"
              fill="none"
            />
            <path
              d="M145 128 C148 148, 150 166, 149 182"
              stroke={hairLight}
              strokeWidth="3"
              strokeLinecap="round"
              opacity="0.32"
              fill="none"
            />
          </g>
        );
      case "wavy":
        return (
          <g>
            <path
              d="M52 68 C40 94, 48 118, 42 140 C36 162, 46 180, 48 196 L152 196 C154 180, 164 162, 158 140 C152 118, 160 94, 148 68 C144 38, 125 22, 100 22 C75 22, 56 38, 52 68 Z"
              fill={hairDark}
            />
            <path
              d="M56 72 C46 96, 52 118, 48 140 C44 158, 52 174, 54 190 L146 190 C148 174, 156 158, 152 140 C148 118, 154 96, 144 72 C140 44, 122 28, 100 28 C78 28, 60 44, 56 72 Z"
              fill={hair}
            />
          </g>
        );
      case "curly":
        return (
          <g fill={hairDark}>
            <circle cx="52" cy="74" r="22" />
            <circle cx="46" cy="100" r="20" />
            <circle cx="54" cy="122" r="18" />
            <circle cx="148" cy="74" r="22" />
            <circle cx="154" cy="100" r="20" />
            <circle cx="146" cy="122" r="18" />
            <circle cx="72" cy="40" r="22" />
            <circle cx="100" cy="34" r="24" />
            <circle cx="128" cy="40" r="22" />
            <circle cx="58" cy="54" r="19" fill={hair} />
            <circle cx="142" cy="54" r="19" fill={hair} />
          </g>
        );
      case "bob":
        return (
          <g>
            <path
              d="M48 74 C44 108, 42 128, 50 140 C58 148, 72 148, 78 144 L122 144 C128 148, 142 148, 150 140 C158 128, 156 108, 152 74 C150 40, 128 24, 100 24 C72 24, 50 40, 48 74 Z"
              fill={hairDark}
            />
          </g>
        );
      case "ponytail":
        return (
          <g>
            <path
              d="M126 52 C154 48, 172 72, 168 112 C166 132, 158 144, 146 152 C150 134, 152 114, 146 94 C142 78, 134 68, 122 64 Z"
              fill={hairDark}
            />
            <path
              d="M128 56 C152 54, 166 76, 162 110 C160 124, 154 134, 148 140 C152 122, 150 100, 142 82 C136 70, 130 64, 122 62 Z"
              fill={hair}
            />
            <ellipse
              cx="132"
              cy="56"
              rx="6"
              ry="10"
              transform="rotate(-24 132 56)"
              fill={adjustHex(acc, 10)}
            />
          </g>
        );
      case "bun":
        return (
          <g>
            <circle cx="100" cy="24" r="20" fill={hairDark} />
            <circle cx="100" cy="23" r="17" fill={hair} />
            <path
              d="M89 19 C94 12, 106 12, 111 19"
              stroke={hairLight}
              strokeWidth="2.8"
              strokeLinecap="round"
              fill="none"
              opacity="0.45"
            />
          </g>
        );
      default:
        return null;
    }
}

export interface FrontHairLayerProps {
  hairStyle: HairStyle;
  hair: string;
  hairDark: string;
  hairLight: string;
  skinHighlight: string;
}

export function renderFrontHairLayer({
  hairStyle,
  hair,
  hairDark,
  hairLight,
  skinHighlight,
}: FrontHairLayerProps): React.ReactNode {
  const config = { hairStyle };

    if (config.hairStyle === "bald") {
      return (
        <ellipse
          cx="86"
          cy="56"
          rx="14"
          ry="7"
          transform="rotate(-18 86 56)"
          fill={skinHighlight}
          opacity="0.32"
        />
      );
    }

    switch (config.hairStyle) {
      case "fade":
        return (
          <g>
            {/* Cropped top */}
            <path
              d="M60 72 C56 50, 74 36, 100 36 C126 36, 144 50, 140 72 C136 62, 124 56, 100 56 C76 56, 64 62, 60 72 Z"
              fill={hair}
            />
            {/* Faded sides */}
            <path
              d="M56 84 C55 72, 58 64, 62 60 L64 78 C62 82, 59 86, 56 88 Z"
              fill={hairDark}
              opacity="0.38"
            />
            <path
              d="M144 84 C145 72, 142 64, 138 60 L136 78 C138 82, 141 86, 144 88 Z"
              fill={hairDark}
              opacity="0.38"
            />
            <path
              d="M78 44 C88 40, 108 40, 120 46"
              stroke={hairLight}
              strokeWidth="3.5"
              strokeLinecap="round"
              fill="none"
              opacity="0.4"
            />
          </g>
        );
      case "bob":
        return (
          <g>
            <path
              d="M54 88 C52 50, 72 30, 100 30 C128 30, 148 50, 146 88 C142 74, 130 62, 114 58 C100 66, 80 68, 66 64 C60 72, 56 80, 54 88 Z"
              fill={hair}
            />
            <path
              d="M74 44 C90 36, 112 36, 126 44"
              stroke={hairLight}
              strokeWidth="3.5"
              strokeLinecap="round"
              fill="none"
              opacity="0.38"
            />
          </g>
        );
      case "long":
        return (
          <g>
            <path
              d="M54 90 C52 52, 72 30, 100 30 C128 30, 148 52, 146 90 C142 72, 126 56, 102 52 C88 58, 70 68, 54 90 Z"
              fill={hair}
            />
            <line
              x1="100"
              y1="32"
              x2="102"
              y2="54"
              stroke={hairDark}
              strokeWidth="1.8"
              opacity="0.45"
            />
            <path
              d="M74 44 C86 38, 114 38, 126 45"
              stroke={hairLight}
              strokeWidth="3"
              strokeLinecap="round"
              fill="none"
              opacity="0.38"
            />
          </g>
        );
      case "curly":
        return (
          <g fill={hair}>
            <circle cx="64" cy="64" r="15" />
            <circle cx="80" cy="50" r="16" />
            <circle cx="100" cy="46" r="17" />
            <circle cx="120" cy="50" r="16" />
            <circle cx="136" cy="64" r="15" />
            <circle cx="60" cy="78" r="10" />
            <circle cx="140" cy="78" r="10" />
            <circle cx="92" cy="44" r="5" fill={hairLight} opacity="0.32" />
            <circle cx="116" cy="46" r="4" fill={hairLight} opacity="0.28" />
          </g>
        );
      case "bun":
        return (
          <g>
            <path
              d="M55 86 C54 50, 72 32, 100 32 C128 32, 146 50, 145 86 C138 68, 122 54, 100 52 C78 54, 62 68, 55 86 Z"
              fill={hair}
            />
            <path
              d="M76 48 C88 40, 112 40, 124 48"
              stroke={hairLight}
              strokeWidth="3"
              strokeLinecap="round"
              fill="none"
              opacity="0.35"
            />
          </g>
        );
      case "spiky":
        return (
          <g>
            <path
              d="M56 84 L58 58 L48 54 L66 46 L68 28 L86 40 L98 22 L108 38 L128 28 L128 46 L148 52 L138 62 L144 84 C136 66, 122 58, 100 58 C78 58, 64 66, 56 84 Z"
              fill={hair}
            />
            <path
              d="M84 42 L98 28 L104 42"
              stroke={hairLight}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              opacity="0.38"
            />
          </g>
        );
      case "ponytail":
        return (
          <g>
            <path
              d="M56 86 C54 50, 74 32, 100 32 C126 32, 146 50, 144 86 C138 66, 122 56, 104 54 C86 58, 68 68, 56 86 Z"
              fill={hair}
            />
            <path
              d="M76 48 C90 40, 112 40, 124 48"
              stroke={hairLight}
              strokeWidth="3"
              strokeLinecap="round"
              fill="none"
              opacity="0.36"
            />
          </g>
        );
      case "wavy":
        return (
          <g>
            <path
              d="M54 90 C50 52, 70 30, 100 30 C130 30, 150 52, 146 90 C138 70, 126 60, 114 62 C102 64, 92 54, 78 60 C66 64, 60 76, 54 90 Z"
              fill={hair}
            />
            <path
              d="M68 48 C82 36, 106 36, 124 44"
              stroke={hairLight}
              strokeWidth="3.2"
              strokeLinecap="round"
              fill="none"
              opacity="0.36"
            />
          </g>
        );
      case "short":
      default:
        return (
          <g>
            <path
              d="M55 86 C52 48, 72 32, 100 32 C128 32, 148 48, 145 86 C140 70, 128 60, 110 56 C96 62, 78 60, 66 66 C60 72, 57 78, 55 86 Z"
              fill={hair}
            />
            {/* Soft side-part highlight */}
            <path
              d="M74 46 C88 38, 112 38, 126 46"
              stroke={hairLight}
              strokeWidth="3.5"
              strokeLinecap="round"
              fill="none"
              opacity="0.38"
            />
          </g>
        );
    }
}
