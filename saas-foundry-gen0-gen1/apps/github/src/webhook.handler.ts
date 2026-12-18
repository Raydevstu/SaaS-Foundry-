import { createHash } from "node:crypto";
import { verifyGitHubWebhookSignature } from "./webhook-signature.js";

export interface WebhookInbox {
  /** Insert once using UNIQUE(provider, deliveryId); return true only for first delivery. */
  insertIfNew(input: {
    provider: "github";
    deliveryId: string;
    eventName: string;
    installationId?: number;
    repositoryId?: number;
    payloadSha256: string;
    minimalPayload: Record<string, unknown>;
  }): Promise<boolean>;
}

export async function acceptGitHubWebhook(input: {
  rawBody: Buffer;
  signature: string | undefined;
  deliveryId: string | undefined;
  eventName: string | undefined;
  secret: string;
  inbox: WebhookInbox;
}): Promise<{ statusCode: 202 | 401 | 400; duplicate?: boolean }> {
  if (!verifyGitHubWebhookSignature(input.rawBody, input.signature, input.secret)) {
    return { statusCode: 401 };
  }
  if (!input.deliveryId || !input.eventName) return { statusCode: 400 };

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(input.rawBody.toString("utf8")) as Record<string, unknown>;
  } catch {
    return { statusCode: 400 };
  }

  const installation = payload.installation as { id?: number } | undefined;
  const repository = payload.repository as { id?: number } | undefined;
  const payloadSha256 = createHash("sha256").update(input.rawBody).digest("hex");
  const minimalPayload = {
    action: typeof payload.action === "string" ? payload.action : undefined,
    installationId: installation?.id,
    repositoryId: repository?.id,
    senderId: (payload.sender as { id?: number } | undefined)?.id,
  };
  const inserted = await input.inbox.insertIfNew({
    provider: "github",
    deliveryId: input.deliveryId,
    eventName: input.eventName,
    installationId: installation?.id,
    repositoryId: repository?.id,
    payloadSha256,
    minimalPayload,
  });
  // A separate dispatcher consumes the persisted inbox row. Do not perform slow API calls here.
  return { statusCode: 202, duplicate: !inserted };
}
