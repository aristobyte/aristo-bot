import { App } from "@octokit/app";

type AppArgs = {
  appId: string;
  privateKey: string;
  webhookSecret: string;
};

export function createGitHubApp(args: AppArgs): App {
  return new App({
    appId: args.appId,
    privateKey: args.privateKey,
    webhooks: {
      secret: args.webhookSecret
    }
  });
}

export async function dispatchWorkflow(params: {
  app: App;
  repository: string;
  workflow: string;
  ref: string;
  inputs?: Record<string, string>;
  dryRun?: boolean;
}): Promise<{ installationId: number | null }> {
  const [owner, repo] = params.repository.split("/");
  if (!owner || !repo) {
    throw new Error(`Invalid repository format: ${params.repository}. Expected owner/repo`);
  }

  const installationResponse = await params.app.octokit.request(
    "GET /repos/{owner}/{repo}/installation",
    { owner, repo }
  );

  const installationId = installationResponse.data.id;

  if (params.dryRun) {
    return { installationId };
  }

  const octokit = await params.app.getInstallationOctokit(installationId);
  await octokit.request("POST /repos/{owner}/{repo}/actions/workflows/{workflow_id}/dispatches", {
    owner,
    repo,
    workflow_id: params.workflow,
    ref: params.ref,
    inputs: params.inputs
  });

  return { installationId };
}
