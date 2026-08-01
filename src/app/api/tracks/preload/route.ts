import { apiError } from "@/lib/errors";
import { requireActiveUser } from "@/lib/auth/require-active-user";
import type { Track } from "@/types/database";

export async function GET() {
  try {
    const { supabase } = await requireActiveUser();
    const { data, error } = await supabase.from("tracks").select("id, storage_path").eq("is_active", true).order("track_number");
    if (error) throw new Error("Không thể tải danh sách bài hát để chuẩn bị phát.");
    const tracks = (data ?? []) as Pick<Track, "id" | "storage_path">[];
    const signed = await Promise.all(tracks.map(async (track) => {
      const { data: result } = await supabase.storage.from("music").createSignedUrl(track.storage_path, 20 * 60);
      return result?.signedUrl ? { id: track.id, url: result.signedUrl, expiresIn: 20 * 60 } : null;
    }));
    return Response.json({ tracks: signed.filter((track): track is { id: string; url: string; expiresIn: number } => track !== null) });
  } catch (error) { return apiError(error); }
}
