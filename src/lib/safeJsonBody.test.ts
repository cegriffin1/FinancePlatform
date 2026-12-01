import { describe, expect, it } from "vitest";
import {
  JsonBodyLimitError,
  JsonBodyParseError,
  readJsonBodyWithLimit,
} from "@/lib/safeJsonBody";

function jsonRequest(body: string, extras?: { contentLength?: string }) {
  const headers = new Headers({ "content-type": "application/json" });
  if (extras?.contentLength != null) {
    headers.set("content-length", extras.contentLength);
  }
  return new Request("http://localhost/test", {
    method: "POST",
    headers,
    body,
  });
}

describe("readJsonBodyWithLimit", () => {
  it("parses small JSON bodies", async () => {
    const req = jsonRequest(JSON.stringify({ ok: true, n: 1 }));
    await expect(readJsonBodyWithLimit(req, 1024)).resolves.toEqual({
      ok: true,
      n: 1,
    });
  });

  it("rejects oversized Content-Length before reading", async () => {
    const req = jsonRequest("{}", { contentLength: "999999" });
    await expect(readJsonBodyWithLimit(req, 100)).rejects.toBeInstanceOf(
      JsonBodyLimitError,
    );
  });

  it("rejects oversized streamed payloads", async () => {
    const big = JSON.stringify({ pad: "x".repeat(2_000) });
    const req = jsonRequest(big);
    await expect(readJsonBodyWithLimit(req, 500)).rejects.toBeInstanceOf(
      JsonBodyLimitError,
    );
  });

  it("rejects invalid JSON under the limit", async () => {
    const req = jsonRequest("{not-json");
    await expect(readJsonBodyWithLimit(req, 1024)).rejects.toBeInstanceOf(
      JsonBodyParseError,
    );
  });
});
