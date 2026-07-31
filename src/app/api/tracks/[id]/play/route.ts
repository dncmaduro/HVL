import { apiError, AppError } from "@/lib/errors";
import { requireActiveUser } from "@/lib/auth/require-active-user";
import type { Track } from "@/types/database";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { supabase, profile } = await requireActiveUser();
    const { data, error } = await supabase.from("tracks").select("*").eq("id", id).single();
    const track = data as Track | null;
    if (error || !track) throw new AppError("Không tìm thấy bài hát.", 404);
    if (!track.is_active && profile.role !== "admin") throw new AppError("Bài hát này hiện không khả dụng.", 404);
    const { data: signed, error: signedError } = await supabase.storage
      .from("music")
      .createSignedUrl(track.storage_path, 20 * 60);
    if (signedError || !signed?.signedUrl) throw new AppError("Không thể chuẩn bị file nhạc để phát.", 502);
    return Response.json({ url: signed.signedUrl, expiresIn: 20 * 60 });
  } catch (error) {
    return apiError(error);
  }
}
