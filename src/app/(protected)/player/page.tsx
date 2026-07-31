import { PlayerShell } from "@/components/player/player-shell";
import { requireActiveUser } from "@/lib/auth/require-active-user";
import type { PublicTrack, Track } from "@/types/database";

export default async function PlayerPage() {
  const { supabase } = await requireActiveUser();
  const { data } = await supabase.from("tracks").select("*").eq("is_active", true).order("track_number");
  const tracks = ((data ?? []) as Track[]).map((track): PublicTrack => ({ id: track.id, title: track.title, artist: track.artist, album: track.album, track_number: track.track_number, duration_seconds: track.duration_seconds, is_active: track.is_active, created_at: track.created_at, updated_at: track.updated_at }));
  return <PlayerShell tracks={tracks} />;
}
