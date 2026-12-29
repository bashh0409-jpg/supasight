export function isDeletedUserAuthError(error: unknown) {
  return (
    error instanceof Error &&
    (error.message.includes("User from sub claim in JWT does not exist") ||
      ("code" in error && error.code === "user_not_found"))
  );
}
