"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import type { User } from "@supabase/supabase-js";
import ProfileModal from "../components/ProfileModal";
import UserAvatar from "../components/UserAvatar";
import { createClient } from "@/lib/supabase/client";

export default function ProfileButton() {
  const [isOpen, setIsOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  async function openProfile() {
    try {
      const supabase = createClient();
      const { data } = await supabase.auth.getUser();
      if (!data.user) return;
      setUser(data.user);
      setIsOpen(true);
    } catch (error) {
      console.error("Could not open the profile.", error);
    }
  }

  return (
    <>
      <button
        type="button"
        aria-label="Profile"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => void openProfile()}
        className="relative border-2 border-black/20 flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-black/10 text-black/60 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/40"
      >
        <UserAvatar className="font-animo" /> 
      </button>

      {user &&
        createPortal(
          <ProfileModal
            open={isOpen}
            user={user}
            onClose={() => setIsOpen(false)}
          />,
          document.body,
        )}
    </>
  );
}
