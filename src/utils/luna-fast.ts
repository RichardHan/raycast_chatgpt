import OpenAI from "openai";
import type { Chat, ReasoningEffort } from "../type";

export const DEFAULT_TEXT_SETTINGS = {
  model: "gpt-6-luna",
  serviceTier: "priority",
  effort: "low",
} as const;

export type TextSettings = {
  model: string;
  serviceTier: "priority" | "default" | "auto";
  effort: ReasoningEffort | null;
};

export function resolveTextSettings(
  preferences: {
    askModel?: string;
    askServiceTier?: TextSettings["serviceTier"];
    askReasoningEffort?: ReasoningEffort | "model-default";
  } = {},
): TextSettings {
  return {
    model: preferences.askModel?.trim() || DEFAULT_TEXT_SETTINGS.model,
    serviceTier: preferences.askServiceTier ?? DEFAULT_TEXT_SETTINGS.serviceTier,
    effort:
      preferences.askReasoningEffort === "model-default"
        ? null
        : (preferences.askReasoningEffort ?? DEFAULT_TEXT_SETTINGS.effort),
  };
}

export const LUNA_INSTRUCTIONS = "You are a helpful assistant.";
export const OPENAI_BASE_URL = "https://api.openai.com/v1";

export function createLunaFastClient(apiKey: string, fetcher?: typeof fetch) {
  return new OpenAI({ apiKey: apiKey.trim(), baseURL: OPENAI_BASE_URL, maxRetries: 0, fetch: fetcher });
}

type CompletedTurn = Pick<Chat, "question" | "answer">;

function checkTier(requested: TextSettings["serviceTier"], tier?: string | null) {
  // OpenAI can report Fast using either alias. Compare against the configured tier, not the UI label.
  const normalize = (value: string) => (value === "priority" ? "fast" : value);
  const expected: string = normalize(requested);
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
  {
    stream,
    signal,
    onDelta,
    settings = DEFAULT_TEXT_SETTINGS,
  }: {
    stream: boolean;
    signal?: AbortSignal;
    onDelta?: (delta: string) => void;
    settings?: TextSettings;
  },
): Promise<string> {
  const input: OpenAI.Responses.ResponseInput = [];
  for (const turn of history) {
    if (!turn.answer) continue;
    input.push({ role: "user", content: turn.question }, { role: "assistant", content: turn.answer });
  }
  input.push({ role: "user", content: question });
  const request = {
    model: settings.model,
    service_tier: settings.serviceTier,
    ...(settings.effort === null ? {} : { reasoning: { effort: settings.effort } }),
    instructions: LUNA_INSTRUCTIONS,
    input,
    store: false,
  } as const;

  const requestLabel = settings.serviceTier === "priority" ? "Fast request" : "request";
  try {
    if (!stream) {
      const response = await client.responses.create({ ...request, stream: false }, { signal });
      checkTier(settings.serviceTier, response.service_tier);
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
        checkTier(settings.serviceTier, event.response.service_tier);
        return text || event.response.output_text || "";
      } else if (event.type === "response.failed" || event.type === "response.incomplete" || event.type === "error") {
        throw new Error("OpenAI did not complete the response.");
      }
    }
    throw new Error("OpenAI closed the stream before completing the response.");
  } catch (error) {
    if (signal?.aborted) throw error;
    // Do not display arbitrary provider text: an authentication error can echo part of the key.
    if (error instanceof OpenAI.APIError) {
      if (error.status === 401) throw new Error("OpenAI rejected the API key. Check the key in Raycast preferences.");
      if (error.status === 429) {
        throw new Error(
          `OpenAI ${requestLabel} was rate-limited or the project is out of quota. Check API billing and limits.`,
        );
      }
      if (error.status === 400 || error.status === 403 || error.status === 404) {
        throw new Error(
          `OpenAI rejected the ${requestLabel} (HTTP ${error.status}). Check Text Model ID, Text Service Tier, and Text Reasoning Effort in Raycast preferences. No fallback was attempted.`,
        );
      }
      throw new Error(
        `OpenAI ${requestLabel} failed${error.status ? ` (HTTP ${error.status})` : ""}. No fallback was attempted.`,
      );
    }
    throw error;
  }
}
