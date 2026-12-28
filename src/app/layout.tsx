import type { Metadata } from "next";
import "@fontsource-variable/inter";
import { Toaster } from "sonner";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { MobileTabBar } from "@/components/layout/mobile-tab-bar";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { AuthProvider } from "@/components/providers/auth-provider";
import { getCurrentUser, getSavedItemIds } from "@/lib/data/repository";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "SwapMate — The campus marketplace for swapping, lending and giving",
    template: "%s | SwapMate",
  },
  description:
    "SwapMate is a campus marketplace where students swap, lend and give away textbooks, electronics, furniture and more.",
  openGraph: {
    title: "SwapMate — The campus marketplace",
    description:
      "Swap what you have. Get what you need. List unused items and exchange them with students on your campus.",
    type: "website",
  },
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getCurrentUser();
  const savedIds = user ? await getSavedItemIds(user.id) : [];

  return (
    <html lang="en" suppressHydrationWarning>
      <body className="flex min-h-screen flex-col bg-surface text-ink">
        <ThemeProvider>
          <AuthProvider
            key={`${user?.id ?? "anon"}-${user?.profile.full_name ?? ""}-${savedIds.length}`}
            initialUser={user}
            initialSavedIds={savedIds}
          >
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-brand-contrast"
            >
              Skip to content
            </a>
            <Navbar />
            <main id="main-content" className="flex-1">
              {children}
            </main>
            <Footer />
            <MobileTabBar />
            <Toaster
              position="bottom-right"
              closeButton
              toastOptions={{
                classNames: {
                  toast:
                    "!rounded-md !border !border-line !bg-surface !text-ink !shadow-popover",
                  description: "!text-ink-muted",
                  success: "[&_[data-icon]]:!text-success",
                  error: "[&_[data-icon]]:!text-danger",
                },
              }}
            />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
