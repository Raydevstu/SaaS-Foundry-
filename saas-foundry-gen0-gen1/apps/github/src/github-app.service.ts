import { createAppAuth } from "@octokit/auth-app";
import { Octokit } from "@octokit/core";

export interface GitHubAppConfig {
  appId: string;
  privateKey: string;
}

export class GitHubAppService {
  constructor(private readonly config: GitHubAppConfig) {}

  async installationClient(input: {
    installationId: number;
    repositoryId: number;
  }): Promise<Octokit> {
    const auth = createAppAuth({
      appId: this.config.appId,
      privateKey: this.config.privateKey,
    });
    const installationAuth = await auth({
      type: "installation",
      installationId: input.installationId,
      repositoryIds: [input.repositoryId],
      permissions: { contents: "write", pull_requests: "write", metadata: "read" },
    });
    return new Octokit({ auth: installationAuth.token });
  }

  async createDraftPullRequest(input: {
    installationId: number;
    repositoryId: number;
    owner: string;
    repo: string;
    head: string;
    base: string;
    title: string;
    body: string;
  }) {
    const octokit = await this.installationClient(input);
    const existing = await octokit.request("GET /repos/{owner}/{repo}/pulls", {
      owner: input.owner,
      repo: input.repo,
      state: "open",
      head: `${input.owner}:${input.head}`,
      base: input.base,
    });
    const match = existing.data.find((pr: { head: { ref: string }; base: { ref: string } }) =>
      pr.head.ref === input.head && pr.base.ref === input.base,
    );
    if (match) return { number: match.number, htmlUrl: match.html_url, reused: true };

    const created = await octokit.request("POST /repos/{owner}/{repo}/pulls", {
      owner: input.owner,
      repo: input.repo,
      head: input.head,
      base: input.base,
      title: input.title,
      body: input.body,
      draft: true,
    });
    return { number: created.data.number, htmlUrl: created.data.html_url, reused: false };
  }
}
