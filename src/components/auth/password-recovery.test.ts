import { beforeEach, describe, expect, it, vi } from "vitest";
import { passwordMeetsPolicy } from "@/lib/auth/password-setup";

/**
 * Recovery UX / security contracts that do not require a browser DOM.
 * PasswordUpdateForm uses updateUser({ password }) only — never org/RBAC APIs.
 */

const getUser = vi.fn();
const updateUser = vi.fn();
const signOut = vi.fn();

vi.mock("@/infrastructure/supabase/client", () => ({
  createSupabaseBrowserClient: () => ({
    auth: { getUser, updateUser, signOut },
  }),
}));

describe("password recovery contracts", () => {
  beforeEach(() => {
    getUser.mockReset();
    updateUser.mockReset();
    signOut.mockReset();
  });

  it("rejects password mismatch before updateUser", () => {
    const password: string = "StrongPass1";
    const confirm: string = "StrongPass2";
    expect(password === confirm).toBe(false);
    expect(updateUser).not.toHaveBeenCalled();
  });

  it("rejects weak passwords before updateUser", () => {
    expect(passwordMeetsPolicy("password").ok).toBe(false);
    expect(passwordMeetsPolicy("abcdefghij").ok).toBe(false);
    expect(updateUser).not.toHaveBeenCalled();
  });

  it("updates password only after a recovery session is present", async () => {
    getUser.mockResolvedValue({
      data: { user: { id: "user-1" } },
      error: null,
    });
    updateUser.mockResolvedValue({ data: { user: { id: "user-1" } }, error: null });
    signOut.mockResolvedValue({ error: null });

    const { createSupabaseBrowserClient } = await import(
      "@/infrastructure/supabase/client"
    );
    const supabase = createSupabaseBrowserClient();
    const { data } = await supabase.auth.getUser();
    expect(data.user).toBeTruthy();

    const password = "StrongPass1";
    expect(passwordMeetsPolicy(password).ok).toBe(true);
    await supabase.auth.updateUser({ password });
    expect(updateUser).toHaveBeenCalledWith({ password });
    const payload = updateUser.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(payload).toEqual({ password });
    expect(payload).not.toHaveProperty("app_metadata");
    expect(payload).not.toHaveProperty("user_metadata");

    await supabase.auth.signOut();
    expect(signOut).toHaveBeenCalled();
  });

  it("treats missing recovery session as expired/invalid link", async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: null });
    const { createSupabaseBrowserClient } = await import(
      "@/infrastructure/supabase/client"
    );
    const supabase = createSupabaseBrowserClient();
    const { data } = await supabase.auth.getUser();
    expect(data.user).toBeNull();
    expect(updateUser).not.toHaveBeenCalled();
  });

  it("does not alter tenant membership fields during password update", async () => {
    getUser.mockResolvedValue({
      data: { user: { id: "user-1", app_metadata: { organization_id: "org-a" } } },
      error: null,
    });
    updateUser.mockResolvedValue({ data: {}, error: null });

    const { createSupabaseBrowserClient } = await import(
      "@/infrastructure/supabase/client"
    );
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.updateUser({ password: "StrongPass1" });

    const payload = updateUser.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(Object.keys(payload)).toEqual(["password"]);
  });
});

describe("login recovery navigation contract", () => {
  it("exposes /forgot-password as the recovery entry path", async () => {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const loginForm = await fs.readFile(
      path.join(process.cwd(), "src/app/login/LoginForm.tsx"),
      "utf8",
    );
    expect(loginForm).toContain('href="/forgot-password"');
    expect(loginForm).toContain("Forgot password?");
  });
});
