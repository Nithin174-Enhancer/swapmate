import type { Metadata } from "next";
import "@fontsource-variable/inter";
import { Toaster } from "sonner";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { AuthProvider } from "@/components/providers/auth-provider";
import { getCurrentUser, getSavedItemIds } from "@/lib/data/repository";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "SwapMate — Swap what you have. Get what you need.",
    template: "%s | SwapMate",
  },
  description:
    "A clean peer-to-peer community platform where neighbors list items they no longer need and swap, lend, or give them away.",
  openGraph: {
    title: "SwapMate — Peer-to-peer neighborhood swapping",
    description:
      "Swap what you have. Get what you need. List unused items and exchange with your local community.",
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
      <body className="min-h-screen flex flex-col bg-[#FAFAF9] text-stone-900 dark:bg-stone-950 dark:text-stone-100">
        <ThemeProvider>
          <AuthProvider
            key={`${user?.id ?? "anon"}-${user?.profile.full_name ?? ""}-${savedIds.length}`}
            initialUser={user}
            initialSavedIds={savedIds}
          >
            <Navbar />
            <main className="flex-1">{children}</main>
            <Footer />
            <Toaster richColors position="bottom-right" />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
