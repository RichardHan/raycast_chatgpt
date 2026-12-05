import OpenAI from "openai";
import type { Chat, ReasoningEffort } from "../type";

export const DEFAULT_TEXT_SETTINGS = {
  model: "gpt-6.2-astra",
  serviceTier: "ultrafast",
  effort: "low",
} as const;

export type ParsedRequestParams = {
  model?: string;
  serviceTier?: string;
  effort?: ReasoningEffort | null;
  hasEffortOverride?: boolean;
  extraParams?: Record<string, unknown>;
  error?: string;
};

export function parseRequestParams(raw?: string, label = "Request Params (JSON)"): ParsedRequestParams {
  const trimmed = raw?.trim();
  if (!trimmed) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { error: `${label} is not valid JSON.` };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { error: `${label} must be a JSON object.` };
  }

  const extra: Record<string, unknown> = { ...(parsed as Record<string, unknown>) };
  delete extra.input;
  delete extra.stream;

  const result: ParsedRequestParams = {};
  if (typeof extra.model === "string" && extra.model.trim()) {
    result.model = extra.model.trim();
    delete extra.model;
  }
  if (typeof extra.service_tier === "string" && extra.service_tier.trim()) {
    result.serviceTier = extra.service_tier.trim();
    delete extra.service_tier;
  }
  if ("reasoning_effort" in extra) {
    const value = extra.reasoning_effort;
    result.hasEffortOverride = true;
    if (value === null || value === "model-default" || value === "") {
      result.effort = null;
    } else if (typeof value === "string" && value.trim()) {
      result.effort = value.trim() as ReasoningEffort;
    }
    delete extra.reasoning_effort;
  }
  if ("reasoning" in extra) {
    if (extra.reasoning === null) {
      delete extra.reasoning;
    }
    result.hasEffortOverride = true;
    result.effort = null;
  }
  if (Object.keys(extra).length > 0) {
    result.extraParams = extra;
  }
  return result;
}

export type TextSettings = {
  model: string;
  serviceTier: string;
  effort: ReasoningEffort | null;
  extraParams?: Record<string, unknown>;
  invalidParamsError?: string;
};

export function resolveTextSettings(
  preferences: {
    askModel?: string;
    askRequestParams?: string;
  } = {},
): TextSettings {
  let model: string = preferences.askModel?.trim() || DEFAULT_TEXT_SETTINGS.model;
  let serviceTier: string = DEFAULT_TEXT_SETTINGS.serviceTier;
  let effort: ReasoningEffort | null = DEFAULT_TEXT_SETTINGS.effort;

  const rawParams = preferences.askRequestParams?.trim();
  if (!rawParams) {
    return { model, serviceTier, effort };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawParams);
  } catch {
    return {
      model,
      serviceTier,
      effort,
      invalidParamsError: "Text Request Params (JSON) is not valid JSON. Check Raycast preferences.",
    };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {
      model,
      serviceTier,
      effort,
      invalidParamsError: "Text Request Params (JSON) must be a JSON object. Check Raycast preferences.",
    };
  }

  const extra: Record<string, unknown> = { ...(parsed as Record<string, unknown>) };
  delete extra.input;
  delete extra.stream;

  if (typeof extra.model === "string" && extra.model.trim()) {
    model = extra.model.trim();
    delete extra.model;
  }
  if (typeof extra.service_tier === "string" && extra.service_tier.trim()) {
    serviceTier = extra.service_tier.trim();
    delete extra.service_tier;
  }
  if ("reasoning_effort" in extra) {
    const value = extra.reasoning_effort;
    if (value === null || value === "model-default" || value === "") {
      effort = null;
    } else if (typeof value === "string" && value.trim()) {
      effort = value.trim() as ReasoningEffort;
    }
    delete extra.reasoning_effort;
  }
  if ("reasoning" in extra) {
    if (extra.reasoning === null) {
      delete extra.reasoning;
    }
    effort = null;
  }

  return Object.keys(extra).length > 0
    ? { model, serviceTier, effort, extraParams: extra }
    : { model, serviceTier, effort };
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
  if (tier == null || expected === "auto") return;
  if (expected === "fast" || expected === "default") {
    if (normalize(tier) !== expected) {
      if (expected === "fast") {
        throw new Error("OpenAI reported a non-Fast service tier. The answer was not saved. No retry on Standard.");
      }
      throw new Error("OpenAI reported a different service tier than requested. The answer was not saved.");
    }
    return;
  }
  // For custom service tiers (e.g. "ultrafast"), reject an explicit downgrade to Standard ("default").
  if (normalize(tier) === "default") {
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
  if (settings.invalidParamsError) {
    throw new Error(settings.invalidParamsError);
  }

  const input: OpenAI.Responses.ResponseInput = [];
  for (const turn of history) {
    if (!turn.answer) continue;
    input.push({ role: "user", content: turn.question }, { role: "assistant", content: turn.answer });
  }
  input.push({ role: "user", content: question });
  const request = {
    instructions: LUNA_INSTRUCTIONS,
    store: false,
    ...(settings.extraParams ?? {}),
    model: settings.model,
    service_tier: settings.serviceTier as OpenAI.Responses.ResponseCreateParams["service_tier"],
    ...(settings.effort === null ? {} : { reasoning: { effort: settings.effort } }),
    input,
  };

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
          `OpenAI rejected the ${requestLabel} (HTTP ${error.status}). Check Text Model ID and Text Request Params (JSON) in Raycast preferences. No fallback was attempted.`,
        );
      }
      throw new Error(
        `OpenAI ${requestLabel} failed${error.status ? ` (HTTP ${error.status})` : ""}. No fallback was attempted.`,
      );
    }
    throw error;
  }
}
