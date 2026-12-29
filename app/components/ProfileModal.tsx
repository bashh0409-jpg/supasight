"use client";

import { useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import gsap from "gsap";
import {
  HiOutlineCreditCard,
  HiOutlineLogout,
  HiOutlineQuestionMarkCircle,
  HiOutlineUser,
} from "react-icons/hi";
import { signOut } from "../auth/actions";
import { useBottomSheetAnimation } from "@/lib/useBottomSheetAnimation";
import { useDialogBehavior } from "@/lib/useDialogBehavior";
import CloseButton from "./CloseButton";
import { PROFILE_TABS, type ProfileTab } from "./profile-modal/types";
import AccountTab from "./profile-modal/tabs/AccountTab";
import BillingUsageTab from "./profile-modal/tabs/BillingUsageTab";
import HelpCenterTab from "./profile-modal/tabs/HelpCenterTab";

type ProfileModalProps = {
  open: boolean;
  user: User;
  onClose: () => void;
};

function getTabId(tab: ProfileTab) {
  return `tab-${tab.toLowerCase().replace(/\s+/g, "-")}`;
}

function getPanelId(tab: ProfileTab) {
  return `${getTabId(tab)}-panel`;
}

const profileTabIcons = {
  Account: HiOutlineUser,
  "Billing & Usage": HiOutlineCreditCard,
  "Help Center": HiOutlineQuestionMarkCircle,
} satisfies Record<ProfileTab, typeof HiOutlineUser>;

export default function ProfileModal({
  open,
  user,
  onClose,
}: ProfileModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [activeTab, setActiveTab] = useState<ProfileTab>("Account");
  const [signOutPending, setSignOutPending] = useState(false);

  useBottomSheetAnimation({
    open,
    scope: modalRef,
    modalRef,
    backdropRef,
    panelRef,
    closeButtonRef,
    onReverseComplete: () => {
      gsap.set(modalRef.current, { autoAlpha: 0 });
      setActiveTab("Account");
    },
  });

  useDialogBehavior(open, onClose, closeButtonRef);

  return (
    <div
      ref={modalRef}
      aria-hidden={!open}
      className="invisible fixed inset-0 z-[1200] flex items-end justify-center"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <button
        ref={backdropRef}
        type="button"
        tabIndex={-1}
        aria-label="Close profile"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/10 p-0 backdrop-blur-md"
      />
      <CloseButton
        onClose={onClose}
        buttonRef={closeButtonRef}
        ariaLabel="Close profile"
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-dialog-title"
        data-lenis-prevent
        ref={panelRef}
        className="relative z-10 h-[95vh] max-h-[95vh] w-full overflow-y-auto rounded-t-md bg-white px-4 pb-10 text-zinc-950 shadow-2xl sm:px-6 lg:overflow-y-hidden"
      >
        <h1 id="profile-dialog-title" className="sr-only">
          Profile
        </h1>
        <div className="flex w-full items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="Profile sections"
            className="flex min-w-0 items-center justify-start gap-1 overflow-x-auto capitalize sm:gap-4"
          >
            {PROFILE_TABS.map((tab) => {
              const Icon = profileTabIcons[tab];

              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  id={getTabId(tab)}
                  aria-selected={activeTab === tab}
                  aria-controls={getPanelId(tab)}
                  onClick={() => setActiveTab(tab)}
                  aria-label={tab}
                  title={tab}
                  className={`flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full hover:text-[#999] sm:h-8 sm:w-8 lg:h-auto lg:w-auto lg:rounded-none ${
                    activeTab === tab ? "mute" : ""
                  }`}
                >
                  <Icon aria-hidden="true" size={16} className=" mr-1" />
                  <span className="hidden whitespace-nowrap text-sm font-semibold lg:inline">
                    {tab}
                  </span>
                </button>
              );
            })}
          </div>
          <span className="absolute left-1/2 shrink-0 -translate-x-1/2 font-animo text-sm font-semibold uppercase">
            aspect
          </span>
          <div className="flex shrink-0 items-center gap-1 p-1 sm:gap-2 lg:gap-8 lg:p-2">
            <form action={signOut}>
              <button
                type="submit"
                onClick={() => setSignOutPending(true)}
                disabled={signOutPending}
                aria-label={signOutPending ? "Signing out" : "Sign out"}
                title={signOutPending ? "Signing out" : "Sign out"}
                className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full hover:text-[#999] disabled:cursor-wait disabled:opacity-60 sm:h-8 sm:w-8 lg:h-auto lg:w-auto lg:rounded-none"
              >
                <HiOutlineLogout
                  aria-hidden="true"
                  size={18}
                  className="lg:hidden"
                />
                <span className="hidden whitespace-nowrap text-sm font-semibold lg:inline">
                  {signOutPending ? "Signing Out…" : "Sign Out"}
                </span>
              </button>
            </form>
          </div>
        </div>

        {PROFILE_TABS.map((tab) => (
          <div
            key={tab}
            role="tabpanel"
            id={getPanelId(tab)}
            aria-labelledby={getTabId(tab)}
            hidden={activeTab !== tab}
            className="mt-20 flex w-full flex-col gap-2"
          >
            {tab === "Account" && <AccountTab user={user} />}
            {tab === "Billing & Usage" && <BillingUsageTab user={user} />}
            {tab === "Help Center" && <HelpCenterTab user={user} />}
          </div>
        ))}
      </section>
    </div>
  );
}
