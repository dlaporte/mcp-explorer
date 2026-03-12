export type AuthConfig =
  | { type: "none" }
  | { type: "bearer"; token: string }
  | { type: "header"; name: string; value: string }
  | { type: "oauth" };

export type ConnectResult =
  | { status: "connected"; serverInfo: unknown }
  | { status: "oauth_redirect"; authorizationUrl: string };
