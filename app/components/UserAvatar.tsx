"use client";

import { useEffect, useState } from "react";
import { getCurrentUserAvatar } from "@/app/auth/actions";
import ProfileAvatar from "./profile-avatar";

type UserAvatarProfile = Awaited<ReturnType<typeof getCurrentUserAvatar>>;

export default function UserAvatar({ className = "" }: { className?: string }) {
  const [profile, setProfile] = useState<UserAvatarProfile>(null);
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);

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

  const imageUrl = profile?.imageUrl;

  return (
    <span
      aria-hidden="true"
      className={`relative flex h-full w-full items-center justify-center overflow-hidden rounded-md bg-black/10 ${className}`}
    >
      {imageUrl && failedImageUrl !== imageUrl ? (
        // Auth-provider avatar hosts are dynamic, so use their URL directly.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setFailedImageUrl(imageUrl)}
        />
      ) : (
        <ProfileAvatar />
      )}
    </span>
  );
}
