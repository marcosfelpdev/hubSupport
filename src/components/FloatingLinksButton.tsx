import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, ExternalLink, Link2, RefreshCw, Settings } from "lucide-react";
import { useImportantLinks } from "../contexts/ImportantLinksContext";
import { useCallsOptional } from "../contexts/CallsContext";
import { ImportantLinkItem } from "../services/api";
import { isSafeHttpUrl } from "../lib/importantLinks";

export interface FloatingLinksPanelProps {
  links: ImportantLinkItem[];
  isOpen: boolean;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onNavigate?: () => void;
}

/**
 * Allows hover open/close only for real mouse pointers so touch taps never double-toggle.
 */
export function shouldHandleHoverPointer(pointerType?: string): boolean {
  return pointerType === "mouse";
}

/**
 * Floating popover panel listing team important links, load error retry, or empty-state shortcut.
 */
export function FloatingLinksPanel({
  links,
  isOpen,
  isLoading = false,
  error = null,
  onRetry,
  onNavigate,
}: FloatingLinksPanelProps): React.JSX.Element | null {
  if (!isOpen) return null;

  const safeLinks = links.filter((item) => isSafeHttpUrl(item.url));

  return (
    <div className="absolute bottom-full right-0 pb-3">
      <div
        role="region"
        aria-label="Lista de Links Importantes"
        className="w-72 sm:w-80 max-w-[calc(100vw-3rem)] bg-white/95 dark:bg-[#111726]/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden animate-fade-in"
      >
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-6 h-6 rounded-lg bg-brand-accent-soft dark:bg-slate-800 flex items-center justify-center text-brand-accent-text dark:text-slate-200 shrink-0">
              <Link2 className="w-3.5 h-3.5" />
            </span>
            <span className="text-xs font-bold tracking-tight text-slate-900 dark:text-white truncate">
              Links Importantes
            </span>
          </div>

          <Link
            to="/dashboard/configuracoes?tab=links"
            onClick={onNavigate}
            title="Gerenciar links em Configurações"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <Settings className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="max-h-72 overflow-y-auto p-2">
          {isLoading && safeLinks.length === 0 ? (
            <div className="py-6 flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400">
              <div className="w-5 h-5 border-2 border-slate-200 dark:border-slate-700 border-t-brand-accent dark:border-t-slate-200 rounded-full animate-spin" />
              <span className="text-xs">Carregando links...</span>
            </div>
          ) : error && safeLinks.length === 0 ? (
            <div className="px-3 py-4 text-center">
              <div className="w-8 h-8 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto mb-2">
                <AlertCircle className="w-4 h-4" />
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mb-3 leading-relaxed">
                Não foi possível carregar os links.
              </p>
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-brand-accent hover:bg-brand-accent-hover text-brand-accent-foreground dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-white transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Tentar novamente</span>
                </button>
              )}
            </div>
          ) : safeLinks.length === 0 ? (
            <div className="px-3 py-4 text-center">
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-3 leading-relaxed">
                Nenhum link importante cadastrado pela equipe ainda.
              </p>
              <Link
                to="/dashboard/configuracoes?tab=links"
                onClick={onNavigate}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-brand-accent hover:bg-brand-accent-hover text-brand-accent-foreground dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-white transition-colors"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Gerenciar em Configurações</span>
              </Link>
            </div>
          ) : (
            <ul className="flex flex-col gap-1">
              {safeLinks.map((link) => (
                <li key={link.id}>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={link.title}
                    className="group flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100/90 dark:hover:bg-slate-800/80 hover:text-brand-accent-text dark:hover:text-white transition-colors"
                  >
                    <span className="truncate">{link.title}</span>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-brand-accent-text dark:group-hover:text-slate-200 shrink-0 transition-colors" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Global floating action button in the bottom-right corner revealing shared important links on mouse hover or tap/click.
 */
export default function FloatingLinksButton(): React.JSX.Element {
  const { links, isLoading, error, refreshLinks } = useImportantLinks();
  const calls = useCallsOptional();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isIncomingCallVisible = Boolean(calls?.incomingCall);
  const incomingCallOffsetPx = isIncomingCallVisible
    ? (calls?.incomingCallHeight && calls.incomingCallHeight > 0
        ? calls.incomingCallHeight
        : 144) + 12
    : 0;

  const clearCloseTimer = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const handlePointerEnter = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!shouldHandleHoverPointer(event.pointerType)) return;
    clearCloseTimer();
    setIsOpen(true);
  };

  const handlePointerLeave = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!shouldHandleHoverPointer(event.pointerType)) return;
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setIsOpen(false);
    }, 120);
  };

  useEffect(() => {
    return () => clearCloseTimer();
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        const focusInside =
          typeof document !== "undefined" &&
          containerRef.current?.contains(document.activeElement);
        setIsOpen(false);
        if (focusInside) {
          triggerRef.current?.focus();
        }
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [isOpen]);

  return (
    <div
      ref={containerRef}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      style={{
        transform: isIncomingCallVisible
          ? `translateY(-${incomingCallOffsetPx}px)`
          : "translateY(0)",
      }}
      className="fixed bottom-6 right-6 z-40 flex flex-col items-end transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform"
    >
      <button
        ref={triggerRef}
        type="button"
        aria-label="Links Importantes"
        aria-expanded={isOpen}
        title="Links Importantes"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-24 h-24 rounded-full overflow-hidden p-0 bg-[#302b5c] border border-black/10 dark:border-slate-700 shadow-lg hover:shadow-xl hover:scale-105 flex items-center justify-center transition-all duration-200 active:scale-95 cursor-pointer focus:outline-none focus:ring-2 focus:ring-brand-focus-ring focus:ring-offset-2 dark:focus:ring-offset-[#090d16]"
      >
        <img
          src="/floating-links-icon.webp"
          alt=""
          aria-hidden="true"
          className="w-full h-full object-cover scale-[1.18] pointer-events-none select-none"
        />
      </button>

      <FloatingLinksPanel
        links={links}
        isOpen={isOpen}
        isLoading={isLoading}
        error={error}
        onRetry={refreshLinks}
        onNavigate={() => setIsOpen(false)}
      />
    </div>
  );
}
