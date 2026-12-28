"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AuthShell, GoogleIcon } from "@/components/auth/auth-shell";
import { useAuth } from "@/components/providers/auth-provider";
import { FormAlert, FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import {
  forgotPasswordSchema,
  loginSchema,
  type ForgotPasswordInput,
  type LoginInput,
} from "@/lib/validations";

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshAuth } = useAuth();
  const redirectParam = searchParams.get("redirectTo") || "/dashboard";
  const redirectTo =
    redirectParam.startsWith("/") && !redirectParam.startsWith("//")
      ? redirectParam
      : "/dashboard";
  const urlError = searchParams.get("error");

  const [showPassword, setShowPassword] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(urlError);
  const [googleLoading, setGoogleLoading] = React.useState(false);
  const [forgotOpen, setForgotOpen] = React.useState(false);

  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const forgotForm = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async (values: LoginInput) => {
    setServerError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error || "Invalid email or password.");
        return;
      }

      await refreshAuth();
      toast.success("Welcome back to SwapMate!");
      router.push(redirectTo);
      router.refresh();
    } catch {
      setServerError("Something went wrong. Please try again.");
    }
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    setServerError(null);
    try {
      const supabase = createClient();
      if (!supabase) {
        setServerError(
          "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local."
        );
        setGoogleLoading(false);
        return;
      }

      const callbackUrl = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
        redirectTo
      )}`;

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callbackUrl,
          queryParams: {
            prompt: "select_account",
          },
        },
      });

      if (error) {
        setServerError(error.message);
        setGoogleLoading(false);
        return;
      }

      if (data?.url) {
        window.location.assign(data.url);
      }
    } catch {
      setServerError("Could not connect to Google sign-in.");
      setGoogleLoading(false);
    }
  };

  const onForgotSubmit = async (values: ForgotPasswordInput) => {
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not send reset link.");
        return;
      }
      toast.success(data.message || "Password reset email sent.");
      setForgotOpen(false);
      forgotForm.reset();
    } catch {
      toast.error("Something went wrong. Please try again.");
    }
  };

  return (
    <AuthShell
      headline="Trade what sits idle for what you need next."
      subcopy="Pick up right where you left off — manage your campus listings, saved items, and active swap requests from one place."
      highlights={[
        "Swap, give away, or lend textbooks, gear, and essentials",
        "Zero listing fees — built strictly for peer-to-peer sharing",
        "Track incoming offers and handovers clearly",
      ]}
    >
      <div className="space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-ink">Welcome back</h1>
          <p className="text-sm text-ink-muted">
            Log in to manage your listings, saved items, and requests.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={handleGoogleLogin}
          disabled={googleLoading}
          className="w-full"
        >
          {googleLoading ? <Loader2 className="animate-spin" /> : <GoogleIcon />}
          Continue with Google
        </Button>

        <div className="relative">
          <div className="absolute inset-0 flex items-center" aria-hidden="true">
            <span className="w-full border-t border-line" />
          </div>
          <div className="relative flex justify-center text-xs uppercase tracking-wider">
            <span className="bg-surface px-3 text-ink-subtle">Or with email</span>
          </div>
        </div>

        {serverError && <FormAlert>{serverError}</FormAlert>}

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            id="login-email"
            label="Email"
            error={form.formState.errors.email?.message}
          >
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              aria-invalid={Boolean(form.formState.errors.email)}
              placeholder="you@campus.edu"
              {...form.register("email")}
            />
          </FormField>

          <FormField
            id="login-password"
            label="Password"
            error={form.formState.errors.password?.message}
            aside={
              <button
                type="button"
                onClick={() => setForgotOpen(true)}
                className="cursor-pointer text-xs font-semibold text-brand hover:underline"
              >
                Forgot password?
              </button>
            }
          >
            <div className="relative">
              <Input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                aria-invalid={Boolean(form.formState.errors.password)}
                placeholder="Enter your password"
                className="pr-10"
                {...form.register("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-ink-subtle transition-colors hover:text-ink"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </FormField>

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={form.formState.isSubmitting}
          >
            {form.formState.isSubmitting && <Loader2 className="animate-spin" />}
            Log in
          </Button>
        </form>

        <p className="text-center text-sm text-ink-muted">
          New to SwapMate?{" "}
          <Link href="/signup" className="font-semibold text-brand hover:underline">
            Create an account
          </Link>
        </p>
      </div>

      {/* Forgot Password Dialog */}
      <Dialog open={forgotOpen} onOpenChange={setForgotOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reset your password</DialogTitle>
            <DialogDescription>
              Enter your email address and we&apos;ll send you a link to reset your password.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={forgotForm.handleSubmit(onForgotSubmit)} className="space-y-4">
            <FormField
              id="forgot-email"
              label="Email address"
              error={forgotForm.formState.errors.email?.message}
            >
              <Input
                id="forgot-email"
                type="email"
                aria-invalid={Boolean(forgotForm.formState.errors.email)}
                placeholder="you@campus.edu"
                {...forgotForm.register("email")}
              />
            </FormField>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setForgotOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={forgotForm.formState.isSubmitting}>
                {forgotForm.formState.isSubmitting && (
                  <Loader2 className="animate-spin" />
                )}
                Send reset link
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-[calc(100dvh-4rem)] bg-canvas py-20 text-center text-sm text-ink-muted">
          Loading login…
        </div>
      }
    >
      <LoginFormContent />
    </React.Suspense>
  );
}
