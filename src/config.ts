import fs from "node:fs";
import path from "node:path";
import yaml from "js-yaml";
import type { ScopesConfig } from "./types.js";

const DEFAULT_SCOPES_PATH = "./config/scopes.yml";

function boolFromEnv(value: string | undefined, fallback: boolean): boolean {
  if (!value) return fallback;
  return value.toLowerCase() === "true";
}

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required env var: ${name}`);
  }
  return value;
}

export function getRuntimeConfig() {
  const scopesPath = process.env.SCOPES_CONFIG_PATH || DEFAULT_SCOPES_PATH;

  return {
    appId: requiredEnv("GITHUB_APP_ID"),
    privateKey: requiredEnv("GITHUB_APP_PRIVATE_KEY").replace(/\\n/g, "\n"),
    webhookSecret: requiredEnv("GITHUB_WEBHOOK_SECRET"),
    apiToken: requiredEnv("BOT_API_TOKEN"),
    port: Number(process.env.PORT || "3000"),
    dryRun: boolFromEnv(process.env.DRY_RUN, false),
    scopesPath: path.resolve(scopesPath)
  };
}

export function loadScopesConfig(scopesPath: string): ScopesConfig {
  if (!fs.existsSync(scopesPath)) {
    throw new Error(
      `Scopes file not found at ${scopesPath}. Create it from config/scopes.example.yml`
    );
  }

  const raw = fs.readFileSync(scopesPath, "utf8");
  const parsed = yaml.load(raw) as ScopesConfig;

  if (!parsed || typeof parsed !== "object" || !parsed.scopes) {
    throw new Error(`Invalid scopes config in ${scopesPath}: missing "scopes" root key`);
  }

  return parsed;
}
