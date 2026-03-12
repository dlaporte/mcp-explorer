import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { UnauthorizedError, auth } from "@modelcontextprotocol/sdk/client/auth.js";
import type { AuthConfig, ConnectResult } from "./auth/types.js";
import { ProxyOAuthClientProvider } from "./auth/oauth-provider.js";

let client: Client | null = null;
let transport: SSEClientTransport | StreamableHTTPClientTransport | null = null;

// OAuth state persisted across connect/callback
let oauthProvider: ProxyOAuthClientProvider | null = null;
let pendingServerUrl: string | null = null;

function buildTransportOptions(authConfig?: AuthConfig) {
  if (!authConfig || authConfig.type === "none") {
    return {};
  }

  if (authConfig.type === "bearer") {
    return {
      requestInit: {
        headers: { Authorization: `Bearer ${authConfig.token}` },
      },
    };
  }

  if (authConfig.type === "header") {
    return {
      requestInit: {
        headers: { [authConfig.name]: authConfig.value },
      },
    };
  }

  // OAuth — provider is set separately
  return {};
}

export async function connect(
  url: string,
  authConfig?: AuthConfig
): Promise<ConnectResult> {
  if (client) {
    await disconnect();
  }

  const endpoint = new URL(url);
  const opts = buildTransportOptions(authConfig);

  if (authConfig?.type === "oauth") {
    oauthProvider = new ProxyOAuthClientProvider();
    pendingServerUrl = url;
    const oauthOpts = { ...opts, authProvider: oauthProvider };

    client = new Client({ name: "mcp-explorer", version: "1.0.0" });

    try {
      transport = new StreamableHTTPClientTransport(endpoint, oauthOpts);
      await client.connect(transport);
    } catch (e) {
      if (e instanceof UnauthorizedError) {
        // Check if the provider captured an authorization URL
        if (oauthProvider.pendingAuthorizationUrl) {
          client = null;
          transport = null;
          return {
            status: "oauth_redirect",
            authorizationUrl: oauthProvider.pendingAuthorizationUrl,
          };
        }
      }

      // Try SSE fallback
      client = new Client({ name: "mcp-explorer", version: "1.0.0" });
      try {
        transport = new SSEClientTransport(endpoint, oauthOpts);
        await client.connect(transport);
      } catch (e2) {
        if (e2 instanceof UnauthorizedError && oauthProvider.pendingAuthorizationUrl) {
          client = null;
          transport = null;
          return {
            status: "oauth_redirect",
            authorizationUrl: oauthProvider.pendingAuthorizationUrl,
          };
        }
        throw e2;
      }
    }

    return { status: "connected", serverInfo: client.getServerVersion() };
  }

  // Non-OAuth flow
  client = new Client({ name: "mcp-explorer", version: "1.0.0" });

  // Try StreamableHTTP first, fall back to SSE
  try {
    transport = new StreamableHTTPClientTransport(endpoint, opts);
    await client.connect(transport);
  } catch {
    // StreamableHTTP failed, try SSE
    client = new Client({ name: "mcp-explorer", version: "1.0.0" });
    transport = new SSEClientTransport(endpoint, opts);
    await client.connect(transport);
  }

  return { status: "connected", serverInfo: client.getServerVersion() };
}

export async function finishOAuth(code: string): Promise<ConnectResult> {
  if (!oauthProvider || !pendingServerUrl) {
    throw new Error("No pending OAuth flow");
  }

  // Use the SDK's auth() to exchange the code for tokens
  await auth(oauthProvider, {
    serverUrl: pendingServerUrl,
    authorizationCode: code,
  });

  // Now reconnect with the tokens
  const endpoint = new URL(pendingServerUrl);
  client = new Client({ name: "mcp-explorer", version: "1.0.0" });

  try {
    transport = new StreamableHTTPClientTransport(endpoint, {
      authProvider: oauthProvider,
    });
    await client.connect(transport);
  } catch {
    client = new Client({ name: "mcp-explorer", version: "1.0.0" });
    transport = new SSEClientTransport(endpoint, {
      authProvider: oauthProvider,
    });
    await client.connect(transport);
  }

  return { status: "connected", serverInfo: client.getServerVersion() };
}

export async function disconnect(): Promise<void> {
  if (client) {
    try {
      await client.close();
    } catch {
      // ignore close errors
    }
    client = null;
    transport = null;
  }
}

export function getClient(): Client {
  if (!client) {
    throw new Error("Not connected to an MCP server");
  }
  return client;
}

export function isConnected(): boolean {
  return client !== null;
}

export function getServerInfo(): unknown {
  return client?.getServerVersion() ?? null;
}

export function hasOAuthPending(): boolean {
  return oauthProvider?.pendingAuthorizationUrl != null;
}

export async function listTools() {
  return getClient().listTools();
}

export async function callTool(name: string, args: Record<string, unknown>) {
  return getClient().callTool({ name, arguments: args });
}

export async function listResources() {
  return getClient().listResources();
}

export async function readResource(uri: string) {
  return getClient().readResource({ uri });
}

export async function listResourceTemplates() {
  return getClient().listResourceTemplates();
}

export async function listPrompts() {
  return getClient().listPrompts();
}

export async function getPrompt(name: string, args: Record<string, string>) {
  return getClient().getPrompt({ name, arguments: args });
}
