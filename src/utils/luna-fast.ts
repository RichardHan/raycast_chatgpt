import OpenAI from "openai";
import type { Chat } from "../type";

// Change these three settings together when switching the review build to another model.
export const LUNA_FAST = {
  model: "gpt-6-luna",
  serviceTier: "priority",
  effort: "low",
} as const;

export const LUNA_INSTRUCTIONS = "You are a helpful assistant.";
export const OPENAI_BASE_URL = "https://api.openai.com/v1";

export function createLunaFastClient(apiKey: string, fetcher?: typeof fetch) {
  return new OpenAI({ apiKey: apiKey.trim(), baseURL: OPENAI_BASE_URL, maxRetries: 0, fetch: fetcher });
}

type CompletedTurn = Pick<Chat, "question" | "answer">;

function checkTier(tier?: string | null) {
  // OpenAI can report Fast using either alias. Compare against the configured tier, not the UI label.
  const normalize = (value: string) => (value === "priority" ? "fast" : value);
  const expected: string = normalize(LUNA_FAST.serviceTier);
  if (tier != null && expected !== "auto" && normalize(tier) !== expected) {
    if (expected === "fast") {
      throw new Error("OpenAI reported a non-Fast service tier. The answer was not saved. No retry on Standard.");
    }
    throw new Error("OpenAI reported a different service tier than requested. The answer was not saved.");
  }
}

export async function requestLunaFast(
  client: OpenAI,
  history: readonly CompletedTurn[],
  question: string,
  { stream, signal, onDelta }: { stream: boolean; signal?: AbortSignal; onDelta?: (delta: string) => void },
): Promise<string> {
  const input: OpenAI.Responses.ResponseInput = [];
  for (const turn of history) {
    if (!turn.answer) continue;
    input.push({ role: "user", content: turn.question }, { role: "assistant", content: turn.answer });
  }
  input.push({ role: "user", content: question });
  const request = {
    model: LUNA_FAST.model,
    service_tier: LUNA_FAST.serviceTier,
    reasoning: { effort: LUNA_FAST.effort },
    instructions: LUNA_INSTRUCTIONS,
    input,
    store: false,
  } as const;

  try {
    if (!stream) {
      const response = await client.responses.create({ ...request, stream: false }, { signal });
      checkTier(response.service_tier);
      if (response.status !== "completed") throw new Error("OpenAI did not complete the response.");
      return response.output_text;
    }

    const events = await client.responses.create({ ...request, stream: true }, { signal });
    let text = "";
    for await (const event of events) {
      if (event.type === "response.output_text.delta" || event.type === "response.refusal.delta") {
        text += event.delta;
        onDelta?.(event.delta);
      } else if (event.type === "response.completed") {
        checkTier(event.response.service_tier);
        return text || event.response.output_text || "";
      } else if (event.type === "response.failed" || event.type === "response.incomplete" || event.type === "error") {
        throw new Error("OpenAI did not complete the Fast response.");
      }
    }
    throw new Error("OpenAI closed the stream before completing the Fast response.");
  } catch (error) {
    if (signal?.aborted) throw error;
    // Do not display arbitrary provider text: an authentication error can echo part of the key.
    if (error instanceof OpenAI.APIError) {
      if (error.status === 401) throw new Error("OpenAI rejected the API key. Check the key in Raycast preferences.");
      if (error.status === 429) {
        throw new Error(
          "OpenAI Fast request was rate-limited or the project is out of quota. Check API billing and limits.",
        );
      }
      if (error.status === 400 || error.status === 403 || error.status === 404) {
        throw new Error(
          `OpenAI rejected the Fast request (HTTP ${error.status}). Check that your API project allows ${LUNA_FAST.model} and the priority tier. No fallback was attempted.`,
        );
      }
      throw new Error(
        `OpenAI Fast request failed${error.status ? ` (HTTP ${error.status})` : ""}. No fallback was attempted.`,
      );
    }
    throw error;
  }
}
