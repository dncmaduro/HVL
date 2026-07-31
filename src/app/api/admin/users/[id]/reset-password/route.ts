import { apiError, AppError } from "@/lib/errors";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { passwordSchema } from "@/lib/validation/schemas";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    const { id } = await params;
    const parsed = passwordSchema.safeParse(await request.json());
    if (!parsed.success) throw new AppError(parsed.error.issues[0]?.message ?? "Mật khẩu không hợp lệ.", 400);
    const { error } = await createAdminClient().auth.admin.updateUserById(id, { password: parsed.data.password });
    if (error) throw new AppError(error.message, 500);
    return Response.json({ ok: true });
  } catch (error) { return apiError(error); }
}
