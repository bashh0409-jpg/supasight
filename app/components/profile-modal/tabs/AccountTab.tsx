"use client";

import type { User } from "@supabase/supabase-js";
import { formatDate } from "@/lib/format-date";
import ProfileTabLayout from "../ProfileTabLayout";
import PasskeyDetails from "./PasskeyDetails";

type AccountTabProps = {
  user: User;
};

function getMetadataString(user: User, key: string) {
  const value = user.user_metadata[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export default function AccountTab({ user }: AccountTabProps) {
  const name =
    getMetadataString(user, "full_name") ??
    getMetadataString(user, "name") ??
    user.email?.split("@")[0] ??
    "Not provided";
  const email = user.email ?? "Not provided";
  const providerValue =
    typeof user.app_metadata.provider === "string"
      ? user.app_metadata.provider
      : "Unknown";
  const provider =
    providerValue === "x"
      ? "X"
      : providerValue.charAt(0).toUpperCase() + providerValue.slice(1);
  const createdAt = formatDate(user.created_at, {
    fallback: "Not available",
    timeZone: "UTC",
  });
  const lastSignIn = formatDate(user.last_sign_in_at, {
    fallback: "Not available",
    timeZone: "UTC",
  });

  const details = [
    { label: "Name", value: name },
    { label: "Email", value: email },
    { label: "Sign-in method", value: provider },
    { label: "Joined", value: createdAt },
    { label: "Last sign-in", value: lastSignIn },
  ];

  return (
    <ProfileTabLayout user={user}>
      <section>
        <h2 className="mb-3 hidden text-sm font-semibold">Personal details</h2>
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">Your personal details</caption>
          <tbody>
            {details.map((detail) => (
              <tr className="border-b border-gray-200" key={detail.label}>
                <th
                  scope="row"
                  className="w-1/3 pb-3 pt-1 pr-4 font-semibold"
                >
                  {detail.label}
                </th>
                <td className="font-semibold">: {detail.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <div className="mt-12 hidden">
        <PasskeyDetails />
      </div>
    </ProfileTabLayout>
  );
}
