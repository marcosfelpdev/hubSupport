import { useState, useRef, useEffect, useCallback } from "react";
import {
  buildDefaultRecordingFileName,
  computeAudioRmsLevel,
  DEFAULT_NOISE_SUPPRESSION_LEVEL,
  finalizeRecordingBlob,
  getSupportedAudioMimeType,
  getSupportedRecordingMimeType,
  mixAudioTracks,
  normalizeAudioInputDevices,
  RECORDING_QUALITY_PRESETS,
  stopMediaStream,
  type AudioInputDevice,
  type RecordingQuality,
} from "@/lib/screenRecorder";

export type RecorderStatus = "idle" | "recording" | "paused" | "processing";
export type MicTestStatus = "idle" | "testing";

const MAX_MIC_TEST_MS = 15_000;

async function applyMicNoiseConstraint(
  stream: MediaStream | null,
  noiseSuppression: boolean
): Promise<void> {
  const track = stream?.getAudioTracks()[0];
  if (!track?.applyConstraints) return;
  try {
    await track.applyConstraints({
      echoCancellation: true,
      noiseSuppression,
      autoGainControl: true,
    });
  } catch {
    // Alguns dispositivos virtuais/navegadores ignoram applyConstraints em tempo real
  }
}

export interface RecordedVideoResult {
  url: string;
  fileName: string;
  mimeType: string;
  extension: "webm" | "mp4";
  sizeBytes: number;
  durationMs: number;
  createdAt: Date;
}

export interface ActiveAudioSources {
  system: boolean;
  mic: boolean;
}

export interface StartRecordingOptions {
  includeSystemAudio: boolean;
  includeMic: boolean;
  micDeviceId?: string;
  micNoiseSuppression?: boolean;
  micNoiseLevel?: number;
  quality: RecordingQuality;
}

export function useStandaloneScreenRecorder() {
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);
  const [activeAudioSources, setActiveAudioSources] = useState<ActiveAudioSources>({
    system: false,
    mic: false,
  });
  const [previewStream, setPreviewStream] = useState<MediaStream | null>(null);
  const [recordedVideo, setRecordedVideo] = useState<RecordedVideoResult | null>(null);
  const [audioInputDevices, setAudioInputDevices] = useState<AudioInputDevice[]>([]);
  const [hasMicLabels, setHasMicLabels] = useState(false);
  const [isMicNoiseSuppressedLive, setIsMicNoiseSuppressedLive] = useState(true);
  const [micTestStatus, setMicTestStatus] = useState<MicTestStatus>("idle");
  const [micTestLevel, setMicTestLevel] = useState(0);
  const [micTestAudioUrl, setMicTestAudioUrl] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const displayStreamRef = useRef<MediaStream | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const combinedStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const setMicNoiseFilterRef = useRef<((enabled: boolean, level?: number) => void) | null>(null);
  const liveNoiseLevelRef = useRef<number>(DEFAULT_NOISE_SUPPRESSION_LEVEL);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const micTestStreamRef = useRef<MediaStream | null>(null);
  const micTestProcessedStreamRef = useRef<MediaStream | null>(null);
  const micTestAudioCtxRef = useRef<AudioContext | null>(null);
  const micTestRecorderRef = useRef<MediaRecorder | null>(null);
  const micTestFilterSetterRef = useRef<((enabled: boolean, level?: number) => void) | null>(null);
  const micTestChunksRef = useRef<Blob[]>([]);
  const micTestIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const micTestTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const micTestAudioUrlRef = useRef<string | null>(null);

  // Controle preciso de tempo ativo (excluindo intervalos pausados para fixWebmDuration)
  const accumulatedActiveMsRef = useRef<number>(0);
  const segmentStartedAtRef = useRef<number | null>(null);
  const recordedUrlRef = useRef<string | null>(null);

  const isSupported =
    typeof window !== "undefined" &&
    typeof navigator !== "undefined" &&
    Boolean(navigator.mediaDevices?.getDisplayMedia) &&
    typeof window.MediaRecorder !== "undefined";

  const isSecureContextReady = typeof window !== "undefined" ? window.isSecureContext : true;

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const getActiveDurationMs = useCallback(() => {
    const runningMs =
      segmentStartedAtRef.current !== null ? Date.now() - segmentStartedAtRef.current : 0;
    return accumulatedActiveMsRef.current + runningMs;
  }, []);

  const startTimer = useCallback(() => {
    stopTimer();
    timerRef.current = setInterval(() => {
      setElapsedSeconds(Math.floor(getActiveDurationMs() / 1000));
    }, 250);
  }, [getActiveDurationMs, stopTimer]);

  const cleanupCaptureResources = useCallback(() => {
    stopTimer();

    stopMediaStream(displayStreamRef.current);
    displayStreamRef.current = null;

    stopMediaStream(micStreamRef.current);
    micStreamRef.current = null;

    stopMediaStream(combinedStreamRef.current);
    combinedStreamRef.current = null;

    if (audioContextRef.current) {
      try {
        if (audioContextRef.current.state !== "closed") {
          audioContextRef.current.close().catch(() => {});
        }
      } catch {
        // ignore
      }
      audioContextRef.current = null;
    }

    setMicNoiseFilterRef.current = null;
    setPreviewStream(null);
  }, [stopTimer]);

  const revokeRecordedUrl = useCallback(() => {
    if (recordedUrlRef.current) {
      URL.revokeObjectURL(recordedUrlRef.current);
      recordedUrlRef.current = null;
    }
  }, []);

  const revokeMicTestUrl = useCallback(() => {
    if (micTestAudioUrlRef.current) {
      URL.revokeObjectURL(micTestAudioUrlRef.current);
      micTestAudioUrlRef.current = null;
    }
  }, []);

  const cleanupMicTestCapture = useCallback(() => {
    if (micTestIntervalRef.current) {
      clearInterval(micTestIntervalRef.current);
      micTestIntervalRef.current = null;
    }
    if (micTestTimeoutRef.current) {
      clearTimeout(micTestTimeoutRef.current);
      micTestTimeoutRef.current = null;
    }

    stopMediaStream(micTestStreamRef.current);
    micTestStreamRef.current = null;

    stopMediaStream(micTestProcessedStreamRef.current);
    micTestProcessedStreamRef.current = null;

    if (micTestAudioCtxRef.current) {
      try {
        if (micTestAudioCtxRef.current.state !== "closed") {
          micTestAudioCtxRef.current.close().catch(() => {});
        }
      } catch {
        // ignore
      }
      micTestAudioCtxRef.current = null;
    }

    micTestFilterSetterRef.current = null;
    micTestRecorderRef.current = null;
    setMicTestLevel(0);
    setMicTestStatus("idle");
  }, []);

  const clearMicTestPlayback = useCallback(() => {
    revokeMicTestUrl();
    setMicTestAudioUrl(null);
  }, [revokeMicTestUrl]);

  const stopMicTest = useCallback(
    (keepPlayback = true) => {
      const recorder = micTestRecorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        if (!keepPlayback) {
          recorder.onstop = null;
          micTestChunksRef.current = [];
        }
        try {
          recorder.stop();
        } catch {
          cleanupMicTestCapture();
        }
        if (!keepPlayback) {
          cleanupMicTestCapture();
        }
        return;
      }

      cleanupMicTestCapture();
      if (!keepPlayback) {
        clearMicTestPlayback();
      }
    },
    [cleanupMicTestCapture, clearMicTestPlayback]
  );

  const refreshMicDevices = useCallback(async (requestPermission = false) => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) {
      return;
    }

    if (requestPermission) {
      try {
        const probeStream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: false,
        });
        stopMediaStream(probeStream);
      } catch {
        setWarningMessage(
          "Permissão de microfone negada ou indisponível para listar os dispositivos do computador."
        );
        return;
      }
    }

    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const { devices: normalized, hasLabels } = normalizeAudioInputDevices(devices);
      setAudioInputDevices(normalized);
      setHasMicLabels(hasLabels);
    } catch (err) {
      console.warn("[StandaloneRecorder] Falha ao listar dispositivos de áudio:", err);
    }
  }, []);

  const startMicTest = useCallback(
    async ({
      micDeviceId,
      micNoiseSuppression = true,
      micNoiseLevel = DEFAULT_NOISE_SUPPRESSION_LEVEL,
    }: {
      micDeviceId?: string;
      micNoiseSuppression?: boolean;
      micNoiseLevel?: number;
    }) => {
      if (status !== "idle") return;
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setWarningMessage("Seu navegador não suporta captura de microfone.");
        return;
      }

      setErrorMessage(null);
      setWarningMessage(null);
      stopMicTest(false);
      clearMicTestPlayback();

      const effectiveSuppression = micNoiseSuppression && micNoiseLevel > 0;

      try {
        const rawStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            ...(micDeviceId ? { deviceId: { exact: micDeviceId } } : {}),
            echoCancellation: true,
            noiseSuppression: effectiveSuppression,
            autoGainControl: true,
          },
          video: false,
        });
        micTestStreamRef.current = rawStream;
        void refreshMicDevices(false);

        const micTracks = rawStream.getAudioTracks();
        const {
          tracks: processedTracks,
          audioContext,
          setMicNoiseFilter,
        } = await mixAudioTracks([], micTracks, {
          filterMicNoise: effectiveSuppression,
          micNoiseLevel,
          allowLiveMicFilterToggle: true,
        });
        micTestAudioCtxRef.current = audioContext;
        micTestFilterSetterRef.current = setMicNoiseFilter ?? null;

        const processedStream = new MediaStream(processedTracks);
        micTestProcessedStreamRef.current = processedStream;

        if (audioContext) {
          const analyser = audioContext.createAnalyser();
          analyser.fftSize = 256;
          const levelSource = audioContext.createMediaStreamSource(processedStream);
          levelSource.connect(analyser);
          const buffer = new Uint8Array(analyser.fftSize);
          micTestIntervalRef.current = setInterval(() => {
            analyser.getByteTimeDomainData(buffer);
            setMicTestLevel(computeAudioRmsLevel(buffer));
          }, 60);
        }

        const audioMime = getSupportedAudioMimeType();
        const recorder = new MediaRecorder(
          processedStream,
          audioMime ? { mimeType: audioMime } : {}
        );
        micTestRecorderRef.current = recorder;
        micTestChunksRef.current = [];

        recorder.ondataavailable = (event: BlobEvent) => {
          if (event.data && event.data.size > 0) {
            micTestChunksRef.current.push(event.data);
          }
        };

        recorder.onstop = () => {
          const chunks = micTestChunksRef.current;
          const mime = recorder.mimeType || audioMime || "audio/webm";
          micTestChunksRef.current = [];
          cleanupMicTestCapture();

          if (chunks.length > 0) {
            const blob = new Blob(chunks, { type: mime });
            if (blob.size > 0) {
              revokeMicTestUrl();
              const url = URL.createObjectURL(blob);
              micTestAudioUrlRef.current = url;
              setMicTestAudioUrl(url);
            }
          }
        };

        recorder.start(250);
        setMicTestStatus("testing");
        micTestTimeoutRef.current = setTimeout(() => {
          stopMicTest(true);
        }, MAX_MIC_TEST_MS);
      } catch {
        cleanupMicTestCapture();
        setWarningMessage(
          "Não foi possível acessar o microfone para teste. Verifique as permissões do navegador."
        );
      }
    },
    [
      cleanupMicTestCapture,
      clearMicTestPlayback,
      refreshMicDevices,
      revokeMicTestUrl,
      status,
      stopMicTest,
    ]
  );

  const setMicTestNoiseSuppression = useCallback(
    (enabled: boolean, level = DEFAULT_NOISE_SUPPRESSION_LEVEL) => {
      const effective = enabled && level > 0;
      micTestFilterSetterRef.current?.(effective, level);
      void applyMicNoiseConstraint(micTestStreamRef.current, effective);
    },
    []
  );

  const discardRecording = useCallback(() => {
    revokeRecordedUrl();
    setRecordedVideo(null);
    setErrorMessage(null);
    setWarningMessage(null);
  }, [revokeRecordedUrl]);

  const stopRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      if (segmentStartedAtRef.current !== null) {
        accumulatedActiveMsRef.current += Date.now() - segmentStartedAtRef.current;
        segmentStartedAtRef.current = null;
      }
      stopTimer();
      setStatus("processing");
      try {
        recorder.stop();
      } catch (err) {
        console.error("[StandaloneRecorder] Erro ao finalizar MediaRecorder:", err);
        cleanupCaptureResources();
        setStatus("idle");
        setErrorMessage("Não foi possível finalizar a gravação corretamente.");
      }
    }
  }, [cleanupCaptureResources, stopTimer]);

  const pauseRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state === "recording") {
      try {
        recorder.pause();
        if (segmentStartedAtRef.current !== null) {
          accumulatedActiveMsRef.current += Date.now() - segmentStartedAtRef.current;
          segmentStartedAtRef.current = null;
        }
        setElapsedSeconds(Math.floor(accumulatedActiveMsRef.current / 1000));
        stopTimer();
        setStatus("paused");
      } catch (err) {
        console.error("[StandaloneRecorder] Erro ao pausar gravação:", err);
      }
    }
  }, [stopTimer]);

  const resumeRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state === "paused") {
      try {
        recorder.resume();
        segmentStartedAtRef.current = Date.now();
        startTimer();
        setStatus("recording");
      } catch (err) {
        console.error("[StandaloneRecorder] Erro ao retomar gravação:", err);
      }
    }
  }, [startTimer]);

  const startRecording = useCallback(
    async ({
      includeSystemAudio,
      includeMic,
      micDeviceId,
      micNoiseSuppression = true,
      micNoiseLevel = DEFAULT_NOISE_SUPPRESSION_LEVEL,
      quality,
    }: StartRecordingOptions) => {
      setErrorMessage(null);
      setWarningMessage(null);

      if (!isSupported) {
        setErrorMessage(
          "Seu navegador não suporta gravação de tela nativa (getDisplayMedia / MediaRecorder)."
        );
        return;
      }

      if (status !== "idle") {
        return;
      }

      stopMicTest(false);
      clearMicTestPlayback();

      try {
        const displayOptions: DisplayMediaStreamOptions & Record<string, unknown> = {
          video: {
            displaySurface: "monitor",
            frameRate: { ideal: 30, max: 60 },
          },
          audio: includeSystemAudio
            ? {
                echoCancellation: false,
                noiseSuppression: false,
                autoGainControl: false,
              }
            : false,
          systemAudio: includeSystemAudio ? "include" : "exclude",
          selfBrowserSurface: "exclude",
          surfaceSwitching: "include",
          monitorTypeSurfaces: "include",
        };

        let displayStream: MediaStream;
        try {
          displayStream = await navigator.mediaDevices.getDisplayMedia(displayOptions);
        } catch (displayErr) {
          const err = displayErr as Error;
          if (err.name === "NotAllowedError" || err.name === "AbortError") {
            return;
          }
          setErrorMessage(err.message || "Não foi possível iniciar o compartilhamento de tela.");
          return;
        }

        displayStreamRef.current = displayStream;
        const displayAudioTracks = includeSystemAudio ? displayStream.getAudioTracks() : [];

        const warnings: string[] = [];
        if (includeSystemAudio && displayAudioTracks.length === 0) {
          warnings.push(
            "Áudio do sistema não foi compartilhado nesta captura (para incluir, selecione 'Tela inteira' ou uma guia e marque 'Compartilhar áudio')."
          );
        }

        const effectiveNoiseSuppression = micNoiseSuppression && micNoiseLevel > 0;

        let micStream: MediaStream | null = null;
        if (includeMic) {
          try {
            micStream = await navigator.mediaDevices.getUserMedia({
              audio: {
                ...(micDeviceId ? { deviceId: { exact: micDeviceId } } : {}),
                echoCancellation: true,
                noiseSuppression: effectiveNoiseSuppression,
                autoGainControl: true,
              },
              video: false,
            });
            micStreamRef.current = micStream;
            void refreshMicDevices(false);
          } catch {
            warnings.push(
              "Microfone indisponível ou sem permissão; a gravação continuou sem o áudio do microfone."
            );
            void refreshMicDevices(false);
          }
        }

        const micAudioTracks = micStream ? micStream.getAudioTracks() : [];
        const {
          tracks: finalAudioTracks,
          audioContext,
          setMicNoiseFilter,
        } = await mixAudioTracks(displayAudioTracks, micAudioTracks, {
          filterMicNoise: effectiveNoiseSuppression,
          micNoiseLevel,
          allowLiveMicFilterToggle: true,
        });
        audioContextRef.current = audioContext;
        setMicNoiseFilterRef.current = setMicNoiseFilter ?? null;
        liveNoiseLevelRef.current = micNoiseLevel;
        setIsMicNoiseSuppressedLive(effectiveNoiseSuppression);

        setActiveAudioSources({
          system: displayAudioTracks.length > 0,
          mic: micAudioTracks.length > 0,
        });

        if (warnings.length > 0) {
          setWarningMessage(warnings.join(" "));
        }

        const combinedStream = new MediaStream([
          ...displayStream.getVideoTracks(),
          ...finalAudioTracks,
        ]);
        combinedStreamRef.current = combinedStream;
        setPreviewStream(new MediaStream(displayStream.getVideoTracks()));

        chunksRef.current = [];
        const { mimeType, extension } = getSupportedRecordingMimeType();
        const preset = RECORDING_QUALITY_PRESETS[quality];
        const recorderOptions: MediaRecorderOptions = {
          ...(mimeType ? { mimeType } : {}),
          videoBitsPerSecond: preset.videoBitsPerSecond,
        };

        let recorder: MediaRecorder;
        try {
          recorder = new MediaRecorder(combinedStream, recorderOptions);
        } catch {
          // Fallback caso o navegador rejeite videoBitsPerSecond combinado ao codec
          recorder = new MediaRecorder(combinedStream, mimeType ? { mimeType } : {});
        }
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (event: BlobEvent) => {
          if (event.data && event.data.size > 0) {
            chunksRef.current.push(event.data);
          }
        };

        recorder.onstop = async () => {
          const totalDurationMs = Math.max(1000, accumulatedActiveMsRef.current);
          cleanupCaptureResources();

          if (chunksRef.current.length === 0) {
            setStatus("idle");
            setErrorMessage("Nenhum dado de vídeo foi capturado.");
            return;
          }

          const actualMime = recorder.mimeType || mimeType || "video/webm";
          const actualExtension: "webm" | "mp4" = actualMime.includes("mp4") ? "mp4" : extension;

          const finalBlob = await finalizeRecordingBlob(
            chunksRef.current,
            actualMime,
            actualExtension,
            totalDurationMs
          );
          chunksRef.current = [];

          if (finalBlob.size === 0) {
            setStatus("idle");
            setErrorMessage("O vídeo gravado ficou vazio.");
            return;
          }

          revokeRecordedUrl();
          const url = URL.createObjectURL(finalBlob);
          recordedUrlRef.current = url;

          setRecordedVideo({
            url,
            fileName: buildDefaultRecordingFileName(actualExtension),
            mimeType: actualMime,
            extension: actualExtension,
            sizeBytes: finalBlob.size,
            durationMs: totalDurationMs,
            createdAt: new Date(),
          });
          setStatus("idle");
        };

        const videoTrack = displayStream.getVideoTracks()[0];
        if (videoTrack) {
          videoTrack.onended = () => {
            stopRecording();
          };
        }

        // Descarta gravação anterior ao iniciar uma nova
        revokeRecordedUrl();
        setRecordedVideo(null);

        accumulatedActiveMsRef.current = 0;
        segmentStartedAtRef.current = Date.now();
        setElapsedSeconds(0);

        recorder.start(1000);
        setStatus("recording");
        startTimer();
      } catch (err) {
        cleanupCaptureResources();
        setStatus("idle");
        const error = err as Error;
        setErrorMessage(error.message || "Erro inesperado ao iniciar a gravação.");
      }
    },
    [
      cleanupCaptureResources,
      clearMicTestPlayback,
      isSupported,
      refreshMicDevices,
      revokeRecordedUrl,
      startTimer,
      status,
      stopMicTest,
      stopRecording,
    ]
  );

  const toggleLiveMicNoiseSuppression = useCallback(async (): Promise<boolean | undefined> => {
    if ((status !== "recording" && status !== "paused") || !activeAudioSources.mic) {
      return undefined;
    }
    const next = !isMicNoiseSuppressedLive;
    const level = liveNoiseLevelRef.current > 0 ? liveNoiseLevelRef.current : DEFAULT_NOISE_SUPPRESSION_LEVEL;
    setMicNoiseFilterRef.current?.(next, level);
    await applyMicNoiseConstraint(micStreamRef.current, next);
    setIsMicNoiseSuppressedLive(next);
    return next;
  }, [activeAudioSources.mic, isMicNoiseSuppressedLive, status]);

  // Lista dispositivos de microfone na montagem e acompanha conexões/desconexões
  useEffect(() => {
    void refreshMicDevices(false);
    const mediaDevices = typeof navigator !== "undefined" ? navigator.mediaDevices : undefined;
    if (!mediaDevices?.addEventListener) return;

    const handleDeviceChange = () => {
      void refreshMicDevices(false);
    };
    mediaDevices.addEventListener("devicechange", handleDeviceChange);
    return () => mediaDevices.removeEventListener("devicechange", handleDeviceChange);
  }, [refreshMicDevices]);

  // Evita fechar/recarregar a aba acidentalmente enquanto grava
  useEffect(() => {
    if (status !== "recording" && status !== "paused") return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue =
        "Uma gravação de tela está em andamento. Se você sair agora, a gravação será perdida.";
      return e.returnValue;
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [status]);

  // Limpeza completa ao sair da página
  useEffect(() => {
    return () => {
      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        recorder.onstop = null;
        try {
          recorder.stop();
        } catch {
          // ignore
        }
      }
      cleanupCaptureResources();
      revokeRecordedUrl();
      stopMicTest(false);
      revokeMicTestUrl();
    };
  }, [cleanupCaptureResources, revokeMicTestUrl, revokeRecordedUrl, stopMicTest]);

  return {
    status,
    elapsedSeconds,
    errorMessage,
    warningMessage,
    activeAudioSources,
    previewStream,
    recordedVideo,
    audioInputDevices,
    hasMicLabels,
    isMicNoiseSuppressedLive,
    micTestStatus,
    micTestLevel,
    micTestAudioUrl,
    isSupported,
    isSecureContextReady,
    startRecording,
    pauseRecording,
    resumeRecording,
    stopRecording,
    discardRecording,
    refreshMicDevices,
    toggleLiveMicNoiseSuppression,
    startMicTest,
    stopMicTest,
    clearMicTestPlayback,
    setMicTestNoiseSuppression,
  };
}
