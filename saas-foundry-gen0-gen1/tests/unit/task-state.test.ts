import { describe, expect, it } from "vitest";
import { assertTaskTransition } from "../../packages/contracts/src/task-state.js";

describe("task state transitions", () => {
  it("permits the verified happy path", () => {
    expect(() => assertTaskTransition("queued", "authorizing")).not.toThrow();
    expect(() => assertTaskTransition("authorizing", "provisioning")).not.toThrow();
    expect(() => assertTaskTransition("running", "checking")).not.toThrow();
    expect(() => assertTaskTransition("checking", "publishing")).not.toThrow();
    expect(() => assertTaskTransition("publishing", "completed")).not.toThrow();
  });
  it("rejects skipping checks", () => {
    expect(() => assertTaskTransition("running", "publishing")).toThrow("INVALID_TRANSITION");
  });
  it("rejects transitions from terminal states", () => {
    expect(() => assertTaskTransition("completed", "running")).toThrow("INVALID_TRANSITION");
  });
});
