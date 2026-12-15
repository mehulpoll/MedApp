"use client";

// Web NFC is only available in Chrome on Android.
type NdefRecord = { recordType: string; data?: DataView; encoding?: string };
type NdefReader = {
  scan: (opts?: { signal?: AbortSignal }) => Promise<void>;
  write: (msg: { records: { recordType: string; data: string }[] }) => Promise<void>;
  addEventListener: (type: "reading" | "readingerror", cb: (e: { message: { records: NdefRecord[] }; serialNumber?: string }) => void) => void;
};
declare global { interface Window { NDEFReader?: new () => NdefReader } }

export const nfcSupported = () => typeof window !== "undefined" && "NDEFReader" in window;

const TAG_RE = /DTM-\d{4}-\d{4}/i;

/** Starts listening for one tag. Resolves with the DTM tag ID found on it (or null if the tag has none). */
export function readTag(signal: AbortSignal): Promise<string | null> {
  return new Promise((resolve, reject) => {
    if (!window.NDEFReader) return reject(new Error("unsupported"));
    const reader = new window.NDEFReader();
    reader.addEventListener("reading", ({ message }) => {
      for (const r of message.records) {
        if (!r.data) continue;
        const text = new TextDecoder(r.encoding || "utf-8").decode(r.data);
        const m = text.match(TAG_RE);
        if (m) return resolve(m[0].toUpperCase());
      }
      resolve(null);
    });
    reader.addEventListener("readingerror", () => resolve(null));
    reader.scan({ signal }).catch(reject);
  });
}

export async function writeTag(id: string) {
  if (!window.NDEFReader) throw new Error("unsupported");
  await new window.NDEFReader().write({ records: [{ recordType: "text", data: id }] });
}

export const normaliseTag = (s: string) => {
  const d = s.replace(/[^0-9]/g, "");
  return d.length === 8 ? `DTM-${d.slice(0, 4)}-${d.slice(4)}` : s.trim().toUpperCase();
};
