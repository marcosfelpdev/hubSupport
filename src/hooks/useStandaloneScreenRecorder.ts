import { useState, useRef, useEffect, useCallback } from "react";
import {
  buildDefaultRecordingFileName,
  finalizeRecordingBlob,
  getSupportedRecordingMimeType,
  mixAudioTracks,
  normalizeAudioInputDevices,
  RECORDING_QUALITY_PRESETS,
  stopMediaStream,
  type AudioInputDevice,
  type RecordingQuality,
} from "@/lib/screenRecorder";

export type RecorderStatus = "idle" | "recording" | "paused" | "processing";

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

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const displayStreamRef = useRef<MediaStream | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const combinedStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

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

    setPreviewStream(null);
  }, [stopTimer]);

  const revokeRecordedUrl = useCallback(() => {
    if (recordedUrlRef.current) {
      URL.revokeObjectURL(recordedUrlRef.current);
      recordedUrlRef.current = null;
    }
  }, []);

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

        let micStream: MediaStream | null = null;
        if (includeMic) {
          try {
            micStream = await navigator.mediaDevices.getUserMedia({
              audio: {
                ...(micDeviceId ? { deviceId: { exact: micDeviceId } } : {}),
                echoCancellation: true,
                noiseSuppression: micNoiseSuppression,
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
        const { tracks: finalAudioTracks, audioContext } = await mixAudioTracks(
          displayAudioTracks,
          micAudioTracks,
          { filterMicNoise: micNoiseSuppression }
        );
        audioContextRef.current = audioContext;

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
      isSupported,
      refreshMicDevices,
      revokeRecordedUrl,
      startTimer,
      status,
      stopRecording,
    ]
  );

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
    };
  }, [cleanupCaptureResources, revokeRecordedUrl]);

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
    isSupported,
    isSecureContextReady,
    startRecording,
    pauseRecording,
    resumeRecording,
    stopRecording,
    discardRecording,
    refreshMicDevices,
  };
}
