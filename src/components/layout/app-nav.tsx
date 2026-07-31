import Link from "next/link";
import { Library, Settings } from "lucide-react";
import { LogoutButton } from "@/components/layout/logout-button";
import type { Profile } from "@/types/database";

export function AppNav({ profile }: { profile: Profile }) {
  return <header className="app-header sticky top-0 z-20 border-b border-white/10 backdrop-blur"><nav className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-7"><Link href="/player" className="brand">HVL<span>♫</span></Link><div className="ml-auto flex shrink-0 items-center gap-1"><Link className="nav-button" href="/player" aria-label="Thư viện"><Library size={16} /><span className="nav-label">Thư viện</span></Link>{profile.role === "admin" && <Link className="nav-button" href="/admin/tracks" aria-label="Quản trị"><Settings size={16} /><span className="nav-label">Quản trị</span></Link>}<LogoutButton /></div></nav></header>;
}
