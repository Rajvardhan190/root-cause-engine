import { apiPost } from "../lib/api";
import type { Service, ServiceLink } from "../types/service";

/** What a customer fills in. Every part is optional: only fill in what you have. */
export interface ProjectInput {
  kind: "website" | "app";
  name: string;
  /** (website) the public address of the website. */
  frontendUrl?: string;
  /** The backend / API health address. */
  backendUrl?: string;
  /** The server as host:port, for example 45.12.9.3:22. */
  serverAddress?: string;
  dbHost?: string;
  dbPort?: string;
  /** Display label only, for example "PostgreSQL". */
  dbType?: string;
}

export interface ProjectResult {
  /** The services that were created, front part first. */
  services: Service[];
  /** The "depends on" connections that were created between them. */
  links: ServiceLink[];
  /** For an app project: the app's service id and its API key (shown once). */
  appServiceId: string | null;
  appKey: string | null;
}

/** One more part to add to a project that already exists. */
export interface ProjectPartInput {
  role: "frontend" | "backend" | "server" | "database";
  /** The web address (website, backend) or host:port (server). */
  address?: string;
  dbHost?: string;
  dbPort?: string;
  dbType?: string;
}

/** Add one more part to an existing project; it is checked and linked into the chain. */
export async function addProjectPart(project: string, input: ProjectPartInput): Promise<ProjectResult> {
  return apiPost<ProjectResult>(`/projects/${encodeURIComponent(project)}/parts`, input);
}

/**
 * Connect a whole website or app in one step. The server creates one service
 * per part, runs a first real check of each, and links them into the chain.
 */
export async function createProject(input: ProjectInput): Promise<ProjectResult> {
  return apiPost<ProjectResult>("/projects", input);
}
