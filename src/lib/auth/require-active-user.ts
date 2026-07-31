import { AppError } from "@/lib/errors";
import { requireUser } from "@/lib/auth/require-user";
import type { Profile } from "@/types/database";

export async function requireActiveUser() {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  const profile = data as Profile | null;
  if (error || !profile) throw new AppError("Không tìm thấy hồ sơ tài khoản.", 403);
  if (!profile.is_active) throw new AppError("Tài khoản của bạn đã bị khóa.", 403);
  return { supabase, user, profile };
}
