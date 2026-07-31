import { apiError, AppError } from "@/lib/errors";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { updateUserSchema } from "@/lib/validation/schemas";
import type { Profile } from "@/types/database";

async function isLastActiveAdmin(admin: ReturnType<typeof createAdminClient>, id: string) {
  const { data, error } = await admin.from("profiles").select("id").eq("role", "admin").eq("is_active", true);
  if (error) throw new AppError("Không thể kiểm tra số admin.", 500);
  return data.length === 1 && data[0]?.id === id;
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user: actor } = await requireAdmin();
    const { id } = await params;
    const parsed = updateUserSchema.safeParse(await request.json());
    if (!parsed.success || Object.keys(parsed.data).length === 0) throw new AppError("Dữ liệu cập nhật không hợp lệ.", 400);
    const admin = createAdminClient();
    const { data, error } = await admin.from("profiles").select("*").eq("id", id).single();
    const target = data as Profile | null;
    if (error || !target) throw new AppError("Không tìm thấy người dùng.", 404);
    if (id === actor.id && parsed.data.isActive === false) throw new AppError("Bạn không thể tự khóa tài khoản.", 400);
    const demoting = target.role === "admin" && parsed.data.role === "listener";
    const locking = target.role === "admin" && parsed.data.isActive === false;
    if ((demoting || locking) && await isLastActiveAdmin(admin, id)) throw new AppError("Không thể thay đổi admin đang hoạt động cuối cùng.", 400);
    const update = {
      ...(parsed.data.displayName !== undefined ? { display_name: parsed.data.displayName } : {}),
      ...(parsed.data.role !== undefined ? { role: parsed.data.role } : {}),
      ...(parsed.data.isActive !== undefined ? { is_active: parsed.data.isActive } : {}),
    };
    const { data: profile, error: updateError } = await admin.from("profiles").update(update).eq("id", id).select("*").single();
    if (updateError || !profile) throw new AppError("Không thể cập nhật người dùng.", 500);
    if (parsed.data.isActive === false) {
      const { error: signOutError } = await admin.auth.admin.signOut(id, "global");
      if (signOutError) throw new AppError("Tài khoản đã bị khóa nhưng không thể thu hồi toàn bộ session.", 502);
    }
    return Response.json({ profile });
  } catch (error) { return apiError(error); }
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user: actor } = await requireAdmin();
    const { id } = await params;
    if (id === actor.id) throw new AppError("Bạn không thể tự xóa chính mình.", 400);
    const admin = createAdminClient();
    const { data, error } = await admin.from("profiles").select("*").eq("id", id).single();
    const target = data as Profile | null;
    if (error || !target) throw new AppError("Không tìm thấy người dùng.", 404);
    if (target.role === "admin" && await isLastActiveAdmin(admin, id)) throw new AppError("Không thể xóa admin đang hoạt động cuối cùng.", 400);
    const { error: deleteError } = await admin.auth.admin.deleteUser(id);
    if (deleteError) throw new AppError(deleteError.message, 500);
    return Response.json({ ok: true });
  } catch (error) { return apiError(error); }
}
