"use client";

import { useState } from "react";
import AnimatedModal from "../components/AnimatedModal";
import UserAvatar from "../components/UserAvatar";
import { CreditCard, Search, Settings, User,  } from "lucide-react";

const settingsSections = [
  { id: "account", label: "Account", icon: User },
  { id: "billing", label: "Billing", icon: CreditCard },
  { id: "settings", label: "Settings", icon: Settings },
] as const;

export default function ProfileButton() {
  const [isOpen, setIsOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<
    (typeof settingsSections)[number]["id"]
  >("account");
  const [searchQuery, setSearchQuery] = useState("");

  const filteredSections = settingsSections.filter((section) =>
    section.label.toLowerCase().includes(searchQuery.trim().toLowerCase()),
  );
  const selectedSection =
    filteredSections.find((section) => section.id === activeSection) ??
    filteredSections[0];

  return (
    <>
      <button
        type="button"
        aria-label="Profile"
        onClick={() => setIsOpen(true)}
        className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-black/10 p-1 text-black/60 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/40"
      >
        <UserAvatar className="font-animo" />
      </button>

      {isOpen && (
        <AnimatedModal onClose={() => setIsOpen(false)}>
          {() => (
            <section
              role="dialog"
              aria-modal="true"
              aria-label="Account settings"
              className="modal-dialog gap-2 grid grid-cols-4 h-150 w-full max-w-5xl rounded-2xl bg-white shadow-xl"
            >
              <div className="p-3 border-r border-black/10">
                <label className="flex h-8 min-w-0 items-center gap-2 rounded-lg bg-black/10 px-2">
                  <Search size={14} className="shrink-0 text-black/50" />
                  <input
                    autoFocus
                    type="search"
                    aria-label="Search settings"
                    placeholder="Search settings"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-black outline-none placeholder:text-black/40 [&::-webkit-search-cancel-button]:hidden"
                  />
                </label>

                <nav aria-label="Settings sections" className="mt-4 flex flex-col gap-1">
                  {filteredSections.length > 0 ? (
                    filteredSections.map(({ id, label, icon: Icon }) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={selectedSection?.id === id}
                        onClick={() => setActiveSection(id)}
                        className={`flex h-8 items-center gap-2 rounded-md px-2.5 text-left text-sm font-semibold transition ${
                          selectedSection?.id === id
                            ? "bg-black/10 text-black"
                            : "text-black/45 hover:bg-black/10 hover:text-black"
                        }`}
                      >
                        <Icon size={16} aria-hidden="true" />
                        {label}
                      </button>
                    ))
                  ) : (
                    <p className="px-2.5 py-2 text-xs text-black/50">
                      No settings found.
                    </p>
                  )}
                </nav>
              </div>
              <div className="col-span-3 p-4">
                {selectedSection && (
                  <h2 className="text-sm font-semibold">{selectedSection.label}</h2>
                )}
              </div>
            </section>
          )}
        </AnimatedModal>
      )}
    </>
  );
}
