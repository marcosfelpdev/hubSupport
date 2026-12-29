import React, { useEffect, useState } from "react";
import {
  Check,
  Glasses,
  Loader2,
  RotateCcw,
  Scissors,
  Shirt,
  Shuffle,
  Smile,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Character2D } from "./Character2D";
import {
  ACCESSORY_STYLE_OPTIONS,
  BG_PALETTE,
  CLOTHING_PALETTE,
  DEFAULT_AVATAR_CONFIG,
  EYE_PALETTE,
  EYE_STYLE_OPTIONS,
  HAIR_PALETTE,
  HAIR_STYLE_OPTIONS,
  OUTER_STYLE_OPTIONS,
  SKIN_PALETTE,
  TOP_STYLE_OPTIONS,
  generateRandomAvatar,
  type AvatarConfig,
  type ColorSwatch,
  type StyleOption,
} from "./types";

export interface AvatarWardrobeModalProps {
  isOpen: boolean;
  initialConfig: AvatarConfig;
  onClose: () => void;
  onSave: (config: AvatarConfig) => Promise<void> | void;
  userName?: string;
}

type WardrobeTab = "face" | "hair" | "clothing" | "accessories";

const TABS: Array<{ id: WardrobeTab; label: string; icon: React.ReactNode }> = [
  { id: "face", label: "Rosto & Corpo", icon: <Smile className="h-4 w-4" /> },
  { id: "hair", label: "Cabelo", icon: <Scissors className="h-4 w-4" /> },
  { id: "clothing", label: "Roupas", icon: <Shirt className="h-4 w-4" /> },
  { id: "accessories", label: "Acessórios", icon: <Glasses className="h-4 w-4" /> },
];

interface StyleGridProps<T extends string> {
  label: string;
  options: StyleOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

function StyleGrid<T extends string>({
  label,
  options,
  value,
  onChange,
}: StyleGridProps<T>) {
  return (
    <div className="space-y-2.5">
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
        {label}
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              className={[
                "flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition-all",
                active
                  ? "border-brand-accent bg-brand-accent/10 text-brand-accent dark:bg-brand-accent/20 dark:text-white ring-1 ring-brand-accent/40"
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700/80 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-800/80",
              ].join(" ")}
            >
              <span className="truncate">{opt.label}</span>
              {active && <Check className="h-3.5 w-3.5 shrink-0" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface ColorPickerRowProps {
  label: string;
  value: string;
  swatches: ColorSwatch[];
  onChange: (hex: string) => void;
  disabled?: boolean;
}

const ColorPickerRow: React.FC<ColorPickerRowProps> = ({
  label,
  value,
  swatches,
  onChange,
  disabled = false,
}) => {
  const normalized = value.toUpperCase();

  return (
    <div className={`space-y-2.5 ${disabled ? "opacity-50 pointer-events-none" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {label}
        </p>
        <span className="font-mono text-[11px] font-medium text-slate-400 dark:text-slate-500">
          {normalized}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {swatches.map((swatch) => {
          const active = swatch.hex.toUpperCase() === normalized;
          return (
            <button
              key={swatch.hex}
              type="button"
              title={swatch.label}
              aria-label={`${label}: ${swatch.label}`}
              onClick={() => onChange(swatch.hex)}
              className={[
                "relative h-8 w-8 rounded-full border-2 transition-transform hover:scale-110 focus:outline-none",
                active
                  ? "border-brand-accent scale-110 ring-2 ring-brand-accent/35"
                  : "border-white dark:border-slate-800 shadow-sm",
              ].join(" ")}
              style={{ backgroundColor: swatch.hex }}
            >
              {active && (
                <span className="flex h-full w-full items-center justify-center">
                  <Check
                    className={`h-3.5 w-3.5 drop-shadow ${
                      swatch.hex.toUpperCase() === "#F8FAFC" ||
                      swatch.hex.toUpperCase() === "#FCE1D0" ||
                      swatch.hex.toUpperCase() === "#F1F5F9" ||
                      swatch.hex.toUpperCase() === "#FEF3C7"
                        ? "text-slate-900"
                        : "text-white"
                    }`}
                  />
                </span>
              )}
            </button>
          );
        })}

        {/* Custom color picker */}
        <label
          title="Escolher qualquer cor personalizada"
          className="relative mb-0 flex h-8 w-8 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-slate-300 bg-slate-50 transition-transform hover:scale-110 hover:border-brand-accent dark:border-slate-600 dark:bg-slate-800"
        >
          <span
            className="h-5 w-5 rounded-full border border-black/10"
            style={{
              background:
                "conic-gradient(from 0deg, #ef4444, #f59e0b, #10b981, #06b6d4, #3b82f6, #8b5cf6, #ec4899, #ef4444)",
            }}
          />
          <input
            type="color"
            value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : "#2563EB"}
            onChange={(e) => onChange(e.target.value)}
            aria-label={`Cor personalizada para ${label}`}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </label>
      </div>
    </div>
  );
};

export const AvatarWardrobeModal: React.FC<AvatarWardrobeModalProps> = ({
  isOpen,
  initialConfig,
  onClose,
  onSave,
  userName,
}) => {
  const [draft, setDraft] = useState<AvatarConfig>(initialConfig);
  const [activeTab, setActiveTab] = useState<WardrobeTab>("face");
  const [previewSpeaking, setPreviewSpeaking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraft({ ...DEFAULT_AVATAR_CONFIG, ...initialConfig });
      setError(null);
      setPreviewSpeaking(false);
    }
  }, [isOpen, initialConfig]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, saving, onClose]);

  if (!isOpen) return null;

  const update = <K extends keyof AvatarConfig>(key: K, val: AvatarConfig[K]) => {
    setDraft((prev) => ({ ...prev, [key]: val }));
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await onSave(draft);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível salvar o personagem. Tente novamente."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="avatar-wardrobe-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#111726]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2
              id="avatar-wardrobe-title"
              className="text-lg font-bold tracking-tight text-slate-900 dark:text-white"
            >
              Armário de Personagem 2D
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {userName
                ? `Personalize como ${userName} aparece nas chamadas e reuniões.`
                : "Personalize como você aparece nas chamadas e reuniões."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Fechar armário"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto md:grid-cols-[290px_1fr] md:overflow-hidden">
          {/* Preview Panel */}
          <div className="flex flex-col items-center justify-between gap-5 border-b border-slate-200 bg-slate-50/80 p-6 dark:border-slate-800 dark:bg-slate-900/40 md:border-b-0 md:border-r">
            <div className="flex flex-col items-center gap-4">
              <Character2D
                config={draft}
                size={200}
                speaking={previewSpeaking}
                className="rounded-2xl shadow-lg ring-1 ring-black/5 dark:ring-white/10"
              />

              {/* Compact call-circle preview */}
              <div className="flex items-center gap-2.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 shadow-sm dark:border-slate-700/80 dark:bg-slate-900">
                <Character2D config={draft} size={28} speaking={previewSpeaking} />
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Prévia em chamada
                </span>
              </div>
            </div>

            <div className="flex w-full flex-col gap-2">
              <button
                type="button"
                onClick={() => setPreviewSpeaking((s) => !s)}
                className={[
                  "inline-flex w-full items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all",
                  previewSpeaking
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-800",
                ].join(" ")}
              >
                {previewSpeaking ? (
                  <>
                    <VolumeX className="h-4 w-4" />
                    Parar simulação de fala
                  </>
                ) : (
                  <>
                    <Volume2 className="h-4 w-4" />
                    Simular fala
                  </>
                )}
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDraft(generateRandomAvatar())}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  Aleatório
                </button>
                <button
                  type="button"
                  onClick={() => setDraft({ ...DEFAULT_AVATAR_CONFIG })}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restaurar padrão
                </button>
              </div>
            </div>
          </div>

          {/* Controls Panel */}
          <div className="flex min-h-0 flex-col">
            {/* Category Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-200 px-5 py-3 dark:border-slate-800">
              {TABS.map((tab) => {
                const active = tab.id === activeTab;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={[
                      "inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all",
                      active
                        ? "bg-brand-accent text-brand-accent-foreground shadow-sm"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white",
                    ].join(" ")}
                  >
                    {tab.icon}
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Tab Content */}
            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              {activeTab === "face" && (
                <>
                  <ColorPickerRow
                    label="Tom de pele"
                    value={draft.skinColor}
                    swatches={SKIN_PALETTE}
                    onChange={(hex) => update("skinColor", hex)}
                  />
                  <StyleGrid
                    label="Estilo dos olhos"
                    options={EYE_STYLE_OPTIONS}
                    value={draft.eyeStyle}
                    onChange={(val) => update("eyeStyle", val)}
                  />
                  <ColorPickerRow
                    label="Cor dos olhos"
                    value={draft.eyeColor}
                    swatches={EYE_PALETTE}
                    onChange={(hex) => update("eyeColor", hex)}
                  />
                  <ColorPickerRow
                    label="Cor de fundo do card"
                    value={draft.bgColor}
                    swatches={BG_PALETTE}
                    onChange={(hex) => update("bgColor", hex)}
                  />
                </>
              )}

              {activeTab === "hair" && (
                <>
                  <StyleGrid
                    label="Corte de cabelo"
                    options={HAIR_STYLE_OPTIONS}
                    value={draft.hairStyle}
                    onChange={(val) => update("hairStyle", val)}
                  />
                  <ColorPickerRow
                    label="Cor do cabelo"
                    value={draft.hairColor}
                    swatches={HAIR_PALETTE}
                    onChange={(hex) => update("hairColor", hex)}
                    disabled={draft.hairStyle === "bald"}
                  />
                </>
              )}

              {activeTab === "clothing" && (
                <>
                  <StyleGrid
                    label="Peça principal"
                    options={TOP_STYLE_OPTIONS}
                    value={draft.topStyle}
                    onChange={(val) => update("topStyle", val)}
                  />
                  <ColorPickerRow
                    label="Cor da peça principal"
                    value={draft.topColor}
                    swatches={CLOTHING_PALETTE}
                    onChange={(hex) => update("topColor", hex)}
                  />
                  <div className="h-px bg-slate-200 dark:bg-slate-800" />
                  <StyleGrid
                    label="Sobreposição"
                    options={OUTER_STYLE_OPTIONS}
                    value={draft.outerStyle}
                    onChange={(val) => update("outerStyle", val)}
                  />
                  <ColorPickerRow
                    label="Cor da sobreposição"
                    value={draft.outerColor}
                    swatches={CLOTHING_PALETTE}
                    onChange={(hex) => update("outerColor", hex)}
                    disabled={draft.outerStyle === "none"}
                  />
                </>
              )}

              {activeTab === "accessories" && (
                <>
                  <StyleGrid
                    label="Acessório"
                    options={ACCESSORY_STYLE_OPTIONS}
                    value={draft.accessoryStyle}
                    onChange={(val) => update("accessoryStyle", val)}
                  />
                  <ColorPickerRow
                    label="Cor do acessório"
                    value={draft.accessoryColor}
                    swatches={CLOTHING_PALETTE}
                    onChange={(hex) => update("accessoryColor", hex)}
                    disabled={draft.accessoryStyle === "none"}
                  />
                </>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-col gap-3 border-t border-slate-200 bg-slate-50/70 px-6 py-4 dark:border-slate-800 dark:bg-slate-900/50 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-h-[18px] text-xs text-rose-600 dark:text-rose-400">
            {error}
          </div>
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-accent px-5 py-2 text-xs font-semibold text-brand-accent-foreground shadow-sm transition-all hover:bg-brand-accent-hover disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {saving ? "Salvando..." : "Salvar personagem"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AvatarWardrobeModal;
