"use client";

import Link from "next/link";
import { Smartphone, Tag, PenLine, ScanLine, Wrench, CheckCircle2 } from "lucide-react";
import { Screen, Card } from "@/components/ui";
import { AppBar } from "@/components/Header";
import { TagChecker, useNfcSupported } from "@/components/WriteTag";
import { useScreen } from "@/lib/session";

function Step({ icon: Icon, title, children }: { icon: typeof Tag; title: string; children: React.ReactNode }) {
  return (
    <Card className="p-5">
      <p className="flex items-center gap-2 font-semibold"><Icon className="size-5 text-primary" />{title}</p>
      <div className="mt-2 space-y-2 text-sm leading-6 text-ink/85">{children}</div>
    </Card>
  );
}

const TROUBLE: [string, string][] = [
  ["Nothing happens when I hold the tag", "Find your phone's NFC spot: slide the tag slowly around the back, starting near the camera. Remove thick or metal cases. Hold it still for 2 seconds."],
  ["“NFC is turned off”", "Settings → Connected devices (or Connections) → NFC → on."],
  ["“NFC permission is blocked”", "In Chrome, tap the lock icon by the address → Permissions → NFC → Allow."],
  ["“This tag type can't be written”", "The card isn't an NTAG chip (often MIFARE Classic office cards). Use NTAG213/215/216."],
  ["“This tag is locked”", "Someone made it read-only. Use a new tag."],
  ["The tag opens a website or app instead", "That tag already has a link on it. Write the DTM ID over it from this app."],
];

export default function NfcHelp() {
  useScreen("help_nfc");
  const ok = useNfcSupported();
  return (
    <Screen withTabs>
      <AppBar title="Using NFC tags" back />
      {ok !== null && <div className={`mb-4 flex items-start gap-3 rounded-2xl px-4 py-3 text-sm ${ok ? "bg-green-soft" : "bg-amber-soft"}`} role="status">
        <CheckCircle2 className={`size-5 shrink-0 ${ok ? "text-green" : "text-amber"}`} />
        <p>{ok ? "This phone and browser can read and write NFC tags." : "This browser can't use NFC. Open the app in Chrome on an Android phone with NFC to tap and write tags. You can still type tag IDs here."}</p>
      </div>}

      <div className="space-y-4">
        <Step icon={Smartphone} title="1. Set up the phone">
          <p>Use an Android phone with NFC, in <b>Chrome</b>. Turn on NFC in Settings. In Chrome, open the menu and tap <b>Add to Home screen</b> so MedTag opens like an app.</p>
          <p>The first time you scan or write, Chrome asks to allow NFC. Tap <b>Allow</b>.</p>
        </Step>

        <Step icon={Tag} title="2. Get the right tags">
          <p>Buy <b>NTAG213, NTAG215 or NTAG216</b> tags (also sold as “NFC Forum Type 2”). Stickers, PVC cards and wristbands all work. NTAG213 is cheapest and holds a DTM ID easily.</p>
          <p>Avoid “MIFARE Classic 1K” cards and 125 kHz “RFID” cards: most phones can't write them.</p>
        </Step>

        <Step icon={ScanLine} title="3. Check a tag (optional)">
          <p>Tap below, then hold any tag to the back of the phone. It tells you if the tag is blank, already has a DTM ID, or can't be used.</p>
          <TagChecker />
        </Step>

        <Step icon={PenLine} title="4. Write a patient's tag">
          <p><b>New patient:</b> on <Link href="/new" className="font-semibold text-primary">New</Link>, create the patient, then tap <b>Write to NFC tag</b> and hold a blank tag to the phone until you see <b>Tag written</b> and feel a short buzz.</p>
          <p><b>Existing patient or lost card:</b> on <Link href="/new" className="font-semibold text-primary">New</Link>, open <b>Write an existing ID to a tag</b> and type their ID (DTM-1234-5678).</p>
          <p>Then tap <b>Test the tag</b> and hold it once more. <b>Tag works</b> means it's ready to hand over.</p>
          <p>The tag stores a link such as <span className="font-mono text-[13px]">medapp-doctor.vercel.app/t/DTM-1234-5678</span>, so tapping it on an unlocked phone opens the patient even when MedTag is closed.</p>
        </Step>

        <Step icon={ScanLine} title="5. Open a patient by tag">
          <p>Tap the scan button in the middle of the bottom bar, then hold the patient's tag to the phone. Their record opens, and you get 10 days of access. If tapping doesn't work, type the ID printed on the card.</p>
        </Step>

        <Step icon={Wrench} title="If something goes wrong">
          <dl className="space-y-3">
            {TROUBLE.map(([q, a]) => <div key={q}><dt className="font-semibold">{q}</dt><dd className="text-muted">{a}</dd></div>)}
          </dl>
        </Step>
      </div>
    </Screen>
  );
}
