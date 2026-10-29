"use client";

/**
 * Session context: the signed-in user, their workspaces, and the selected one.
 *
 * Loaded once at the dashboard shell and shared downward, because almost every
 * screen needs the active workspace id to build its URL. The selected workspace
 * is remembered per browser so a reload does not bounce you back to Personal.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { api } from "./api/endpoints";
import { SESSION_EXPIRED_EVENT } from "./api/client";
import { tokenStore } from "./api/tokens";
import { isDemo, isTabDemo } from "./demo";
import { ApiError, type User, type Workspace } from "./api/types";

const WORKSPACE_KEY = "vemirix.workspace_id";

interface SessionValue {
  user: User | null;
  workspaces: Workspace[];
  workspace: Workspace | null;
  selectWorkspace: (id: string) => void;
  status: "loading" | "authenticated" | "anonymous";
  error: string | null;
  /** Sign out; `everywhere` also ends every other device's session. */
  signOut: (options?: { everywhere?: boolean }) => Promise<void>;
  refresh: () => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [status, setStatus] = useState<SessionValue["status"]>("loading");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isDemo() && !tokenStore.getAccess()) {
      setStatus("anonymous");
      return;
    }

    try {
      const [me, ws] = await Promise.all([api.users.me(), api.workspaces.list()]);
      setUser(me);
      setWorkspaces(ws);

      let remembered: string | null = null;
      try {
        remembered = window.localStorage.getItem(WORKSPACE_KEY);
      } catch {
        /* storage unavailable — fall through to the first workspace */
      }
      const valid = ws.find((w) => w.id === remembered) ?? ws[0] ?? null;
      setWorkspaceId(valid?.id ?? null);
      setStatus("authenticated");
      setError(null);
    } catch (e) {
      if (e instanceof ApiError && e.isAuthError) {
        tokenStore.clear();
        setStatus("anonymous");
        return;
      }
      setError(
        e instanceof Error
          ? e.message
          : "Could not reach the Vemirix API. Is the backend running?",
      );
      setStatus("anonymous");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // A request found the session over (refresh token rejected). Drop the user
  // so the guard sends them to sign in, instead of showing them signed in
  // while every action fails.
  useEffect(() => {
    const expire = () => {
      setUser(null);
      setWorkspaces([]);
      setWorkspaceId(null);
      setError(null);
      setStatus("anonymous");
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, expire);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, expire);
  }, []);

  const selectWorkspace = useCallback((id: string) => {
    setWorkspaceId(id);
    // The public demo must not overwrite a real user's remembered choice.
    if (isTabDemo()) return;
    try {
      window.localStorage.setItem(WORKSPACE_KEY, id);
    } catch {
      /* not fatal — the choice just won't survive a reload */
    }
  }, []);

  const signOut = useCallback(async (options: { everywhere?: boolean } = {}) => {
    const leavingDemo = isTabDemo();
    if (options.everywhere && !leavingDemo) await api.auth.logoutAll();
    else await api.auth.logout();
    if (leavingDemo) {
      // A full load, so the guard never sees an anonymous session and bounces
      // the visitor to the sign-in page instead.
      window.location.assign("/demo");
      return;
    }
    setUser(null);
    setWorkspaces([]);
    setWorkspaceId(null);
    setStatus("anonymous");
    router.push("/login");
  }, [router]);

  const value = useMemo<SessionValue>(
    () => ({
      user,
      workspaces,
      workspace: workspaces.find((w) => w.id === workspaceId) ?? null,
      selectWorkspace,
      status,
      error,
      signOut,
      refresh: load,
    }),
    [user, workspaces, workspaceId, selectWorkspace, status, error, signOut, load],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside <SessionProvider>");
  return ctx;
}
