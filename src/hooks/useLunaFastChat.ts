import { clearSearchBar, getPreferenceValues, showToast, Toast } from "@raycast/api";
import { useRef, useState } from "react";
import say from "say";
import { v4 as uuidv4 } from "uuid";
import type { Chat, ChatHook } from "../type";
import { createLunaFastClient, requestLunaFast } from "../utils/luna-fast";
import { useAutoTTS } from "./useAutoTTS";
import { appendHistory } from "./useHistory";

export function useLunaFastChat(initial: Chat[]): ChatHook {
  const [data, setData] = useState(initial);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [isLoading, setLoading] = useState(false);
  const [isAborted, setIsAborted] = useState(false);
  const [streamData, setStreamData] = useState<Chat>();
  const active = useRef<AbortController | null>(null);
  const isAutoTTS = useAutoTTS();
  const [preferences] = useState(() => getPreferenceValues<Preferences>());
  const [client] = useState(() => createLunaFastClient(preferences.apiKey ?? ""));

  const ask = async (question: string) => {
    if (!question.trim() || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    const turn: Chat = { id: uuidv4(), question, files: [], answer: "", created_at: new Date().toISOString() };
    let toast: Toast | undefined;
    try {
      void clearSearchBar();
      setErrorMsg(null);
      setIsAborted(false);
      setLoading(true);
      setData((previous) => [...previous, turn]);
      setSelectedChatId(turn.id);

      toast = await showToast({ title: "Getting Your Answer...", style: Toast.Style.Animated });
      let partial = "";
      let renderedAt = 0;
      const answer = await requestLunaFast(client, data, question, {
        stream: preferences.useStream ?? true,
        signal,
        onDelta(delta) {
          partial += delta;
          const now = Date.now();
          // The first delta is rendered immediately; throttle only subsequent updates.
          if (renderedAt === 0 || now - renderedAt >= 50) {
            renderedAt = now;
            setStreamData({ ...turn, answer: partial });
          }
        },
      });
      if (signal.aborted) throw new Error("Request canceled");
      if (!answer) throw new Error("OpenAI returned no text for this Fast request.");
      const completed = { ...turn, answer };
      setData((previous) => previous.map((entry) => (entry.id === turn.id ? completed : entry)));
      toast.title = "Got Your Answer";
      toast.style = Toast.Style.Success;

      if (!preferences.isHistoryPaused) {
        try {
          await appendHistory(completed);
        } catch {
          toast.message = "The answer arrived, but local history could not be saved.";
        }
      }
      if (isAutoTTS) {
        say.stop();
        say.speak(answer);
      }
    } catch (error) {
      setData((previous) => previous.filter((entry) => entry.id !== turn.id));
      const message = signal.aborted
        ? "Request canceled."
        : error instanceof Error
          ? error.message
          : "OpenAI Fast request failed. No fallback was attempted.";
      if (signal.aborted) setIsAborted(true);
      else setErrorMsg(message);
      if (toast) {
        toast.title = signal.aborted ? "Request Canceled" : "OpenAI Fast Request Failed";
        toast.message = signal.aborted ? undefined : message;
        toast.style = Toast.Style.Failure;
      }
    } finally {
      active.current = null;
      setStreamData(undefined);
      setLoading(false);
    }
  };

  return {
    data,
    setData,
    errorMsg,
    isLoading,
    setLoading,
    isAborted,
    selectedChatId,
    setSelectedChatId,
    streamData,
    ask,
    abort: () => active.current?.abort(),
    clear: async () => {
      setData([]);
      setStreamData(undefined);
      setErrorMsg(null);
      setSelectedChatId(null);
    },
  };
}
