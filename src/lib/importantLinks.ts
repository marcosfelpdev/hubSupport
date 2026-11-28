export const IMPORTANT_LINK_TITLE_MAX_LENGTH = 120;
export const IMPORTANT_LINK_URL_MAX_LENGTH = 2048;

export interface ImportantLinkInput {
  title: unknown;
  url: unknown;
  order?: unknown;
}

export interface ValidatedImportantLink {
  title: string;
  url: string;
  order?: number;
}

export type ImportantLinkValidationResult =
  | { ok: true; data: ValidatedImportantLink }
  | { ok: false; error: string };

/**
 * Checks whether a string is a valid HTTP or HTTPS URL.
 */
export function isSafeHttpUrl(rawUrl: string): boolean {
  if (typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > IMPORTANT_LINK_URL_MAX_LENGTH) {
    return false;
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Validates and normalizes payload fields for creating or updating an important link.
 */
export function validateImportantLinkInput(
  input: ImportantLinkInput
): ImportantLinkValidationResult {
  if (typeof input.title !== "string" || !input.title.trim()) {
    return { ok: false, error: "O título do link é obrigatório." };
  }

  const normalizedTitle = input.title.trim();
  if (normalizedTitle.length > IMPORTANT_LINK_TITLE_MAX_LENGTH) {
    return {
      ok: false,
      error: `O título do link deve ter no máximo ${IMPORTANT_LINK_TITLE_MAX_LENGTH} caracteres.`,
    };
  }

  if (typeof input.url !== "string" || !input.url.trim()) {
    return { ok: false, error: "A URL do link é obrigatória." };
  }

  const normalizedUrl = input.url.trim();
  if (normalizedUrl.length > IMPORTANT_LINK_URL_MAX_LENGTH) {
    return {
      ok: false,
      error: `A URL do link deve ter no máximo ${IMPORTANT_LINK_URL_MAX_LENGTH} caracteres.`,
    };
  }

  if (!isSafeHttpUrl(normalizedUrl)) {
    return {
      ok: false,
      error: "Informe uma URL válida iniciando com http:// ou https://.",
    };
  }

  let normalizedOrder: number | undefined;
  if (input.order !== undefined) {
    if (
      typeof input.order !== "number" ||
      !Number.isInteger(input.order) ||
      input.order < 0
    ) {
      return {
        ok: false,
        error: "A ordem de exibição deve ser um número inteiro não negativo.",
      };
    }
    normalizedOrder = input.order;
  }

  return {
    ok: true,
    data: {
      title: normalizedTitle,
      url: normalizedUrl,
      ...(normalizedOrder !== undefined ? { order: normalizedOrder } : {}),
    },
  };
}
