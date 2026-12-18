import { test, expect } from "@playwright/test";

// Requires a disposable test deployment, a test GitHub App installation,
// and a mocked or dedicated test repository. Never point this test at production.
test("user submits a task and sees the draft pull request", async ({ page }) => {
  await page.goto(process.env.SF_BASE_URL ?? "http://127.0.0.1:3000");
  await page.getByRole("link", { name: /projects/i }).click();
  await page.getByRole("link", { name: /test project/i }).click();
  await page.getByRole("button", { name: /new task/i }).click();
  await page.getByLabel(/task title/i).fill("Add a profile settings page");
  await page.getByLabel(/instructions/i).fill("Implement a profile settings page using the existing design system. Add tests and preserve existing routes.");
  await page.getByLabel(/acceptance criteria/i).fill("The page loads; form validation works; tests pass.");
  await page.getByRole("button", { name: /start task/i }).click();
  await expect(page.getByTestId("task-status")).toHaveText(/queued|provisioning|running|checking|publishing|completed/i, { timeout: 30_000 });
  await expect(page.getByTestId("task-pr-link")).toHaveAttribute("href", /github\.com\/.+\/pull\//, { timeout: 15 * 60_000 });
  await expect(page.getByTestId("task-evidence-status")).toHaveText(/complete|available/i);
});
