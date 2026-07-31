import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";
export default async function LoginPage() { const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser(); if (user) { const { data } = await supabase.from("profiles").select("is_active").eq("id", user.id).single(); if ((data as Pick<Profile, "is_active"> | null)?.is_active) redirect("/player"); } return <main className="login-page"><LoginForm /></main>; }
