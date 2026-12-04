const assert = require("node:assert/strict");
const { test } = require("node:test");
const { createLunaFastClient, requestLunaFast, resolveTextSettings } = require("../src/utils/luna-fast.ts");

const fixtureKey = "test-key-not-a-credential";
const first = "What is the word for today?";
const second = "What did you say the word was?";
const answer = "Jade";
const complete = (tier, text = answer) => ({
  id: "resp_fixture",
  object: "response",
  status: "completed",
  service_tier: tier,
  output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text, annotations: [] }] }],
});

function sse(events) {
  return new Response(events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(""), {
    headers: { "content-type": "text/event-stream" },
  });
}

function fakeSdk(respond) {
  const requests = [];
  const client = createLunaFastClient(fixtureKey, async (input, init) => {
    const request = new Request(input, init);
    const body = await request.json();
    requests.push({ url: request.url, method: request.method, authorization: request.headers.get("authorization"), body });
    return respond(body);
  });
  return { client, requests };
}

for (const stream of [true, false]) {
  for (const followUp of [false, true]) {
    test(`actual SDK request: ${stream ? "SSE" : "JSON"}, ${followUp ? "follow-up" : "first turn"}`, async () => {
      const { client, requests } = fakeSdk(() =>
        stream
          ? sse([
              { type: "response.output_text.delta", delta: "Ja" },
              { type: "response.output_text.delta", delta: "de" },
              { type: "response.completed", response: complete("fast") },
            ])
          : Response.json(complete("priority")),
      );
      const deltas = [];
      const history = followUp ? [{ question: first, answer }, { question: "aborted", answer: "" }] : [];
      const question = followUp ? second : first;
      assert.equal(await requestLunaFast(client, history, question, { stream, onDelta: (d) => deltas.push(d) }), answer);
      assert.deepEqual(deltas, stream ? ["Ja", "de"] : []);
      assert.equal(requests.length, 1);
      assert.deepEqual(requests[0], {
        url: "https://api.openai.com/v1/responses",
        method: "POST",
        authorization: `Bearer ${fixtureKey}`,
        body: {
          model: "gpt-6-luna",
          service_tier: "priority",
          reasoning: { effort: "low" },
          instructions: "You are a helpful assistant.",
          input: [
            ...(followUp ? [{ role: "user", content: first }, { role: "assistant", content: answer }] : []),
            { role: "user", content: question },
          ],
          store: false,
          stream,
        },
      });
    });
  }
}

test("each first text delta reaches the caller without waiting for response.completed", async () => {
  const encoder = new TextEncoder();
  let send;
  const response = new Response(new ReadableStream({ start(c) { send = c; } }), {
    headers: { "content-type": "text/event-stream" },
  });
  const { client } = fakeSdk(() => response);
  let didComplete = false;
  let gotFirst;
  const firstDelta = new Promise((resolve) => { gotFirst = resolve; });
  const pending = requestLunaFast(client, [], first, { stream: true, onDelta: gotFirst }).then((result) => {
    didComplete = true;
    return result;
  });
  send.enqueue(encoder.encode('data: {"type":"response.output_text.delta","delta":"Ja"}\n\n'));
  assert.equal(await firstDelta, "Ja");
  assert.equal(didComplete, false);
  send.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "response.completed", response: complete("fast", "Ja") })}\n\n`));
  send.close();
  assert.equal(await pending, "Ja");
});

test("Fast rejection sends exactly one request and shows a safe actionable error", async () => {
  for (const status of [400, 403, 404]) {
    const { client, requests } = fakeSdk(() => Response.json({
      error: { message: `priority not allowed (fixture ${fixtureKey})`, type: "invalid_request_error" },
    }, { status }));
    await assert.rejects(requestLunaFast(client, [], first, { stream: status === 403 }), (e) => {
      assert.match(e.message, new RegExp(`Fast request.*${status}.*No fallback`));
      return !e.message.includes(fixtureKey);
    });
    assert.equal(requests.length, 1);
  }
});

test("a returned non-Fast tier is an explicit error rather than silent success", async () => {
  for (const stream of [true, false]) {
    const { client, requests } = fakeSdk(() =>
      stream
        ? sse([{ type: "response.completed", response: complete("default") }])
        : Response.json(complete("default")),
    );
    await assert.rejects(requestLunaFast(client, [], first, { stream }), /non-Fast service tier/);
    assert.equal(requests.length, 1);
  }
});

test("stream closing after a partial answer is not success", async () => {
  const { client } = fakeSdk(() => sse([{ type: "response.output_text.delta", delta: "partial" }]));
  await assert.rejects(requestLunaFast(client, [], first, { stream: true }), /before completing/);
});

test("extension preferences and default request settings agree", () => {
  const manifest = new Map(require("../package.json").preferences.map((preference) => [preference.name, preference]));
  assert.equal(manifest.get("apiKey").type, "password");
  assert.equal(manifest.get("useStream").default, true);
  assert.deepEqual(resolveTextSettings(), {
    model: manifest.get("askModel").placeholder,
    serviceTier: manifest.get("askServiceTier").default,
    effort: manifest.get("askReasoningEffort").default,
  });
  assert.deepEqual(resolveTextSettings({ askModel: "   " }), resolveTextSettings());
});

for (const stream of [true, false]) {
  for (const followUp of [true, false]) {
    test(`configured SDK request: ${stream ? "SSE" : "JSON"}, ${followUp ? "follow-up" : "first turn"}`, async () => {
      const settings = resolveTextSettings({
        askModel: "  gpt-6-luna-test-snapshot  ",
        askServiceTier: "default",
        askReasoningEffort: "medium",
      });
      const { client, requests } = fakeSdk(() =>
        stream
          ? sse([
              { type: "response.output_text.delta", delta: answer },
              { type: "response.completed", response: complete("default") },
            ])
          : Response.json(complete("default")),
      );
      const history = followUp ? [{ question: first, answer }] : [];
      assert.equal(await requestLunaFast(client, history, followUp ? second : first, { stream, settings }), answer);
      assert.equal(requests.length, 1);
      const { model, service_tier, reasoning, input } = requests[0].body;
      assert.deepEqual({ model, service_tier, reasoning }, {
        model: "gpt-6-luna-test-snapshot",
        service_tier: "default",
        reasoning: { effort: "medium" },
      });
      assert.deepEqual(input, followUp
        ? [{ role: "user", content: first }, { role: "assistant", content: answer }, { role: "user", content: second }]
        : [{ role: "user", content: first }]);
    });
  }
}

test("model default omits reasoning and Auto accepts the upstream-selected tier", async () => {
  const settings = resolveTextSettings({ askServiceTier: "auto", askReasoningEffort: "model-default" });
  const { client, requests } = fakeSdk(() => Response.json(complete("default")));
  assert.equal(await requestLunaFast(client, [], first, { stream: false, settings }), answer);
  assert.equal(requests[0].body.service_tier, "auto");
  assert.equal(Object.hasOwn(requests[0].body, "reasoning"), false);
});
