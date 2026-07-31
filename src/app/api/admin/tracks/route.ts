import { apiError, AppError } from "@/lib/errors";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSafeMusicPath } from "@/lib/filename";
import { trackSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body: unknown = await request.json();
    if (!body || typeof body !== "object") throw new AppError("Dữ liệu không hợp lệ.", 400);
    const input = body as Record<string, unknown>;
    const parsed = trackSchema.safeParse({
      title: input.title,
      artist: input.artist,
      album: input.album,
      trackNumber: input.trackNumber,
      isActive: input.isActive,
    });
    if (!parsed.success) throw new AppError(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.", 400);
    if (typeof input.storagePath !== "string" || !isSafeMusicPath(input.storagePath)) {
      throw new AppError("Đường dẫn file nhạc không hợp lệ.", 400);
    }
    const coverPath = typeof input.coverPath === "string" && /^covers\/[a-f0-9-]{36}-cover\.webp$/.test(input.coverPath)
      ? input.coverPath : null;
    const admin = createAdminClient();
    const { data, error } = await admin.from("tracks").insert({
      title: parsed.data.title,
      artist: parsed.data.artist,
      album: parsed.data.album,
      track_number: parsed.data.trackNumber,
      is_active: parsed.data.isActive,
      storage_path: input.storagePath,
      cover_path: coverPath,
    }).select("*").single();
    if (error) {
      const paths = [input.storagePath, ...(coverPath ? [coverPath] : [])];
      const { error: cleanupError } = await admin.storage.from("music").remove(paths);
      const suffix = cleanupError ? " File đã tải lên cần được dọn thủ công." : " File đã tải lên đã được dọn.";
      throw new AppError(`Không thể lưu metadata.${suffix}`, 500);
    }
    return Response.json({ track: data }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
