import { apiError, AppError } from "@/lib/errors";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { trackUpdateSchema } from "@/lib/validation/schemas";
import type { Track } from "@/types/database";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    const { id } = await params;
    const payload: unknown = await request.json();
    const parsed = trackUpdateSchema.safeParse(payload);
    if (!parsed.success || Object.keys(parsed.data).length === 0) throw new AppError("Dữ liệu cập nhật không hợp lệ.", 400);
    const data = parsed.data;
    const update = {
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.artist !== undefined ? { artist: data.artist } : {}),
      ...(data.album !== undefined ? { album: data.album } : {}),
      ...(data.trackNumber !== undefined ? { track_number: data.trackNumber } : {}),
      ...(data.isActive !== undefined ? { is_active: data.isActive } : {}),
    };
    const { data: track, error } = await createAdminClient().from("tracks").update(update).eq("id", id).select("*").single();
    if (error || !track) throw new AppError("Không thể cập nhật bài hát.", 500);
    return Response.json({ track });
  } catch (error) { return apiError(error); }
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    const { id } = await params;
    const admin = createAdminClient();
    const { data, error } = await admin.from("tracks").select("*").eq("id", id).single();
    const track = data as Track | null;
    if (error || !track) throw new AppError("Không tìm thấy bài hát.", 404);
    const objectPaths = [track.storage_path, ...(track.cover_path ? [track.cover_path] : [])];
    const { error: storageError } = await admin.storage.from("music").remove(objectPaths);
    if (storageError) throw new AppError("Không thể xóa file Storage; record database chưa bị xóa.", 502);
    const { error: dbError } = await admin.from("tracks").delete().eq("id", id);
    if (dbError) throw new AppError("Đã xóa file Storage nhưng không thể xóa record. Hãy xử lý record thủ công.", 500);
    return Response.json({ ok: true });
  } catch (error) { return apiError(error); }
}
