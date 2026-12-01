/**
 * Read JSON request bodies with hard size limits before Zod parse.
 * Mitigates Zod collection memory exhaustion (GHSA-mrhx-c7xc-m3w5) and
 * oversized public payloads without requiring a Zod 4 upgrade.
 */

export const DEFAULT_PUBLIC_JSON_BODY_LIMIT_BYTES = 32_768; // 32 KiB
export const STRICT_PUBLIC_JSON_BODY_LIMIT_BYTES = 16_384; // 16 KiB

export class JsonBodyLimitError extends Error {
  readonly status = 413;
  constructor(message = "Request body too large") {
    super(message);
    this.name = "JsonBodyLimitError";
  }
}

export class JsonBodyParseError extends Error {
  readonly status = 400;
  constructor(message = "Invalid JSON body") {
    super(message);
    this.name = "JsonBodyParseError";
  }
}

function contentLengthBytes(request: Request): number | null {
  const raw = request.headers.get("content-length");
  if (!raw) return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

/**
 * Reads and parses JSON with Content-Length pre-check + streamed byte cap.
 */
export async function readJsonBodyWithLimit(
  request: Request,
  limitBytes = DEFAULT_PUBLIC_JSON_BODY_LIMIT_BYTES,
): Promise<unknown> {
  const declared = contentLengthBytes(request);
  if (declared != null && declared > limitBytes) {
    throw new JsonBodyLimitError();
  }

  const reader = request.body?.getReader();
  if (!reader) {
    // Some runtimes buffer already; fall back to text with length check.
    const text = await request.text();
    if (new TextEncoder().encode(text).byteLength > limitBytes) {
      throw new JsonBodyLimitError();
    }
    if (!text.trim()) return {};
    try {
      return JSON.parse(text) as unknown;
    } catch {
      throw new JsonBodyParseError();
    }
  }

  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > limitBytes) {
      try {
        await reader.cancel();
      } catch {
        /* ignore */
      }
      throw new JsonBodyLimitError();
    }
    chunks.push(value);
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const text = new TextDecoder("utf-8").decode(merged);
  if (!text.trim()) return {};
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new JsonBodyParseError();
  }
}

export function jsonBodyErrorResponse(error: unknown): Response | null {
  if (error instanceof JsonBodyLimitError) {
    return Response.json({ error: error.message }, { status: 413 });
  }
  if (error instanceof JsonBodyParseError) {
    return Response.json({ error: error.message }, { status: 400 });
  }
  return null;
}
