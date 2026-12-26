"use client";

import { useState } from "react";
import { Loader2, Lock, Sparkles } from "lucide-react";

interface LoginScreenProps {
  onSuccess: (username: string) => void;
}

/**
 * Dark-studio Login ID & Password gate for hosted ScriptShot deployments.
 * Protects server-side FAL_KEY credits from unauthorized public access.
 */
export function LoginScreen({ onSuccess }: LoginScreenProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Invalid login ID or password.");
        return;
      }

      onSuccess(data.username || username.trim());
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-dvh w-screen items-center justify-center bg-[#090a0e] px-4">
      <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#11131b] p-7 shadow-2xl shadow-black/50">
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#7c5cff] to-[#4f46e5] text-white shadow-lg shadow-[#7c5cff]/25">
            <Sparkles className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-[#f4f5f8]">
            ScriptShot Studio
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#8d95aa]">
            Sign in with your reviewer credentials to access the AI image studio.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="login-username"
              className="block text-xs font-medium text-[#c7ccdb]"
            >
              Login ID
            </label>
            <input
              id="login-username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              placeholder="Enter login ID"
              required
              className="w-full rounded-xl border border-white/12 bg-[#0b0d13] px-3.5 py-2.5 text-sm text-[#f4f5f8] placeholder-[#5e6578] focus:border-[#7c5cff] focus:outline-none focus:ring-1 focus:ring-[#7c5cff]/40"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="login-password"
              className="block text-xs font-medium text-[#c7ccdb]"
            >
              Password
            </label>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="Enter password"
              required
              className="w-full rounded-xl border border-white/12 bg-[#0b0d13] px-3.5 py-2.5 text-sm text-[#f4f5f8] placeholder-[#5e6578] focus:border-[#7c5cff] focus:outline-none focus:ring-1 focus:ring-[#7c5cff]/40"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#7c5cff] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#6c47ff] disabled:opacity-60"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Lock className="h-4 w-4" />
            )}
            {isSubmitting ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <p className="mt-5 text-center text-[11px] text-[#5f677b]">
          API keys stay strictly server-side.
        </p>
      </div>
    </div>
  );
}
