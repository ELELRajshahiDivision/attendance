
import { createClient } from "@/lib/supabase-server";

export async function getCurrentUserRole() {
  const supabase = await createClient();

  // লগইন করা User যাচাই
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return null;
  }

  // Database থেকে User-এর Role সংগ্রহ
  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("Role check error:", error);
    return null;
  }

  return data?.role ?? null;
}

export async function isAdmin() {
  const role = await getCurrentUserRole();

  return role === "admin";
}
