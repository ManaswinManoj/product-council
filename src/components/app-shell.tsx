import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export function AppShell({ email, children }: { email: string; children: React.ReactNode }) {
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  async function signOut() {
    setSigningOut(true);
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }
  return (
    <div className="min-h-screen bg-paper md:grid md:grid-cols-[232px_1fr] print:block print:bg-surface">
      <aside className="flex border-b border-rule bg-paper md:fixed md:inset-y-0 md:w-[232px] md:flex-col md:border-b-0 md:border-r print:hidden">
        <div className="flex min-h-16 items-center px-6 font-display text-[17px] leading-tight md:min-h-28">Product Intelligence OS</div>
        <nav className="flex flex-1 md:block" aria-label="Main navigation">
          <Link to="/" activeOptions={{ exact: true }} className="flex h-11 items-center border-l-2 border-transparent px-6 text-sm text-ink-2 transition-colors duration-150" activeProps={{ className: "border-accent text-ink" }}>Portfolio</Link>
          <Link to="/new" search={{ id: undefined }} className="flex h-11 items-center border-l-2 border-transparent px-6 text-sm text-ink-2 transition-colors duration-150" activeProps={{ className: "border-accent text-ink" }}>Commission a brief</Link>
        </nav>
        <div className="hidden border-t border-rule px-6 py-5 md:block">
          <p className="truncate text-xs text-ink-2" title={email}>{email}</p>
          <Button variant="link" className="mt-2 h-auto p-0 text-xs" onClick={signOut} disabled={signingOut}>Sign out</Button>
        </div>
      </aside>
      <main className="md:col-start-2"><div className="mx-auto max-w-[1160px] px-6 py-10 md:px-12 md:py-14 print:max-w-none print:p-0">{children}</div></main>
    </div>
  );
}