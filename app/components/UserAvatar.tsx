"use client";

import { useEffect, useState } from "react";
import { getCurrentUserAvatar } from "@/app/auth/actions";

type UserAvatarProfile = Awaited<ReturnType<typeof getCurrentUserAvatar>>;

function getInitials(profile: UserAvatarProfile) {
  const source =
    profile?.name?.trim() || profile?.email?.split("@")[0] || "U";
  const words = source.split(/[\s._-]+/).filter(Boolean);
  const initials =
    words.length > 1
      ? words
          .slice(0, 2)
          .map((word) => word[0])
          .join("")
      : source.slice(0, 2);

  return initials.toUpperCase() || "U";
}

export default function UserAvatar({ className = "" }: { className?: string }) {
  const [profile, setProfile] = useState<UserAvatarProfile>(null);

  useEffect(() => {
    let active = true;

    getCurrentUserAvatar()
      .then((userProfile) => {
        if (active) setProfile(userProfile);
      })
      .catch((error: unknown) => {
        if (active) {
          console.error("Could not load the signed-in user avatar.", error);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <span
      aria-hidden="true"
      className={`flex h-full w-full items-center justify-center rounded bg-white ${className}`}
    >
      {getInitials(profile)}
    </span>
  );
}
