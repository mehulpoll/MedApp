"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Nfc, Check, X, AlertTriangle, ScanLine, Copy, HelpCircle } from "lucide-react";
import {
  supabase, track, nfcSupported, writeTagId, tagLink, readTagInfo, buzzOk, buzzFail, NFC_PROBLEMS, type NfcProblem, type TagReading,
} from "@dtm/shared";

type State =
  | { s: "waiting"; until: number }
  | { s: "written" }
  | { s: "testing"; until: number }
  | { s: "tested"; r: TagReading }
  | { s: "error"; p: NfcProblem; during: "write" | "test" };

const SECONDS = 30;

/** NFC can only be detected in the browser; null until then, so server and client render the same first. */
export function useNfcSupported() {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => setOk(nfcSupported()), []);
  return ok;
}

/**
 * "Write to NFC tag" button + full-screen sheet that shows every step:
 * waiting for a tag (with countdown), written, optional read-back test, or a specific error.
 */
export function WriteTag({ tag, app, onWritten, guideHref, label = "Write to NFC tag", compact = false }: {
  tag: string; app: "doctor" | "patient"; onWritten?: () => void; guideHref?: string; label?: string; compact?: boolean;
}) {
  const [state, setState] = useState<State | null>(null);
  const [copied, setCopied] = useState(false);
  const ctl = useRef<AbortController | null>(null);
  const [, tick] = useState(0);
  const supported = useNfcSupported();

  useEffect(() => {
    if (!state || (state.s !== "waiting" && state.s !== "testing")) return;
    const t = setInterval(() => tick((n) => n + 1), 250);
    return () => clearInterval(t);
  }, [state]);
  useEffect(() => () => ctl.current?.abort(), []);

  async function write() {
    ctl.current?.abort();
    ctl.current = new AbortController();
    setState({ s: "waiting", until: Date.now() + SECONDS * 1000 });
    track(app, "tag_write_started");
    try {
      const base = process.env.NEXT_PUBLIC_DOCTOR_APP_URL;
      await writeTagId(tag, { signal: ctl.current.signal, ms: SECONDS * 1000, url: base ? tagLink(base, tag) : undefined });
      buzzOk();
      setState({ s: "written" });
      track(app, "tag_written_nfc", { success: true });
      // Recording it is separate from writing: a failure here doesn't mean the tag wasn't written.
      const { error } = await supabase().rpc("mark_tag_written", { p_tag: tag });
      if (!error) onWritten?.();
    } catch (e) {
      const p = (e as { problem: NfcProblem | "cancelled" }).problem;
      if (p === "cancelled") return;
      buzzFail();
      setState({ s: "error", p, during: "write" });
      track(app, "tag_written_nfc", { success: false, problem: p });
    }
  }

  async function test() {
    ctl.current?.abort();
    ctl.current = new AbortController();
    setState({ s: "testing", until: Date.now() + SECONDS * 1000 });
    try {
      const r = await readTagInfo({ signal: ctl.current.signal, ms: SECONDS * 1000 });
      r.dtmId === tag ? buzzOk() : buzzFail();
      setState({ s: "tested", r });
      track(app, "tag_tested", { match: r.dtmId === tag, unreadable: r.unreadable });
    } catch (e) {
      const p = (e as { problem: NfcProblem | "cancelled" }).problem;
      if (p === "cancelled") return;
      buzzFail();
      setState({ s: "error", p, during: "test" });
    }
  }

  function close() { ctl.current?.abort(); setState(null); }

  if (supported === null) return null;
  if (!supported) return (
    <div className="space-y-2">
      <button onClick={() => { navigator.clipboard?.writeText(tag); setCopied(true); }} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 font-semibold text-white">
        <Copy className="size-5" />{copied ? "Copied" : "Copy tag ID"}
      </button>
      <p className="text-center text-[13px] text-muted">Writing NFC tags works in Chrome on an Android phone.</p>
    </div>
  );

  const left = state && "until" in state ? Math.max(0, Math.ceil((state.until - Date.now()) / 1000)) : 0;

  return (
    <>
      {compact ? (
        <button onClick={write} className="rounded-full bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary">{label}</button>
      ) : (
        <button onClick={write} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 font-semibold text-white"><Nfc className="size-5" />{label}</button>
      )}

      {state && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50" role="dialog" aria-modal="true" aria-labelledby="wt-title">
          <div className="w-full max-w-[440px] rounded-t-[28px] bg-surface px-6 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-6 text-center">
            {(state.s === "waiting" || state.s === "testing") && <>
              <Pulse />
              <h2 id="wt-title" className="mt-5 text-xl font-semibold">{state.s === "waiting" ? "Hold the tag to your phone" : "Tap the tag again to test it"}</h2>
              <p className="mx-auto mt-2 max-w-[300px] text-sm text-muted">
                {state.s === "waiting"
                  ? <>Place a blank NFC tag flat on the back of the phone, near the camera, and keep it still. Writing <b className="font-mono text-ink">{tag}</b>.</>
                  : "Take the tag away, then hold it to the back of the phone once more."}
              </p>
              <p className="mt-4 text-[13px] font-semibold text-primary" aria-live="polite">Waiting for a tag… {left}s</p>
              <button onClick={close} className="mt-5 w-full rounded-2xl border border-line py-3 font-semibold">Cancel</button>
            </>}

            {state.s === "written" && <>
              <Badge ok />
              <h2 id="wt-title" className="mt-4 text-xl font-semibold">Tag written</h2>
              <p className="mx-auto mt-2 max-w-[300px] text-sm text-muted">The tag now carries <b className="font-mono text-ink">{tag}</b>. Test it once to be sure it reads back.</p>
              <button onClick={test} className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 font-semibold text-white"><ScanLine className="size-5" />Test the tag</button>
              <button onClick={close} className="mt-2 w-full rounded-2xl border border-line py-3 font-semibold">Done</button>
            </>}

            {state.s === "tested" && (state.r.dtmId === tag ? <>
              <Badge ok />
              <h2 id="wt-title" className="mt-4 text-xl font-semibold">Tag works</h2>
              <p className="mx-auto mt-2 max-w-[300px] text-sm text-muted">It reads back as <b className="font-mono text-ink">{tag}</b>{state.r.serial ? <> (chip {state.r.serial})</> : null}. Give it to the patient.</p>
              <button onClick={close} className="mt-5 w-full rounded-2xl bg-primary py-3 font-semibold text-white">Done</button>
            </> : <>
              <Badge />
              <h2 id="wt-title" className="mt-4 text-xl font-semibold">{state.r.unreadable ? "Tag couldn't be read" : state.r.dtmId ? "That tag has a different ID" : "That tag is empty"}</h2>
              <p className="mx-auto mt-2 max-w-[300px] text-sm text-muted">
                {state.r.unreadable ? NFC_PROBLEMS.incompatible.body
                  : state.r.dtmId ? <>It carries <b className="font-mono text-ink">{state.r.dtmId}</b>, not {tag}. Did you tap a different tag? Write it again.</>
                  : "Nothing was saved on it. Write it again and keep the tag still until you see “Tag written”."}
              </p>
              <button onClick={write} className="mt-5 w-full rounded-2xl bg-primary py-3 font-semibold text-white">Write again</button>
              <button onClick={close} className="mt-2 w-full rounded-2xl border border-line py-3 font-semibold">Close</button>
            </>)}

            {state.s === "error" && <>
              <Badge />
              <h2 id="wt-title" className="mt-4 text-xl font-semibold">{NFC_PROBLEMS[state.p].title}</h2>
              <p className="mx-auto mt-2 max-w-[320px] text-sm text-muted">{NFC_PROBLEMS[state.p].body}</p>
              {state.during === "write" && <p className="mt-2 text-[13px] text-muted">Nothing was saved on the tag.</p>}
              <button onClick={state.during === "write" ? write : test} className="mt-5 w-full rounded-2xl bg-primary py-3 font-semibold text-white">Try again</button>
              {guideHref && <Link href={guideHref} onClick={close} className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl border border-line py-3 font-semibold"><HelpCircle className="size-5" />NFC help</Link>}
              <button onClick={close} className="mt-2 w-full py-2 text-sm font-semibold text-muted">Close</button>
            </>}
          </div>
        </div>
      )}
    </>
  );
}

function Pulse() {
  return (
    <div className="relative mx-auto grid size-32 place-items-center">
      <span className="absolute inset-0 animate-ping rounded-full bg-primary/15" />
      <span className="absolute inset-0 rounded-full border-2 border-primary/15" />
      <span className="absolute inset-3 rounded-full border-2 border-primary/25" />
      <span className="grid size-20 place-items-center rounded-full bg-primary text-white"><Nfc className="size-9" /></span>
    </div>
  );
}

function Badge({ ok = false }: { ok?: boolean }) {
  return (
    <span className={`mx-auto grid size-20 place-items-center rounded-full ${ok ? "bg-green-soft text-green" : "bg-sos-soft text-sos"}`}>
      {ok ? <Check className="size-10" strokeWidth={2.5} /> : <AlertTriangle className="size-9" />}
    </span>
  );
}

/** Reads any tag and says what's on it. For checking cards before handing them out. */
export function TagChecker({ onFound }: { onFound?: (r: TagReading) => void }) {
  const [st, setSt] = useState<{ s: "idle" } | { s: "reading" } | { s: "done"; r: TagReading } | { s: "error"; p: NfcProblem }>({ s: "idle" });
  const ctl = useRef<AbortController | null>(null);
  useEffect(() => () => ctl.current?.abort(), []);
  const supported = useNfcSupported();
  if (supported === null) return null;
  if (!supported) return <p className="rounded-xl bg-bg px-3 py-3 text-sm text-muted">{NFC_PROBLEMS.unsupported.body}</p>;
  async function go() {
    ctl.current?.abort(); ctl.current = new AbortController();
    setSt({ s: "reading" });
    try { const r = await readTagInfo({ signal: ctl.current.signal, ms: SECONDS * 1000 }); r.unreadable ? buzzFail() : buzzOk(); setSt({ s: "done", r }); onFound?.(r); }
    catch (e) { const p = (e as { problem: NfcProblem | "cancelled" }).problem; if (p !== "cancelled") { buzzFail(); setSt({ s: "error", p }); } }
  }
  return (
    <div className="space-y-3">
      {st.s === "reading" ? (
        <div className="flex items-center gap-3 rounded-xl bg-primary-soft px-4 py-3 text-sm font-semibold text-primary">
          <Nfc className="size-5 animate-pulse" />Hold a tag to the back of the phone…
          <button onClick={() => { ctl.current?.abort(); setSt({ s: "idle" }); }} className="ml-auto" aria-label="Stop"><X className="size-5" /></button>
        </div>
      ) : (
        <button onClick={go} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-line py-3 font-semibold"><ScanLine className="size-5 text-primary" />Check a tag</button>
      )}
      {st.s === "done" && (
        <div className={`rounded-xl px-4 py-3 text-sm ${st.r.dtmId ? "bg-green-soft" : st.r.unreadable ? "bg-sos-soft" : "bg-amber-soft"}`} role="status">
          <p className="font-semibold">
            {st.r.dtmId ? <>DTM tag: <span className="font-mono">{st.r.dtmId}</span></> : st.r.unreadable ? "Unsupported tag type" : st.r.empty ? "Blank tag, ready to write" : "Tag has other data (no DTM ID)"}
          </p>
          <p className="mt-0.5 text-[13px] text-ink/80">
            {st.r.unreadable ? "The phone sees it but can't read or write it. Use NTAG213/215/216 tags."
              : st.r.dtmId ? "This tag opens a DTM medical record."
              : st.r.empty ? "It can be written with a patient's ID."
              : `It contains: “${st.r.texts.join(" ").slice(0, 60) || "non-text data"}”. Writing will replace it.`}
            {st.r.serial && <span className="block text-xs text-muted">Chip serial {st.r.serial}</span>}
          </p>
        </div>
      )}
      {st.s === "error" && <p className="rounded-xl bg-sos-soft px-4 py-3 text-sm" role="alert"><b>{NFC_PROBLEMS[st.p].title}.</b> {NFC_PROBLEMS[st.p].body}</p>}
    </div>
  );
}
