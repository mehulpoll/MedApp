"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Nfc, X } from "lucide-react";
import { supabase, track } from "@dtm/shared";
import { Button, Input, ErrorNote, cx } from "@/components/ui";
import { nfcSupported, readTag, normaliseTag } from "@/lib/nfc";

type Method = "nfc" | "typed";
interface ScanCtx { open: () => void; lookup: (tag: string, method: Method) => Promise<string | null> }
const Ctx = createContext<ScanCtx | null>(null);
export const useScan = () => { const c = useContext(Ctx); if (!c) throw new Error("no ScanProvider"); return c; };

const MESSAGES: Record<string, string> = {
  unknown_tag: "No patient has this tag ID. Check it and try again.",
  not_verified: "Your account isn't verified yet.",
  error: "Something went wrong. Check your connection and try again.",
};

export function ScanProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [show, setShow] = useState(false);

  /** Opens a patient by tag ID. Returns an error message, or null on success (and navigates). */
  const lookup = useCallback(async (raw: string, method: Method) => {
    const tag = normaliseTag(raw);
    if (!/^DTM-\d{4}-\d{4}$/.test(tag)) {
      track("doctor", "scan_result", { method, status: "bad_format" });
      return "Tag IDs look like DTM-1234-5678.";
    }
    const { data, error } = await supabase().rpc("open_patient_by_tag", { p_tag: tag, p_method: method });
    const status = error ? "error" : (data as { status: string }).status;
    track("doctor", "scan_result", { method, status });
    if (status !== "ok") return MESSAGES[status] ?? MESSAGES.error;
    setShow(false);
    router.push(`/patients/${(data as { patient_id: string }).patient_id}`);
    return null;
  }, [router]);

  const open = useCallback(() => { setShow(true); track("doctor", "scan_opened", { nfc: nfcSupported() }); }, []);

  return (
    <Ctx.Provider value={{ open, lookup }}>
      {children}
      {show && <ScanSheet onClose={() => setShow(false)} lookup={lookup} />}
    </Ctx.Provider>
  );
}

function ScanSheet({ onClose, lookup }: { onClose: () => void; lookup: ScanCtx["lookup"] }) {
  const [state, setState] = useState<"idle" | "listening" | "unsupported">(nfcSupported() ? "idle" : "unsupported");
  const [typed, setTyped] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const abort = useRef<AbortController | null>(null);

  async function listen() {
    setErr(""); setState("listening");
    abort.current = new AbortController();
    try {
      const tag = await readTag(abort.current.signal);
      if (!tag) {
        setErr("This tag doesn't carry a DTM ID. Type the ID printed on it instead.");
        supabase().rpc("log_failed_scan", { p_method: "nfc", p_reason: "no_dtm_id" });
        track("doctor", "scan_result", { method: "nfc", status: "no_dtm_id" });
        setState("idle"); return;
      }
      abort.current.abort();
      const problem = await lookup(tag, "nfc");
      if (problem) { setErr(problem); setState("idle"); }
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      setErr("NFC is off or permission was denied. Turn on NFC in your phone settings, or type the tag ID.");
      track("doctor", "scan_result", { method: "nfc", status: "permission_or_off" });
      setState("idle");
    }
  }

  useEffect(() => { if (nfcSupported()) listen(); return () => abort.current?.abort(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    const problem = await lookup(typed, "typed");
    setBusy(false);
    if (problem) setErr(problem);
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink/40" onClick={onClose}>
      <div className="w-full max-w-[440px] rounded-t-[28px] bg-surface px-6 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <span className="mx-auto h-1 w-10 rounded-full bg-line" />
        </div>
        <div className="relative mx-auto mt-6 grid size-34 place-items-center">
          {state === "listening" && <span className="absolute inset-0 animate-ping rounded-full bg-primary/15" />}
          <span className="absolute inset-0 rounded-full border-2 border-primary/15" />
          <span className="absolute inset-3 rounded-full border-2 border-primary/25" />
          <span className={cx("grid size-22 place-items-center rounded-full text-white", state === "unsupported" ? "bg-muted" : "bg-primary")}><Nfc className="size-10" /></span>
        </div>
        <p className="mt-5 text-center text-xl font-semibold">
          {state === "listening" ? "Ready to scan" : state === "unsupported" ? "Type the tag ID" : "Scan paused"}
        </p>
        <p className="mx-auto mt-2 max-w-[280px] text-center text-sm text-muted">
          {state === "listening" ? "Hold the patient’s card or sticker against the back of your phone."
            : state === "unsupported" ? "Tapping tags works in Chrome on Android. On this device, type the ID printed on the tag."
            : "Tap below to try again, or type the ID."}
        </p>
        {state === "idle" && <div className="mt-3 flex justify-center"><button onClick={listen} className="text-sm font-semibold text-primary">Scan again</button></div>}
        <form onSubmit={submit} className="mt-6 flex gap-2">
          <Input value={typed} onChange={(e) => { setTyped(e.target.value); setErr(""); }} placeholder="DTM-1234-5678" autoCapitalize="characters" aria-label="Tag ID" />
          <Button type="submit" disabled={busy || !typed.trim()} className="w-auto shrink-0 px-5">{busy ? "…" : "Open"}</Button>
        </form>
        {err && <div className="mt-3"><ErrorNote>{err}</ErrorNote></div>}
        <Button variant="outline" className="mt-6" onClick={onClose}><X className="mr-1 inline size-4" />Cancel</Button>
      </div>
    </div>
  );
}
