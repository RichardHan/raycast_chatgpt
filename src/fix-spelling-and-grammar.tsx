import { LaunchProps } from "@raycast/api";
import EntryPoint from "./search-ai-command";

export default function Command(props: LaunchProps) {
  return <EntryPoint {...props} launchContext={{ commandId: "default-fix-spelling-and-grammar" }} />;
}
