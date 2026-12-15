"use client";

import { useState } from "react";
import { Tag as TagIcon, Nfc, CreditCard, Copy, Check, Share2, Plus } from "lucide-react";
import { supabase, track, type Tag } from "@dtm/shared";
import { Card, IconTile, Pill, cx } from "@/components/ui";

// Minimal Web NFC typing (Chrome on Android only).
declare global {
  interface Window { NDEFReader?: new () => { write: (msg: { records: { recordType: string; data: string }[] }) => Promise<void> } }
}

export function TagCard({ patientId, tags, onChange }: { patientId: string; tags: Tag[]; onChange: () => void }) {
  const [copied, setCopied] = useState<string | null>(null);
  const [writing, setWriting] = useState<string | null>(null);
  const [note, setNote] = useState<string>("");
  const nfcSupported = typeof window !== "undefined" && "NDEFReader" in window;
  const active = tags.filter((t) => t.active);

  async function copy(id: string) {
    await navigator.clipboard.writeText(id);
    setCopied(id); setTimeout(() => setCopied(null), 1500);
    track("patient", "tag_id_copied");
  }

  async function share() {
    const id = active[0]?.id;
    if (!id) return;
    const text = `My DTM tag ID is ${id}. Open it in the MedTag app to see my medical summary.`;
    if (navigator.share) {
      try { await navigator.share({ title: "My DTM tag ID", text }); track("patient", "tag_id_shared", { via: "share_sheet" }); } catch { /* cancelled */ }
    } else {
      await navigator.clipboard.writeText(text); setNote("Copied a message with your tag ID."); track("patient", "tag_id_shared", { via: "clipboard" });
    }
  }

  async function writeNfc(id: string) {
    if (!window.NDEFReader) return;
    setWriting(id); setNote("Hold your phone against the NFC sticker or wristband…");
    try {
      await new window.NDEFReader().write({ records: [{ recordType: "text", data: id }] });
      await supabase().rpc("mark_tag_written", { p_tag: id });
      setNote("Done — your tag now carries this ID."); track("patient", "tag_written_nfc", { success: true }); onChange();
    } catch {
      setNote("Couldn't write the tag. Make sure NFC is on and try again."); track("patient", "tag_written_nfc", { success: false });
    } finally { setWriting(null); }
  }

  async function addTag() {
    const { error } = await supabase().rpc("add_tag", { p_patient: patientId, p_kind: "nfc_sticker" });
    if (!error) { track("patient", "tag_added"); onChange(); }
  }

  return (
    <Card className="space-y-3">
      <div className="flex items-center gap-3">
        <IconTile icon={TagIcon} size={36} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">My Tag IDs</p>
          <p className="text-[13px] text-muted">Give this ID to a doctor so they can open your records</p>
        </div>
      </div>
      {active.length === 0 && <p className="rounded-xl bg-bg px-3 py-3 text-sm text-muted">No tag linked yet.</p>}
      {active.map((t) => {
        const Icon = t.kind === "nfc_card" || t.kind === "qr_card" ? CreditCard : Nfc;
        return (
          <div key={t.id} className="flex items-center gap-3 rounded-xl bg-bg px-3 py-2.5">
            <Icon className="size-5 shrink-0 text-muted" />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted">{t.kind === "nfc_card" ? "NFC card" : t.kind === "nfc_sticker" ? "NFC sticker" : t.kind === "qr_card" ? "QR card" : "NFC wristband"}</p>
              <p className="font-mono text-[15px] font-medium tracking-wide">{t.id}</p>
            </div>
            {t.written_at ? <Pill tone="green">Active</Pill> : nfcSupported ? (
              <button onClick={() => writeNfc(t.id)} disabled={!!writing} className="rounded-full bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary">
                {writing === t.id ? "Writing…" : "Write to tag"}
              </button>
            ) : <Pill tone="neutral">ID only</Pill>}
            <button onClick={() => copy(t.id)} aria-label={`Copy ${t.id}`} className="p-1 text-primary">
              {copied === t.id ? <Check className="size-5" /> : <Copy className="size-5" />}
            </button>
          </div>
        );
      })}
      {note && <p className={cx("text-[13px]", note.startsWith("Couldn't") ? "text-sos" : "text-muted")}>{note}</p>}
      <div className="flex justify-between text-[13px] font-semibold text-primary">
        <button onClick={share} className="flex items-center gap-1.5"><Share2 className="size-4" /> Share ID</button>
        <button onClick={addTag} className="flex items-center gap-1"><Plus className="size-4" /> Link a new tag</button>
      </div>
    </Card>
  );
}
