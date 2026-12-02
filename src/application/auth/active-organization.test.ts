import { describe, expect, it } from "vitest";
import {
  resolveActiveMembership,
  workspaceDisplayName,
} from "./activeOrganization";

const ALTUS = {
  id: "mem-altus",
  organization_id: "org-altus",
  updated_at: "2026-10-15T00:00:00Z",
  org_slug: "altus",
  org_name: "ALTUS",
};
const RHP = {
  id: "mem-rhp",
  organization_id: "org-rhp",
  updated_at: "2026-11-19T00:00:00Z",
  org_slug: "rhp-insurance",
  org_name: "RHP Insurance",
};

describe("activeOrganization", () => {
  it("defaults to ALTUS even when RHP was updated more recently", () => {
    expect(resolveActiveMembership([RHP, ALTUS], null)?.organization_id).toBe(
      "org-altus",
    );
  });

  it("honors an authorized preferred organization cookie", () => {
    expect(
      resolveActiveMembership([ALTUS, RHP], "org-rhp")?.organization_id,
    ).toBe("org-rhp");
  });

  it("ignores preferred org when the user is not a member", () => {
    expect(
      resolveActiveMembership([ALTUS], "org-rhp")?.organization_id,
    ).toBe("org-altus");
  });

  it("labels Highwater Capital and RHP workspaces clearly", () => {
    expect(workspaceDisplayName({ slug: "altus", name: "ALTUS" })).toBe(
      "Highwater Capital — ALTUS",
    );
    expect(
      workspaceDisplayName({ slug: "rhp-insurance", name: "RHP Insurance" }),
    ).toBe("RHP Insurance");
  });
});
