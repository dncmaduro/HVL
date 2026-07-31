import { TrackManager } from "@/components/admin/track-manager";
import { requireAdmin } from "@/lib/auth/require-admin";
import type { Track } from "@/types/database";
export default async function TracksPage() { const { supabase } = await requireAdmin(); const { data } = await supabase.from("tracks").select("*").order("track_number"); return <TrackManager initialTracks={(data ?? []) as Track[]} />; }
