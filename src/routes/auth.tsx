import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({ meta: [
    { title: "Sign in — Product Intelligence OS" },
    { name: "description", content: "Sign in to review evidence-backed feature decision briefs." },
    { property: "og:title", content: "Sign in — Product Intelligence OS" },
    { property: "og:description", content: "Sign in to review evidence-backed feature decision briefs." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }), component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) { setError(signInError.message); setBusy(false); return; }
    navigate({ to: "/" });
  }
  async function googleSignIn() {
    setBusy(true); setError("");
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (result.error) { setError(result.error.message); setBusy(false); return; }
    if (!result.redirected) navigate({ to: "/" });
  }
  return <main className="grid min-h-screen bg-paper lg:grid-cols-[55%_45%]">
    <section className="flex min-h-[42vh] items-end border-b border-rule px-8 py-12 lg:min-h-screen lg:border-b-0 lg:border-r lg:px-16 lg:py-20">
      <div className="max-w-2xl"><p className="mb-6 text-xs uppercase tracking-[0.08em] text-ink-2">Product Intelligence OS</p><h1 className="font-display text-[40px] leading-[1.08] text-ink lg:text-[56px]">Decisions, with the evidence attached.</h1><p className="mt-6 max-w-lg text-lg leading-7 text-ink-2">Evidence-graded feature briefs for product leadership.</p></div>
    </section>
    <section className="flex items-center bg-surface px-8 py-12 lg:px-16"><div className="w-full max-w-sm"><h2 className="font-display text-[28px]">Sign in</h2><p className="mt-2 text-sm text-ink-2">Access your organisation’s decision register.</p>
      <form className="mt-8 space-y-5" onSubmit={submit}><div><Label htmlFor="email">Email</Label><Input id="email" type="email" autoComplete="email" required className="mt-2" value={email} onChange={(e) => setEmail(e.target.value)} /></div><div><Label htmlFor="password">Password</Label><Input id="password" type="password" autoComplete="current-password" required className="mt-2" value={password} onChange={(e) => setPassword(e.target.value)} /></div>{error && <p role="alert" className="text-sm text-nogo">{error}</p>}<Button className="w-full" disabled={busy}>Sign in</Button></form>
      <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-[0.08em] text-ink-3"><span className="h-px flex-1 bg-rule" />or<span className="h-px flex-1 bg-rule" /></div><Button type="button" variant="secondary" className="w-full" onClick={googleSignIn} disabled={busy}>Continue with Google</Button>
    </div></section>
  </main>;
}