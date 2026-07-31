import { redirect } from "next/navigation";
import { AppError } from "@/lib/errors";
import { requireActiveUser } from "@/lib/auth/require-active-user";
import { requireAdmin } from "@/lib/auth/require-admin";

export async function requireActiveUserOrRedirect() {
  try { return await requireActiveUser(); }
  catch (error) { if (error instanceof AppError) redirect("/login"); throw error; }
}

export async function requireAdminOrRedirect() {
  try { return await requireAdmin(); }
  catch (error) { if (error instanceof AppError) redirect("/player"); throw error; }
}
