import { Form } from "@raycast/api";

export function ModelField(props: Form.TextField.Props) {
  return <Form.TextField {...props} title="Model ID" placeholder={props.placeholder ?? "Enter any model ID"} />;
}
