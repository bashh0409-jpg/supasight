"use client";

import type { RefObject } from "react";
import { MdOutlineClose } from "react-icons/md";

type CloseButtonProps = {
  onClose: () => void;
  buttonRef?: RefObject<HTMLButtonElement | null>;
  ariaLabel?: string;
  fixed?: boolean;
  inline?: boolean;
};

export default function CloseButton({
  onClose,
  buttonRef,
  ariaLabel = "Close dialog",
  fixed = false,
  inline = false,
}: CloseButtonProps) {
  const positionClass = inline
    ? "relative"
    : fixed
      ? "fixed bottom-8 right-8"
      : "absolute bottom-8 right-8";

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={ariaLabel}
      onClick={onClose}
      className={`${positionClass} z-[100] flex cursor-pointer items-center justify-center rounded-lg bg-black p-4 text-2xl text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white`}
    >
      <MdOutlineClose aria-hidden="true" />
    </button>
  );
}
