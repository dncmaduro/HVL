import { apiError, AppError } from "@/lib/errors";
import { requireActiveUser } from "@/lib/auth/require-active-user";

export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { supabase, user, profile } = await requireActiveUser();
    const { data: track, error: trackError } = await supabase.from("tracks").select("id, is_active").eq("id", id).single();
    if (trackError || !track) throw new AppError("Không tìm thấy bài hát.", 404);
    if (!track.is_active && profile.role !== "admin") throw new AppError("Bài hát này hiện không khả dụng.", 404);

    const { error } = await supabase.from("track_listens").insert({ track_id: id, user_id: user.id });
    if (error) throw new Error("Không thể lưu lượt nghe.");
    return new Response(null, { status: 204 });
  } catch (error) {
    return apiError(error);
  }
}
