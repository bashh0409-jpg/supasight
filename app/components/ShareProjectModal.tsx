"use client";

import {
  getProjectSharingSettings,
  saveProjectSharingSettings,
} from "@/app/projects/actions";
import ShareResourceModal from "./ShareResourceModal";

export default function ShareProjectModal({
  projectId,
  projectTitle,
  onClose,
}: {
  projectId: string;
  projectTitle: string;
  onClose: () => void;
}) {
  return (
    <ShareResourceModal
      resourceId={projectId}
      resourceTitle={projectTitle}
      kind="project"
      loadSettings={getProjectSharingSettings}
      saveSettings={saveProjectSharingSettings}
      onClose={onClose}
    />
  );
}
