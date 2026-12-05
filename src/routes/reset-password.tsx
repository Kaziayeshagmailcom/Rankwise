import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { Gauge, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Reset password — RankWise" },
      { name: "description", content: "Choose a new password for your RankWise account." },
      { property: "og:title", content: "Reset password — RankWise" },
      { property: "og:description", content: "Set a new password for your RankWise account." },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setReady(Boolean(data.session)));
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = z.string().min(8, "Password must be at least 8 characters").max(72).safeParse(password);
    if (!parsed.success) return toast.error(parsed.error.issues[0].message);
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password: parsed.data });
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Password updated");
    navigate({ to: "/dashboard", replace: true });
  };

  return (
    <div className="hero-glow grid min-h-screen place-items-center px-4">
      <div className="surface-glass w-full max-w-md rounded-3xl p-8">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-gradient text-primary-foreground">
          <Gauge className="h-5 w-5" />
        </span>
        <h1 className="mt-5 font-display text-2xl font-bold">Set a new password</h1>
        {!ready ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Open this page from the reset link in your email to continue.
          </p>
        ) : null}
        <form onSubmit={submit} className="mt-6 space-y-3.5">
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="New password (min. 8 characters)"
            maxLength={72}
            className="w-full rounded-xl border border-border bg-surface-2/60 px-4 py-3 text-sm outline-none transition-all placeholder:text-muted-foreground focus:glow-ring"
          />
          <button
            type="submit"
            disabled={loading || !ready}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-gradient px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Update password
          </button>
        </form>
      </div>
    </div>
  );
}