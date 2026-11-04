"use client";

import { PasswordUpdateForm } from "@/components/auth/PasswordUpdateForm";

/** Invite / first-time password setup — shares secure update UI with recovery. */
export function SetPasswordForm({ configured }: { configured: boolean }) {
  return (
    <PasswordUpdateForm
      configured={configured}
      submitLabel="Save password"
      forgotPasswordHref="/login"
    />
  );
}
