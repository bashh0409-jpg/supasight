"use client";

export default function ProfileAvatar() {
  return (
    <span className="flex h-full w-full items-center r justify-center overflow-hidden text-xs font-medium text-black/60">
      <img
        src="/profile.svg"
        alt="Profile avatar"
        className="h-full w-full object-cover"
      />
    </span>
  );
}
