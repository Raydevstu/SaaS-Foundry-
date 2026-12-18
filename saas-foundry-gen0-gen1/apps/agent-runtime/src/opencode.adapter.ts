import { OpenCode } from "@opencode/client";

export interface OpenCodeRunInput {
  baseUrl: string;
  runtimeToken: string;
  workspaceDirectory: string;
  taskPrompt: string;
  runId: string;
  signal?: AbortSignal;
  onEvent: (event: { type: string; raw: unknown }) => Promise<void>;
}

export interface OpenCodeRunResult {
  sessionId: string;
  status: "completed";
  responseText: string;
}

/**
 * Network adapter for an OpenCode server running inside an isolated workspace.
 * The base URL must be reachable only over a private authenticated channel.
 * Do not pass GitHub or production credentials to this process.
 */
export class OpenCodeRuntimeAdapter {
  async run(input: OpenCodeRunInput): Promise<OpenCodeRunResult> {
    const client = OpenCode.make({
      baseUrl: input.baseUrl,
      headers: { authorization: `Bearer ${input.runtimeToken}` },
    });

    if (input.signal?.aborted) throw new Error("RUN_CANCELLED");

    const session = await client.session.create({
      location: { directory: input.workspaceDirectory },
    });

    const eventAbort = new AbortController();
    const abortFromCaller = () => eventAbort.abort(input.signal?.reason);
    input.signal?.addEventListener("abort", abortFromCaller, { once: true });

    const eventConsumer = (async () => {
      try {
        // OpenCode event streams are live subscriptions; SaaS Foundry persists
        // each observed event and separately reconciles after reconnects.
        for await (const event of client.event.subscribe({}, { signal: eventAbort.signal })) {
          if (input.signal?.aborted) break;
          await input.onEvent({ type: event.type, raw: redactUnknownEvent(event) });
        }
      } catch (error) {
        if (!eventAbort.signal.aborted) {
          await input.onEvent({ type: "runtime.event_stream_error", raw: { message: safeError(error) } });
        }
      }
    })();

    try {
      const response = await client.session.prompt({
        sessionID: session.id,
        text: input.taskPrompt,
      });
      const responseText = extractResponseText(response);
      return { sessionId: session.id, status: "completed", responseText };
    } finally {
      eventAbort.abort();
      input.signal?.removeEventListener("abort", abortFromCaller);
      await eventConsumer.catch(() => undefined);
    }
  }
}

function extractResponseText(value: unknown): string {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && "text" in value && typeof (value as { text: unknown }).text === "string") {
    return (value as { text: string }).text;
  }
  return "OpenCode prompt completed; inspect persisted session messages and workspace diff for authoritative output.";
}

function redactUnknownEvent(value: unknown): unknown {
  // Replace this minimal redactor with schema-aware redaction before production.
  const json = JSON.stringify(value);
  const redacted = json
    .replace(/(authorization|token|api[_-]?key|secret|password)("?\s*[:=]\s*"?)[^",}\s]+/gi, "$1$2[REDACTED]")
    .slice(0, 20_000);
  try { return JSON.parse(redacted) as unknown; } catch { return { redacted: true }; }
}

function safeError(error: unknown): string {
  return (error instanceof Error ? error.message : "Unknown runtime event error").slice(0, 500);
}
