import * as React from "react";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand";

interface AuthShellProps {
  headline: string;
  subcopy: string;
  highlights: string[];
  children: React.ReactNode;
}

export function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

/**
 * Shared split layout for /login and /signup:
 * focused white form surface alongside a calm Ocean Blue brand panel on desktop.
 */
export function AuthShell({ headline, subcopy, highlights, children }: AuthShellProps) {
  return (
    <div className="min-h-[calc(100dvh-4rem)] bg-canvas">
      <div className="container-page grid min-h-[calc(100dvh-4rem)] items-center gap-10 py-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12 lg:py-14 animate-fade-in">
        {/* Form column */}
        <div className="flex justify-center lg:justify-end">
          <div className="w-full max-w-[27rem] rounded-lg border border-line bg-surface p-6 shadow-card sm:p-8">
            {children}
          </div>
        </div>

        {/* Brand panel */}
        <aside className="hidden lg:flex lg:max-w-lg lg:flex-col lg:justify-between lg:space-y-10 lg:rounded-lg lg:bg-brand lg:p-10 lg:text-white lg:shadow-raised">
          <BrandLogo inverted />

          <div className="space-y-4">
            <h2 className="text-3xl font-bold leading-tight text-white">
              {headline}
            </h2>
            <p className="text-sm leading-relaxed text-white/80">{subcopy}</p>

            <ul className="space-y-3 pt-4 text-sm text-white/95">
              {highlights.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-white/80"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-center gap-2 border-t border-white/20 pt-5 text-xs text-white/80">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Authenticated securely with Supabase Auth &amp; Google sign-in.</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
