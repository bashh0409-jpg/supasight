import { UUID_PATTERN as PROJECT_ID_PATTERN } from "@/lib/ids";

function encodeProjectId(projectId: string) {
  if (!PROJECT_ID_PATTERN.test(projectId)) {
    throw new Error("Cannot create a project URL from an invalid project ID.");
  }

  return BigInt(`0x${projectId.replaceAll("-", "")}`).toString(36);
}

function decodeProjectId(encodedId: string) {
  if (!/^[0-9a-z]{1,25}$/.test(encodedId)) return null;

  let value = BigInt(0);
  for (const character of encodedId) {
    const digit = Number.parseInt(character, 36);
    value = value * BigInt(36) + BigInt(digit);
  }
  if (value.toString(16).length > 32) return null;

  const hex = value.toString(16).padStart(32, "0");
  const projectId = [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");

  return PROJECT_ID_PATTERN.test(projectId) ? projectId : null;
}

export function createProjectUrl(title: string, projectId: string) {
  const slug =
    title
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "project";

  return `/flow/${slug}-${encodeProjectId(projectId)}`;
}

export function getProjectRefFromPathname(pathname: string | null) {
  if (pathname === null) return null;

  const match = /^\/flow\/([^/]+)\/?$/.exec(pathname);
  return match?.[1] ?? null;
}

export function resolveProjectUrlId(
  projectId: string | null,
  projectRef: string | null,
) {
  if (projectId !== null) return projectId;
  if (projectRef === null) return null;

  const separator = projectRef.lastIndexOf("-");
  const decodedId =
    separator > 0 ? decodeProjectId(projectRef.slice(separator + 1)) : null;

  return decodedId ?? "invalid-project-reference";
}
