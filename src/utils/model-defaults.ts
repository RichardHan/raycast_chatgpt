import type { Command, Model } from "../type";

export const DEFAULT_REQUEST_PARAMS = '{"service_tier":"ultrafast","reasoning_effort":"low"}';

export const DEFAULT_MODEL: Model = {
  id: "default",
  updated_at: "",
  created_at: "",
  name: "Default",
  prompt: "You are a helpful assistant.",
  option: "gpt-6.2-astra",
  temperature: "1",
  enableReasoningEffortChange: false,
  reasoningEffort: "low",
  pinned: false,
  vision: false,
  requestParams: DEFAULT_REQUEST_PARAMS,
};

export const COMMAND_MODEL_PREFIX = "command";
export const DEFAULT_AI_COMMAND_ID_PREFIX: string = "default";
export const FIX_SPELLING_AND_GRAMMAR_COMMAND_ID: string = `${DEFAULT_AI_COMMAND_ID_PREFIX}-fix-spelling-and-grammar`;
export const IMPROVE_WRITING_COMMAND_ID: string = `${DEFAULT_AI_COMMAND_ID_PREFIX}-improve-writing`;
export const DEFAULT_COMMANDS: Record<string, Command> = {
  [FIX_SPELLING_AND_GRAMMAR_COMMAND_ID]: {
    id: FIX_SPELLING_AND_GRAMMAR_COMMAND_ID,
    name: "Fix Spelling and Grammar",
    configurationMode: "inherit",
    baseModelId: "default",
    overridePrompt: true,
    overrideTemperature: true,
    prompt:
      "You are an assistant that fixes spelling, grammar and punctuation. Don't insert any " +
      "extra information; only provide the corrected text. After receiving corrections, the user can request " +
      "clarifications, and you need to answer them in detail.",
    model: "gpt-6.2-astra",
    temperature: "0.2",
    requestParams: DEFAULT_REQUEST_PARAMS,
    contentSource: "selectedText",
    isDisplayInput: true,
  },
  [IMPROVE_WRITING_COMMAND_ID]: {
    id: IMPROVE_WRITING_COMMAND_ID,
    name: "Improve Writing and Rewrite",
    configurationMode: "inherit",
    baseModelId: "default",
    overridePrompt: true,
    overrideTemperature: true,
    prompt: `Act as a spelling corrector, content writer, and text improver/editor. Reply with the rewritten text.
After receiving corrections, the user can request clarifications, and you need to answer them in detail.
Strictly follow these rules:
- Correct spelling, grammar, and punctuation errors in the given text
- Enhance clarity and conciseness without altering the original meaning
- Divide lengthy sentences into shorter, more readable ones
- Eliminate unnecessary repetition while preserving important points
- Prioritize active voice over passive voice for a more engaging tone
- Opt for simpler, more accessible vocabulary when possible
- ALWAYS ensure the original meaning and intention of the given text
- ALWAYS detect and maintain the original language of the text
- ALWAYS maintain the existing tone of voice and style, e.g. formal, casual, polite, etc.
- NEVER surround the improved text with quotes or any additional formatting
- If the text is already well-written and requires no improvement, don't change the given text
- Easier to understand - use High school English level`,
    model: "gpt-6.2-astra",
    temperature: "0.5",
    requestParams: DEFAULT_REQUEST_PARAMS,
    contentSource: "selectedText",
    isDisplayInput: true,
  },
  [`${DEFAULT_AI_COMMAND_ID_PREFIX}-rewrite-v3`]: {
    id: `${DEFAULT_AI_COMMAND_ID_PREFIX}-rewrite-v3`,
    name: "Rewrite (V3)",
    configurationMode: "inherit",
    baseModelId: "default",
    overridePrompt: true,
    overrideTemperature: true,
    prompt:
      "Rephrase this text (Please proofread the grammar and correct any Errors in the phrase first, and then rephrase it to make it easier to understand in High school level English)",
    model: "gpt-6.2-astra",
    temperature: "0.2",
    requestParams: DEFAULT_REQUEST_PARAMS,
    contentSource: "selectedText",
    isDisplayInput: true,
  },
  [`${DEFAULT_AI_COMMAND_ID_PREFIX}-translate-to-chinese`]: {
    id: `${DEFAULT_AI_COMMAND_ID_PREFIX}-translate-to-chinese`,
    name: "Translate (To Chinese)",
    configurationMode: "inherit",
    baseModelId: "default",
    overridePrompt: true,
    overrideTemperature: true,
    prompt: "Translate this text to Traditional Chinese",
    model: "gpt-6.2-astra",
    temperature: "0.2",
    requestParams: DEFAULT_REQUEST_PARAMS,
    contentSource: "selectedText",
    isDisplayInput: true,
  },
  [`${DEFAULT_AI_COMMAND_ID_PREFIX}-translate-to-english`]: {
    id: `${DEFAULT_AI_COMMAND_ID_PREFIX}-translate-to-english`,
    name: "Translate (To English)",
    configurationMode: "inherit",
    baseModelId: "default",
    overridePrompt: true,
    overrideTemperature: true,
    prompt: "Translate this text to English",
    model: "gpt-6.2-astra",
    temperature: "0.2",
    requestParams: DEFAULT_REQUEST_PARAMS,
    contentSource: "selectedText",
    isDisplayInput: true,
  },
  [`${DEFAULT_AI_COMMAND_ID_PREFIX}-reply-email`]: {
    id: `${DEFAULT_AI_COMMAND_ID_PREFIX}-reply-email`,
    name: "Reply Email",
    configurationMode: "inherit",
    baseModelId: "default",
    overridePrompt: true,
    overrideTemperature: true,
    prompt: `Draft a clear, polite, and concise email reply based on the provided email text.
- Match the language and appropriate professional tone of the original email
- Address all key points and questions raised in the email
- Keep it natural, easy to read, and ready to send
- Output only the reply text without extra commentary or explanations`,
    model: "gpt-6.2-astra",
    temperature: "0.3",
    requestParams: DEFAULT_REQUEST_PARAMS,
    contentSource: "clipboard",
    isDisplayInput: true,
  },
  [`${DEFAULT_AI_COMMAND_ID_PREFIX}-summarize-webpage`]: {
    id: `${DEFAULT_AI_COMMAND_ID_PREFIX}-summarize-webpage`,
    name: "Summarize Webpage",
    configurationMode: "inherit",
    baseModelId: "default",
    overridePrompt: true,
    overrideTemperature: true,
    prompt:
      "Read and summarize the main ideas and key points from this text. Summarize the information concisely and clearly.",
    model: "gpt-6.2-astra",
    temperature: "1",
    requestParams: DEFAULT_REQUEST_PARAMS,
    contentSource: "browserTab",
    isDisplayInput: false,
  },
};
