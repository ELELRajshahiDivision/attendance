
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function ResetPasswordPage() {
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleReset(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (password.length < 12) {
      setError("Password কমপক্ষে ১২ অক্ষরের হতে হবে।");
      return;
    }

    if (password !== confirmPassword) {
      setError("দুটি Password মিলছে না।");
      return;
    }

    setLoading(true);

    try {
      const { data: sessionData } =
        await supabase.auth.getSession();

      if (!sessionData.session) {
        setError(
          "Password Reset Session পাওয়া যায়নি। নতুন Recovery Email নিন।"
        );
        setLoading(false);
        return;
      }

      const { error: updateError } =
        await supabase.auth.updateUser({
          password: password,
        });

      if (updateError) {
        setError(updateError.message);
        setLoading(false);
        return;
      }

      await supabase.auth.signOut();

      setSuccess(
        "Password সফলভাবে পরিবর্তন হয়েছে। এখন Admin Login করুন।"
      );

      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Password পরিবর্তন করা যায়নি।"
      );
    }

    setLoading(false);
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8">

        <div className="text-center mb-8">
          <div className="text-4xl mb-4">🔐</div>

          <h1 className="text-2xl font-bold text-slate-900">
            Reset Password
          </h1>

          <p className="text-sm text-slate-500 mt-2">
            E-learning Rajshahi Division
          </p>
        </div>

        <form onSubmit={handleReset} className="space-y-5">

          <div>
            <label className="block text-sm font-semibold mb-2">
              New Password
            </label>

            <input
              type="password"
              required
              minLength={12}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter new password"
              className="w-full border rounded-lg px-4 py-3 outline-none focus:border-green-600"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold mb-2">
              Confirm New Password
            </label>

            <input
              type="password"
              required
              minLength={12}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
              className="w-full border rounded-lg px-4 py-3 outline-none focus:border-green-600"
            />
          </div>

          {error && (
            <div className="bg-red-50 text-red-700 text-sm rounded-lg p-3">
              {error}
            </div>
          )}

          {success && (
            <div className="bg-green-50 text-green-700 text-sm rounded-lg p-3">
              {success}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-green-700 hover:bg-green-800 disabled:bg-green-400 text-white font-semibold rounded-lg py-3"
          >
            {loading ? "Please Wait..." : "Update Password"}
          </button>

          {success && (
            <button
              type="button"
              onClick={() => router.replace("/login")}
              className="w-full border border-green-700 text-green-700 font-semibold rounded-lg py-3"
            >
              Go to Admin Login
            </button>
          )}

        </form>

      </div>
    </main>
  );
}
