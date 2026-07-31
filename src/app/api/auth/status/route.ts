import { apiError } from "@/lib/errors";
import { requireActiveUser } from "@/lib/auth/require-active-user";

export async function GET() {
  try {
    const { profile } = await requireActiveUser();
    return Response.json({ active: true, role: profile.role });
  } catch (error) {
    return apiError(error);
  }
}
