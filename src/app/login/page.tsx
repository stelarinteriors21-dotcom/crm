"use client";

import { useState, useEffect } from "react";
import { AlertCircle } from "lucide-react";
import { login, restoreSession } from "@/app/actions/authActions";
import { StelarAstroidMark, StelarCornerPattern, SoftFocusHeadline } from "@/components/StelarBrandMark";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkingSavedSession, setCheckingSavedSession] = useState(true);

  // Auto-restore session from device storage if cookie was cleared from RAM by Android
  useEffect(() => {
    try {
      const savedEmail = localStorage.getItem("stelar_active_session_email");
      if (savedEmail) {
        restoreSession(savedEmail).then((res) => {
          if (res?.success) {
            window.location.href = "/dashboard";
          } else {
            localStorage.removeItem("stelar_active_session_email");
            setCheckingSavedSession(false);
          }
        }).catch(() => {
          setCheckingSavedSession(false);
        });
      } else {
        setCheckingSavedSession(false);
      }
    } catch (e) {
      setCheckingSavedSession(false);
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    
    try {
      const cleanEmail = email.toLowerCase().trim();
      try {
        localStorage.setItem("stelar_active_session_email", cleanEmail);
      } catch (e) {}

      const formData = new FormData();
      formData.append("email", cleanEmail);
      formData.append("password", password);
      const res = await login(formData);
      if (res?.error) {
        try {
          localStorage.removeItem("stelar_active_session_email");
        } catch (e) {}
        setError(res.error);
        setLoading(false);
      } else {
        window.location.href = "/dashboard";
      }
    } catch (err: any) {
      if (err.message === "NEXT_REDIRECT" || (err.digest && String(err.digest).startsWith("NEXT_REDIRECT"))) {
        window.location.href = "/dashboard";
        return;
      }
      try {
        localStorage.removeItem("stelar_active_session_email");
      } catch (e) {}
      console.error("Login exception:", err);
      setError(err.message || "An unexpected error occurred connecting to the database. Please try again.");
      setLoading(false);
    }
  };

  if (checkingSavedSession) {
    return (
      <div className="min-h-screen bg-[var(--st-paper)] flex items-center justify-center p-4">
        <div className="flex flex-col items-center justify-center">
          <div className="w-16 h-16 rounded-card flex items-center justify-center bg-[var(--st-field)] border-[1.5px] border-[var(--st-line)] p-2.5 mb-3">
            <img src="/logo.png" alt="Stelar Interiors" className="w-full h-full object-contain" />
          </div>
          <span className="text-[14.5px] font-semibold text-[var(--st-ink-2)]">Restoring session...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--st-paper)] relative flex flex-col justify-between overflow-hidden">
      {/* Subtle architectural Star Outlines in bottom-right corner (Sheet B-02) */}
      <div className="fixed -bottom-24 -right-24 z-0 pointer-events-none">
        <StelarCornerPattern surface="light" size={300} />
      </div>

      {/* Warm Walnut arrival bar */}
      <header className="w-full bg-[var(--st-walnut)] text-[var(--st-paper)] border-b border-[var(--st-walnut-press)] st-dark">
        <div className="max-w-[1240px] mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <StelarAstroidMark size={26} tone="paper" />
            <span className="font-bold text-[17px] tracking-[-0.01em] text-[var(--st-paper)]">
              Stelar Interiors
            </span>
          </div>
          <span className="text-[13.5px] font-semibold text-[var(--st-stone-2)]">
            Client &amp; Sales Workspace
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 relative z-10">
        <div className="st-card p-6 sm:p-8 w-full max-w-md">
          <div className="flex flex-col items-center justify-center mb-6">
            <div className="w-20 h-20 rounded-card overflow-hidden flex items-center justify-center bg-[var(--st-paper)] border-[1.5px] border-[var(--st-line)] p-2 mb-3">
              <img src="/logo.png" alt="Stelar Interiors" className="w-full h-full object-contain" />
            </div>
            <span className="text-[12.5px] font-semibold text-[var(--st-ink-2)] bg-[var(--st-stone)] border border-[var(--st-line)] px-2.5 py-0.5 rounded-chip tracking-wide">
              Official CRM
            </span>
          </div>

          <SoftFocusHeadline
            text="Sign in to Stelar CRM"
            as="h1"
            className="text-[28px] leading-[1.2] font-bold text-center text-[var(--st-ink)] mb-1"
          />
          <p className="text-center text-[15.5px] text-[var(--st-ink-2)] mb-6">
            Precision crafted, elegantly efficient.
          </p>

          {error && (
            <div className="bg-[var(--st-danger-bg)] text-[var(--st-ink)] border border-[var(--st-danger)]/25 p-3 rounded-mdctl text-[15.5px] mb-5 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-[var(--st-danger)] shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" autoComplete="off">
            <div>
              <label className="block text-[14.5px] font-semibold text-[var(--st-ink)] mb-1.5">
                Email address
              </label>
              <input
                type="email"
                name="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="off"
                className="w-full h-12 px-3.5 text-[16px] text-[var(--st-ink)] bg-[var(--st-field)] placeholder-[var(--st-ink-2)]/60 border-[1.5px] border-[var(--st-line-strong)] rounded-mdctl focus:outline-none focus:border-[var(--st-walnut)] focus:ring-4 focus:ring-[#3D2616]/10 transition-colors"
                placeholder="name@stelar.in"
              />
            </div>

            <div>
              <label className="block text-[14.5px] font-semibold text-[var(--st-ink)] mb-1.5">
                Password
              </label>
              <input
                type="password"
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                className="w-full h-12 px-3.5 text-[16px] text-[var(--st-ink)] bg-[var(--st-field)] placeholder-[var(--st-ink-2)]/60 border-[1.5px] border-[var(--st-line-strong)] rounded-mdctl focus:outline-none focus:border-[var(--st-walnut)] focus:ring-4 focus:ring-[#3D2616]/10 transition-colors"
                placeholder="••••••••"
              />
            </div>

            <div className="pt-3 border-t border-[var(--st-line)] flex items-center justify-between">
              <button
                type="submit"
                disabled={loading}
                aria-busy={loading}
                className="ub text-left"
              >
                {loading ? "Signing in..." : "Sign in to workspace"}
              </button>
              <span className="text-[13.5px] text-[var(--st-ink-2)]">
                Trivandrum Studio
              </span>
            </div>
          </form>
        </div>
      </main>

      <footer className="relative z-10 py-4 px-6 text-center text-[13.5px] text-[var(--st-ink-2)]">
        Stelar Interiors Pvt. Ltd. · Internal CRM System
      </footer>
    </div>
  );
}
