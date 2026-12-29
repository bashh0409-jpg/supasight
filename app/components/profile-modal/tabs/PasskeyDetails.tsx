"use client";

import { useEffect, useState } from "react";
import { FaApple, FaGoogle } from "react-icons/fa6";
import { MdComputer, MdQrCode2, MdVpnKey } from "react-icons/md";
import { formatDate } from "@/lib/format-date";
import { createClient } from "@/lib/supabase/client";
import { isDeletedUserAuthError } from "@/lib/supabase/auth-errors";

type Passkey = {
  id: string;
  friendly_name?: string;
  created_at: string;
  last_used_at?: string;
};

function getPasskeyIcon(friendlyName: string | undefined) {
  const name = friendlyName?.toLowerCase() ?? "";

  if (/(qr|cross[- ]device|other device|another device)/.test(name)) {
    return { Icon: MdQrCode2, label: "Passkey used on another device" };
  }
  if (/(chrome|computer|desktop)/.test(name)) {
    return { Icon: MdComputer, label: "Computer passkey" };
  }
  if (/(apple|icloud|iphone|ipad|safari|\bmac(os)?\b)/.test(name)) {
    return { Icon: FaApple, label: "Apple Passwords passkey" };
  }
  if (name.includes("google")) {
    return { Icon: FaGoogle, label: "Google passkey" };
  }

  return { Icon: MdVpnKey, label: "Passkey" };
}

export default function PasskeyDetails() {
  const [passkeys, setPasskeys] = useState<Passkey[]>([]);
  const [loading, setLoading] = useState(true);
  const [registering, setRegistering] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadPasskeys() {
      const supabase = createClient();
      try {
        const { data, error } = await supabase.auth.passkey.list();
        if (error) {
          throw error;
        }

        if (active) {
          setPasskeys(data ?? []);
        }
      } catch (error) {
        if (isDeletedUserAuthError(error)) {
          try {
            const { error: signOutError } = await supabase.auth.signOut({
              scope: "local",
            });
            if (signOutError) {
              console.error(
                "Unable to clear the deleted account session:",
                signOutError,
              );
            }
          } catch (signOutError) {
            console.error(
              "Unable to clear the deleted account session:",
              signOutError,
            );
          }

          if (active) {
            setPasskeys([]);
            setErrorMessage(null);
          }
          return;
        }

        const disabled =
          error instanceof Error &&
          error.message.toLowerCase().includes("passkeys are disabled");
        if (!disabled) {
          console.error("Unable to load passkeys:", error);
        }
        if (active) {
          setErrorMessage(disabled ? null : "Unable to load saved passkeys.");
          if (disabled) {
            setPasskeys([]);
          }
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadPasskeys();
    return () => {
      active = false;
    };
  }, []);

  async function addPasskey() {
    setErrorMessage(null);
    setSuccessMessage(null);
    setRegistering(true);

    try {
      const supabase = createClient();

      const { data, error } = await supabase.auth.registerPasskey();
      if (error) {
        throw error;
      }
      if (!data) {
        throw new Error("Passkey registration did not return a passkey.");
      }

      setPasskeys((current) => [
        data,
        ...current.filter((passkey) => passkey.id !== data.id),
      ]);
      setSuccessMessage("Passkey added.");
    } catch (error) {
      console.error("Unable to add passkey:", error);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to add passkey. Please try again.",
      );
    } finally {
      setRegistering(false);
    }
  }

  async function removePasskey(passkeyId: string) {
    setErrorMessage(null);
    setSuccessMessage(null);
    setDeletingId(passkeyId);

    try {
      const supabase = createClient();

      const { error } = await supabase.auth.passkey.delete({ passkeyId });
      if (error) {
        throw error;
      }

      setPasskeys((current) =>
        current.filter((passkey) => passkey.id !== passkeyId),
      );
      setSuccessMessage("Passkey removed.");
    } catch (error) {
      console.error("Unable to remove passkey:", error);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to remove passkey. Please try again.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  function requestPasskeyRemoval(passkey: Passkey) {
    if (deletingId !== null) {
      return;
    }

    const name = passkey.friendly_name?.trim() || "passkey";
    const onlyPasskey =
      passkeys.length === 1 ? "\n\nThis is your only saved passkey." : "";
    if (window.confirm(`Remove ${name}?${onlyPasskey}`)) {
      void removePasskey(passkey.id);
    }
  }

  return (
    <section>
      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-[580px] border-collapse text-left text-xs">
          <caption className="sr-only">Your saved passkeys</caption>
          <thead>
            <tr className="mute  text-xs uppercase">
              <th scope="col" className="pb-3 pr-4 font-semibold">
                Type
              </th>
              {["Passkey", "Added", "Last used"].map((heading) => (
                <th
                  key={heading}
                  scope="col"
                  className="pb-3 pr-4 font-semibold"
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={4} className="py-4 font-semibold mute">
                  Loading passkeys…
                </td>
              </tr>
            ) : passkeys.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-4 font-semibold mute">
                  No passkeys saved.
                </td>
              </tr>
            ) : (
              passkeys.map((passkey) => {
                const { Icon, label } = getPasskeyIcon(passkey.friendly_name);
                return (
                  <tr
                    key={passkey.id}
                    role="button"
                    tabIndex={deletingId === null ? 0 : -1}
                    aria-label={`Remove ${passkey.friendly_name?.trim() || "passkey"}`}
                    aria-disabled={deletingId !== null}
                    onClick={() => requestPasskeyRemoval(passkey)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        requestPasskeyRemoval(passkey);
                      }
                    }}
                    className={`border-b border-gray-200 font-semibold outline-none ${
                      deletingId === null
                        ? "cursor-pointer  focus-visible:bg-black/[0.03]"
                        : "cursor-wait opacity-60"
                    }`}
                  >
                    <td
                      className="py-3 pr-4 text-gray-500"
                      title={label}
                    >
                      <Icon
                        aria-label={label}
                        className="h-5 w-5 text-black"
                      />
                    </td>
                    <td className="py-3 pr-4">
                      {passkey.friendly_name?.trim() || "Passkey"}
                    </td>
                    <td className="py-3 pr-4">
                      {formatDate(passkey.created_at, {
                        fallback: "Not available",
                        timeZone: "UTC",
                      })}
                    </td>
                    <td className="py-3 pr-4">
                      {formatDate(passkey.last_used_at, {
                        fallback: "Not available",
                        timeZone: "UTC",
                      })}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <h2 className="text-sm hidden font-semibold">Passkeys</h2>
        <button
          type="button"
          onClick={() => void addPasskey()}
          disabled={loading || registering || deletingId !== null}
          className="cursor-pointer border border-dashed p-1 px-2 text-xs font-semibold hover:opacity-60 disabled:cursor-wait disabled:opacity-60"
        >
          {registering ? "Adding…" : "Add Passkey"}
        </button>
      </div>
      {errorMessage && (
        <p role="alert" className="mt-2 text-xs font-medium text-red-600">
          {errorMessage}
        </p>
      )}
      {successMessage && (
        <p role="status" className="mt-2 text-xs font-medium text-green-600">
          {successMessage}
        </p>
      )}
    </section>
  );
}
