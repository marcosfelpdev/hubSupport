import React, { useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  ExternalLink,
  HelpCircle,
  Link2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { useImportantLinks } from "@/contexts/ImportantLinksContext";
import { ImportantLinkItem } from "@/services/api";
import {
  IMPORTANT_LINK_TITLE_MAX_LENGTH,
  IMPORTANT_LINK_URL_MAX_LENGTH,
  isSafeHttpUrl,
  validateImportantLinkInput,
} from "@/lib/importantLinks";

export interface ImportantLinksSettingsSectionProps {
  onSuccess?: (message: string) => void;
  onError?: (message: string | null) => void;
}

export interface DeleteImportantLinkModalContentProps {
  linkTitle: string;
  error: string | null;
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Confirmation dialog body for deleting an important link, displaying inline errors above the backdrop.
 */
export function DeleteImportantLinkModalContent({
  linkTitle,
  error,
  isDeleting,
  onCancel,
  onConfirm,
}: DeleteImportantLinkModalContentProps): React.JSX.Element {
  return (
    <div
      className="bg-white dark:bg-[#111726] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 max-w-md w-full flex flex-col gap-4 animate-scale-in"
      onClick={(e) => e.stopPropagation()}
    >
      <div>
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Excluir Link Importante
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
          Tem certeza que deseja remover{" "}
          <strong className="text-slate-900 dark:text-white">{linkTitle}</strong>
          ? Ele deixará de aparecer no botão flutuante para toda a equipe.
        </p>
      </div>

      {error && (
        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-800 dark:text-rose-300 text-xs rounded-xl p-3 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex items-center justify-end gap-2.5 pt-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={isDeleting}
          className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={isDeleting}
          className="bg-rose-600 hover:bg-rose-700 text-white rounded-xl px-4 py-2 text-xs font-semibold shadow-xs transition-all cursor-pointer disabled:opacity-50"
        >
          {isDeleting ? "Excluindo..." : "Confirmar Exclusão"}
        </button>
      </div>
    </div>
  );
}

/**
 * Shared management section in Settings for creating, editing, and removing team important links.
 */
export default function ImportantLinksSettingsSection({
  onSuccess,
  onError,
}: ImportantLinksSettingsSectionProps): React.JSX.Element {
  const {
    links,
    isLoading,
    error,
    refreshLinks,
    createLink,
    updateLink,
    deleteLink,
  } = useImportantLinks();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLink, setEditingLink] = useState<ImportantLinkItem | null>(null);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [deletingLink, setDeletingLink] = useState<ImportantLinkItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  function handleOpenCreate() {
    setEditingLink(null);
    setTitle("");
    setUrl("");
    setModalError(null);
    setIsModalOpen(true);
  }

  function handleOpenEdit(link: ImportantLinkItem) {
    setEditingLink(link);
    setTitle(link.title);
    setUrl(link.url);
    setModalError(null);
    setIsModalOpen(true);
  }

  function handleOpenDelete(link: ImportantLinkItem) {
    setDeleteError(null);
    setDeletingLink(link);
  }

  async function handleSaveLink(e: React.FormEvent) {
    e.preventDefault();

    const validation = validateImportantLinkInput({ title, url });
    if (!validation.ok) {
      setModalError(validation.error);
      return;
    }

    try {
      setIsSubmitting(true);
      setModalError(null);
      onError?.(null);

      if (editingLink) {
        await updateLink(editingLink.id, {
          title: validation.data.title,
          url: validation.data.url,
          order: editingLink.order,
        });
        onSuccess?.(`Link "${validation.data.title}" atualizado com sucesso!`);
      } else {
        await createLink({
          title: validation.data.title,
          url: validation.data.url,
        });
        onSuccess?.(`Link "${validation.data.title}" cadastrado com sucesso!`);
      }

      setIsModalOpen(false);
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : "Erro ao salvar link importante."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingLink) return;

    try {
      setIsDeleting(true);
      setDeleteError(null);
      onError?.(null);
      await deleteLink(deletingLink.id);
      onSuccess?.(`Link "${deletingLink.title}" removido com sucesso.`);
      setDeletingLink(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Erro ao remover link importante.";
      setDeleteError(message);
      if (/não encontrado/i.test(message)) {
        refreshLinks().catch(() => {});
      }
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Banner explicativo */}
      <div className="bg-slate-50/80 dark:bg-[#111726] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex items-start gap-3.5 shadow-2xs">
        <div className="w-9 h-9 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 shrink-0 shadow-2xs mt-0.5">
          <HelpCircle className="w-5 h-5 text-slate-600 dark:text-slate-400" />
        </div>
        <div className="flex-1">
          <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white tracking-tight mb-1">
            Links Importantes Compartilhados da Equipe
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Os endereços cadastrados aqui aparecem para toda a equipe no{" "}
            <strong className="text-slate-900 dark:text-white font-semibold">
              botão flutuante do canto inferior direito
            </strong>
            . Qualquer alteração feita por um integrante é refletida imediatamente no menu rápido, abrindo cada destino em uma nova guia do navegador.
          </p>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-800 dark:text-rose-300 rounded-xl p-3.5 text-xs sm:text-sm font-medium flex items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span className="truncate">{error}</span>
          </div>
          <button
            type="button"
            onClick={() => refreshLinks()}
            className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-100 dark:bg-rose-900/50 hover:bg-rose-200 dark:hover:bg-rose-900 text-rose-900 dark:text-rose-100 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Tentar novamente</span>
          </button>
        </div>
      )}

      {/* Card principal de gerenciamento */}
      <div className="bg-white dark:bg-[#111726] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 shrink-0 shadow-2xs">
              <Link2 className="w-4 h-4 text-slate-600 dark:text-slate-400" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight">
                Links Importantes
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {links.length}{" "}
                {links.length === 1 ? "link configurado" : "links configurados"} para a equipe
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="bg-brand-accent dark:bg-slate-800 hover:bg-brand-accent-hover dark:hover:bg-slate-700 text-brand-accent-foreground dark:text-white rounded-lg px-3.5 py-2 text-xs font-semibold shadow-xs inline-flex items-center gap-1.5 transition-all active:scale-[0.99] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Novo Link</span>
          </button>
        </div>

        {isLoading && links.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-slate-500 dark:text-slate-400">
            <div className="w-7 h-7 border-2 border-slate-200 dark:border-slate-700 border-t-brand-accent dark:border-t-slate-200 rounded-full animate-spin" />
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Carregando links importantes...
            </span>
          </div>
        ) : links.length === 0 ? (
          <div className="text-center py-16 px-4">
            <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-400 mx-auto mb-3 shadow-2xs">
              <Link2 className="w-6 h-6 text-slate-400 dark:text-slate-500" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
              Nenhum link cadastrado ainda
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mb-4 leading-relaxed">
              Adicione portais, documentações ou ferramentas externas para deixá-los sempre acessíveis no botão flutuante da equipe.
            </p>
            <button
              type="button"
              onClick={handleOpenCreate}
              className="bg-brand-accent dark:bg-slate-800 hover:bg-brand-accent-hover dark:hover:bg-slate-700 text-brand-accent-foreground dark:text-white rounded-lg px-3.5 py-2 text-xs font-semibold shadow-xs inline-flex items-center gap-1.5 transition-all active:scale-[0.99] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Cadastrar Primeiro Link</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {links.map((link) => {
              const validHref = isSafeHttpUrl(link.url);
              return (
                <div
                  key={link.id}
                  className="p-4 sm:px-6 flex items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-[#161f33]/50 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    {validHref ? (
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white hover:text-brand-accent-text dark:hover:text-blue-300 transition-colors max-w-full"
                      >
                        <span className="truncate">{link.title}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                      </a>
                    ) : (
                      <span className="text-sm font-semibold text-slate-900 dark:text-white truncate block">
                        {link.title}
                      </span>
                    )}
                    <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {link.url}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(link)}
                      className="text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 p-1.5 rounded-lg transition-colors cursor-pointer"
                      title="Editar link"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenDelete(link)}
                      className="text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 p-1.5 rounded-lg transition-colors cursor-pointer"
                      title="Excluir link"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal de Criação / Edição de Link */}
      {isModalOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 bg-slate-900/40 dark:bg-black/80 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in"
            onClick={() => !isSubmitting && setIsModalOpen(false)}
          >
            <div
              className="bg-white dark:bg-[#111726] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 sm:p-7 max-w-lg w-full flex flex-col gap-5 animate-scale-in"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                    {editingLink ? "Editar Link Importante" : "Novo Link Importante"}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    O título será exibido como hiperlink e abrirá o endereço em uma nova guia.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => !isSubmitting && setIsModalOpen(false)}
                  className="text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 p-1 rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {modalError && (
                <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-800 dark:text-rose-300 text-xs rounded-xl p-3 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  <span>{modalError}</span>
                </div>
              )}

              <form onSubmit={handleSaveLink} className="flex flex-col gap-4">
                <div>
                  <label
                    htmlFor="importantLinkTitle"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5"
                  >
                    Título do Link <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="importantLinkTitle"
                    type="text"
                    maxLength={IMPORTANT_LINK_TITLE_MAX_LENGTH}
                    className="w-full bg-white dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800 focus:border-brand-focus-border dark:focus:border-slate-400 focus:ring-1 focus:ring-brand-focus-ring dark:focus:ring-slate-400 text-slate-900 dark:text-white rounded-xl px-3.5 py-2.5 text-sm transition-all shadow-xs placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none disabled:bg-slate-50 dark:disabled:bg-slate-800"
                    placeholder="Ex: Base de Conhecimento, Painel Cloudflare..."
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    autoFocus
                    required
                    disabled={isSubmitting}
                  />
                </div>

                <div>
                  <label
                    htmlFor="importantLinkUrl"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5"
                  >
                    URL de Destino <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="importantLinkUrl"
                    type="url"
                    maxLength={IMPORTANT_LINK_URL_MAX_LENGTH}
                    className="w-full bg-white dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800 focus:border-brand-focus-border dark:focus:border-slate-400 focus:ring-1 focus:ring-brand-focus-ring dark:focus:ring-slate-400 text-slate-900 dark:text-white rounded-xl px-3.5 py-2.5 text-sm font-mono transition-all shadow-xs placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none disabled:bg-slate-50 dark:disabled:bg-slate-800"
                    placeholder="https://exemplo.com/recurso"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    required
                    disabled={isSubmitting}
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    disabled={isSubmitting}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="bg-brand-accent dark:bg-slate-800 hover:bg-brand-accent-hover dark:hover:bg-slate-700 text-brand-accent-foreground dark:text-white rounded-xl px-4 py-2 text-xs font-semibold shadow-xs transition-all cursor-pointer disabled:opacity-50"
                  >
                    {isSubmitting
                      ? "Salvando..."
                      : editingLink
                        ? "Salvar Alterações"
                        : "Adicionar Link"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Modal de Confirmação de Exclusão */}
      {deletingLink &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 bg-slate-900/40 dark:bg-black/80 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in"
            onClick={() => {
              if (!isDeleting) {
                setDeleteError(null);
                setDeletingLink(null);
              }
            }}
          >
            <DeleteImportantLinkModalContent
              linkTitle={deletingLink.title}
              error={deleteError}
              isDeleting={isDeleting}
              onCancel={() => {
                setDeleteError(null);
                setDeletingLink(null);
              }}
              onConfirm={handleConfirmDelete}
            />
          </div>,
          document.body
        )}
    </div>
  );
}
