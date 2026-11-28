import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  api,
  ImportantLinkItem,
  ImportantLinkPayload,
} from "../services/api";
import { useAuth } from "./AuthContext";

export interface ImportantLinksContextType {
  links: ImportantLinkItem[];
  isLoading: boolean;
  error: string | null;
  refreshLinks: () => Promise<void>;
  createLink: (data: ImportantLinkPayload) => Promise<ImportantLinkItem>;
  updateLink: (id: string, data: ImportantLinkPayload) => Promise<ImportantLinkItem>;
  deleteLink: (id: string) => Promise<void>;
}

const ImportantLinksContext = createContext<ImportantLinksContextType>({
  links: [],
  isLoading: false,
  error: null,
  refreshLinks: async () => {},
  createLink: async () => {
    throw new Error("ImportantLinksProvider não inicializado.");
  },
  updateLink: async () => {
    throw new Error("ImportantLinksProvider não inicializado.");
  },
  deleteLink: async () => {
    throw new Error("ImportantLinksProvider não inicializado.");
  },
});

/**
 * Sorts important links by display order ascending, then creation time ascending.
 */
export function sortImportantLinks(items: ImportantLinkItem[]): ImportantLinkItem[] {
  return [...items].sort((a, b) => {
    if (a.order !== b.order) {
      return a.order - b.order;
    }
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });
}

/**
 * Inserts or replaces an important link while preserving display order.
 */
export function upsertImportantLink(
  items: ImportantLinkItem[],
  link: ImportantLinkItem
): ImportantLinkItem[] {
  const exists = items.some((item) => item.id === link.id);
  const next = exists
    ? items.map((item) => (item.id === link.id ? link : item))
    : [...items, link];
  return sortImportantLinks(next);
}

/**
 * Provides shared workspace important links and CRUD mutations across authenticated routes.
 */
export function ImportantLinksProvider({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const { user } = useAuth();
  const [links, setLinks] = useState<ImportantLinkItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshLinks = useCallback(async () => {
    if (!user) {
      setLinks([]);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);
      const data = await api.importantLinks.getAll();
      setLinks(sortImportantLinks(data));
    } catch (err) {
      console.error("[ImportantLinksContext] Erro ao carregar links:", err);
      setError(
        err instanceof Error ? err.message : "Erro ao carregar links importantes."
      );
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refreshLinks();
  }, [refreshLinks]);

  const createLink = useCallback(
    async (data: ImportantLinkPayload): Promise<ImportantLinkItem> => {
      const response = await api.importantLinks.create(data);
      setError(null);
      setLinks((prev) => upsertImportantLink(prev, response.link));
      return response.link;
    },
    []
  );

  const updateLink = useCallback(
    async (id: string, data: ImportantLinkPayload): Promise<ImportantLinkItem> => {
      const response = await api.importantLinks.update(id, data);
      setError(null);
      setLinks((prev) => upsertImportantLink(prev, response.link));
      return response.link;
    },
    []
  );

  const deleteLink = useCallback(async (id: string): Promise<void> => {
    await api.importantLinks.delete(id);
    setError(null);
    setLinks((prev) => prev.filter((item) => item.id !== id));
  }, []);

  return (
    <ImportantLinksContext.Provider
      value={{
        links,
        isLoading,
        error,
        refreshLinks,
        createLink,
        updateLink,
        deleteLink,
      }}
    >
      {children}
    </ImportantLinksContext.Provider>
  );
}

/**
 * Hook to access shared important links state and actions.
 */
export function useImportantLinks(): ImportantLinksContextType {
  return useContext(ImportantLinksContext);
}
