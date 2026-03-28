import { useEffect, useState, useCallback } from "react";

// ─── Types ────────────────────────────────────────────────────────────────────

export type ProviderId = "openai" | "gemini" | "groq" | "ollama" | "none";

export type TaskId =
  | "text"
  | "vision"
  | "embedding"
  | "generation"
  | "code"
  | "analysis";

export interface ProviderMeta {
  id: ProviderId;
  label: string;
  subtitle: string;
  model: string;
}

export interface SwitchboardConfig {
  globalDefault: ProviderId | "auto";
  taskRouting: Partial<Record<TaskId, ProviderId | "default">>;
}

export type VaultKeys = {
  openai: string;
  gemini: string;
  groq: string;
  ollamaUrl: string;
};

// ─── Constants ────────────────────────────────────────────────────────────────

export const VAULT_KEY = "axiom_ai_vault";
export const SWITCHBOARD_KEY = "axiom_ai_switchboard";

export const PROVIDERS: ProviderMeta[] = [
  { id: "openai", label: "OpenAI",        subtitle: "GPT-4o",       model: "gpt-4o" },
  { id: "gemini", label: "Google Gemini", subtitle: "1.5 Flash",    model: "gemini-1.5-flash" },
  { id: "groq",   label: "Groq",          subtitle: "Llama 3",      model: "llama3-70b-8192" },
  { id: "ollama", label: "Ollama",        subtitle: "Local Node",   model: "llama3" },
];

export const TASK_LABELS: Record<TaskId, string> = {
  text:       "Text Generation",
  vision:     "Vision / Image",
  embedding:  "Embeddings",
  generation: "Creative Writing",
  code:       "Code Tasks",
  analysis:   "Data Analysis",
};

const DEFAULT_SWITCHBOARD: SwitchboardConfig = {
  globalDefault: "auto",
  taskRouting: {},
};

const EMPTY_VAULT: VaultKeys = {
  openai: "", gemini: "", groq: "", ollamaUrl: "",
};

// ─── Vault helpers ────────────────────────────────────────────────────────────

function isBase64(str: string): boolean {
  try { return btoa(atob(str)) === str; }
  catch { return false; }
}

export function readVault(): VaultKeys {
  try {
    const raw = localStorage.getItem(VAULT_KEY);
    if (!raw) return EMPTY_VAULT;
    try { return JSON.parse(raw) as VaultKeys; }
    catch {
      if (isBase64(raw)) return JSON.parse(atob(raw)) as VaultKeys;
    }
  } catch {}
  return EMPTY_VAULT;
}

export function readSwitchboard(): SwitchboardConfig {
  try {
    const raw = localStorage.getItem(SWITCHBOARD_KEY);
    if (!raw) return DEFAULT_SWITCHBOARD;
    return { ...DEFAULT_SWITCHBOARD, ...JSON.parse(raw) } as SwitchboardConfig;
  } catch {}
  return DEFAULT_SWITCHBOARD;
}

export function writeSwitchboard(cfg: SwitchboardConfig): void {
  localStorage.setItem(SWITCHBOARD_KEY, JSON.stringify(cfg));
}

// ─── Resolve active provider ──────────────────────────────────────────────────

function resolveProvider(
  cfg: SwitchboardConfig,
  vault: VaultKeys,
  taskId?: TaskId
): ProviderId | null {
  const taskPref = taskId ? cfg.taskRouting[taskId] : undefined;
  const preferred =
    taskPref && taskPref !== "default" ? taskPref : cfg.globalDefault;

  if (preferred === "auto") {
    if (vault.openai)    return "openai";
    if (vault.gemini)    return "gemini";
    if (vault.groq)      return "groq";
    if (vault.ollamaUrl) return "ollama";
    return null;
  }
  return preferred;
}

function getKey(vault: VaultKeys, provider: ProviderId): string {
  switch (provider) {
    case "openai": return vault.openai;
    case "gemini": return vault.gemini;
    case "groq":   return vault.groq;
    case "ollama": return vault.ollamaUrl;
    default:       return "";
  }
}

// ─── Ping functions ───────────────────────────────────────────────────────────

export interface PingResult {
  ok: boolean;
  status: number | null;
  label: string;
  ms: number;
}

async function pingOpenAI(key: string): Promise<PingResult> {
  const t = Date.now();
  try {
    const res = await fetch("https://api.openai.com/v1/models", {
      headers: { Authorization: `Bearer ${key}` },
    });
    const ms = Date.now() - t;
    if (res.status === 200) return { ok: true,  status: 200, label: "LINK ACTIVE",        ms };
    if (res.status === 401) return { ok: false, status: 401, label: "UNAUTHORIZED / 401", ms };
    if (res.status === 429) return { ok: true,  status: 429, label: "RATE LIMITED — KEY VALID", ms };
    return { ok: false, status: res.status, label: `HTTP ${res.status}`, ms };
  } catch {
    return { ok: false, status: null, label: "NETWORK ERROR / CORS", ms: Date.now() - t };
  }
}

async function pingGemini(key: string): Promise<PingResult> {
  const t = Date.now();
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${key}`
    );
    const ms = Date.now() - t;
    if (res.status === 200) return { ok: true,  status: 200, label: "LINK ACTIVE",        ms };
    if (res.status === 400) return { ok: false, status: 400, label: "INVALID KEY / 400",  ms };
    if (res.status === 403) return { ok: false, status: 403, label: "UNAUTHORIZED / 403", ms };
    return { ok: false, status: res.status, label: `HTTP ${res.status}`, ms };
  } catch {
    return { ok: false, status: null, label: "NETWORK ERROR / CORS", ms: Date.now() - t };
  }
}

async function pingGroq(key: string): Promise<PingResult> {
  const t = Date.now();
  try {
    const res = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { Authorization: `Bearer ${key}` },
    });
    const ms = Date.now() - t;
    if (res.status === 200) return { ok: true,  status: 200, label: "LINK ACTIVE",        ms };
    if (res.status === 401) return { ok: false, status: 401, label: "UNAUTHORIZED / 401", ms };
    return { ok: false, status: res.status, label: `HTTP ${res.status}`, ms };
  } catch {
    return { ok: false, status: null, label: "NETWORK ERROR / CORS", ms: Date.now() - t };
  }
}

async function pingOllama(baseUrl: string): Promise<PingResult> {
  const t = Date.now();
  const url = baseUrl.replace(/\/$/, "") + "/api/tags";
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    const ms = Date.now() - t;
    if (res.status === 200) return { ok: true,  status: 200, label: "LINK ACTIVE",    ms };
    return { ok: false, status: res.status, label: `HTTP ${res.status}`, ms };
  } catch {
    return { ok: false, status: null, label: "NODE UNREACHABLE", ms: Date.now() - t };
  }
}

export async function pingProvider(
  provider: ProviderId,
  vault: VaultKeys
): Promise<PingResult> {
  switch (provider) {
    case "openai": return pingOpenAI(vault.openai);
    case "gemini": return pingGemini(vault.gemini);
    case "groq":   return pingGroq(vault.groq);
    case "ollama": return pingOllama(vault.ollamaUrl);
    default:       return { ok: false, status: null, label: "NO PROVIDER", ms: 0 };
  }
}

// ─── useAI hook ───────────────────────────────────────────────────────────────

export interface UseAIResult {
  /** Currently active provider for a given task (or global default) */
  getActiveProvider: (taskId?: TaskId) => ProviderId | null;
  /** API key for the active provider */
  getActiveKey: (taskId?: TaskId) => string;
  /** API key for a specific provider */
  getProviderKey: (provider: ProviderId) => string;
  /** Full metadata for the active provider */
  getActiveMeta: (taskId?: TaskId) => ProviderMeta | null;
  /** The current switchboard config */
  switchboard: SwitchboardConfig;
  /** The vault keys (keys only, no mutations) */
  vault: VaultKeys;
  /** All providers with their key status */
  providers: Array<ProviderMeta & { hasKey: boolean }>;
}

export function useAI(): UseAIResult {
  const [vault, setVault] = useState<VaultKeys>(readVault);
  const [switchboard, setSwitchboard] = useState<SwitchboardConfig>(readSwitchboard);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === VAULT_KEY)       setVault(readVault());
      if (e.key === SWITCHBOARD_KEY) setSwitchboard(readSwitchboard());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const getActiveProvider = useCallback(
    (taskId?: TaskId) => resolveProvider(switchboard, vault, taskId),
    [switchboard, vault]
  );

  const getActiveKey = useCallback(
    (taskId?: TaskId) => {
      const provider = resolveProvider(switchboard, vault, taskId);
      if (!provider) return "";
      return getKey(vault, provider);
    },
    [switchboard, vault]
  );

  const getProviderKey = useCallback(
    (provider: ProviderId) => getKey(vault, provider),
    [vault]
  );

  const getActiveMeta = useCallback(
    (taskId?: TaskId) => {
      const provider = resolveProvider(switchboard, vault, taskId);
      if (!provider) return null;
      return PROVIDERS.find((p) => p.id === provider) ?? null;
    },
    [switchboard, vault]
  );

  const providers = PROVIDERS.map((p) => ({
    ...p,
    hasKey: !!getKey(vault, p.id),
  }));

  return {
    getActiveProvider,
    getActiveKey,
    getProviderKey,
    getActiveMeta,
    switchboard,
    vault,
    providers,
  };
}
