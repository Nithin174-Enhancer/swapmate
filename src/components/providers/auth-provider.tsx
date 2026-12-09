"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { AuthUser } from "@/types/database";

interface AuthContextValue {
  user: AuthUser | null;
  savedIds: string[];
  loading: boolean;
  refreshAuth: () => Promise<void>;
  setSavedIds: React.Dispatch<React.SetStateAction<string[]>>;
  logout: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({
  initialUser,
  initialSavedIds,
  children,
}: {
  initialUser: AuthUser | null;
  initialSavedIds: string[];
  children: React.ReactNode;
}) {
  const [user, setUser] = React.useState<AuthUser | null>(initialUser);
  const [savedIds, setSavedIds] = React.useState<string[]>(initialSavedIds);
  const [loading, setLoading] = React.useState(false);
  const router = useRouter();

  const refreshAuth = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
        setSavedIds(Array.isArray(data.savedIds) ? data.savedIds : []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "TOKEN_REFRESHED") {
        void refreshAuth();
        router.refresh();
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [refreshAuth, router]);

  const logout = React.useCallback(async () => {
    const supabase = createClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setSavedIds([]);
    router.push("/");
    router.refresh();
  }, [router]);

  return (
    <AuthContext.Provider
      value={{ user, savedIds, loading, refreshAuth, setSavedIds, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
