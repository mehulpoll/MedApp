"use client";

import { readTagInfo } from "@dtm/shared";
export { nfcSupported, normaliseTag } from "@dtm/shared";

/** Starts listening for one tag. Resolves with the DTM tag ID found on it (or null if the tag has none). */
export async function readTag(signal: AbortSignal): Promise<string | null> {
  try {
    const r = await readTagInfo({ signal, ms: 10 * 60 * 1000 });
    return r.dtmId;
  } catch (e) {
    const p = (e as { problem?: string }).problem;
    const err = new Error(p ?? "nfc");
    err.name = p === "cancelled" ? "AbortError" : "NfcError";
    throw err;
  }
}
