// Web NFC helpers shared by the patient and doctor apps.
// Web NFC works only in Chrome on Android, on a page served over HTTPS, while the page is visible.

type NdefRecord = { recordType: string; data?: DataView; encoding?: string };
type NdefReading = { message: { records: NdefRecord[] }; serialNumber?: string };
export type NdefReaderLike = {
  scan: (opts?: { signal?: AbortSignal }) => Promise<void>;
  write: (msg: { records: { recordType: string; data: string }[] }, opts?: { signal?: AbortSignal; overwrite?: boolean }) => Promise<void>;
  addEventListener: (type: "reading" | "readingerror", cb: (e: NdefReading) => void) => void;
};
declare global { interface Window { NDEFReader?: new () => NdefReaderLike } }

export const nfcSupported = () => typeof window !== "undefined" && "NDEFReader" in window;

const TAG_RE = /DTM-\d{4}-\d{4}/i;

export const normaliseTag = (s: string) => {
  const d = s.replace(/[^0-9]/g, "");
  return d.length === 8 ? `DTM-${d.slice(0, 4)}-${d.slice(4)}` : s.trim().toUpperCase();
};

/** What went wrong, in words a doctor or patient can act on. */
export type NfcProblem = "timeout" | "permission" | "nfc_off" | "incompatible" | "moved" | "read_only" | "unsupported" | "not_visible" | "unknown";

export const NFC_PROBLEMS: Record<NfcProblem, { title: string; body: string }> = {
  timeout: { title: "No tag found", body: "The phone didn't detect a tag in 30 seconds. Hold the tag flat on the NFC spot (usually the middle of the back, near the camera) and keep it there for 2 seconds. Thick or metal phone cases can block NFC." },
  permission: { title: "NFC permission is blocked", body: "Chrome needs permission to use NFC for this site. Tap the lock icon next to the address, open Permissions, and allow NFC. Then try again." },
  nfc_off: { title: "NFC is turned off", body: "Turn on NFC in your phone's Settings (Connected devices or Connections → NFC), then try again." },
  incompatible: { title: "This tag type can't be written", body: "The phone detected the tag but can't store data on it. Use NTAG213, NTAG215 or NTAG216 stickers, cards or wristbands. Office access cards (MIFARE Classic) and 125 kHz cards don't work." },
  moved: { title: "The tag moved away", body: "The tag was taken away before writing finished. Hold it still against the phone for 2 seconds and try again." },
  read_only: { title: "This tag is locked", body: "The tag has been made read-only and can't be changed. Use a new, blank tag." },
  unsupported: { title: "NFC isn't available here", body: "Writing tags works in Chrome on an Android phone with NFC. On this device, note the ID down or copy it instead." },
  not_visible: { title: "Keep the app open", body: "NFC only works while this page is on screen. Keep the app open and the screen on, then try again." },
  unknown: { title: "Couldn't write the tag", body: "Something went wrong talking to the tag. Try again, or try a different tag." },
};

export function classifyNfcError(e: unknown, timedOut = false): NfcProblem {
  if (timedOut) return "timeout";
  const name = (e as Error)?.name ?? "";
  const msg = ((e as Error)?.message ?? "").toLowerCase();
  if (/read.?only|locked/.test(msg)) return "read_only";
  if (/disabled|not enabled|turned off|nfc setting/.test(msg) || name === "NotReadableError") return "nfc_off";
  if (name === "NotAllowedError") return /visib|focus|background/.test(msg) ? "not_visible" : "permission";
  if (name === "NotSupportedError") return /tag|compatib|format/.test(msg) ? "incompatible" : "unsupported";
  if (name === "NetworkError" || /lost|io error|transfer|connection/.test(msg)) return /compatib|format|not supported/.test(msg) ? "incompatible" : "moved";
  return "unknown";
}

const vibrate = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* ignore */ } };
export const buzzOk = () => vibrate(120);
export const buzzFail = () => vibrate([60, 80, 60]);

/** The link stored on a tag: tapping it on any Android phone opens the doctor app at this patient. */
export const tagLink = (doctorAppUrl: string, id: string) => `${doctorAppUrl.replace(/\/+$/, "")}/t/${id}`;

/**
 * Writes a DTM tag. With `url`, the tag carries a link (so a tap opens the doctor app even when it's closed);
 * otherwise plain text. Either way the ID is in the content. Waits up to `ms`; cancel with `signal`. Throws { problem }.
 */
export async function writeTagId(id: string, opts: { signal?: AbortSignal; ms?: number; url?: string } = {}): Promise<void> {
  if (!window.NDEFReader) throw { problem: "unsupported" as NfcProblem };
  const ctl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; ctl.abort(); }, opts.ms ?? 30000);
  const onAbort = () => ctl.abort();
  opts.signal?.addEventListener("abort", onAbort);
  try {
    const record = opts.url ? { recordType: "url", data: opts.url } : { recordType: "text", data: id };
    await new window.NDEFReader().write({ records: [record] }, { signal: ctl.signal, overwrite: true });
  } catch (e) {
    if (opts.signal?.aborted) throw { problem: "cancelled" };
    throw { problem: classifyNfcError(e, timedOut) };
  } finally { clearTimeout(timer); opts.signal?.removeEventListener("abort", onAbort); }
}

export interface TagReading { serial: string | null; dtmId: string | null; empty: boolean; texts: string[]; unreadable: boolean }

/** Reads the next tag held to the phone. Times out after `ms`. Throws { problem }. */
export function readTagInfo(opts: { signal?: AbortSignal; ms?: number } = {}): Promise<TagReading> {
  return new Promise((resolve, reject) => {
    if (!window.NDEFReader) return reject({ problem: "unsupported" });
    const ctl = new AbortController();
    let done = false, timedOut = false;
    const finish = (fn: () => void) => { if (done) return; done = true; clearTimeout(timer); ctl.abort(); fn(); };
    const timer = setTimeout(() => { timedOut = true; finish(() => reject({ problem: "timeout" })); }, opts.ms ?? 30000);
    opts.signal?.addEventListener("abort", () => finish(() => reject({ problem: "cancelled" })));
    const reader = new window.NDEFReader();
    reader.addEventListener("reading", ({ message, serialNumber }) => {
      const texts: string[] = [];
      for (const r of message.records) {
        if (!r.data) continue;
        try { texts.push(new TextDecoder(r.encoding || "utf-8").decode(r.data)); } catch { /* binary record */ }
      }
      const m = texts.join(" ").match(TAG_RE);
      finish(() => resolve({ serial: serialNumber || null, dtmId: m ? m[0].toUpperCase() : null, empty: message.records.length === 0, texts, unreadable: false }));
    });
    // A tag was detected but isn't NDEF formatted or can't be read (e.g. MIFARE Classic).
    reader.addEventListener("readingerror", () => finish(() => resolve({ serial: null, dtmId: null, empty: false, texts: [], unreadable: true })));
    reader.scan({ signal: ctl.signal }).catch((e) => finish(() => reject({ problem: classifyNfcError(e, timedOut) })));
  });
}
