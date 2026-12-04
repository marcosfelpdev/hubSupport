import React, { useEffect, useRef, useState } from "react";
import {
  Video,
  Square,
  Pause,
  Play,
  Download,
  Trash2,
  Monitor,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  ShieldCheck,
  AlertTriangle,
  AlertCircle,
  Sun,
  Moon,
  RotateCcw,
  Loader2,
  CheckCircle2,
  RefreshCw,
  AudioLines,
  X,
} from "lucide-react";
import BrandLogo from "@/components/common/BrandLogo";
import { useTheme } from "@/contexts/ThemeContext";
import { useStandaloneScreenRecorder } from "@/hooks/useStandaloneScreenRecorder";
import {
  DEFAULT_NOISE_SUPPRESSION_LEVEL,
  formatFileSize,
  formatRecordingTime,
  RECORDING_QUALITY_PRESETS,
  type RecordingQuality,
} from "@/lib/screenRecorder";

export default function PublicRecorderPage() {
  const { theme, toggleTheme } = useTheme();
  const {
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
  } = useStandaloneScreenRecorder();

  const [includeSystemAudio, setIncludeSystemAudio] = useState(true);
  const [includeMic, setIncludeMic] = useState(true);
  const [selectedMicId, setSelectedMicId] = useState("");
  const [micNoiseSuppression, setMicNoiseSuppression] = useState(true);
  const [micNoiseLevel, setMicNoiseLevel] = useState(DEFAULT_NOISE_SUPPRESSION_LEVEL);
  const [quality, setQuality] = useState<RecordingQuality>("balanced");
  const [customBaseName, setCustomBaseName] = useState("");

  useEffect(() => {
    if (selectedMicId && !audioInputDevices.some((d) => d.deviceId === selectedMicId)) {
      setSelectedMicId("");
    }
  }, [audioInputDevices, selectedMicId]);

  useEffect(() => {
    if (!includeMic) {
      stopMicTest(false);
      clearMicTestPlayback();
    }
  }, [clearMicTestPlayback, includeMic, stopMicTest]);

  const livePreviewRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const videoEl = livePreviewRef.current;
    if (!videoEl) return;

    if (previewStream) {
      videoEl.srcObject = previewStream;
      videoEl.play().catch(() => {});
    } else {
      videoEl.srcObject = null;
    }
  }, [previewStream]);

  useEffect(() => {
    if (recordedVideo) {
      const dotIndex = recordedVideo.fileName.lastIndexOf(".");
      setCustomBaseName(
        dotIndex > 0 ? recordedVideo.fileName.slice(0, dotIndex) : recordedVideo.fileName
      );
    } else {
      setCustomBaseName("");
    }
  }, [recordedVideo]);

  const sanitizedBaseName = customBaseName.trim().replace(/[\\/:*?"<>|]/g, "-");
  const downloadFileName = recordedVideo
    ? `${sanitizedBaseName || "gravacao-tela"}.${recordedVideo.extension}`
    : "";

  const isActiveCapture = status === "recording" || status === "paused" || status === "processing";

  return (
    <div className="min-h-screen bg-[#f8f9fa] dark:bg-[#090d16] text-slate-900 dark:text-slate-100 flex flex-col relative overflow-x-hidden">
      {/* Subtle background dot grid matching app visual identity */}
      <div
        className="fixed inset-0 pointer-events-none opacity-40 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] dark:bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:20px_20px]"
        aria-hidden="true"
      />

      {/* Top Header */}
      <header className="relative z-10 w-full border-b border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-[#0d1322]/80 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandLogo variant="full" height={34} />
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
              <Video className="w-3.5 h-3.5 text-rose-500" />
              Gravador de Tela Web
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>100% Local</span>
            </span>

            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title={theme === "dark" ? "Ativar tema claro" : "Ativar tema escuro"}
              aria-label={theme === "dark" ? "Ativar tema claro" : "Ativar tema escuro"}
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-8 sm:py-12">
        <div className="w-full max-w-3xl space-y-5 animate-fade-in">
          {/* Context warnings */}
          {(!isSupported || !isSecureContextReady) && (
            <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-800 dark:text-rose-200 rounded-2xl p-4 flex items-start gap-3 text-sm">
              <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Captura de tela indisponível neste navegador ou endereço</p>
                <p className="text-xs mt-1 text-rose-700 dark:text-rose-300">
                  {!isSecureContextReady
                    ? "A gravação de tela exige conexão segura (HTTPS) ou localhost."
                    : "Use um navegador moderno de desktop (Google Chrome, Microsoft Edge ou Firefox) para gravar sua tela."}
                </p>
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-800 dark:text-rose-200 rounded-2xl p-4 flex items-start gap-3 text-sm">
              <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {warningMessage && (
            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-200 rounded-2xl p-4 flex items-start gap-3 text-xs sm:text-sm">
              <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <span>{warningMessage}</span>
            </div>
          )}

          {/* STATE 1: Ready to record */}
          {!isActiveCapture && !recordedVideo && (
            <section className="bg-white dark:bg-[#111726] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800/80 pb-5">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                    Grave sua tela direto do navegador
                  </h1>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    Sem downloads ou instalações. O arquivo fica somente no seu dispositivo para baixar ao terminar.
                  </p>
                </div>
                <div className="shrink-0 w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 flex items-center justify-center">
                  <Monitor className="w-6 h-6" />
                </div>
              </div>

              {/* Audio options */}
              <div className="space-y-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Fontes de Áudio
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setIncludeSystemAudio((prev) => !prev)}
                    className={`flex items-start gap-3 p-4 rounded-xl border text-left transition-all cursor-pointer ${
                      includeSystemAudio
                        ? "bg-blue-50/70 dark:bg-blue-950/30 border-blue-300 dark:border-blue-700/70"
                        : "bg-slate-50/60 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                  >
                    <div
                      className={`p-2 rounded-lg shrink-0 ${
                        includeSystemAudio
                          ? "bg-blue-600 text-white"
                          : "bg-slate-200 dark:bg-slate-800 text-slate-500"
                      }`}
                    >
                      {includeSystemAudio ? (
                        <Volume2 className="w-4 h-4" />
                      ) : (
                        <VolumeX className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                          Áudio do Sistema
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                            includeSystemAudio
                              ? "bg-blue-600/15 text-blue-700 dark:text-blue-300"
                              : "bg-slate-200 dark:bg-slate-800 text-slate-500"
                          }`}
                        >
                          {includeSystemAudio ? "Ativo" : "Desligado"}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Captura sons do computador ou de uma aba (marque &ldquo;Compartilhar áudio&rdquo; ao escolher a tela).
                      </p>
                    </div>
                  </button>

                  <div
                    className={`flex flex-col gap-3 p-4 rounded-xl border transition-all ${
                      includeMic
                        ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700/70"
                        : "bg-slate-50/60 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setIncludeMic((prev) => !prev)}
                      className="flex items-start gap-3 text-left cursor-pointer w-full"
                    >
                      <div
                        className={`p-2 rounded-lg shrink-0 ${
                          includeMic
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-200 dark:bg-slate-800 text-slate-500"
                        }`}
                      >
                        {includeMic ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-white">
                            Microfone
                          </span>
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                              includeMic
                                ? "bg-emerald-600/15 text-emerald-700 dark:text-emerald-300"
                                : "bg-slate-200 dark:bg-slate-800 text-slate-500"
                            }`}
                          >
                            {includeMic ? "Ativo" : "Desligado"}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          Grava sua voz junto com a captura de tela (se permitido pelo navegador).
                        </p>
                      </div>
                    </button>

                    {includeMic && (
                      <div className="space-y-2 pt-2 border-t border-emerald-200/70 dark:border-emerald-800/50">
                        <div className="flex items-center gap-2">
                          <label htmlFor="select-mic-device" className="sr-only">
                            Dispositivo de microfone
                          </label>
                          <select
                            id="select-mic-device"
                            value={selectedMicId}
                            disabled={micTestStatus === "testing"}
                            onChange={(e) => {
                              setSelectedMicId(e.target.value);
                              clearMicTestPlayback();
                            }}
                            className="min-w-0 flex-1 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-white dark:bg-[#0b0f19] px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500 disabled:opacity-60"
                          >
                            <option value="">Padrão do sistema</option>
                            {audioInputDevices.map((device) => (
                              <option key={device.deviceId} value={device.deviceId}>
                                {device.label}
                              </option>
                            ))}
                          </select>

                          {!hasMicLabels ? (
                            <button
                              id="btn-identify-mics"
                              type="button"
                              onClick={() => void refreshMicDevices(true)}
                              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer"
                              title="Permitir acesso ao microfone para listar os dispositivos pelo nome"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>Identificar</span>
                            </button>
                          ) : (
                            <button
                              id="btn-refresh-mics"
                              type="button"
                              onClick={() => void refreshMicDevices(false)}
                              className="shrink-0 p-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-white dark:bg-[#0b0f19] text-slate-600 dark:text-slate-300 hover:bg-emerald-100/60 dark:hover:bg-emerald-900/40 transition-colors cursor-pointer"
                              title="Atualizar lista de microfones"
                              aria-label="Atualizar lista de microfones"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <button
                          id="btn-toggle-noise-suppression"
                          type="button"
                          aria-pressed={micNoiseSuppression}
                          onClick={() => {
                            const next = !micNoiseSuppression;
                            setMicNoiseSuppression(next);
                            if (micTestStatus === "testing") {
                              setMicTestNoiseSuppression(next, micNoiseLevel);
                            }
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                            micNoiseSuppression
                              ? "border-emerald-300/80 dark:border-emerald-700/70 bg-white/80 dark:bg-[#0b0f19]/80 text-slate-800 dark:text-slate-100"
                              : "border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40 text-slate-500 dark:text-slate-400"
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                            <AudioLines className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <span>Supressor de ruído</span>
                          </span>
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                              micNoiseSuppression
                                ? "bg-emerald-600/15 text-emerald-700 dark:text-emerald-300"
                                : "bg-slate-200 dark:bg-slate-800 text-slate-500"
                            }`}
                          >
                            {micNoiseSuppression ? "Ativo" : "Desligado"}
                          </span>
                        </button>

                        {/* Barra de nível de supressão */}
                        <div
                          className={`rounded-lg border border-emerald-200/70 dark:border-emerald-800/50 bg-white/60 dark:bg-[#0b0f19]/60 px-2.5 py-2 space-y-1 transition-opacity ${
                            micNoiseSuppression ? "opacity-100" : "opacity-50"
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px]">
                            <label
                              htmlFor="slider-noise-suppression"
                              className="font-medium text-slate-600 dark:text-slate-300"
                            >
                              Intensidade da supressão
                            </label>
                            <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                              {micNoiseSuppression ? `${micNoiseLevel}%` : "Desligado"}
                            </span>
                          </div>
                          <input
                            id="slider-noise-suppression"
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            disabled={!micNoiseSuppression}
                            value={micNoiseLevel}
                            onChange={(e) => {
                              const nextLevel = Number(e.target.value);
                              setMicNoiseLevel(nextLevel);
                              if (micTestStatus === "testing") {
                                setMicTestNoiseSuppression(micNoiseSuppression, nextLevel);
                              }
                            }}
                            className="w-full h-1.5 accent-emerald-600 cursor-pointer disabled:cursor-not-allowed"
                          />
                          <div className="flex justify-between text-[10px] text-slate-400 dark:text-slate-500">
                            <span>Leve</span>
                            <span>Balanceado</span>
                            <span>Forte</span>
                          </div>
                        </div>

                        {/* Teste de áudio do microfone antes de iniciar */}
                        <div className="space-y-2">
                          {micTestStatus === "idle" ? (
                            <button
                              id="btn-test-mic"
                              type="button"
                              onClick={() =>
                                void startMicTest({
                                  micDeviceId: selectedMicId || undefined,
                                  micNoiseSuppression,
                                  micNoiseLevel,
                                })
                              }
                              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-emerald-300 dark:border-emerald-700/70 bg-white dark:bg-[#0b0f19] text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100/60 dark:hover:bg-emerald-900/40 transition-colors cursor-pointer"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                              <span>Testar áudio do microfone</span>
                            </button>
                          ) : (
                            <div className="flex items-center gap-2 rounded-lg border border-emerald-300 dark:border-emerald-700/70 bg-white dark:bg-[#0b0f19] px-2.5 py-1.5">
                              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                              <div className="flex-1 h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                                <div
                                  id="mic-test-level-bar"
                                  className="h-full bg-emerald-500 transition-[width] duration-75"
                                  style={{ width: `${micTestLevel}%` }}
                                />
                              </div>
                              <button
                                id="btn-stop-mic-test"
                                type="button"
                                onClick={() => stopMicTest(true)}
                                className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-rose-600 hover:bg-rose-500 text-white transition-colors cursor-pointer"
                              >
                                <Square className="w-2.5 h-2.5 fill-current" />
                                <span>Parar e ouvir</span>
                              </button>
                            </div>
                          )}

                          {micTestStatus === "idle" && micTestAudioUrl && (
                            <div className="flex items-center gap-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-white dark:bg-[#0b0f19] p-1.5">
                              <audio
                                id="mic-test-playback"
                                src={micTestAudioUrl}
                                controls
                                autoPlay
                                className="w-full h-8"
                              />
                              <button
                                id="btn-clear-mic-test"
                                type="button"
                                onClick={clearMicTestPlayback}
                                className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                                title="Fechar teste de áudio"
                                aria-label="Fechar teste de áudio"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Quality selector */}
              <div className="space-y-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Qualidade do Vídeo
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(Object.keys(RECORDING_QUALITY_PRESETS) as RecordingQuality[]).map((key) => {
                    const preset = RECORDING_QUALITY_PRESETS[key];
                    const selected = quality === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setQuality(key)}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          selected
                            ? "border-slate-900 dark:border-white bg-slate-900/5 dark:bg-white/10"
                            : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                        }`}
                      >
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          {preset.label}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {preset.description}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Start button */}
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Você poderá escolher gravar a <strong>Tela inteira</strong>, uma <strong>Janela</strong> ou uma <strong>Guia</strong>.
                </p>
                <button
                  id="btn-public-start-recording"
                  type="button"
                  disabled={!isSupported || !isSecureContextReady}
                  onClick={() =>
                    startRecording({
                      includeSystemAudio,
                      includeMic,
                      micDeviceId: selectedMicId || undefined,
                      micNoiseSuppression,
                      micNoiseLevel,
                      quality,
                    })
                  }
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl font-semibold text-sm bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/20 active:scale-[0.99] transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Video className="w-4 h-4" />
                  <span>Iniciar Gravação</span>
                </button>
              </div>
            </section>
          )}

          {/* STATE 2: Recording / Paused / Processing */}
          {isActiveCapture && (
            <section className="bg-white dark:bg-[#111726] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-5 sm:p-7 space-y-5">
              {/* Top status bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {status === "recording" && (
                    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                      GRAVANDO
                    </span>
                  )}
                  {status === "paused" && (
                    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                      <Pause className="w-3.5 h-3.5" />
                      PAUSADO
                    </span>
                  )}
                  {status === "processing" && (
                    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      FINALIZANDO VÍDEO...
                    </span>
                  )}

                  <span className="font-mono text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {formatRecordingTime(elapsedSeconds)}
                  </span>
                </div>

                {/* Active audio badges */}
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border ${
                      activeAudioSources.system
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    {activeAudioSources.system ? (
                      <Volume2 className="w-3.5 h-3.5" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5" />
                    )}
                    Sistema: {activeAudioSources.system ? "Ativo" : "Sem áudio"}
                  </span>

                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border ${
                      activeAudioSources.mic
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    {activeAudioSources.mic ? (
                      <Mic className="w-3.5 h-3.5" />
                    ) : (
                      <MicOff className="w-3.5 h-3.5" />
                    )}
                    Mic: {activeAudioSources.mic ? "Ativo" : "Sem áudio"}
                  </span>

                  {activeAudioSources.mic && (
                    <button
                      id="btn-live-toggle-noise-suppression"
                      type="button"
                      disabled={status === "processing"}
                      aria-pressed={isMicNoiseSuppressedLive}
                      onClick={() => {
                        void toggleLiveMicNoiseSuppression().then((next) => {
                          if (typeof next === "boolean") {
                            setMicNoiseSuppression(next);
                          }
                        });
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer disabled:opacity-60 ${
                        isMicNoiseSuppressedLive
                          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/20"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-700"
                      }`}
                      title="Ligar ou desligar o supressor de ruído durante a gravação"
                    >
                      <AudioLines className="w-3.5 h-3.5" />
                      <span>Supressor: {isMicNoiseSuppressedLive ? "Ativo" : "Desligado"}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Live monitor */}
              <div className="relative rounded-xl overflow-hidden bg-slate-950 border border-slate-800 aspect-video flex items-center justify-center">
                <video
                  ref={livePreviewRef}
                  muted
                  autoPlay
                  playsInline
                  className="w-full h-full object-contain"
                />
                {status === "paused" && (
                  <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center">
                    <span className="px-4 py-2 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-sm font-semibold">
                      Gravação pausada
                    </span>
                  </div>
                )}
              </div>

              {/* Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Mantenha esta aba aberta até finalizar para não perder a gravação.
                </p>

                <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                  {status === "recording" && (
                    <button
                      type="button"
                      onClick={pauseRecording}
                      disabled={false}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 transition-colors cursor-pointer"
                    >
                      <Pause className="w-4 h-4" />
                      <span>Pausar</span>
                    </button>
                  )}

                  {status === "paused" && (
                    <button
                      type="button"
                      onClick={resumeRecording}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 transition-colors cursor-pointer"
                    >
                      <Play className="w-4 h-4" />
                      <span>Retomar</span>
                    </button>
                  )}

                  <button
                    id="btn-public-stop-recording"
                    type="button"
                    disabled={status === "processing"}
                    onClick={stopRecording}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-rose-600 hover:bg-rose-500 text-white shadow-md shadow-rose-600/20 transition-all disabled:opacity-60 cursor-pointer"
                  >
                    <Square className="w-4 h-4 fill-current" />
                    <span>{status === "processing" ? "Processando..." : "Finalizar Gravação"}</span>
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* STATE 3: Ready for local download ("bubble") */}
          {!isActiveCapture && recordedVideo && (
            <section className="bg-white dark:bg-[#111726] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-5 sm:p-7 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-500 border border-emerald-500/25">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                      Gravação pronta para download
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Armazenada temporariamente apenas no seu navegador.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs font-medium">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono">
                    {formatRecordingTime(recordedVideo.durationMs / 1000)}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {formatFileSize(recordedVideo.sizeBytes)}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 uppercase font-bold">
                    {recordedVideo.extension}
                  </span>
                </div>
              </div>

              {/* Video player with corrected WebM metadata */}
              <div className="rounded-xl overflow-hidden bg-slate-950 border border-slate-800">
                <video
                  key={recordedVideo.url}
                  src={recordedVideo.url}
                  controls
                  playsInline
                  preload="metadata"
                  className="w-full max-h-[460px] object-contain"
                />
              </div>

              {/* Filename & actions */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-end justify-between gap-4 pt-1">
                <div className="flex-1">
                  <label
                    htmlFor="recording-filename"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5"
                  >
                    Nome do arquivo
                  </label>
                  <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b0f19] px-3 py-2 focus-within:border-blue-500">
                    <input
                      id="recording-filename"
                      type="text"
                      value={customBaseName}
                      onChange={(e) => setCustomBaseName(e.target.value)}
                      placeholder="gravacao-tela"
                      className="w-full bg-transparent text-sm text-slate-900 dark:text-white outline-none"
                    />
                    <span className="text-xs font-mono text-slate-400 pl-2 shrink-0">
                      .{recordedVideo.extension}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={discardRecording}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    title="Descartar vídeo da memória"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Descartar</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      discardRecording();
                      startRecording({
                        includeSystemAudio,
                        includeMic,
                        micDeviceId: selectedMicId || undefined,
                        micNoiseSuppression,
                        micNoiseLevel,
                        quality,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Gravar outra</span>
                  </button>

                  <a
                    id="btn-public-download-recording"
                    href={recordedVideo.url}
                    download={downloadFileName}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/20 active:scale-[0.99] transition-all"
                  >
                    <Download className="w-4 h-4" />
                    <span>Baixar Vídeo</span>
                  </a>
                </div>
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
