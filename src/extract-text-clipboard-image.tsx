import { VisionView } from "./views/vision";

const EXTRACT_TEXT_PROMPT =
  "Extract all text from this image verbatim. Preserve the original language, line breaks, and formatting as closely as possible. Output only the extracted text without any extra commentary or explanation.";

export default function Command() {
  return <VisionView user_prompt={EXTRACT_TEXT_PROMPT} toast_title={"extracting text..."} load={"clipboard"} />;
}
