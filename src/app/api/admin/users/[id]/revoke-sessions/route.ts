import { apiError, AppError } from "@/lib/errors";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    const { id } = await params;
    const { error } = await createAdminClient().auth.admin.signOut(id, "global");
    if (error) throw new AppError(error.message, 500);
    return Response.json({ ok: true });
  } catch (error) { return apiError(error); }
}
