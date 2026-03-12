import { useState, useRef, useEffect, useCallback } from "react";
import { useStore } from "../store";
import { AuthConfig } from "./AuthConfig";

const STORAGE_KEY = "mcp-explorer:url-history";
const AUTH_CACHE_KEY = "mcp-explorer:auth-cache";
const MAX_HISTORY = 20;

interface CachedAuth {
  method: string;
  token?: string;
  headerName?: string;
  headerValue?: string;
}

function loadHistory(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter((s) => typeof s === "string");
    }
  } catch { /* ignore */ }
  return [];
}

function saveHistory(urls: string[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(urls.slice(0, MAX_HISTORY)));
}

function addToHistory(url: string) {
  const history = loadHistory().filter((u) => u !== url);
  history.unshift(url);
  saveHistory(history);
}

function removeFromHistory(url: string) {
  saveHistory(loadHistory().filter((u) => u !== url));
  // Also remove cached auth for this URL
  const cache = loadAuthCache();
  delete cache[url];
  saveAuthCache(cache);
}

function loadAuthCache(): Record<string, CachedAuth> {
  try {
    const raw = localStorage.getItem(AUTH_CACHE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return {};
}

function saveAuthCache(cache: Record<string, CachedAuth>) {
  localStorage.setItem(AUTH_CACHE_KEY, JSON.stringify(cache));
}

function cacheAuthForUrl(url: string, auth: CachedAuth) {
  const cache = loadAuthCache();
  cache[url] = auth;
  saveAuthCache(cache);
}

function getCachedAuth(url: string): CachedAuth | undefined {
  return loadAuthCache()[url];
}

export function ConnectionBar() {
  const {
    connected, connecting, error, connect, disconnect, serverInfo, oauthPending,
    authMethod, authToken, headerName, headerValue,
    setAuthMethod, setAuthToken, setHeaderName, setHeaderValue,
  } = useStore();
  const [url, setUrl] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [historyVersion, setHistoryVersion] = useState(0);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const history = loadHistory();
  // Force re-read when historyVersion changes
  void historyVersion;

  const matches = url.trim()
    ? history.filter((u) => u.toLowerCase().includes(url.toLowerCase()))
    : history;

  const isOpen = showDropdown && matches.length > 0 && !connected && !connecting;

  const handleConnect = (e: React.FormEvent) => {
    e.preventDefault();
    if (url.trim()) {
      addToHistory(url.trim());
      cacheAuthForUrl(url.trim(), {
        method: authMethod,
        token: authToken || undefined,
        headerName: headerName || undefined,
        headerValue: headerValue || undefined,
      });
      setHistoryVersion((v) => v + 1);
      setShowDropdown(false);
      connect(url.trim());
    }
  };

  const restoreAuthForUrl = (targetUrl: string) => {
    const cached = getCachedAuth(targetUrl);
    if (cached) {
      setAuthMethod(cached.method as any);
      setAuthToken(cached.token ?? "");
      setHeaderName(cached.headerName ?? "");
      setHeaderValue(cached.headerValue ?? "");
    } else {
      setAuthMethod("none");
      setAuthToken("");
      setHeaderName("");
      setHeaderValue("");
    }
  };

  const selectUrl = (selected: string) => {
    setUrl(selected);
    restoreAuthForUrl(selected);
    setShowDropdown(false);
    setSelectedIndex(-1);
    inputRef.current?.focus();
  };

  const handleRemove = (e: React.MouseEvent, urlToRemove: string) => {
    e.stopPropagation();
    removeFromHistory(urlToRemove);
    setHistoryVersion((v) => v + 1);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(i + 1, matches.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(i - 1, -1));
    } else if (e.key === "Enter" && selectedIndex >= 0) {
      e.preventDefault();
      selectUrl(matches[selectedIndex]);
    } else if (e.key === "Escape") {
      setShowDropdown(false);
    }
  };

  // Close dropdown on outside click
  const handleClickOutside = useCallback((e: MouseEvent) => {
    if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
      setShowDropdown(false);
    }
  }, []);

  useEffect(() => {
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [handleClickOutside]);

  // Highlight matching portion of URL
  const highlightMatch = (fullUrl: string, query: string) => {
    if (!query.trim()) return <>{fullUrl}</>;
    const idx = fullUrl.toLowerCase().indexOf(query.toLowerCase());
    if (idx === -1) return <>{fullUrl}</>;
    return (
      <>
        {fullUrl.slice(0, idx)}
        <span className="text-white font-semibold">{fullUrl.slice(idx, idx + query.length)}</span>
        {fullUrl.slice(idx + query.length)}
      </>
    );
  };

  return (
    <div className="bg-gray-800 border-b border-gray-700 px-4 py-3">
      <form onSubmit={handleConnect} className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div
            className={`w-2.5 h-2.5 rounded-full ${
              connected ? "bg-green-500" : "bg-gray-500"
            }`}
          />
          <span className="text-sm font-semibold text-white whitespace-nowrap">
            MCP Explorer
          </span>
        </div>
        <div ref={wrapperRef} className="flex-1 relative">
          <input
            ref={inputRef}
            type="text"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              setShowDropdown(true);
              setSelectedIndex(-1);
            }}
            onFocus={() => setShowDropdown(true)}
            onKeyDown={handleKeyDown}
            placeholder="Enter MCP server URL (e.g., http://localhost:3000/sse)"
            disabled={connected || connecting}
            className="w-full bg-gray-900 border border-gray-600 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 disabled:opacity-50"
          />
          {isOpen && (
            <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-gray-900 border border-gray-600 rounded-lg shadow-xl overflow-hidden max-h-60 overflow-y-auto">
              {matches.map((item, i) => {
                const cached = getCachedAuth(item);
                const authLabel = cached?.method && cached.method !== "none" ? cached.method : null;
                return (
                  <div
                    key={item}
                    onMouseDown={() => selectUrl(item)}
                    onMouseEnter={() => setSelectedIndex(i)}
                    className={`flex items-center justify-between px-3 py-2 text-sm font-mono cursor-pointer group ${
                      i === selectedIndex
                        ? "bg-gray-700 text-white"
                        : "text-gray-400 hover:bg-gray-800"
                    }`}
                  >
                    <span className="truncate">{highlightMatch(item, url)}</span>
                    <div className="flex items-center gap-1.5 shrink-0 ml-2">
                      {authLabel && (
                        <span className="text-[10px] bg-gray-700 text-gray-400 px-1.5 py-0.5 rounded">
                          {authLabel}
                        </span>
                      )}
                      <button
                        type="button"
                        onMouseDown={(e) => handleRemove(e, item)}
                        className="text-gray-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity text-xs"
                        title="Remove from history"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        {connected ? (
          <button
            type="button"
            onClick={disconnect}
            className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap"
          >
            Disconnect
          </button>
        ) : (
          <button
            type="submit"
            disabled={connecting || !url.trim()}
            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap"
          >
            {connecting ? "Connecting..." : oauthPending ? "Redirecting..." : "Connect"}
          </button>
        )}
      </form>
      <div className="mt-2">
        <AuthConfig />
      </div>
      {error && (
        <p className="text-red-400 text-sm mt-2">{error}</p>
      )}
      {connected && serverInfo != null && (
        <p className="text-gray-400 text-xs mt-1">
          {"Connected to: " + JSON.stringify(serverInfo)}
        </p>
      )}
    </div>
  );
}
