import { getPreferenceValues } from "@raycast/api";
import { useMemo } from "react";
import type { Command, CommandHook, Model } from "../type";
import { DEFAULT_COMMANDS, DEFAULT_MODEL, DEFAULT_REQUEST_PARAMS } from "../utils/model-defaults";
import { isModelId } from "../utils/model-support";
import { modelCatalog, saveConfiguration, useModelCatalog } from "./useModelCatalog";
export {
  COMMAND_MODEL_PREFIX,
  DEFAULT_AI_COMMAND_ID_PREFIX,
  FIX_SPELLING_AND_GRAMMAR_COMMAND_ID,
  IMPROVE_WRITING_COMMAND_ID,
  DEFAULT_COMMANDS,
} from "../utils/model-defaults";

const actions = {
  add: (command: Command) => saveConfiguration(() => modelCatalog.saveCommand(command), "AI command saved"),
  update: (command: Command) => saveConfiguration(() => modelCatalog.saveCommand(command), "AI command updated"),
  remove: (command: Command) => saveConfiguration(() => modelCatalog.removeCommand(command), "AI command removed"),
  clear: () => saveConfiguration(() => modelCatalog.setCommands(DEFAULT_COMMANDS), "AI commands reset"),
  setCommand: modelCatalog.setCommands,
  isDefault: (id: string) => id in DEFAULT_COMMANDS,
  resolveModel: (command: Command): Model => {
    const resolved = modelCatalog.resolveModel(command);
    const prefs = getPreferenceValues<Preferences>();
    const globalModel = prefs.askModel?.trim();
    const globalParams = prefs.askRequestParams?.trim();
    const useGlobalModel =
      Boolean(globalModel && isModelId(globalModel)) &&
      command.id in DEFAULT_COMMANDS &&
      resolved.option === DEFAULT_MODEL.option;
    const useGlobalParams =
      Boolean(globalParams) &&
      command.id in DEFAULT_COMMANDS &&
      (!resolved.requestParams?.trim() || resolved.requestParams.trim() === DEFAULT_REQUEST_PARAMS);
    if (!useGlobalModel && !useGlobalParams) return resolved;
    return {
      ...resolved,
      ...(useGlobalModel ? { option: globalModel! } : {}),
      ...(useGlobalParams ? { requestParams: globalParams! } : {}),
    };
  },
};

export function useCommand(): CommandHook {
  const { catalog, isLoading } = useModelCatalog();
  return useMemo(() => ({ data: catalog.commands, isLoading, ...actions }), [catalog, isLoading]);
}
