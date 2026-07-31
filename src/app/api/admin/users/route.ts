import { apiError, AppError } from "@/lib/errors";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { createUserSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const parsed = createUserSchema.safeParse(await request.json());
    if (!parsed.success) throw new AppError(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.", 400);
    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.createUser({
      email: parsed.data.email,
      password: parsed.data.password,
      email_confirm: true,
    });
    if (error || !data.user) throw new AppError(error?.message ?? "Không thể tạo tài khoản.", 400);
    const { error: profileError } = await admin.from("profiles").update({
      display_name: parsed.data.displayName,
      role: parsed.data.role,
      is_active: true,
    }).eq("id", data.user.id);
    if (profileError) {
      await admin.auth.admin.deleteUser(data.user.id);
      throw new AppError("Không thể tạo profile; tài khoản Auth đã được dọn.", 500);
    }
    return Response.json({ id: data.user.id }, { status: 201 });
  } catch (error) { return apiError(error); }
}
