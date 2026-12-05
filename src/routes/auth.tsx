import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { ArrowLeft, Eye, EyeOff, Gauge, Loader2, LogOut, Mail } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ThemeToggle } from "@/components/theme-toggle";

const searchSchema = z.object({
  mode: z.enum(["signin", "signup"]).optional(),
});

export const Route = createFileRoute("/auth")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Sign in — RankWise" },
      {
        name: "description",
        content: "Sign in to RankWise to crawl sites and run AI SEO audits.",
      },
      { property: "og:title", content: "Sign in — RankWise" },
      {
        property: "og:description",
        content: "Access your reports and AI recommendations.",
      },
    ],
  }),
  component: AuthPage,
});

const credentials = z.object({
  email: z.string().trim().email("Enter a valid email address").max(255),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72),
});

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();

  const [mode, setMode] = useState<"signin" | "signup">(
    search.mode ?? "signin",
  );
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [session, setSession] = useState<any>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        setSession(data.session);
      }
      setChecking(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      // Agar session nahi hai (yani sign out ho chuka hai), toh fields ko completely blank kar do
      if (!session) {
        setEmail("");
        setPassword("");
        setFullName("");
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setEmail("");
    setPassword("");
    setFullName("");
    toast.success("Signed out successfully");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();

    const parsed = credentials.safeParse({ email, password });

    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }

    setLoading(true);

    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: parsed.data.email,
          password: parsed.data.password,
          options: {
            emailRedirectTo: window.location.origin,
            data: {
              full_name: fullName.trim().slice(0, 100),
            },
          },
        });

        if (error) throw error;

        if (!data.session) {
          toast.success("Check your email to confirm your account.");
        } else {
          navigate({ to: "/dashboard", replace: true });
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: parsed.data.email,
          password: parsed.data.password,
        });

        if (error) throw error;

        navigate({ to: "/dashboard", replace: true });
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Authentication failed",
      );
    } finally {
      setLoading(false);
    }
  };

  const google = async () => {
    setLoading(true);

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/dashboard`,
      },
    });

    if (error) {
      setLoading(false);
      toast.error("Google sign-in failed. Please try again.");
    }
  };

  const reset = async () => {
    const parsed = z.string().email().safeParse(email.trim());

    if (!parsed.success) {
      toast.error("Enter your email address first.");
      return;
    }

    const { error } = await supabase.auth.resetPasswordForEmail(
      parsed.data,
      {
        redirectTo: `${window.location.origin}/reset-password`,
      },
    );

    if (error) toast.error(error.message);
    else toast.success("Password reset link sent.");
  };

  if (checking) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="hero-glow relative grid min-h-screen place-items-center px-4 py-12">
      <div className="grid-noise absolute inset-0 opacity-30" />

      <div className="relative w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>

          <div className="flex items-center gap-3">
            {session ? (
              <button
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-xs font-medium transition-colors hover:bg-accent"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            ) : null}
            <ThemeToggle />
          </div>
        </div>

        <div className="surface-glass animate-rise rounded-3xl p-7 sm:p-8">
          <div className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-gradient text-primary-foreground">
              <Gauge className="h-5 w-5" />
            </span>

            <span className="font-display text-xl font-bold">
              RankWise
            </span>
          </div>

          <h1 className="mt-6 font-display text-2xl font-bold">
            {mode === "signup" ? "Create your account" : "Welcome back"}
          </h1>

          <p className="mt-1.5 text-sm text-muted-foreground">
            {mode === "signup"
              ? "Start running AI-powered SEO audits in seconds."
              : "Sign in to access your reports and crawl history."}
          </p>

          <button
            type="button"
            onClick={google}
            disabled={loading}
            className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-xl border border-border bg-surface-2/70 px-4 py-3 text-sm font-medium transition-all hover:glow-ring disabled:opacity-60"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.65l-3.57-2.77c-.99.66-2.26 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9l3.66-2.84Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.46 14.97.5 12 .5A11 11 0 0 0 2.18 7.05l3.66 2.84C6.71 7.29 9.14 4.75 12 4.75Z"
              />
            </svg>

            Continue with Google
          </button>

          <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-widest text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            or email
            <span className="h-px flex-1 bg-border" />
          </div>

          <form onSubmit={submit} className="space-y-3.5" autoComplete="off">
            {mode === "signup" ? (
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full name"
                maxLength={100}
                autoComplete="off"
                className="w-full rounded-xl border border-border bg-surface-2/60 px-4 py-3 text-sm outline-none transition-all placeholder:text-muted-foreground focus:glow-ring"
              />
            ) : null}

            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              maxLength={255}
              autoComplete="off"
              className="w-full rounded-xl border border-border bg-surface-2/60 px-4 py-3 text-sm outline-none transition-all placeholder:text-muted-foreground focus:glow-ring"
            />

            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min. 8 characters)"
                maxLength={72}
                autoComplete="new-password"
                className="w-full rounded-xl border border-border bg-surface-2/60 px-4 py-3 pr-12 text-sm outline-none transition-all placeholder:text-muted-foreground focus:glow-ring"
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                aria-label={
                  showPassword ? "Hide password" : "Show password"
                }
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-gradient px-4 py-3 text-sm font-semibold text-primary-foreground transition-transform hover:-translate-y-0.5 disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Mail className="h-4 w-4" />
              )}

              {mode === "signup" ? "Create account" : "Sign in"}
            </button>
          </form>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <button
              type="button"
              onClick={() =>
                setMode(mode === "signup" ? "signin" : "signup")
              }
              className="transition-colors hover:text-foreground"
            >
              {mode === "signup"
                ? "Already have an account? Sign in"
                : "New here? Create an account"}
            </button>

            {mode === "signin" ? (
              <button
                type="button"
                onClick={reset}
                className="transition-colors hover:text-foreground"
              >
                Forgot password?
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}