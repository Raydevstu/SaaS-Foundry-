import { describe, expect, it } from "vitest";
import { verifyGitHubWebhookSignature } from "../../apps/github/src/webhook-signature.js";

const secret = "It's a Secret to Everybody";
const payload = Buffer.from("Hello, World!", "utf8");
const signature = "sha256=757107ea0eb2509fc211221cce984b8a37570b6d7586c22c46f4379c8b043e17";

describe("verifyGitHubWebhookSignature", () => {
  it("accepts GitHub's documented test vector", () => {
    expect(verifyGitHubWebhookSignature(payload, signature, secret)).toBe(true);
  });
  it("rejects missing signatures", () => {
    expect(verifyGitHubWebhookSignature(payload, undefined, secret)).toBe(false);
  });
  it("rejects tampered payload", () => {
    expect(verifyGitHubWebhookSignature(Buffer.from("tampered"), signature, secret)).toBe(false);
  });
  it("rejects malformed signature header", () => {
    expect(verifyGitHubWebhookSignature(payload, "sha1=abc", secret)).toBe(false);
  });
});
