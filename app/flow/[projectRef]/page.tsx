import type { Metadata } from "next";
import { io } from "next/cache";
import { connection } from "next/server";
import { Suspense } from "react";
import CanvasPage from "../../[id]/page";
import { createPageMetadata } from "../../metadata";
import { resolveProjectUrlId } from "../../projects/project-url";
import { createClient } from "@/lib/supabase/server";

const CANVAS_TITLE = "Canvas";
const CANVAS_DESCRIPTION =
  "An interactive canvas in your Supasight visual workspace.";

function getCanvasMetadata() {
  return createPageMetadata(CANVAS_TITLE, CANVAS_DESCRIPTION, true);
}

export async function generateMetadata({
  params,
}: PageProps<"/flow/[projectRef]">): Promise<Metadata> {
  const { projectRef } = await params;
  const projectId = resolveProjectUrlId(null, projectRef);
  if (!projectId || projectId === "invalid-project-reference") {
    return getCanvasMetadata();
  }

  await io();
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError) {
    if (authError.name !== "AuthSessionMissingError") {
      console.error("Could not verify project metadata session:", authError);
    }
    return getCanvasMetadata();
  }
  if (!user) return getCanvasMetadata();

  const { data: project, error } = await supabase
    .from("projects")
    .select("title")
    .eq("id", projectId)
    .maybeSingle();
  if (error) {
    console.error("Could not load project metadata:", error);
    return getCanvasMetadata();
  }

  return createPageMetadata(
    project?.title ?? CANVAS_TITLE,
    CANVAS_DESCRIPTION,
    true,
  );
}

async function DynamicMetadataMarker() {
  await connection();
  return null;
}

export default function ProjectPage() {
  return (
    <>
      <CanvasPage />
      <Suspense fallback={null}>
        <DynamicMetadataMarker />
      </Suspense>
    </>
  );
}
