"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import AnimatedModal from "./AnimatedModal";
import { useNotifications } from "./NotificationProvider";
import { isShareEmail, type ShareMode } from "@/lib/share";

type ShareSettingsResult =
  | { error: null; mode: ShareMode; emails: string[] }
  | { error: string };

const COPY = {
  project: {
    dialogIdPrefix: "share-project-title",
    radioNamePrefix: "project-sharing",
    subtitle: "Choose who can view this project.",
    legend: "Who can view this project?",
    privateHint: "Keep this project private.",
    everyoneHint: "Any signed-in user can view this project.",
    maxEmails: "A project can be shared with at most 50 email addresses.",
    loadErrorLog: "Could not load sharing settings:",
    saveErrorLog: "Could not save project sharing settings:",
  },
  note: {
    dialogIdPrefix: "share-note-title",
    radioNamePrefix: "note-sharing",
    subtitle: "Choose who can view this note. Shared users must sign in.",
    legend: "Who can view this note?",
    privateHint: "Keep this note private.",
    everyoneHint: "Any signed-in user can view this note.",
    maxEmails: "A note can be shared with at most 50 email addresses.",
    loadErrorLog: "Could not load note sharing settings:",
    saveErrorLog: "Could not save note sharing settings:",
  },
} as const;

export default function ShareResourceModal({
  resourceId,
  resourceTitle,
  kind,
  loadSettings,
  saveSettings,
  onClose,
}: {
  resourceId: string;
  resourceTitle: string;
  kind: keyof typeof COPY;
  loadSettings: (id: string) => Promise<ShareSettingsResult>;
  saveSettings: (
    id: string,
    mode: ShareMode,
    emails: string[],
  ) => Promise<{ error: string | null }>;
  onClose: () => void;
}) {
  const copy = COPY[kind];
  const { notify } = useNotifications();
  const [mode, setMode] = useState<ShareMode>("private");
  const [emails, setEmails] = useState<string[]>([]);
  const [emailDraft, setEmailDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const emailInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;

    void loadSettings(resourceId)
      .then((result) => {
        if (!active) return;
        if (result.error !== null) {
          setError(result.error);
          setLoadFailed(true);
          return;
        }

        setMode(result.mode);
        setEmails(result.emails);
      })
      .catch((loadError: unknown) => {
        console.error(copy.loadErrorLog, loadError);
        if (active) {
          setError("Could not load sharing settings. Please try again.");
          setLoadFailed(true);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [copy.loadErrorLog, loadSettings, resourceId]);

  function addEmail() {
    const email = emailDraft.trim().toLowerCase();
    if (!isShareEmail(email)) {
      setError("Enter a valid email address.");
      emailInputRef.current?.focus();
      return;
    }
    if (emails.includes(email)) {
      setError("That email address has already been added.");
      emailInputRef.current?.focus();
      return;
    }
    if (emails.length >= 50) {
      setError(copy.maxEmails);
      return;
    }

    setEmails((current) => [...current, email]);
    setEmailDraft("");
    setError(null);
    emailInputRef.current?.focus();
  }

  async function handleSave(
    event: FormEvent<HTMLFormElement>,
    requestClose: () => void,
  ) {
    event.preventDefault();
    if (saving || loading || loadFailed) return;
    setError(null);
    setSaving(true);

    try {
      const result = await saveSettings(resourceId, mode, emails);
      if (result.error) {
        setError(result.error);
        return;
      }

      notify(
        "Sharing settings updated",
        `Sharing settings for “${resourceTitle}” were updated.`,
      );
      requestClose();
    } catch (saveError: unknown) {
      console.error(copy.saveErrorLog, saveError);
      setError("Could not save sharing settings. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AnimatedModal closeDisabled={saving} onClose={onClose}>
      {(requestClose, isClosing) => (
        <form
          role="dialog"
          aria-modal="true"
          aria-labelledby={`${copy.dialogIdPrefix}-${resourceId}`}
          onSubmit={(event) => void handleSave(event, requestClose)}
          className="modal-dialog max-h-[85dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-black/10 bg-white p-2 text-xs font-medium text-black shadow-xl"
        >
          <h2
            id={`${copy.dialogIdPrefix}-${resourceId}`}
            className="my-2 px-2 text-xs font-semibold leading-tight"
          >
            Share {resourceTitle}
          </h2>
          <p className="my-2 px-2 text-xs font-semibold leading-tight text-black/50">
            {copy.subtitle}
          </p>

          {loading ? (
            <p
              role="status"
              className="px-2 font-semibold py-4 text-xs text-black/50"
            >
              Loading sharing settings...
            </p>
          ) : (
            <>
              <fieldset
                disabled={saving || isClosing}
                className="flex flex-col gap-1"
              >
                <legend className="sr-only">{copy.legend}</legend>
                <label className="flex cursor-pointer items-start gap-2 rounded-lg bg-black/5 p-2">
                  <input
                    type="radio"
                    name={`${copy.radioNamePrefix}-${resourceId}`}
                    value="private"
                    checked={mode === "private"}
                    onChange={() => setMode("private")}
                  />
                  <span>
                    <span className="block font-semibold">Only you</span>
                    <span className="mt-1 block text-black/50">
                      {copy.privateHint}
                    </span>
                  </span>
                </label>
                <label className="flex cursor-pointer items-start gap-2 rounded-lg bg-black/5 p-2">
                  <input
                    type="radio"
                    name={`${copy.radioNamePrefix}-${resourceId}`}
                    value="everyone"
                    checked={mode === "everyone"}
                    onChange={() => setMode("everyone")}
                  />
                  <span>
                    <span className="block font-semibold">Everyone</span>
                    <span className="mt-1 block text-black/50">
                      {copy.everyoneHint}
                    </span>
                  </span>
                </label>
                <label className="flex cursor-pointer items-start gap-2 rounded-lg bg-black/5 p-2">
                  <input
                    type="radio"
                    name={`${copy.radioNamePrefix}-${resourceId}`}
                    value="specific"
                    checked={mode === "specific"}
                    onChange={() => setMode("specific")}
                  />
                  <span>
                    <span className="block font-semibold">Specific people</span>
                    <span className="mt-1 block text-black/50">
                      Share with signed-in accounts by email.
                    </span>
                  </span>
                </label>
              </fieldset>

              {mode === "specific" && (
                <div className="mt-3 rounded-lg bg-black/5 p-2">
                  <p className="mb-2 text-[10px] font-semibold leading-4 text-black/50">
                    No invitation email is sent. They must sign in with an
                    address you add here.
                  </p>
                  <div className="flex gap-1">
                    <input
                      ref={emailInputRef}
                      type="email"
                      value={emailDraft}
                      autoComplete="email"
                      maxLength={254}
                      disabled={saving || isClosing}
                      onChange={(event) => setEmailDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          addEmail();
                        }
                      }}
                      aria-label="Email address to share with"
                      placeholder="name@example.com"
                      className="h-7 min-w-0 flex-1 rounded-md bg-white px-2 text-xs outline-none focus:ring-2 focus:ring-black/15 disabled:opacity-50"
                    />
                    <button
                      type="button"
                      disabled={saving || isClosing || !emailDraft.trim()}
                      onClick={addEmail}
                      className="h-7 rounded-md bg-black px-2 text-xs font-semibold text-white hover:bg-black/80 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Add
                    </button>
                  </div>
                  {emails.length > 0 && (
                    <ul className="mt-2 flex flex-col gap-1">
                      {emails.map((email) => (
                        <li
                          key={email}
                          className="flex items-center justify-between gap-2 rounded-md bg-white px-2 py-1"
                        >
                          <span className="min-w-0 truncate">{email}</span>
                          <button
                            type="button"
                            aria-label={`Remove ${email}`}
                            disabled={saving || isClosing}
                            onClick={() =>
                              setEmails((current) =>
                                current.filter((entry) => entry !== email),
                              )
                            }
                            className="shrink-0 rounded px-1 text-black/50 hover:bg-black/10 hover:text-black disabled:opacity-50"
                          >
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </>
          )}

          {error && (
            <p
              role="alert"
              className="px-2 pt-2 text-[10px] font-semibold leading-4 text-red-600"
            >
              {error}
            </p>
          )}

          <div className="mt-2 flex w-full justify-between gap-1 pt-2">
            <button
              type="button"
              disabled={saving || isClosing}
              onClick={requestClose}
              className="h-7 w-full rounded bg-black/10 px-2 text-xs font-semibold text-black/60 hover:bg-black/20 hover:text-black disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || loadFailed || saving || isClosing}
              className="h-7 w-full rounded bg-black px-3 text-xs font-semibold text-white hover:bg-black/80 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      )}
    </AnimatedModal>
  );
}
