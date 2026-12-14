"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  getProjectSharingSettings,
  saveProjectSharingSettings,
  type ProjectShareMode,
} from "@/app/projects/actions";
import { useNotifications } from "./NotificationProvider";
import AnimatedModal from "./AnimatedModal";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ShareProjectModal({
  projectId,
  projectTitle,
  onClose,
}: {
  projectId: string;
  projectTitle: string;
  onClose: () => void;
}) {
  const { notify } = useNotifications();
  const [mode, setMode] = useState<ProjectShareMode>("private");
  const [emails, setEmails] = useState<string[]>([]);
  const [emailDraft, setEmailDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const emailInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;

    void getProjectSharingSettings(projectId)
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
        console.error("Could not load sharing settings:", loadError);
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
  }, [projectId]);

  function addEmail() {
    const email = emailDraft.trim().toLowerCase();
    if (!emailPattern.test(email) || email.length > 254) {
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
      setError("A project can be shared with at most 50 email addresses.");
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
      const result = await saveProjectSharingSettings(projectId, mode, emails);
      if (result.error) {
        setError(result.error);
        return;
      }

      notify(
        "Sharing settings updated",
        `Sharing settings for “${projectTitle}” were updated.`,
      );
      requestClose();
    } catch (saveError: unknown) {
      console.error("Could not save project sharing settings:", saveError);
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
          aria-labelledby={`share-project-title-${projectId}`}
          onSubmit={(event) => void handleSave(event, requestClose)}
          className="modal-dialog max-h-[85dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-black/10 bg-white p-2 text-xs font-medium text-black shadow-xl"
        >
          <h2
            id={`share-project-title-${projectId}`}
            className="my-2 px-2 text-xs font-semibold leading-tight"
          >
            Share {projectTitle}
          </h2>
          <p className="my-2 px-2 text-xs font-semibold leading-tight text-black/50">
            Choose who can view this project.
          </p>

          {loading ? (
            <p role="status" className="px-2 py-4 text-xs text-black/50">
              Loading sharing settings...
            </p>
          ) : (
            <>
              <fieldset
                disabled={saving || isClosing}
                className="flex flex-col gap-1"
              >
                <legend className="sr-only">Who can view this project?</legend>
                <label className="flex cursor-pointer items-start gap-2 rounded-lg bg-black/5 p-2">
                  <input
                    type="radio"
                    name={`project-sharing-${projectId}`}
                    value="private"
                    checked={mode === "private"}
                    onChange={() => setMode("private")}
                  />
                  <span>
                    <span className="block font-semibold">Only you</span>
                    <span className="mt-1 block text-black/50">
                      Keep this project private.
                    </span>
                  </span>
                </label>
                <label className="flex cursor-pointer items-start gap-2 rounded-lg bg-black/5 p-2">
                  <input
                    type="radio"
                    name={`project-sharing-${projectId}`}
                    value="everyone"
                    checked={mode === "everyone"}
                    onChange={() => setMode("everyone")}
                  />
                  <span>
                    <span className="block font-semibold">Everyone</span>
                    <span className="mt-1 block text-black/50">
                      Any signed-in user can view this project.
                    </span>
                  </span>
                </label>
                <label className="flex cursor-pointer items-start gap-2 rounded-lg bg-black/5 p-2">
                  <input
                    type="radio"
                    name={`project-sharing-${projectId}`}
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
                  <p className="mb-2 text-[10px] leading-4 text-black/50">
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
                  {emails.length === 0 && (
                    <p className="mt-2 text-[10px] text-black/50">
                      Add at least one email address.
                    </p>
                  )}
                </div>
              )}
            </>
          )}

          {error && (
            <p
              role="alert"
              className="px-2 pt-2 text-[10px] leading-4 text-red-600"
            >
              {error}
            </p>
          )}

          <div className="mt-2 flex w-full justify-between gap-1 pt-2">
            <button
              type="button"
              disabled={saving || isClosing}
              onClick={requestClose}
              className="h-7 w-full rounded bg-black/10 px-2 text-xs font-medium text-black/60 hover:bg-black/20 hover:text-black disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || loadFailed || saving || isClosing}
              className="h-7 w-full rounded bg-black px-3 text-xs font-medium text-white hover:bg-black/80 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      )}
    </AnimatedModal>
  );
}
