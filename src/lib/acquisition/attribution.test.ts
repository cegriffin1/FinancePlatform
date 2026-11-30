import { describe, expect, it } from "vitest";
import {
  inferAcquisitionChannel,
  platformKeyFromAttribution,
  readAcquisitionAttribution,
} from "./attribution";

describe("acquisition attribution", () => {
  it("captures Google Ads click IDs as first-class fields", () => {
    const attr = readAcquisitionAttribution({
      search:
        "?utm_source=google&utm_medium=cpc&utm_campaign=fl-life&gclid=GCLID1&gbraid=GB1&wbraid=WB1",
      referrer: null,
      pathname: "/c/rhp-insurance/fl-life-consultations",
    });
    expect(attr.gclid).toBe("GCLID1");
    expect(attr.gbraid).toBe("GB1");
    expect(attr.wbraid).toBe("WB1");
    expect(attr.utm_term).toBeNull();
    expect(attr.source_channel).toBe("google_ads");
    expect(attr.channel).toBe("google_ads");
    expect(attr.altus_click_id).toBe("GCLID1");
  });

  it("maps Google Business Profile and organic search", () => {
    expect(
      inferAcquisitionChannel({
        channel: "google_business",
        utm_source: "google",
        utm_medium: "local",
      }),
    ).toBe("google_business");
    expect(
      inferAcquisitionChannel({
        utm_source: "google",
        utm_medium: "organic",
      }),
    ).toBe("google_organic");
  });

  it("infers organic Google from referrer when UTMs absent", () => {
    expect(
      inferAcquisitionChannel({
        referrer: "https://www.google.com/",
      }),
    ).toBe("google_organic");
    expect(
      inferAcquisitionChannel({
        referrer: "https://maps.google.com/",
      }),
    ).toBe("google_business");
  });

  it("preserves social platforms and distinguishes YouTube paid", () => {
    expect(
      inferAcquisitionChannel({ utm_source: "facebook", utm_medium: "social" }),
    ).toBe("facebook");
    expect(
      inferAcquisitionChannel({
        utm_source: "youtube",
        utm_medium: "cpc",
        utm_content: "paid_video",
      }),
    ).toBe("youtube_paid");
    expect(
      inferAcquisitionChannel({
        utm_source: "youtube",
        utm_medium: "social",
      }),
    ).toBe("youtube");
  });

  it("treats gclid-only traffic as google_ads", () => {
    expect(inferAcquisitionChannel({ gclid: "abc" })).toBe("google_ads");
    expect(
      platformKeyFromAttribution({ gclid: "abc", utm_source: null }),
    ).toBe("google_ads");
  });

  it("supports DIRECT_ASSESSMENT defaults without clobbering Google signals", () => {
    const direct = readAcquisitionAttribution({
      search: "",
      trafficSource: "DIRECT_ASSESSMENT",
      pathname: "/",
    });
    expect(direct.utm_source).toBe("DIRECT_ASSESSMENT");

    const google = readAcquisitionAttribution({
      search: "?gclid=X",
      trafficSource: "DIRECT_ASSESSMENT",
      pathname: "/",
    });
    expect(google.source_channel).toBe("google_ads");
    expect(google.gclid).toBe("X");
  });
});
