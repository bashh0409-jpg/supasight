"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const ANNOUNCEMENT_TITLE_MAX_LENGTH = 120;
const ANNOUNCEMENT_MESSAGE_MAX_LENGTH = 2000;

export type FeatureAnnouncement = {
  id: string;
  title: string;
  message: string;
  created_at: string;
};

function isAnnouncementId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  );
}

function getAnnouncementErrorMessage(
  error: { code: string } | null,
  fallback: string,
) {
  if (error && ["42P01", "PGRST202", "PGRST205"].includes(error.code)) {
    return "Feature announcements are not configured. Apply the Supabase feature announcements migration.";
  }
  return fallback;
}

export async function getFeatureAnnouncements(): Promise<{
  announcements: FeatureAnnouncement[];
  error: string | null;
}> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    return {
      announcements: [],
      error: `Could not verify your account: ${authError.message}`,
    };
  }
  if (!user) {
    return {
      announcements: [],
      error: "Please sign in again to view announcements.",
    };
  }

  const [announcementResult, dismissalResult] =
    await Promise.all([
      supabase
        .from("feature_announcements")
        .select("id, title, message, created_at")
        .order("created_at", { ascending: false })
        .limit(50)
        .returns<FeatureAnnouncement[]>(),
      supabase
        .from("feature_announcement_dismissals")
        .select("announcement_id")
        .eq("user_id", user.id)
        .returns<{ announcement_id: string }[]>(),
    ]);

  if (announcementResult.error || dismissalResult.error) {
    const error = announcementResult.error ?? dismissalResult.error;
    console.error("Could not load feature announcements:", error);
    return {
      announcements: [],
      error: getAnnouncementErrorMessage(
        error,
        "Could not load announcements. Please try again.",
      ),
    };
  }

  const dismissedIds = new Set(
    dismissalResult.data.map((dismissal) => dismissal.announcement_id),
  );

  return {
    announcements: announcementResult.data.filter(
      (announcement) => !dismissedIds.has(announcement.id),
    ),
    error: null,
  };
}

export async function publishFeatureAnnouncement(
  title: string,
  message: string,
): Promise<{ announcement?: FeatureAnnouncement; error?: string }> {
  const normalizedTitle = title.trim();
  const normalizedMessage = message.trim();

  if (
    !normalizedTitle ||
    normalizedTitle.length > ANNOUNCEMENT_TITLE_MAX_LENGTH
  ) {
    return {
      error: `Title must be between 1 and ${ANNOUNCEMENT_TITLE_MAX_LENGTH} characters.`,
    };
  }
  if (
    !normalizedMessage ||
    normalizedMessage.length > ANNOUNCEMENT_MESSAGE_MAX_LENGTH
  ) {
    return {
      error: `Message must be between 1 and ${ANNOUNCEMENT_MESSAGE_MAX_LENGTH} characters.`,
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
    return { error: "Please sign in again before publishing an announcement." };
  }

  const { data: isPublisher, error: permissionError } = await supabase.rpc(
    "is_feature_announcement_publisher",
  );
  if (permissionError) {
    console.error("Could not verify announcement permissions:", permissionError);
    return {
      error: getAnnouncementErrorMessage(
        permissionError,
        "Could not verify permission to publish announcements.",
      ),
    };
  }
  if (!isPublisher) {
    return { error: "You do not have permission to publish announcements." };
  }

  const { data: announcement, error } = await supabase
    .from("feature_announcements")
    .insert({
      title: normalizedTitle,
      message: normalizedMessage,
      created_by: user.id,
    })
    .select("id, title, message, created_at")
    .single<FeatureAnnouncement>();

  if (error) {
    console.error("Could not publish feature announcement:", error);
    return {
      error: getAnnouncementErrorMessage(
        error,
        "Could not publish announcement. Please try again.",
      ),
    };
  }

  revalidatePath("/projects");
  return { announcement };
}

export async function dismissFeatureAnnouncement(
  announcementId: string,
): Promise<{ error: string | null }> {
  if (!isAnnouncementId(announcementId)) {
    return { error: "The selected announcement is invalid." };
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
    return { error: "Please sign in again before dismissing announcements." };
  }

  const { error } = await supabase
    .from("feature_announcement_dismissals")
    .insert({ announcement_id: announcementId, user_id: user.id });

  if (error) {
    console.error("Could not dismiss feature announcement:", error);
    return {
      error: getAnnouncementErrorMessage(
        error,
        "Could not dismiss announcement. Please try again.",
      ),
    };
  }

  revalidatePath("/projects");
  return { error: null };
}
