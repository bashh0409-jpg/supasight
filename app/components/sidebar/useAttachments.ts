import { useCallback, useEffect, useRef, useState } from "react";
import type { Attachment } from "./types";

export function useAttachments() {
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const attachmentsRef = useRef<Attachment[]>([]);

  const addAttachments = useCallback((files: File[]) => {
    const selectedFiles = files.map((file) => ({
      id: crypto.randomUUID(),
      file,
      previewUrl: file.type.startsWith("image/")
        ? URL.createObjectURL(file)
        : null,
    }));
    const nextAttachments = [...attachmentsRef.current, ...selectedFiles];
    attachmentsRef.current = nextAttachments;
    setAttachments(nextAttachments);
  }, []);

  const removeAttachment = useCallback((id: string) => {
    const attachment = attachmentsRef.current.find((item) => item.id === id);
    if (attachment?.previewUrl) {
      URL.revokeObjectURL(attachment.previewUrl);
    }

    const remaining = attachmentsRef.current.filter((item) => item.id !== id);
    attachmentsRef.current = remaining;
    setAttachments(remaining);
  }, []);

  useEffect(
    () => () => {
      attachmentsRef.current.forEach((attachment) => {
        if (attachment.previewUrl) {
          URL.revokeObjectURL(attachment.previewUrl);
        }
      });
    },
    [],
  );

  return { attachments, addAttachments, removeAttachment };
}
