"use client";

import Image from "next/image";

export default function ProfileAvatar() {
  return (
    <span className="flex h-full w-full items-center r justify-center overflow-hidden text-xs font-medium text-black/60">
      <Image
        src="/profile.svg"
        alt="Profile avatar"
        width={64}
        height={64}
        className="h-full w-full object-cover"
      />
    </span>
  );
}
