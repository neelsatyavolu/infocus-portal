/**
 * NVIDIA's hosted models (build.nvidia.com), over the OpenAI-compatible endpoint the Portal
 * assistant also uses. The Coverage Map tagger calls it once per batch of stories.
 */

const NVIDIA_CHAT_URL = "https://integrate.api.nvidia.com/v1/chat/completions";
export const NVIDIA_TAGGER_MODEL = "nvidia/nemotron-3-ultra-550b-a55b";
// A 40-story batch takes about 40 s (the model reasons first).
const TIMEOUT_MS = 150_000;

export function nvidiaApiKey(): string | null {
  return process.env.NVIDIA_API_KEY?.trim() || null;
}

type ChatResponse = {
  choices?: { finish_reason?: string; message?: { content?: string | null } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
};

/** One chat call. Throws unless the model finished a non-empty reply. */
export async function nvidiaChat(apiKey: string, input: { system: string; user: string; maxTokens: number }) {
  const response = await fetch(NVIDIA_CHAT_URL, {
    method: "POST",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      model: NVIDIA_TAGGER_MODEL,
      max_tokens: input.maxTokens,
      temperature: 0.2,
      stream: false,
      messages: [{ role: "system", content: input.system }, { role: "user", content: input.user }]
    })
  });
  if (!response.ok) throw new Error(`NVIDIA returned HTTP ${response.status}`);
  const payload = (await response.json()) as ChatResponse;
  const choice = payload.choices?.[0];
  if (choice?.finish_reason === "length") throw new Error("NVIDIA reply was cut off at the token cap.");
  const content = choice?.message?.content?.trim();
  if (!content) throw new Error("NVIDIA returned an empty reply.");
  return { content, inputTokens: payload.usage?.prompt_tokens ?? 0, outputTokens: payload.usage?.completion_tokens ?? 0 };
}
