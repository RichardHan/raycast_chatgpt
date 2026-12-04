import { Action, ActionPanel, Form, getPreferenceValues, Icon, List, useNavigation } from "@raycast/api";
import { useEffect, useRef, useState } from "react";
import { v4 as uuidv4 } from "uuid";
import { PrimaryAction } from "./actions";
import { PreferencesActionSection } from "./actions/preferences";
import { useAutoSaveConversation } from "./hooks/useAutoSaveConversation";
import { useLunaFastChat } from "./hooks/useLunaFastChat";
import { useConversations } from "./hooks/useConversations";
import { useQuestion } from "./hooks/useQuestion";
import { useSavedChat } from "./hooks/useSavedChat";
import type { Conversation, Model } from "./type";
import { LUNA_INSTRUCTIONS, resolveTextSettings } from "./utils/luna-fast";
import { AuthRequiredView } from "./views/auth-required";
import { ChatView } from "./views/chat";

export default function Ask(props: { conversation?: Conversation; initialQuestion?: string }) {
  if (!getPreferenceValues<Preferences>().apiKey?.trim()) {
    return (
      <AuthRequiredView
        allowChatGPTSignIn={false}
        title="OpenAI API Key Required"
        description="Choose Use API Key, save your OpenAI project key, then reopen Ask Question: Luna Fast."
      />
    );
  }
  return <AskContent conversation={props.conversation} initialQuestion={props.initialQuestion} />;
}

function AskContent(props: { conversation?: Conversation; initialQuestion?: string }) {
  const conversations = useConversations();
  const savedChats = useSavedChat();
  const isAutoSaveConversation = useAutoSaveConversation();
  const [preferences] = useState(() => getPreferenceValues<Preferences>());
  const [settings] = useState(() => resolveTextSettings(preferences));
  const [textModel] = useState<Model>(() => ({
    id: "luna-fast",
    updated_at: "",
    created_at: "",
    name: settings.model,
    option: settings.model,
    prompt: LUNA_INSTRUCTIONS,
    temperature: "",
    enableReasoningEffortChange: false,
    reasoningEffort: settings.effort ?? "none",
    pinned: false,
  }));
  const chats = useLunaFastChat(props.conversation?.chats ?? [], preferences, settings);
  const question = useQuestion({ initialQuestion: "", disableAutoLoad: !!props.conversation });
  const { isAutoFullInput, isAutoLoadText } = preferences;
  const { push } = useNavigation();
  const [conversation, setConversation] = useState<Conversation>(() => ({
    ...(props.conversation ?? {
      id: uuidv4(),
      chats: [],
      pinned: false,
      updated_at: "",
      created_at: new Date().toISOString(),
    }),
    model: textModel,
    codexThreadId: null,
  }));

  const submitQuestion = (value: string) => {
    if (!value.trim() || chats.isLoading) return Promise.resolve();
    void question.update("");
    return chats.ask(value, [], textModel);
  };

  const askedInitialQuestion = useRef(false);
  useEffect(() => {
    if (!props.initialQuestion || askedInitialQuestion.current) return;
    askedInitialQuestion.current = true;
    void submitQuestion(props.initialQuestion);
  }, [props.initialQuestion]);

  const openedInitialInput = useRef(false);
  const fullInput = () => push(<LunaQuestionForm initialQuestion={question.data} onSubmit={submitQuestion} />);
  useEffect(() => {
    if (question.isLoading || openedInitialInput.current) return;
    openedInitialInput.current = true;
    if (props.initialQuestion || !isAutoFullInput || (isAutoLoadText && !question.data)) return;
    if (chats.data.length === 0 || question.data) fullInput();
  }, [question.isLoading, question.data]);

  // Wait for hydration and a new answer before changing a saved conversation's model or timestamp.
  useEffect(() => {
    if (conversations.isLoading || chats.isLoading) return;
    const turns = chats.data.filter((turn) => turn.answer);
    if (turns.length === 0 || turns.at(-1)?.id === props.conversation?.chats.at(-1)?.id) return;
    const next: Conversation = {
      ...conversation,
      model: textModel,
      chats: turns,
      updated_at: new Date().toISOString(),
    };
    if (conversations.data.some((entry) => entry.id === conversation.id)) void conversations.update(next);
    else if (isAutoSaveConversation) void conversations.add(next);
  }, [chats.data, chats.isLoading, conversation.id, conversations.isLoading, isAutoSaveConversation]);

  const composer = (
    <>
      {!chats.isLoading && (
        <Action
          title="Full Text Input"
          icon={Icon.Text}
          shortcut={{ modifiers: ["cmd"], key: "t" }}
          onAction={fullInput}
        />
      )}
    </>
  );

  return (
    <List
      searchText={question.data}
      isShowingDetail={chats.data.length > 0}
      filtering={false}
      isLoading={question.isLoading || chats.isLoading}
      onSearchTextChange={question.update}
      throttle={false}
      navigationTitle="Ask"
      actions={
        <ActionPanel>
          {question.data.trim() && !chats.isLoading && (
            <PrimaryAction title="Get Answer" onAction={() => submitQuestion(question.data)} />
          )}
          {composer}
          {chats.isLoading && <Action title="Stop Response" icon={Icon.XMarkCircle} onAction={chats.abort} />}
          <PreferencesActionSection />
        </ActionPanel>
      }
      selectedItemId={chats.selectedChatId || undefined}
      searchBarPlaceholder={chats.data.length > 0 ? "Ask another question..." : `Ask ${textModel.name} a question...`}
    >
      {chats.errorMsg && (
        <List.Section title="OpenAI Request Failed">
          <List.Item
            actions={
              <ActionPanel>
                {question.data.trim() && (
                  <PrimaryAction title="Get Answer" onAction={() => submitQuestion(question.data)} />
                )}
                {composer}
                <PreferencesActionSection />
              </ActionPanel>
            }
            title={chats.errorMsg}
            icon={Icon.ExclamationMark}
            detail={<List.Item.Detail markdown={chats.errorMsg} />}
          />
        </List.Section>
      )}
      {(chats.data.length > 0 || !chats.errorMsg) && (
        <ChatView
          data={chats.data}
          question={question.data}
          isAutoSaveConversation={isAutoSaveConversation}
          setConversation={setConversation}
          use={{ chats: { ...chats, ask: submitQuestion }, conversations, savedChats }}
          conversation={{ ...conversation, chats: chats.data, model: textModel }}
          models={[textModel]}
          selectedModel={textModel.id}
          onModelChange={() => {}}
          fixedInputAction={composer}
        />
      )}
    </List>
  );
}

function LunaQuestionForm({
  initialQuestion,
  onSubmit,
}: {
  initialQuestion: string;
  onSubmit: (text: string) => void;
}) {
  const { pop } = useNavigation();
  return (
    <Form
      navigationTitle="Full Text Input"
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title="Ask OpenAI"
            onSubmit={(values: { question: string }) => {
              if (!values.question?.trim()) return;
              onSubmit(values.question);
              pop();
            }}
          />
        </ActionPanel>
      }
    >
      <Form.TextArea id="question" title="Question" defaultValue={initialQuestion} />
    </Form>
  );
}
