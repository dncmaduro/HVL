import { AppNav } from "@/components/layout/app-nav";
import { AudioProvider } from "@/components/player/audio-provider";
import { requireActiveUserOrRedirect } from "@/lib/auth/redirects";

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireActiveUserOrRedirect();
  return <AudioProvider><AppNav profile={profile} />{children}</AudioProvider>;
}
