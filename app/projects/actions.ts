"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { isUuid } from "@/lib/ids";
import { isShareEmail, isShareMode, type ShareMode } from "@/lib/share";
import { createClient } from "@/lib/supabase/server";
import { assertProjectLimit } from "@/lib/billing/account";
import { BillingError } from "@/lib/billing/errors";
import { MAX_PROJECT_NAME_LENGTH } from "./constants";

const PROJECT_NAME_ADJECTIVES = [
  "Amber",
  "Blue",
  "Electric",
  "Fable",
  "Golden",
  "Lucent",
  "Moonlit",
  "Mossy",
  "Paper",
  "Quiet",
  "Secret",
  "Starry",
  "Twilight",
  "Velvet",
  "Wild",
];
const PROJECT_NAME_NOUNS = [
  "Archive",
  "Atelier",
  "Daydream",
  "Gallery",
  "Garden",
  "Keepsake",
  "Meadow",
  "Orchard",
  "Palette",
  "Postcard",
  "Reverie",
  "Solstice",
  "Sketchbook",
  "Stillwater",
  "Wildflower",
];

function getRandomProjectTitle() {
  const adjective =
    PROJECT_NAME_ADJECTIVES[randomInt(PROJECT_NAME_ADJECTIVES.length)];
  const noun = PROJECT_NAME_NOUNS[randomInt(PROJECT_NAME_NOUNS.length)];
  return `${adjective} ${noun}`;
}

export type CreateProjectState = {
  error: string | null;
  projectId?: string;
  projectTitle?: string;
};

export type ProjectNameResult = {
  title: string | null;
  error: string | null;
  canEdit?: boolean;
};

export type ProjectShareMode = ShareMode;

export type ProjectSharingSettingsResult =
  | { error: null; mode: ProjectShareMode; emails: string[] }
  | { error: string };

export type ProjectMenuAction =
  | "pin"
  | "unpin"
  | "duplicate"
  | "archive"
  | "unarchive"
  | "delete";

export type ProjectMenuActionResult = {
  error: string | null;
  isPinned?: boolean;
};

function isProjectId(value: unknown): value is string {
  return isUuid(value);
}

function isProjectShareMode(value: unknown): value is ProjectShareMode {
  return isShareMode(value);
}

function getProjectErrorMessage(code: string, message: string) {
  if (code === "42P01" || code === "PGRST205") {
    return "The projects table is missing. Run supabase/projects.sql in your Supabase SQL Editor.";
  }
  if (code === "42703" || code === "PGRST204") {
    return "A project column is missing. Run the updated supabase/projects.sql in your Supabase SQL Editor.";
  }
  if (code === "42501") {
    return "Project permissions are not configured. Re-run supabase/projects.sql in your Supabase SQL Editor.";
  }

  return message;
}

function getProjectSharingErrorMessage(code: string, message: string) {
  if (
    ["42P01", "PGRST205", "42703", "PGRST204", "42883", "PGRST202"].includes(
      code,
    )
  ) {
    return "Project sharing is not set up. Run supabase/migrations/20261212135400_project_sharing.sql in your Supabase SQL Editor.";
  }

  return message;
}

export async function createProject(
  _previousState: CreateProjectState,
  _formData: FormData,
): Promise<CreateProjectState> {
  void _previousState;
  void _formData;

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    return { error: `Could not verify your account: ${authError.message}` };
  }
  if (!user) {
    return { error: "Please sign in again before creating a project." };
  }

  try {
    await assertProjectLimit();
  } catch (error) {
    if (error instanceof BillingError) return { error: error.message };
    console.error("Could not check the project billing limit:", error);
    return { error: "Could not check your project limit." };
  }

  const projectTitle = getRandomProjectTitle();
  const { data: project, error } = await supabase
    .from("projects")
    .insert({
      user_id: user.id,
      title: projectTitle,
    })
    .select("id")
    .single();

  if (error) {
    console.error("Could not create project:", error);
    if (error.message.includes("project limit")) {
      return { error: error.message };
    }
    if (error.code === "42P01" || error.code === "PGRST205") {
      return {
        error:
          "The projects table is missing. Run supabase/projects.sql in your Supabase SQL Editor.",
      };
    }
    if (error.code === "42501") {
      return {
        error:
          "Project permissions are not configured. Re-run supabase/projects.sql in your Supabase SQL Editor.",
      };
    }

    return { error: `Could not create project: ${error.message}` };
  }

  revalidatePath("/projects");
  return { error: null, projectId: project.id, projectTitle };
}

export async function updateProjectLastViewed(projectId: string): Promise<{
  error: string | null;
}> {
  if (!isProjectId(projectId)) {
    return { error: "This project link is invalid." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    return { error: `Could not verify your account: ${authError.message}` };
  }
  if (!user) {
    return { error: "Please sign in again before opening this project." };
  }

  const { data: accessibleProject, error: accessError } = await supabase
    .from("projects")
    .select("user_id")
    .eq("id", projectId)
    .maybeSingle();

  if (accessError) {
    console.error("Could not verify project access:", accessError);
    return {
      error: `Could not verify project access: ${getProjectErrorMessage(accessError.code, accessError.message)}`,
    };
  }
  if (!accessibleProject) {
    return {
      error: "This project could not be found or you do not have access.",
    };
  }
  if (accessibleProject.user_id !== user.id) {
    return { error: null };
  }

  const { data: project, error } = await supabase
    .from("projects")
    .update({ last_viewed_at: new Date().toISOString() })
    .eq("id", projectId)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Could not update project last viewed time:", error);
    return {
      error: `Could not update last viewed time: ${getProjectErrorMessage(error.code, error.message)}`,
    };
  }

  if (!project) {
    return {
      error: "This project could not be found or you do not have access.",
    };
  }

  revalidatePath("/projects");
  return { error: null };
}

export async function getProjectSharingSettings(
  projectId: string,
): Promise<ProjectSharingSettingsResult> {
  if (!isProjectId(projectId)) {
    return { error: "This project link is invalid." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    return { error: `Could not verify your account: ${authError.message}` };
  }
  if (!user) {
    return { error: "Please sign in again before changing project sharing." };
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("share_mode")
    .eq("id", projectId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (projectError) {
    console.error("Could not load project sharing settings:", projectError);
    return {
      error: `Could not load sharing settings: ${getProjectSharingErrorMessage(projectError.code, projectError.message)}`,
    };
  }
  if (!project) {
    return {
      error:
        "This project could not be found or you do not have permission to share it.",
    };
  }
  if (!isProjectShareMode(project.share_mode)) {
    return { error: "This project has an unsupported sharing setting." };
  }

  const { data: shares, error: sharesError } = await supabase
    .from("project_shares")
    .select("email")
    .eq("project_id", projectId)
    .eq("owner_id", user.id)
    .order("email");

  if (sharesError) {
    console.error("Could not load project share emails:", sharesError);
    return {
      error: `Could not load sharing settings: ${getProjectSharingErrorMessage(sharesError.code, sharesError.message)}`,
    };
  }

  return {
    error: null,
    mode: project.share_mode,
    emails: (shares ?? []).map(({ email }) => email),
  };
}

export async function saveProjectSharingSettings(
  projectId: string,
  mode: ProjectShareMode,
  emails: string[],
): Promise<{ error: string | null }> {
  if (!isProjectId(projectId)) {
    return { error: "This project link is invalid." };
  }
  if (!isProjectShareMode(mode)) {
    return { error: "Choose a valid sharing option." };
  }
  if (
    !Array.isArray(emails) ||
    emails.some((email) => typeof email !== "string")
  ) {
    return { error: "The email list is invalid." };
  }

  const normalizedEmails = [
    ...new Set(emails.map((email) => email.trim().toLowerCase())),
  ];
  if (
    mode === "specific" &&
    (normalizedEmails.length === 0 ||
      normalizedEmails.length > 50 ||
      normalizedEmails.some((email) => !isShareEmail(email)))
  ) {
    return {
      error:
        normalizedEmails.length > 50
          ? "A project can be shared with at most 50 email addresses."
          : "Add at least one valid email address.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    return { error: `Could not verify your account: ${authError.message}` };
  }
  if (!user) {
    return { error: "Please sign in again before changing project sharing." };
  }

  const { error } = await supabase.rpc("set_project_sharing", {
    target_project_id: projectId,
    target_share_mode: mode,
    target_emails: mode === "specific" ? normalizedEmails : [],
  });

  if (error) {
    console.error("Could not save project sharing settings:", error);
    return {
      error: `Could not save sharing settings: ${getProjectSharingErrorMessage(error.code, error.message)}`,
    };
  }

  revalidatePath("/projects");
  return { error: null };
}

export async function getProjectTitle(
  projectId: string,
): Promise<ProjectNameResult> {
  if (!isProjectId(projectId)) {
    return { title: null, error: "This project link is invalid." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    return {
      title: null,
      error: `Could not verify your account: ${authError.message}`,
    };
  }
  if (!user) {
    return { title: null, error: "Please sign in again before opening this project." };
  }

  const { data: project, error } = await supabase
    .from("projects")
    .select("id, title, user_id")
    .eq("id", projectId)
    .maybeSingle();

  if (error) {
    console.error("Could not load project name:", error);
    return {
      title: null,
      error: `Could not load project name: ${getProjectErrorMessage(error.code, error.message)}`,
    };
  }
  if (!project) {
    return {
      title: null,
      error: "This project could not be found or you do not have access.",
    };
  }

  return {
    title: project.title,
    error: null,
    canEdit: project.user_id === user.id,
  };
}

export async function renameProject(
  projectId: string,
  title: string,
): Promise<ProjectNameResult> {
  if (!isProjectId(projectId)) {
    return { title: null, error: "This project link is invalid." };
  }
  if (typeof title !== "string") {
    return { title: null, error: "Enter a project name." };
  }

  const normalizedTitle = title.trim();
  if (!normalizedTitle) {
    return { title: null, error: "Project name cannot be empty." };
  }
  if (normalizedTitle.length > MAX_PROJECT_NAME_LENGTH) {
    return {
      title: null,
      error: `Project names must be ${MAX_PROJECT_NAME_LENGTH} characters or fewer.`,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    return { title: null, error: `Could not verify your account: ${authError.message}` };
  }
  if (!user) {
    return { title: null, error: "Please sign in again before renaming this project." };
  }

  const { data: project, error } = await supabase
    .from("projects")
    .update({ title: normalizedTitle })
    .eq("id", projectId)
    .eq("user_id", user.id)
    .select("title")
    .maybeSingle();

  if (error) {
    console.error("Could not rename project:", error);
    return {
      title: null,
      error: `Could not rename project: ${getProjectErrorMessage(error.code, error.message)}`,
    };
  }
  if (!project) {
    return {
      title: null,
      error: "This project could not be found or you do not have access.",
    };
  }

  revalidatePath("/projects");
  return { title: project.title, error: null, canEdit: true };
}

export async function performProjectMenuAction(
  projectId: string,
  action: ProjectMenuAction,
): Promise<ProjectMenuActionResult> {
  if (!isProjectId(projectId)) {
    return { error: "This project link is invalid." };
  }
  if (
    !["pin", "unpin", "duplicate", "archive", "unarchive", "delete"].includes(
      action,
    )
  ) {
    return { error: "That project action is not supported." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    return { error: `Could not verify your account: ${authError.message}` };
  }
  if (!user) {
    return { error: "Please sign in again before managing this project." };
  }

  if (action === "duplicate") {
    const { data: original, error: readError } = await supabase
      .from("projects")
      .select("title")
      .eq("id", projectId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (readError) {
      console.error("Could not load project to duplicate:", readError);
      return {
        error: `Could not duplicate project: ${getProjectErrorMessage(readError.code, readError.message)}`,
      };
    }
    if (!original) {
      return {
        error: "This project could not be found or you do not have access.",
      };
    }

    try {
      await assertProjectLimit();
    } catch (error) {
      if (error instanceof BillingError) return { error: error.message };
      console.error("Could not check the project billing limit:", error);
      return { error: "Could not check your project limit." };
    }

    const duplicateSuffix = " (copy)";
    const { error: insertError } = await supabase.from("projects").insert({
      user_id: user.id,
      title: `${original.title.slice(
        0,
        MAX_PROJECT_NAME_LENGTH - duplicateSuffix.length,
      )}${duplicateSuffix}`,
    });

    if (insertError) {
      console.error("Could not duplicate project:", insertError);
      if (insertError.message.includes("project limit")) {
        return { error: insertError.message };
      }
      return {
        error: `Could not duplicate project: ${getProjectErrorMessage(insertError.code, insertError.message)}`,
      };
    }

    revalidatePath("/projects");
    return { error: null };
  }

  if (action === "delete") {
    const { data: deleted, error } = await supabase
      .from("projects")
      .delete()
      .eq("id", projectId)
      .eq("user_id", user.id)
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("Could not delete project:", error);
      return {
        error: `Could not delete project: ${getProjectErrorMessage(error.code, error.message)}`,
      };
    }
    if (!deleted) {
      return {
        error: "This project could not be found or you do not have access.",
      };
    }

    revalidatePath("/projects");
    return { error: null };
  }

  const values =
    action === "pin"
      ? { is_pinned: true }
      : action === "unpin"
        ? { is_pinned: false }
        : action === "archive"
          ? { archived_at: new Date().toISOString() }
          : { archived_at: null };

  const { data: updated, error } = await supabase
    .from("projects")
    .update(values)
    .eq("id", projectId)
    .eq("user_id", user.id)
    .select("is_pinned")
    .maybeSingle();

  if (error) {
    console.error(`Could not ${action} project:`, error);
    return {
      error: `Could not ${action} project: ${getProjectErrorMessage(error.code, error.message)}`,
    };
  }
  if (!updated) {
    return {
      error: "This project could not be found or you do not have access.",
    };
  }

  revalidatePath("/projects");
  return { error: null, isPinned: updated.is_pinned };
}
