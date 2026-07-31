"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAudioControls } from "@/components/player/audio-provider";

export function LogoutButton() {
  const router = useRouter(); const { teardown } = useAudioControls(); const [busy, setBusy] = useState(false);
  return <button className="nav-button" aria-label="Đăng xuất" disabled={busy} onClick={async () => { setBusy(true); teardown(); await fetch("/api/auth/logout", { method: "POST" }); router.replace("/login"); router.refresh(); }}><LogOut size={16} /><span className="nav-label">Đăng xuất</span></button>;
}
