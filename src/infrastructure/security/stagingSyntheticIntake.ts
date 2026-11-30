/**
 * Staging-only, campaign-scoped synthetic public intake.
 *
 * Edge-safe (Web Crypto) so middleware can verify tokens.
 * Does NOT open HIGHWATER_PUBLIC_LAUNCH.
 */

import { isStagingSupabaseTarget } from "@/lib/environmentIdentity";

export const SYNTHETIC_INTAKE_COOKIE = "altus_staging_synthetic_intake";
export const SYNTHETIC_INTAKE_HEADER = "x-altus-synthetic-intake";
export const SYNTHETIC_INTAKE_CLOSED_CODE = "SYNTHETIC_INTAKE_CLOSED" as const;
export const SYNTHETIC_REJECTED_CODE = "SYNTHETIC_REJECTED" as const;

export type SyntheticCampaignRef = {
  organizationSlug: string;
  campaignSlug: string;
};

function envEnabled(): boolean {
  const flag = String(process.env.ALTUS_STAGING_SYNTHETIC_INTAKE_ENABLED ?? "true")
    .trim()
    .toLowerCase();
  if (flag === "false" || flag === "0" || flag === "off") return false;
  return Boolean(process.env.ALTUS_STAGING_SYNTHETIC_INTAKE_SECRET?.trim());
}

export function getSyntheticIntakeSecret(): string | null {
  const secret = process.env.ALTUS_STAGING_SYNTHETIC_INTAKE_SECRET?.trim();
  return secret || null;
}

export function getSyntheticCampaignAllowlist(): SyntheticCampaignRef[] {
  const raw =
    process.env.ALTUS_STAGING_SYNTHETIC_CAMPAIGN_ALLOWLIST?.trim() ||
    // Staging defaults: authorized life campaign + Highwater direct retirement assessment (synthetic only).
    "altus-test-org-a/rhp-fl-life-consultations-1794593237353-16a847e9,altus/retirement-opportunity";
  return raw
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const [organizationSlug, ...rest] = entry.split("/");
      const campaignSlug = rest.join("/");
      return {
        organizationSlug: (organizationSlug || "").toLowerCase(),
        campaignSlug: campaignSlug || "",
      };
    })
    .filter((e) => e.organizationSlug && e.campaignSlug);
}

export function isSyntheticCampaignAllowlisted(
  ref: SyntheticCampaignRef,
): boolean {
  const org = ref.organizationSlug.trim().toLowerCase();
  const camp = ref.campaignSlug.trim().toLowerCase();
  return getSyntheticCampaignAllowlist().some(
    (e) => e.organizationSlug === org && e.campaignSlug === camp,
  );
}

export function isSyntheticTestEmail(email: string): boolean {
  const e = email.trim().toLowerCase();
  return /^syn[.+a-z0-9_-]*@example\.invalid$/.test(e);
}

export function isStagingSyntheticIntakeActive(): boolean {
  return isStagingSupabaseTarget() && envEnabled();
}

type TokenPayload = {
  organizationSlug: string;
  campaignSlug: string;
  exp: number;
};

function bytesToBase64Url(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = "";
  for (let i = 0; i < arr.length; i++) binary += String.fromCharCode(arr[i]!);
  const b64 =
    typeof btoa === "function"
      ? btoa(binary)
      : Buffer.from(binary, "binary").toString("base64");
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
  const b64 = padded + pad;
  if (typeof atob === "function") {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(b64, "base64"));
}

async function hmacSign(body: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(body));
  return bytesToBase64Url(sig);
}

async function hmacVerify(
  body: string,
  sig: string,
  secret: string,
): Promise<boolean> {
  const expected = await hmacSign(body, secret);
  if (expected.length !== sig.length) return false;
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) {
    mismatch |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  }
  return mismatch === 0;
}

async function signPayload(
  payload: TokenPayload,
  secret: string,
): Promise<string> {
  const body = bytesToBase64Url(
    new TextEncoder().encode(JSON.stringify(payload)),
  );
  const sig = await hmacSign(body, secret);
  return `${body}.${sig}`;
}

async function verifyToken(
  token: string,
  secret: string,
): Promise<TokenPayload | null> {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  if (!(await hmacVerify(body, sig, secret))) return null;
  try {
    const json = new TextDecoder().decode(base64UrlToBytes(body));
    const payload = JSON.parse(json) as TokenPayload;
    if (!payload.organizationSlug || !payload.campaignSlug || !payload.exp) {
      return null;
    }
    if (payload.exp < Date.now()) return null;
    return {
      organizationSlug: String(payload.organizationSlug).toLowerCase(),
      campaignSlug: String(payload.campaignSlug).toLowerCase(),
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}

export async function mintSyntheticIntakeToken(
  ref: SyntheticCampaignRef,
  ttlMs = 60 * 60 * 1000,
): Promise<string | null> {
  if (!isStagingSyntheticIntakeActive()) return null;
  const secret = getSyntheticIntakeSecret();
  if (!secret) return null;
  if (!isSyntheticCampaignAllowlisted(ref)) return null;
  return signPayload(
    {
      organizationSlug: ref.organizationSlug.trim().toLowerCase(),
      campaignSlug: ref.campaignSlug.trim().toLowerCase(),
      exp: Date.now() + ttlMs,
    },
    secret,
  );
}

export function readSyntheticTokenFromRequest(request: {
  headers: Headers;
  cookies?: { get: (name: string) => { value: string } | undefined };
}): string | null {
  const header = request.headers.get(SYNTHETIC_INTAKE_HEADER)?.trim();
  if (header) return header;
  const cookie = request.cookies?.get(SYNTHETIC_INTAKE_COOKIE)?.value?.trim();
  return cookie || null;
}

export async function resolveSyntheticIntakeAuth(
  request: {
    headers: Headers;
    cookies?: { get: (name: string) => { value: string } | undefined };
  },
  ref?: SyntheticCampaignRef | null,
): Promise<{
  ok: boolean;
  code?: string;
  reason?: string;
  payload?: TokenPayload;
}> {
  if (!isStagingSupabaseTarget()) {
    return { ok: false, code: SYNTHETIC_INTAKE_CLOSED_CODE, reason: "not_staging" };
  }
  if (!envEnabled()) {
    return {
      ok: false,
      code: SYNTHETIC_INTAKE_CLOSED_CODE,
      reason: "synthetic_disabled",
    };
  }
  const secret = getSyntheticIntakeSecret();
  if (!secret) {
    return {
      ok: false,
      code: SYNTHETIC_INTAKE_CLOSED_CODE,
      reason: "secret_missing",
    };
  }
  const token = readSyntheticTokenFromRequest(request);
  if (!token) {
    return { ok: false, code: SYNTHETIC_INTAKE_CLOSED_CODE, reason: "missing_token" };
  }
  const payload = await verifyToken(token, secret);
  if (!payload) {
    return { ok: false, code: SYNTHETIC_REJECTED_CODE, reason: "invalid_token" };
  }
  if (!isSyntheticCampaignAllowlisted(payload)) {
    return {
      ok: false,
      code: SYNTHETIC_REJECTED_CODE,
      reason: "campaign_not_allowlisted",
    };
  }
  if (ref) {
    const org = ref.organizationSlug.trim().toLowerCase();
    const camp = ref.campaignSlug.trim().toLowerCase();
    if (payload.organizationSlug !== org || payload.campaignSlug !== camp) {
      return {
        ok: false,
        code: SYNTHETIC_REJECTED_CODE,
        reason: "campaign_mismatch",
      };
    }
  }
  return { ok: true, payload };
}

export function parseConsumerCampaignPath(
  pathname: string,
): SyntheticCampaignRef | null {
  const match = /^\/c\/([^/]+)\/([^/]+)\/?$/i.exec(pathname);
  if (!match?.[1] || !match[2]) return null;
  return {
    organizationSlug: decodeURIComponent(match[1]).toLowerCase(),
    campaignSlug: decodeURIComponent(match[2]).toLowerCase(),
  };
}
