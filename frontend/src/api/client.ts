const BASE = "/api";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Request failed: ${res.status}`);
  }
  return data;
}

export interface AuthConfig {
  type: "none" | "bearer" | "header" | "oauth";
  token?: string;
  name?: string;
  value?: string;
}

export interface ConnectResult {
  status: "connected" | "oauth_redirect";
  serverInfo?: unknown;
  authorizationUrl?: string;
}

export const api = {
  connect: (url: string, auth?: AuthConfig) =>
    request<ConnectResult>("/connect", {
      method: "POST",
      body: JSON.stringify({ url, auth }),
    }),

  disconnect: () =>
    request<{ status: string }>("/disconnect", { method: "DELETE" }),

  authCallback: (code: string) =>
    request<ConnectResult>("/auth/callback", {
      method: "POST",
      body: JSON.stringify({ code }),
    }),

  authStatus: () =>
    request<{ connected: boolean; oauthPending: boolean }>("/auth/status"),

  status: () =>
    request<{ connected: boolean; serverInfo: unknown }>("/status"),

  listTools: () => request<{ tools: any[] }>("/tools"),

  callTool: (name: string, args: Record<string, unknown>) =>
    request<any>("/tools/call", {
      method: "POST",
      body: JSON.stringify({ name, arguments: args }),
    }),

  listResources: () => request<{ resources: any[] }>("/resources"),

  readResource: (uri: string) =>
    request<any>("/resources/read", {
      method: "POST",
      body: JSON.stringify({ uri }),
    }),

  listResourceTemplates: () =>
    request<{ resourceTemplates: any[] }>("/resource-templates"),

  listPrompts: () => request<{ prompts: any[] }>("/prompts"),

  getPrompt: (name: string, args: Record<string, string>) =>
    request<any>("/prompts/get", {
      method: "POST",
      body: JSON.stringify({ name, arguments: args }),
    }),
};
