
"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Admin and Staff Login
  async function handleLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const { data, error: loginError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (loginError || !data.user) {
        setError(loginError?.message || "Login করা যায়নি।");
        return;
      }

      // Verify user role
      const { data: roleData, error: roleError } =
        await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", data.user.id)
          .maybeSingle();

      if (roleError) {
        await supabase.auth.signOut();
        setError("Role verification failed.");
        return;
      }

      // Allow only Admin and Staff
      if (
        roleData?.role !== "admin" &&
        roleData?.role !== "staff"
      ) {
        await supabase.auth.signOut();
        setError("আপনার Login Permission নেই।");
        return;
      }

      // Redirect according to role
      if (roleData.role === "admin") {
        router.replace("/admin");
      } else {
        router.replace("/");
      }

      router.refresh();

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Login করতে সমস্যা হয়েছে।"
      );
    } finally {
      setLoading(false);
    }
  }

  // Forgot Password
  async function handleForgotPassword() {
    setError("");
    setSuccess("");

    if (!email.trim()) {
      setError("প্রথমে আপনার Email লিখুন।");
      return;
    }

    setResetLoading(true);

    try {
      const { error } =
        await supabase.auth.resetPasswordForEmail(
          email.trim(),
          {
            redirectTo:
              `${window.location.origin}/reset-password`,
          }
        );

      if (error) {
        setError(error.message);
      } else {
        setSuccess(
          "Password Recovery Email পাঠানো হয়েছে। Inbox পরীক্ষা করুন।"
        );
      }
    } catch {
      setError("Recovery Email পাঠানো যায়নি।");
    } finally {
      setResetLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-100 p-4">

      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8">

        <div className="text-center mb-8">
          <div className="text-4xl mb-4">🔐</div>

          <h1 className="text-2xl font-bold text-slate-900">
            Staff Login
          </h1>

          <p className="text-sm text-slate-500 mt-2">
            E-Learning Rajshahi Division
          </p>

          <p className="text-xs text-slate-400 mt-1">
            Attendance Management System
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-5">

          <div>
            <label className="block text-sm font-semibold mb-2">
              Email Address
            </label>

            <input
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              className="w-full border border-slate-300 rounded-lg px-4 py-3 outline-none focus:border-green-600"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold mb-2">
              Password
            </label>

            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full border border-slate-300 rounded-lg px-4 py-3 outline-none focus:border-green-600"
            />
          </div>

          <div className="text-right">
            <button
              type="button"
              onClick={handleForgotPassword}
              disabled={resetLoading || loading}
              className="text-sm font-semibold text-green-700"
            >
              {resetLoading
                ? "Sending..."
                : "Forgot Password?"}
            </button>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg p-3">
              {error}
            </div>
          )}

          {success && (
            <div className="bg-green-50 border border-green-200 text-green-700 text-sm rounded-lg p-3">
              {success}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || resetLoading}
            className="w-full bg-green-700 hover:bg-green-800 disabled:bg-green-400 text-white font-semibold rounded-lg py-3"
          >
            {loading ? "Please Wait..." : "Login"}
          </button>

        </form>

        <div className="text-center mt-8 text-xs text-slate-400">
          © 2026 E-Learning Rajshahi Division
        </div>

      </div>
    </main>
  );
}
