"use client";

import { useState } from "react";
import { Phone, MessageSquare, MapPin, X, Siren } from "lucide-react";
import { track } from "@dtm/shared";
import { Screen, Card, Spinner } from "@/components/ui";
import { useGate, useSession, useScreen } from "@/lib/session";
import { useRouter } from "next/navigation";

export default function SosPage() {
  const ok = useGate("app");
  useScreen("sos");
  const { self, active } = useSession();
  const router = useRouter();
  const [loc, setLoc] = useState<string>("");
  const p = active ?? self;
  const phone = p?.emergency_contact?.match(/\+?\d[\d\s-]{7,}\d/)?.[0].replace(/[\s-]/g, "") ?? null;

  function act(action: string) { track("patient", "sos_action", { action }); }

  function shareLocation() {
    act("location");
    if (!navigator.geolocation) { setLoc("Location isn't available on this device."); return; }
    setLoc("Getting your location…");
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const url = `https://maps.google.com/?q=${pos.coords.latitude.toFixed(5)},${pos.coords.longitude.toFixed(5)}`;
      const text = `I need help. My location: ${url}`;
      if (navigator.share) { try { await navigator.share({ text }); setLoc(""); return; } catch { /* cancelled */ } }
      if (phone) { window.location.href = `sms:${phone}?body=${encodeURIComponent(text)}`; setLoc(""); }
      else { await navigator.clipboard.writeText(text); setLoc("Location link copied."); }
    }, () => setLoc("Couldn't get your location. Check location permission."), { enableHighAccuracy: true, timeout: 10000 });
  }

  if (!ok || !p) return <Spinner />;
  return (
    <Screen tone="bg">
      <div className="flex items-center justify-between pt-4">
        <p className="flex items-center gap-2 text-xl font-semibold text-sos"><Siren className="size-6" /> Emergency</p>
        <button aria-label="Close" onClick={() => router.back()} className="grid size-11 place-items-center rounded-full bg-surface"><X className="size-5" /></button>
      </div>
      <p className="mt-1 text-[13px] text-muted">For the pilot, test with your own number rather than calling 112.</p>

      <a href="tel:112" onClick={() => act("call_112")}
        className="mt-6 flex flex-col items-center justify-center gap-2 rounded-[28px] bg-sos py-10 text-white shadow-[0_12px_30px_rgb(220_38_38/0.35)]">
        <Phone className="size-10" />
        <span className="text-2xl font-bold">Call 112</span>
        <span className="text-sm text-white/85">National emergency number</span>
      </a>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <a href={phone ? `tel:${phone}` : undefined} onClick={() => phone && act("call_contact")}
          className={`flex flex-col items-center gap-2 rounded-2xl bg-surface py-5 font-semibold ${phone ? "" : "opacity-50"}`}>
          <Phone className="size-6 text-primary" /> Call contact
        </a>
        <a href={phone ? `sms:${phone}?body=${encodeURIComponent("I need help. Please call me.")}` : undefined} onClick={() => phone && act("sms_contact")}
          className={`flex flex-col items-center gap-2 rounded-2xl bg-surface py-5 font-semibold ${phone ? "" : "opacity-50"}`}>
          <MessageSquare className="size-6 text-primary" /> Message contact
        </a>
      </div>
      <button onClick={shareLocation} className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-surface py-4 font-semibold">
        <MapPin className="size-5 text-sos" /> Share my location
      </button>
      {loc && <p className="mt-2 text-center text-[13px] text-muted">{loc}</p>}

      <Card className="mt-6 space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Medical ID</p>
        <p className="font-semibold">{p.full_name}{p.blood_group && p.blood_group !== "unknown" ? ` · ${p.blood_group}` : ""}</p>
        <p className="text-sm text-muted">Emergency contact: {p.emergency_contact ?? "not set"}</p>
        {!phone && <a href="/profile/edit" className="text-sm font-semibold text-primary">Add a phone number to your emergency contact</a>}
      </Card>
    </Screen>
  );
}
