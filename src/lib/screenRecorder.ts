import fixWebmDuration from "fix-webm-duration";

export interface SupportedMimeType {
  mimeType: string;
  extension: "webm" | "mp4";
}

export type RecordingQuality = "compact" | "balanced" | "high";

export const RECORDING_QUALITY_PRESETS: Record<
  RecordingQuality,
  { label: string; description: string; videoBitsPerSecond: number }
> = {
  compact: {
    label: "Compacta",
    description: "1,2 Mbps · Arquivos menores para gravações longas",
    videoBitsPerSecond: 1_200_000,
  },
  balanced: {
    label: "Balanceada",
    description: "2,5 Mbps · Recomendada para uso geral",
    videoBitsPerSecond: 2_500_000,
  },
  high: {
    label: "Alta",
    description: "4,5 Mbps · Maior nitidez para textos e interfaces",
    videoBitsPerSecond: 4_500_000,
  },
};

/**
 * Detecta o formato/codec de gravação mais compatível com o MediaRecorder do navegador.
 */
export function getSupportedRecordingMimeType(): SupportedMimeType {
  if (typeof window === "undefined" || !window.MediaRecorder) {
    return { mimeType: "video/webm", extension: "webm" };
  }

  const candidates: SupportedMimeType[] = [
    { mimeType: "video/webm;codecs=vp9,opus", extension: "webm" },
    { mimeType: "video/webm;codecs=vp8,opus", extension: "webm" },
    { mimeType: "video/webm", extension: "webm" },
    { mimeType: "video/mp4;codecs=avc1,mp4a.40.2", extension: "mp4" },
    { mimeType: "video/mp4", extension: "mp4" },
  ];

  for (const candidate of candidates) {
    if (MediaRecorder.isTypeSupported(candidate.mimeType)) {
      return candidate;
    }
  }

  return { mimeType: "", extension: "webm" };
}

export const DEFAULT_NOISE_SUPPRESSION_LEVEL = 60;

export interface NoiseFilterParams {
  level: number;
  highpassHz: number;
  highshelfDb: number;
}

/**
 * Converte o nível percentual (0–100) em parâmetros balanceados de filtragem de voz.
 */
export function computeNoiseFilterParams(level: number): NoiseFilterParams {
  const safeLevel = Number.isFinite(level)
    ? Math.max(0, Math.min(100, Math.round(level)))
    : DEFAULT_NOISE_SUPPRESSION_LEVEL;
  const ratio = safeLevel / 100;
  return {
    level: safeLevel,
    highpassHz: Math.round(60 + ratio * 95),
    highshelfDb: Number((-ratio * 10).toFixed(1)),
  };
}

export interface MixAudioOptions {
  /** Aplica filtragem de ruído no microfone conforme `micNoiseLevel`. */
  filterMicNoise?: boolean;
  /** Nível de supressão de ruído (0 a 100). Padrão: 60. */
  micNoiseLevel?: number;
  /** Mantém o grafo Web Audio ativo para permitir ligar/desligar o filtro durante a gravação. */
  allowLiveMicFilterToggle?: boolean;
}

export interface MixAudioResult {
  tracks: MediaStreamTrack[];
  audioContext: AudioContext | null;
  setMicNoiseFilter?: (enabled: boolean, level?: number) => void;
}

/**
 * Detecta o formato de áudio puro mais compatível para testes rápidos no MediaRecorder.
 */
export function getSupportedAudioMimeType(): string {
  if (typeof window === "undefined" || !window.MediaRecorder) {
    return "";
  }

  for (const mimeType of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"]) {
    if (MediaRecorder.isTypeSupported(mimeType)) {
      return mimeType;
    }
  }

  return "";
}

/**
 * Calcula nível RMS normalizado (0–100) a partir de amostras `getByteTimeDomainData`.
 */
export function computeAudioRmsLevel(samples: Uint8Array): number {
  if (samples.length === 0) return 0;
  let sumSquares = 0;
  for (let i = 0; i < samples.length; i++) {
    const centered = (samples[i] - 128) / 128;
    sumSquares += centered * centered;
  }
  const rms = Math.sqrt(sumSquares / samples.length);
  return Math.min(100, Math.round(rms * 320));
}

/**
 * Mixa trilhas de áudio do sistema e do microfone usando Web Audio API,
 * aplicando filtragem passa-alta opcional no microfone (com alternância ao vivo).
 */
export async function mixAudioTracks(
  displayAudioTracks: MediaStreamTrack[],
  micAudioTracks: MediaStreamTrack[],
  options: MixAudioOptions = {}
): Promise<MixAudioResult> {
  const {
    filterMicNoise = false,
    micNoiseLevel = DEFAULT_NOISE_SUPPRESSION_LEVEL,
    allowLiveMicFilterToggle = false,
  } = options;
  const hasDisplay = displayAudioTracks.length > 0;
  const hasMic = micAudioTracks.length > 0;

  if (!hasDisplay && !hasMic) {
    return { tracks: [], audioContext: null };
  }

  const needsAudioContext =
    (hasDisplay && hasMic) ||
    (hasMic && ((filterMicNoise && micNoiseLevel > 0) || allowLiveMicFilterToggle));

  if (!needsAudioContext) {
    return {
      tracks: [hasDisplay ? displayAudioTracks[0] : micAudioTracks[0]],
      audioContext: null,
    };
  }

  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const audioCtx = new AudioContextClass();

    if (audioCtx.state === "suspended") {
      await audioCtx.resume();
    }

    const destination = audioCtx.createMediaStreamDestination();

    if (hasDisplay) {
      const displaySource = audioCtx.createMediaStreamSource(
        new MediaStream([displayAudioTracks[0]])
      );
      displaySource.connect(destination);
    }

    let setMicNoiseFilter: ((enabled: boolean, level?: number) => void) | undefined;
    if (hasMic) {
      const micSource = audioCtx.createMediaStreamSource(
        new MediaStream([micAudioTracks[0]])
      );
      const highpass = audioCtx.createBiquadFilter();
      highpass.type = "highpass";
      highpass.Q.value = 0.707;

      const highshelf = audioCtx.createBiquadFilter();
      highshelf.type = "highshelf";
      highshelf.frequency.value = 4800;

      let currentLevel = micNoiseLevel;
      let isConnectedFiltered = false;
      let isInitialized = false;

      const applyMicFilter = (enable: boolean, level = currentLevel) => {
        const params = computeNoiseFilterParams(level);
        currentLevel = params.level;
        const shouldFilter = enable && params.level > 0;

        const now = audioCtx.currentTime;
        if (typeof highpass.frequency.setTargetAtTime === "function") {
          highpass.frequency.setTargetAtTime(params.highpassHz, now, 0.02);
          highshelf.gain.setTargetAtTime(params.highshelfDb, now, 0.02);
        } else {
          highpass.frequency.value = params.highpassHz;
          highshelf.gain.value = params.highshelfDb;
        }

        if (!isInitialized || shouldFilter !== isConnectedFiltered) {
          micSource.disconnect();
          highpass.disconnect();
          highshelf.disconnect();
          if (shouldFilter) {
            micSource.connect(highpass);
            highpass.connect(highshelf);
            highshelf.connect(destination);
          } else {
            micSource.connect(destination);
          }
          isConnectedFiltered = shouldFilter;
          isInitialized = true;
        }
      };

      applyMicFilter(filterMicNoise, micNoiseLevel);
      setMicNoiseFilter = applyMicFilter;
    }

    return {
      tracks: destination.stream.getAudioTracks(),
      audioContext: audioCtx,
      setMicNoiseFilter,
    };
  } catch (err) {
    console.warn("[ScreenRecorder] Erro ao processar áudios via AudioContext, usando fallback:", err);
    return {
      tracks: [hasDisplay ? displayAudioTracks[0] : micAudioTracks[0]],
      audioContext: null,
    };
  }
}

/**
 * Injeta metadados de duração em arquivos WebM gerados pelo MediaRecorder para
 * garantir barra de navegação/seek funcional em players locais e web.
 */
export async function finalizeRecordingBlob(
  chunks: Blob[],
  mimeType: string,
  extension: "webm" | "mp4",
  durationMs: number
): Promise<Blob> {
  const rawBlob = new Blob(chunks, { type: mimeType });
  if (rawBlob.size === 0 || extension !== "webm") {
    return rawBlob;
  }

  const safeDurationMs = Math.max(1000, Math.round(durationMs));
  try {
    return await fixWebmDuration(rawBlob, safeDurationMs, { logger: false });
  } catch (err) {
    console.warn("[ScreenRecorder] Falha ao injetar duração no WebM, usando blob original:", err);
    return rawBlob;
  }
}

/**
 * Para todas as trilhas de um MediaStream de forma segura.
 */
export function stopMediaStream(stream: MediaStream | null): void {
  if (!stream) return;
  stream.getTracks().forEach((track) => {
    try {
      track.stop();
    } catch {
      // ignore
    }
  });
}

/**
 * Formata segundos totais como MM:SS ou H:MM:SS.
 */
export function formatRecordingTime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) {
    return "00:00";
  }

  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = Math.floor(totalSeconds % 60);

  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  }
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

/**
 * Formata tamanho de arquivo em bytes para leitura humana (KB / MB / GB).
 */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, index);
  return `${value >= 10 || index === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[index]}`;
}

/**
 * Gera um nome padrão amigável para o download local do vídeo.
 */
export function buildDefaultRecordingFileName(extension: "webm" | "mp4", date = new Date()): string {
  const pad = (n: number) => n.toString().padStart(2, "0");
  const stamp = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(
    date.getHours()
  )}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`;
  return `gravacao-tela-${stamp}.${extension}`;
}

export interface AudioInputDevice {
  deviceId: string;
  label: string;
}

/**
 * Normaliza dispositivos `audioinput` retornados por `enumerateDevices()`,
 * deduplicando IDs e indicando se o navegador já liberou os nomes reais.
 */
export function normalizeAudioInputDevices(
  devices: ReadonlyArray<Pick<MediaDeviceInfo, "kind" | "deviceId" | "label">>
): { devices: AudioInputDevice[]; hasLabels: boolean } {
  const seen = new Set<string>();
  const normalized: AudioInputDevice[] = [];
  let hasLabels = false;

  for (const device of devices) {
    if (device.kind !== "audioinput") continue;
    const label = device.label.trim();
    if (label) hasLabels = true;

    const deviceId = device.deviceId.trim();
    if (!deviceId || seen.has(deviceId)) continue;
    seen.add(deviceId);

    const fallbackLabel =
      deviceId === "default"
        ? "Microfone padrão do sistema"
        : `Microfone ${normalized.length + 1}`;
    normalized.push({ deviceId, label: label || fallbackLabel });
  }

  return { devices: normalized, hasLabels };
}

