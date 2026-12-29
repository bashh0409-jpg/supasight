import type { ReactNode } from "react";
import type { User } from "@supabase/supabase-js";

type ProfileTabLayoutProps = {
  user: User;
  children: ReactNode;
};

function getAvatarUrl(user: User) {
  const image = [user.user_metadata.avatar_url, user.user_metadata.picture].find(
    (value): value is string => typeof value === "string",
  );
  if (!image) return null;

  try {
    const url = new URL(image);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export default function ProfileTabLayout({
  user,
  children,
}: ProfileTabLayoutProps) {
  const avatarUrl = getAvatarUrl(user);

  return (
    <div className="grid grid-cols-3 gap-4">
      <figure>
        {avatarUrl ? (
          // Auth-provider avatar hosts are dynamic, so use their URL directly.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={avatarUrl}
            className="aspect-square rounded-full w-50 object-cover"
            alt="Profile Image"
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src="/profile.svg"
            className="aspect-[4/5] w-50 object-cover"
            alt="Profile Image"
          />
        )}
      </figure>
      <div className="col-span-2 w-full">{children}</div>
    </div>
  );
}
