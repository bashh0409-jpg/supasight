import { useCallback, useEffect, useRef, useState } from "react";
import type { Attachment } from "./types";

const SELECTION_ATTACHMENT_ID = "canvas-selection";

function createAttachment(
  file: File,
  source: Attachment["source"] = "user",
  previewUrl?: string | null,
  pending = false,
): Attachment {
  return {
    id: source === "selection" ? SELECTION_ATTACHMENT_ID : crypto.randomUUID(),
    file,
    previewUrl:
      previewUrl ??
      (file.type.startsWith("image/") ? URL.createObjectURL(file) : null),
    source,
    ...(pending ? { pending: true } : {}),
  };
}

function revokePreview(attachment: Attachment | undefined) {
  if (attachment?.previewUrl?.startsWith("blob:")) {
    URL.revokeObjectURL(attachment.previewUrl);
  }
}

export function useAttachments() {
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const attachmentsRef = useRef<Attachment[]>([]);

  const replaceAttachments = useCallback((nextAttachments: Attachment[]) => {
    attachmentsRef.current = nextAttachments;
    setAttachments(nextAttachments);
  }, []);

  const addAttachments = useCallback((files: File[]) => {
    const selectedFiles = files.map((file) => createAttachment(file, "user"));
    const selection = attachmentsRef.current.filter(
      (attachment) => attachment.source === "selection",
    );
    const userAttachments = attachmentsRef.current.filter(
      (attachment) => attachment.source !== "selection",
    );
    replaceAttachments([...selection, ...userAttachments, ...selectedFiles]);
  }, [replaceAttachments]);

  const setSelectionAttachment = useCallback(
    (file: File | null) => {
      const currentSelection = attachmentsRef.current.find(
        (attachment) => attachment.source === "selection",
      );
      const userAttachments = attachmentsRef.current.filter(
        (attachment) => attachment.source !== "selection",
      );
      revokePreview(currentSelection);
      replaceAttachments(
        file
          ? [createAttachment(file, "selection"), ...userAttachments]
          : userAttachments,
      );
    },
    [replaceAttachments],
  );

  const setSelectionPreview = useCallback(
    (name: string, previewUrl: string | null) => {
      const currentSelection = attachmentsRef.current.find(
        (attachment) => attachment.source === "selection",
      );
      const userAttachments = attachmentsRef.current.filter(
        (attachment) => attachment.source !== "selection",
      );
      revokePreview(currentSelection);
      replaceAttachments([
        createAttachment(
          new File([], name, { type: "application/octet-stream" }),
          "selection",
          previewUrl,
          true,
        ),
        ...userAttachments,
      ]);
    },
    [replaceAttachments],
  );

  const removeAttachment = useCallback((id: string) => {
    const attachment = attachmentsRef.current.find((item) => item.id === id);
    revokePreview(attachment);
    replaceAttachments(
      attachmentsRef.current.filter((item) => item.id !== id),
    );
  }, [replaceAttachments]);

  const clearUserAttachments = useCallback(() => {
    const remaining = attachmentsRef.current.filter(
      (attachment) => attachment.source === "selection",
    );
    attachmentsRef.current
      .filter((attachment) => attachment.source !== "selection")
      .forEach(revokePreview);
    replaceAttachments(remaining);
  }, [replaceAttachments]);

  useEffect(
    () => () => {
      attachmentsRef.current.forEach(revokePreview);
    },
    [],
  );

  return {
    attachments,
    addAttachments,
    removeAttachment,
    setSelectionAttachment,
    setSelectionPreview,
    clearUserAttachments,
  };
}
