# ChatGPT Luna Fast checks

From the project root, run `npm ci`, `npm run build`, `npm run typecheck`, `npm run lint`, and `npm test`.

`luna-fast.test.cjs` runs through the real OpenAI SDK with an injected fetch. It asserts the HTTP endpoint, method, body and auth shape without transmitting an API request. It verifies first and follow-up turns in both response modes; the SSE fixture withholds completion until the first text reaches the callback. Rejections and a reported Standard tier are errors, not fallbacks. The HTTP fixture uses only a dummy value.

The inherited catalog, storage, local-image and proxy tests exercise the retained auxiliary features. Tests in `raycast.test.cjs` require the installed Raycast desktop JavaScript runtime; they skip when it is absent. The native harness intercepts outgoing OpenAI requests with a loopback fixture and does not inspect the actual Raycast window. See the README for the final Mac GUI smoke test.
