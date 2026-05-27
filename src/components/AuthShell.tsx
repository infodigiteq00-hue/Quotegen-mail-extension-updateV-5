import { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Sparkles, ShieldCheck, Zap, FileText } from "lucide-react";

/**
 * Two-column SaaS auth shell.
 * Left: branded value props (hidden on small screens).
 * Right: the form children.
 */
export const AuthShell = ({ children }: { children: ReactNode }) => {
  return (
    <div className="min-h-screen grid lg:grid-cols-[1.1fr_1fr] bg-background">
      {/* Brand panel */}
      <aside className="relative hidden lg:flex flex-col justify-between p-12 bg-gradient-primary text-primary-foreground overflow-hidden">
        <div className="absolute inset-0 opacity-20 grid-bg" />
        <div className="absolute -top-32 -right-32 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-accent/30 blur-3xl" />

        <Link to="/" className="relative flex items-center gap-2.5 z-10">
          <div className="h-9 w-9 rounded-xl bg-white/15 backdrop-blur grid place-items-center">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 4h11l3 3v10a2 2 0 0 1-2 2H5z" />
              <path d="M9 13l2 2 4-5" />
            </svg>
          </div>
          <span className="font-semibold text-lg tracking-tight">QuoteGen</span>
        </Link>

        <div className="relative z-10 space-y-8 max-w-md">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur text-[11px] mb-5">
              <Sparkles className="h-3 w-3" /> Built for industrial sales teams
            </div>
            <h1 className="text-4xl font-serif leading-tight tracking-tight">
              From scrappy email enquiries to <em className="not-italic">commercial-grade quotations</em> in seconds.
            </h1>
            <p className="mt-4 text-sm text-primary-foreground/80 leading-relaxed">
              Stop wrestling with Word templates. Paste any RFQ — pumps, valves, gaskets, fabrication — and ship a polished quotation your client will actually open.
            </p>
          </div>

          <ul className="space-y-3.5 text-sm">
            {[
              { icon: Zap,        title: "AI extraction",   sub: "Email or PDF in, structured quote out." },
              { icon: FileText,   title: "Beautiful PDFs",  sub: "Your branding, your terms, every time." },
              { icon: ShieldCheck,title: "Secure workspace",sub: "Team-scoped data, role-based access." },
            ].map(({ icon: Icon, title, sub }) => (
              <li key={title} className="flex gap-3 items-start">
                <div className="h-9 w-9 rounded-lg bg-white/15 backdrop-blur grid place-items-center shrink-0">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <div className="font-medium">{title}</div>
                  <div className="text-primary-foreground/70 text-xs">{sub}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 text-xs text-primary-foreground/60">
          © {new Date().getFullYear()} QuoteGen · Tough to beat.
        </div>
      </aside>

      {/* Form column */}
      <main className="flex items-center justify-center p-6 sm:p-12 bg-background">
        <div className="w-full max-w-md">
          <Link to="/" className="lg:hidden flex items-center gap-2 mb-8">
            <div className="h-8 w-8 rounded-lg bg-gradient-primary grid place-items-center shadow-glow">
              <svg viewBox="0 0 24 24" className="h-4 w-4 text-primary-foreground" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 4h11l3 3v10a2 2 0 0 1-2 2H5z" />
                <path d="M9 13l2 2 4-5" />
              </svg>
            </div>
            <span className="font-semibold tracking-tight">QuoteGen</span>
          </Link>
          {children}
        </div>
      </main>
    </div>
  );
};
