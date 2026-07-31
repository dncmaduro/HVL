import { AppError } from "@/lib/errors";
import { requireActiveUser } from "@/lib/auth/require-active-user";

export async function requireAdmin() {
  const context = await requireActiveUser();
  if (context.profile.role !== "admin") throw new AppError("Bạn không có quyền quản trị.", 403);
  return context;
}
