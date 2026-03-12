import { create } from "zustand";
import { api } from "../api/client";
import type { AuthConfig } from "../api/client";

type ItemType = "tool" | "resource" | "prompt";
type AuthMethod = "none" | "bearer" | "header" | "oauth";

interface Selection {
  type: ItemType;
  item: any;
}

interface AppState {
  // Connection
  connected: boolean;
  connecting: boolean;
  serverInfo: unknown;
  error: string | null;

  // Auth
  authMethod: AuthMethod;
  authToken: string;
  headerName: string;
  headerValue: string;
  oauthPending: boolean;

  // Data
  tools: any[];
  resources: any[];
  resourceTemplates: any[];
  prompts: any[];

  // UI
  selection: Selection | null;
  result: any;
  resultLoading: boolean;

  // Parameter Store
  parameterStore: Record<string, unknown>;
  parameterAliases: Record<string, string>; // field name → store key

  // Actions
  checkStatus: () => Promise<void>;
  setAuthMethod: (method: AuthMethod) => void;
  setAuthToken: (token: string) => void;
  setHeaderName: (name: string) => void;
  setHeaderValue: (value: string) => void;
  connect: (url: string) => Promise<void>;
  disconnect: () => Promise<void>;
  completeOAuth: (code: string) => Promise<void>;
  select: (type: ItemType, item: any) => void;
  clearSelection: () => void;
  callTool: (name: string, args: Record<string, unknown>) => Promise<void>;
  readResource: (uri: string) => Promise<void>;
  getPrompt: (name: string, args: Record<string, string>) => Promise<void>;
  harvestParams: (values: Record<string, unknown>) => void;
  harvestResultParams: (result: any) => void;
  clearParamStore: () => void;
  addParamAlias: (fieldName: string, storeKey: string) => void;
  removeParamAlias: (fieldName: string) => void;
}

const ALIASES_KEY = "mcp-explorer:param-aliases";

function loadAliases(): Record<string, string> {
  try {
    const raw = localStorage.getItem(ALIASES_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return {};
}

function saveAliases(aliases: Record<string, string>) {
  localStorage.setItem(ALIASES_KEY, JSON.stringify(aliases));
}

function buildAuthConfig(state: AppState): AuthConfig | undefined {
  switch (state.authMethod) {
    case "none":
      return undefined;
    case "bearer":
      return { type: "bearer", token: state.authToken };
    case "header":
      return { type: "header", name: state.headerName, value: state.headerValue };
    case "oauth":
      return { type: "oauth" };
  }
}

async function fetchCapabilities(set: (partial: Partial<AppState>) => void) {
  const [tools, resources, templates, prompts] = await Promise.allSettled([
    api.listTools(),
    api.listResources(),
    api.listResourceTemplates(),
    api.listPrompts(),
  ]);

  set({
    tools: tools.status === "fulfilled" ? tools.value.tools : [],
    resources:
      resources.status === "fulfilled" ? resources.value.resources : [],
    resourceTemplates:
      templates.status === "fulfilled"
        ? templates.value.resourceTemplates
        : [],
    prompts: prompts.status === "fulfilled" ? prompts.value.prompts : [],
  });
}

export const useStore = create<AppState>((set, get) => ({
  connected: false,
  connecting: false,
  serverInfo: null,
  error: null,
  authMethod: "none",
  authToken: "",
  headerName: "",
  headerValue: "",
  oauthPending: false,
  tools: [],
  resources: [],
  resourceTemplates: [],
  prompts: [],
  selection: null,
  result: null,
  resultLoading: false,
  parameterStore: {},
  parameterAliases: loadAliases(),

  checkStatus: async () => {
    try {
      const res = await api.status();
      if (res.connected) {
        set({ connected: true, serverInfo: res.serverInfo });
        await fetchCapabilities(set);
      }
    } catch {
      // Backend not reachable, stay disconnected
    }
  },

  setAuthMethod: (method) => set({ authMethod: method }),
  setAuthToken: (token) => set({ authToken: token }),
  setHeaderName: (name) => set({ headerName: name }),
  setHeaderValue: (value) => set({ headerValue: value }),

  connect: async (url: string) => {
    set({ connecting: true, error: null, oauthPending: false });
    try {
      const authConfig = buildAuthConfig(get());
      const res = await api.connect(url, authConfig);

      if (res.status === "oauth_redirect" && res.authorizationUrl) {
        set({ connecting: false, oauthPending: true });
        window.location.href = res.authorizationUrl;
        return;
      }

      set({ connected: true, connecting: false, serverInfo: res.serverInfo });
      await fetchCapabilities(set);
    } catch (err: any) {
      set({ connecting: false, error: err.message });
    }
  },

  completeOAuth: async (code: string) => {
    set({ connecting: true, error: null });
    try {
      const res = await api.authCallback(code);
      if (res.status === "connected") {
        set({
          connected: true,
          connecting: false,
          oauthPending: false,
          serverInfo: res.serverInfo,
        });
        await fetchCapabilities(set);
      }
    } catch (err: any) {
      set({ connecting: false, oauthPending: false, error: err.message });
    }
  },

  disconnect: async () => {
    try {
      await api.disconnect();
    } catch {
      // ignore
    }
    set({
      connected: false,
      serverInfo: null,
      oauthPending: false,
      tools: [],
      resources: [],
      resourceTemplates: [],
      prompts: [],
      selection: null,
      result: null,
      parameterStore: {},
    });
  },

  select: (type, item) => set({ selection: { type, item }, result: null }),
  clearSelection: () => set({ selection: null, result: null }),

  callTool: async (name, args) => {
    set({ resultLoading: true, result: null });
    try {
      const result = await api.callTool(name, args);
      set({ result, resultLoading: false });
    } catch (err: any) {
      set({ result: { error: err.message }, resultLoading: false });
    }
  },

  readResource: async (uri) => {
    set({ resultLoading: true, result: null });
    try {
      const result = await api.readResource(uri);
      set({ result, resultLoading: false });
    } catch (err: any) {
      set({ result: { error: err.message }, resultLoading: false });
    }
  },

  getPrompt: async (name, args) => {
    set({ resultLoading: true, result: null });
    try {
      const result = await api.getPrompt(name, args);
      set({ result, resultLoading: false });
    } catch (err: any) {
      set({ result: { error: err.message }, resultLoading: false });
    }
  },

  harvestParams: (values) => {
    const store = { ...get().parameterStore };
    for (const [k, v] of Object.entries(values)) {
      if (v !== "" && v !== undefined && v !== null) {
        store[k] = v;
      }
    }
    set({ parameterStore: store });
  },

  harvestResultParams: (result) => {
    if (!result) return;
    const store = { ...get().parameterStore };
    // Handle MCP result shapes: { content: [...] }, { messages: [...] }, or direct object
    const textBlocks: string[] = [];
    const contents = result.content ?? result.contents;
    if (Array.isArray(contents)) {
      for (const block of contents) {
        if (block.type === "text" && typeof block.text === "string") {
          textBlocks.push(block.text);
        }
      }
    }
    if (result.messages && Array.isArray(result.messages)) {
      for (const msg of result.messages) {
        if (msg.content && typeof msg.content === "object" && msg.content.type === "text") {
          textBlocks.push(msg.content.text);
        }
      }
    }
    for (const text of textBlocks) {
      try {
        const parsed = JSON.parse(text);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          for (const [k, v] of Object.entries(parsed)) {
            if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
              store[k] = v;
            }
          }
        }
      } catch {
        // not JSON, skip
      }
    }
    set({ parameterStore: store });
  },

  clearParamStore: () => set({ parameterStore: {} }),

  addParamAlias: (fieldName, storeKey) => {
    const aliases = { ...get().parameterAliases, [fieldName]: storeKey };
    saveAliases(aliases);
    set({ parameterAliases: aliases });
  },

  removeParamAlias: (fieldName) => {
    const aliases = { ...get().parameterAliases };
    delete aliases[fieldName];
    saveAliases(aliases);
    set({ parameterAliases: aliases });
  },
}));
