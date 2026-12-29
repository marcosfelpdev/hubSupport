import {
  ACCESSORY_STYLES,
  type AccessoryStyle,
  type AvatarConfig,
  EYE_STYLES,
  type EyeStyle,
  HAIR_STYLES,
  type HairStyle,
  OUTER_STYLES,
  type OuterStyle,
  TOP_STYLES,
  type TopStyle,
} from "./types";

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

export const DEFAULT_AVATAR_CONFIG: AvatarConfig = {
  skinColor: "#f1c27d",
  eyeColor: "#3b2f2f",
  eyeStyle: "round",
  hairStyle: "short",
  hairColor: "#2c1b18",
  topStyle: "tshirt",
  topColor: "#3b82f6",
  outerStyle: "none",
  outerColor: "#1f2937",
  accessoryStyle: "none",
  accessoryColor: "#111827",
  bgColor: "#1e293b",
};

function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (HEX_COLOR_REGEX.test(trimmed)) {
      return trimmed.toLowerCase();
    }
  }
  return fallback;
}

function sanitizeEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T
): T {
  if (typeof value === "string") {
    const trimmed = value.trim() as T;
    if (allowed.includes(trimmed)) {
      return trimmed;
    }
  }
  return fallback;
}

export function sanitizeAvatarConfig(input: unknown): AvatarConfig {
  const obj =
    input && typeof input === "object" && !Array.isArray(input)
      ? (input as Record<string, unknown>)
      : {};

  return {
    skinColor: sanitizeHexColor(obj.skinColor, DEFAULT_AVATAR_CONFIG.skinColor),
    eyeColor: sanitizeHexColor(obj.eyeColor, DEFAULT_AVATAR_CONFIG.eyeColor),
    eyeStyle: sanitizeEnum<EyeStyle>(
      obj.eyeStyle,
      EYE_STYLES,
      DEFAULT_AVATAR_CONFIG.eyeStyle
    ),
    hairStyle: sanitizeEnum<HairStyle>(
      obj.hairStyle,
      HAIR_STYLES,
      DEFAULT_AVATAR_CONFIG.hairStyle
    ),
    hairColor: sanitizeHexColor(obj.hairColor, DEFAULT_AVATAR_CONFIG.hairColor),
    topStyle: sanitizeEnum<TopStyle>(
      obj.topStyle,
      TOP_STYLES,
      DEFAULT_AVATAR_CONFIG.topStyle
    ),
    topColor: sanitizeHexColor(obj.topColor, DEFAULT_AVATAR_CONFIG.topColor),
    outerStyle: sanitizeEnum<OuterStyle>(
      obj.outerStyle,
      OUTER_STYLES,
      DEFAULT_AVATAR_CONFIG.outerStyle
    ),
    outerColor: sanitizeHexColor(
      obj.outerColor,
      DEFAULT_AVATAR_CONFIG.outerColor
    ),
    accessoryStyle: sanitizeEnum<AccessoryStyle>(
      obj.accessoryStyle,
      ACCESSORY_STYLES,
      DEFAULT_AVATAR_CONFIG.accessoryStyle
    ),
    accessoryColor: sanitizeHexColor(
      obj.accessoryColor,
      DEFAULT_AVATAR_CONFIG.accessoryColor
    ),
    bgColor: sanitizeHexColor(obj.bgColor, DEFAULT_AVATAR_CONFIG.bgColor),
  };
}

export function parseAvatarConfig(
  raw: string | null | undefined
): AvatarConfig | null {
  if (!raw || typeof raw !== "string") {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    return sanitizeAvatarConfig(parsed);
  } catch {
    return null;
  }
}

export function isMissingAvatarColumnError(err: unknown): boolean {
  if (!err || typeof err !== "object") {
    return false;
  }
  const maybePrismaErr = err as { code?: unknown; message?: unknown };
  if (maybePrismaErr.code === "P2022") {
    return true;
  }
  if (typeof maybePrismaErr.message === "string") {
    const msg = maybePrismaErr.message.toLowerCase();
    return (
      msg.includes("avatarconfig") &&
      (msg.includes("does not exist") || msg.includes("column"))
    );
  }
  return false;
}
