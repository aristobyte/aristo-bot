import "dotenv/config";
import express from "express";
import { getRuntimeConfig, loadScopesConfig } from "./config.js";
import { createGitHubApp, dispatchWorkflow } from "./github.js";
import type { DispatchRequest, ScopePolicy } from "./types.js";

function wildcardToRegex(pattern: string): RegExp {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
  const regexSource = `^${escaped.replace(/\*/g, ".*")}$`;
  return new RegExp(regexSource);
}

function isAllowed(value: string, patterns: string[]): boolean {
  return patterns.some((p) => wildcardToRegex(p).test(value));
}

function parseDispatchRequest(payload: unknown): DispatchRequest {
  const body = payload as Partial<DispatchRequest>;

  if (!body || typeof body !== "object") {
    throw new Error("Body must be a JSON object");
  }

  if (!body.scope || !body.repository || !body.workflow || !body.ref) {
    throw new Error("Missing required fields: scope, repository, workflow, ref");
  }

  if (body.inputs && typeof body.inputs !== "object") {
    throw new Error("inputs must be an object of string key/value pairs");
  }

  return {
    scope: String(body.scope),
    repository: String(body.repository),
    workflow: String(body.workflow),
    ref: String(body.ref),
    inputs: body.inputs as Record<string, string> | undefined
  };
}

function enforceScopePolicy(policy: ScopePolicy, request: DispatchRequest): void {
  if (!isAllowed(request.repository, policy.repositories)) {
    throw new Error(`Repository ${request.repository} is not allowed for this scope`);
  }

  if (!isAllowed(request.workflow, policy.workflows)) {
    throw new Error(`Workflow ${request.workflow} is not allowed for this scope`);
  }

  if (!isAllowed(request.ref, policy.refs)) {
    throw new Error(`Ref ${request.ref} is not allowed for this scope`);
  }
}

async function main() {
  const runtime = getRuntimeConfig();
  const scopesConfig = loadScopesConfig(runtime.scopesPath);

  const app = createGitHubApp({
    appId: runtime.appId,
    privateKey: runtime.privateKey,
    webhookSecret: runtime.webhookSecret
  });

  const server = express();
  server.use(express.json({ limit: "1mb" }));

  server.get("/healthz", (_req, res) => {
    res.json({ ok: true });
  });

  server.get("/scopes", (_req, res) => {
    const names = Object.keys(scopesConfig.scopes);
    res.json({ scopes: names, count: names.length });
  });

  server.post("/dispatch", async (req, res) => {
    try {
      const auth = req.header("authorization") || "";
      const expected = `Bearer ${runtime.apiToken}`;

      if (auth !== expected) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const dispatchRequest = parseDispatchRequest(req.body);
      const scopePolicy = scopesConfig.scopes[dispatchRequest.scope];

      if (!scopePolicy) {
        return res.status(400).json({ error: `Unknown scope: ${dispatchRequest.scope}` });
      }

      enforceScopePolicy(scopePolicy, dispatchRequest);

      const result = await dispatchWorkflow({
        app,
        repository: dispatchRequest.repository,
        workflow: dispatchRequest.workflow,
        ref: dispatchRequest.ref,
        inputs: dispatchRequest.inputs,
        dryRun: runtime.dryRun
      });

      return res.status(202).json({
        accepted: true,
        dryRun: runtime.dryRun,
        scope: dispatchRequest.scope,
        repository: dispatchRequest.repository,
        workflow: dispatchRequest.workflow,
        ref: dispatchRequest.ref,
        installationId: result.installationId
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      return res.status(400).json({ error: message });
    }
  });

  server.listen(runtime.port, () => {
    console.log(`aristo-bot listening on :${runtime.port}`);
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
