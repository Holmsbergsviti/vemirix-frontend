/**
 * Workspace API keys: what outside AI agents and CI jobs sign in with.
 *
 * Maps to `vemirix-backend/app/api/v1/endpoints/api_keys.py`. Kept in its own
 * file rather than `endpoints.ts` because nothing else in the app uses it.
 * The keys themselves are used against `/mcp` and `/api/v1/agent`, never by
 * this UI. See `vemirix-backend/docs/agents.md`.
 */
import { API_BASE_URL } from "./config";
import { request } from "./client";
import { isDemo } from "../demo";

export type ApiKeyScope = "read" | "scan" | "triage";

export interface ApiKey {
  id: string;
  name: string;
  /** First characters of the key, e.g. `vmx_GJM8gf8Y`, to tell keys apart. */
  prefix: string;
  scopes: ApiKeyScope[];
  user_id: string;
  created_at: string;
  expires_at: string | null;
  last_used_at: string | null;
  /** True for a connection an MCP client made by signing in (a connector), not a pasted key. */
  oauth_client?: boolean;
}

/** Only returned by `create`: carries the full key, shown once. */
export interface CreatedApiKey extends ApiKey {
  key: string;
}

export interface CreateApiKeyInput {
  name: string;
  scopes: ApiKeyScope[];
  /** `null`: never expires. */
  expires_in_days: number | null;
}

/** Where MCP clients connect. Same host as the API, outside `/api/v1`. */
export const MCP_URL = `${API_BASE_URL}/mcp`;

// ── Demo mode ──────────────────────────────────────────────────────────────

const DAY = 86_400_000;
const demoKeys: ApiKey[] = [
  {
    id: "demo-key-1",
    name: "Claude Code (laptop)",
    prefix: "vmx_dEm0kEy1",
    scopes: ["read", "scan"],
    user_id: "demo-user",
    created_at: new Date(Date.now() - 12 * DAY).toISOString(),
    expires_at: new Date(Date.now() + 78 * DAY).toISOString(),
    last_used_at: new Date(Date.now() - 2 * 3_600_000).toISOString(),
  },
  {
    id: "demo-key-2",
    name: "Claude",
    prefix: "vmo_oauth",
    scopes: ["read", "scan"],
    user_id: "demo-user",
    created_at: new Date(Date.now() - 3 * DAY).toISOString(),
    expires_at: null,
    last_used_at: new Date(Date.now() - 20 * 60_000).toISOString(),
    oauth_client: true,
  },
];

function demoRawKey(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  let s = "vmx_";
  for (let i = 0; i < 43; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

// ── Endpoints ──────────────────────────────────────────────────────────────

export const apiKeys = {
  /** `GET /workspaces/{id}/api-keys`: yours; owners and admins see everyone's. */
  async list(workspaceId: string): Promise<ApiKey[]> {
    if (isDemo()) return demoKeys.map((k) => ({ ...k }));
    return request<ApiKey[]>(`/workspaces/${workspaceId}/api-keys`);
  },

  /** `POST /workspaces/{id}/api-keys`. The returned `key` is never shown again. */
  async create(workspaceId: string, input: CreateApiKeyInput): Promise<CreatedApiKey> {
    if (isDemo()) {
      const key = demoRawKey();
      const created: CreatedApiKey = {
        id: `demo-key-${Date.now()}`,
        name: input.name,
        prefix: key.slice(0, 12),
        scopes: [...input.scopes].sort() as ApiKeyScope[],
        user_id: "demo-user",
        created_at: new Date().toISOString(),
        expires_at: input.expires_in_days
          ? new Date(Date.now() + input.expires_in_days * DAY).toISOString()
          : null,
        last_used_at: null,
        key,
      };
      const { key: _omit, ...stored } = created;
      void _omit;
      demoKeys.unshift(stored);
      return created;
    }
    return request<CreatedApiKey>(`/workspaces/${workspaceId}/api-keys`, {
      method: "POST",
      body: { ...input },
    });
  },

  /** `DELETE /workspaces/{id}/api-keys/{keyId}`. Takes effect immediately. */
  async revoke(workspaceId: string, keyId: string): Promise<void> {
    if (isDemo()) {
      const i = demoKeys.findIndex((k) => k.id === keyId);
      if (i >= 0) demoKeys.splice(i, 1);
      return;
    }
    await request<void>(`/workspaces/${workspaceId}/api-keys/${keyId}`, { method: "DELETE" });
  },
};

// ── Connect an app (MCP OAuth consent) ─────────────────────────────────────

/** What an app asking to connect wants. `POST /connect/preview`. */
export interface ConnectPreview {
  client_id: string;
  client_name: string;
  client_uri: string | null;
  redirect_uri: string;
  /** Where the browser is sent after the person decides. */
  redirect_host: string;
  scopes: ApiKeyScope[];
}

export interface ConnectDecision {
  approve: boolean;
  workspace_id?: string;
  scopes?: ApiKeyScope[];
}

/**
 * The redirect the backend answers with goes back to the app that asked.
 * Never follow a script or data URL, whatever the server says.
 */
export function safeRedirect(url: string): string | null {
  try {
    const protocol = new URL(url).protocol.toLowerCase();
    return ["javascript:", "data:", "vbscript:", "file:", "blob:"].includes(protocol) ? null : url;
  } catch {
    return null;
  }
}

export const connect = {
  async preview(requestToken: string): Promise<ConnectPreview> {
    if (isDemo()) {
      return {
        client_id: "vmc_demo",
        client_name: "Claude",
        client_uri: "https://claude.ai",
        redirect_uri: "https://claude.ai/api/mcp/auth_callback",
        redirect_host: "claude.ai",
        scopes: ["read", "scan", "triage"],
      };
    }
    return request<ConnectPreview>("/connect/preview", { method: "POST", body: { request: requestToken } });
  },

  /** Returns where to send the browser: back to the app, with a code or an error. */
  async decide(requestToken: string, decision: ConnectDecision): Promise<string> {
    if (isDemo()) return "/app/agent";
    const out = await request<{ redirect_to: string }>("/connect/decision", {
      method: "POST",
      body: { request: requestToken, ...decision },
    });
    return out.redirect_to;
  },
};
