export type ScopePolicy = {
  repositories: string[];
  workflows: string[];
  refs: string[];
};

export type ScopesConfig = {
  scopes: Record<string, ScopePolicy>;
};

export type DispatchRequest = {
  scope: string;
  repository: string;
  workflow: string;
  ref: string;
  inputs?: Record<string, string>;
};
