import { readVault, readSwitchboard, PROVIDERS } from "./use-ai";
import type { ProviderId, TaskId, VaultKeys } from "./use-ai";

// ─── Fallback-aware provider resolution ─────────────────────────────────────

function getOrderedProviders(taskId?: TaskId): ProviderId[] {
  const cfg = readSwitchboard();
  const vault = readVault();

  const preferred: ProviderId | "auto" | null =
    taskId && cfg.taskRouting[taskId] && cfg.taskRouting[taskId] !== "default"
      ? (cfg.taskRouting[taskId] as ProviderId)
      : cfg.globalDefault;

  const priority: ProviderId[] = ["openai", "gemini", "groq", "ollama"];

  if (preferred && preferred !== "auto") {
    const rest = priority.filter((p) => p !== preferred);
    return [preferred, ...rest].filter((p) => hasKey(p, vault));
  }

  return priority.filter((p) => hasKey(p, vault));
}

function hasKey(provider: ProviderId, vault: VaultKeys): boolean {
  switch (provider) {
    case "openai": return !!vault.openai;
    case "gemini": return !!vault.gemini;
    case "groq":   return !!vault.groq;
    case "ollama": return !!vault.ollamaUrl;
    default:       return false;
  }
}

function getKey(provider: ProviderId, vault: VaultKeys): string {
  switch (provider) {
    case "openai": return vault.openai;
    case "gemini": return vault.gemini;
    case "groq":   return vault.groq;
    case "ollama": return vault.ollamaUrl;
    default:       return "";
  }
}

export interface AIOpsResult<T> {
  data: T;
  provider: ProviderId;
  fallbackUsed: boolean;
  fallbackChain: ProviderId[];
}

// ─── Low-level text completion ────────────────────────────────────────────────

async function callTextProvider(
  provider: ProviderId,
  key: string,
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  const vault = readVault();

  if (provider === "openai" || provider === "groq") {
    const endpoint =
      provider === "openai"
        ? "https://api.openai.com/v1/chat/completions"
        : "https://api.groq.com/openai/v1/chat/completions";
    const model =
      provider === "openai" ? "gpt-4o-mini" : "llama3-70b-8192";

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user",   content: userPrompt },
        ],
        max_tokens: 600,
        temperature: 0.7,
      }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    return json.choices[0].message.content as string;
  }

  if (provider === "gemini") {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${key}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: `${systemPrompt}\n\n${userPrompt}` },
              ],
            },
          ],
          generationConfig: { maxOutputTokens: 600, temperature: 0.7 },
        }),
      }
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    return json.candidates[0].content.parts[0].text as string;
  }

  if (provider === "ollama") {
    const base = key.replace(/\/$/, "");
    const res = await fetch(`${base}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "llama3",
        stream: false,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user",   content: userPrompt },
        ],
      }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    return json.message.content as string;
  }

  throw new Error("Unsupported provider");
}

// ─── Low-level vision completion ─────────────────────────────────────────────

async function callVisionProvider(
  provider: ProviderId,
  key: string,
  base64Image: string,
  mimeType: string,
  prompt: string
): Promise<string> {
  if (provider === "openai") {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o",
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              {
                type: "image_url",
                image_url: { url: `data:${mimeType};base64,${base64Image}`, detail: "high" },
              },
            ],
          },
        ],
        max_tokens: 800,
      }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    return json.choices[0].message.content as string;
  }

  if (provider === "gemini") {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${key}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inline_data: { mime_type: mimeType, data: base64Image } },
              ],
            },
          ],
          generationConfig: { maxOutputTokens: 800 },
        }),
      }
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    return json.candidates[0].content.parts[0].text as string;
  }

  throw new Error(`Vision not supported for provider: ${provider}`);
}

// ─── Fallback runner ──────────────────────────────────────────────────────────

async function runWithFallback<T>(
  taskId: TaskId,
  fn: (provider: ProviderId, key: string) => Promise<T>,
  onFallback?: (from: ProviderId, to: ProviderId) => void
): Promise<AIOpsResult<T>> {
  const vault = readVault();
  const providers = getOrderedProviders(taskId);

  if (providers.length === 0) {
    throw new Error("NO_KEYS: No AI provider keys configured in the vault.");
  }

  let lastError: Error | null = null;
  const fallbackChain: ProviderId[] = [];

  for (let i = 0; i < providers.length; i++) {
    const provider = providers[i];
    const key = getKey(provider, vault);

    try {
      const data = await fn(provider, key);
      return {
        data,
        provider,
        fallbackUsed: i > 0,
        fallbackChain,
      };
    } catch (err) {
      lastError = err as Error;
      fallbackChain.push(provider);

      if (i + 1 < providers.length && onFallback) {
        onFallback(provider, providers[i + 1]);
      }
    }
  }

  throw lastError ?? new Error("All AI providers failed.");
}

// ─── Public API ───────────────────────────────────────────────────────────────

export interface VisionManifest {
  name: string;
  categorySlug: string;
  shortDescription: string;
  specs: Array<{ name: string; value: string }>;
}

const VISION_PROMPT = `You are an expert PC hardware analyst. Analyze this hardware photo and return ONLY a valid JSON object with exactly this structure (no markdown fences, no extra text):
{
  "name": "exact product name or best guess",
  "categorySlug": "one of: gpus, cpus, motherboards, memory, storage, psus, cooling, cases, peripherals",
  "shortDescription": "one-line technical summary under 120 chars",
  "specs": [
    { "name": "specName", "value": "specValue" }
  ]
}
Include 3-6 relevant specs such as chipset, memory, TDP, form factor, capacity, etc.`;

export async function analyzeProductImage(
  base64: string,
  mimeType: string,
  onFallback?: (from: ProviderId, to: ProviderId) => void
): Promise<AIOpsResult<VisionManifest>> {
  return runWithFallback(
    "vision",
    async (provider, key) => {
      // Vision only supported on openai and gemini
      if (provider !== "openai" && provider !== "gemini") {
        throw new Error(`${provider} does not support vision`);
      }
      const raw = await callVisionProvider(provider, key, base64, mimeType, VISION_PROMPT);
      // Strip markdown fences if present
      const cleaned = raw.replace(/```json\s*/gi, "").replace(/```/g, "").trim();
      const parsed = JSON.parse(cleaned) as VisionManifest;
      return parsed;
    },
    onFallback
  );
}

export async function generateProductDescription(
  product: {
    name: string;
    category: string;
    specs: Array<{ name: string; value: string }>;
    shortDescription?: string;
  },
  onFallback?: (from: ProviderId, to: ProviderId) => void
): Promise<AIOpsResult<string>> {
  const systemPrompt =
    "You are a premium PC hardware copywriter for a high-end e-commerce platform with a futuristic, technical aesthetic. Write concise, compelling product descriptions that emphasize performance and specs. 2-4 sentences max. No marketing fluff.";

  const userPrompt = `Write a professional product description for:
Product: ${product.name}
Category: ${product.category}
Short summary: ${product.shortDescription || "N/A"}
Specs: ${product.specs.map((s) => `${s.name}: ${s.value}`).join(", ")}

Return only the description text, no extra commentary.`;

  return runWithFallback("text", (provider, key) =>
    callTextProvider(provider, key, systemPrompt, userPrompt).then((text) =>
      text.trim()
    ),
    onFallback
  );
}

export type Sentiment = "POSITIVE" | "CRITICAL" | "NEUTRAL";

export interface SentimentResult {
  sentiment: Sentiment;
  confidence: "HIGH" | "MEDIUM" | "LOW";
  summary: string;
}

export async function analyzeReviewSentiment(
  review: { name: string; rating: number; comment: string },
  onFallback?: (from: ProviderId, to: ProviderId) => void
): Promise<AIOpsResult<SentimentResult>> {
  const systemPrompt =
    "You are a sentiment analysis engine for product reviews. Respond ONLY with valid JSON, no markdown.";

  const userPrompt = `Analyze this product review and return ONLY a JSON object:
{
  "sentiment": "POSITIVE" | "CRITICAL" | "NEUTRAL",
  "confidence": "HIGH" | "MEDIUM" | "LOW",
  "summary": "one sentence summary under 80 chars"
}

Review:
Rating: ${review.rating}/5 stars
Author: ${review.name}
Comment: "${review.comment}"`;

  return runWithFallback(
    "analysis",
    async (provider, key) => {
      const raw = await callTextProvider(provider, key, systemPrompt, userPrompt);
      const cleaned = raw.replace(/```json\s*/gi, "").replace(/```/g, "").trim();
      return JSON.parse(cleaned) as SentimentResult;
    },
    onFallback
  );
}
