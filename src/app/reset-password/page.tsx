"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { CheckCircle2, Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { AuthShell } from "@/components/auth/auth-shell";
import { FormAlert, FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { cn, getPasswordStrength } from "@/lib/utils";

const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .regex(/[A-Za-z]/, "Include at least one letter.")
      .regex(/\d/, "Include at least one number."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

type RecoveryState = "checking" | "ready" | "invalid" | "updated";

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlError =
    searchParams.get("error_description") || searchParams.get("error");
  const [state, setState] = React.useState<RecoveryState>(() =>
    urlError ? "invalid" : "checking"
  );
  const [showPassword, setShowPassword] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [linkError, setLinkError] = React.useState<string | null>(urlError);

  const form = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const passwordValue = useWatch({ control: form.control, name: "password" }) ?? "";
  const strength = getPasswordStrength(passwordValue);

  React.useEffect(() => {
    if (urlError) {
      return;
    }

    let active = true;
    const supabase = createClient();

    const verify = async () => {
      const hashParams = new URLSearchParams(
        window.location.hash.replace(/^#/, "")
      );
      const hashError =
        hashParams.get("error_description") || hashParams.get("error");
      if (hashError) {
        if (!active) return;
        setLinkError(hashError);
        setState("invalid");
        return;
      }

      if (!supabase) {
        if (!active) return;
        setLinkError("Authentication service is not configured.");
        setState("invalid");
        return;
      }

      try {
        const { data, error } = await supabase.auth.getUser();
        if (!active) return;
        if (error || !data.user) {
          setLinkError(
            "This password reset link is invalid or has expired. Please request a new reset link from the login page."
          );
          setState("invalid");
        } else {
          setState("ready");
        }
      } catch {
        if (!active) return;
        setLinkError(
          "Could not verify your reset link. Please request a new reset link from the login page."
        );
        setState("invalid");
      }
    };

    const subscription = supabase
      ? supabase.auth.onAuthStateChange((event, session) => {
          if (!active) return;
          if ((event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") && session) {
            setState("ready");
          }
        }).data.subscription
      : null;

    void verify();

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, [urlError]);

  const onSubmit = async (values: ResetPasswordInput) => {
    setServerError(null);
    const supabase = createClient();
    if (!supabase) {
      setServerError("Authentication service is not configured.");
      return;
    }

    try {
      const { error } = await supabase.auth.updateUser({
        password: values.password,
      });

      if (error) {
        setServerError(
          error.message || "Could not update your password. Please try again."
        );
        return;
      }

      setState("updated");
      toast.success("Password updated successfully.");
      form.reset();
    } catch {
      setServerError("Something went wrong while updating your password.");
    }
  };

  return (
    <AuthShell
      headline="Secure your SwapMate account."
      subcopy="Choose a strong new password you don't use anywhere else to keep your listings and swap requests safe."
      highlights={[
        "Use at least 8 characters with letters and numbers",
        "Reset links expire automatically for your security",
        "You can sign right back into your dashboard afterwards",
      ]}
    >
      {state === "checking" && (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <Loader2 className="h-6 w-6 animate-spin text-brand" aria-hidden="true" />
          <p className="text-sm text-ink-muted">Verifying your reset link…</p>
        </div>
      )}

      {state === "invalid" && (
        <div className="space-y-5 py-2">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold text-ink">Reset link expired</h1>
            <p className="text-sm text-ink-muted">
              We couldn&apos;t verify your password reset session.
            </p>
          </div>
          <FormAlert>
            {linkError ||
              "This password reset link is invalid or has expired. Please request a new one."}
          </FormAlert>
          <Button asChild size="lg" className="w-full">
            <Link href="/login">Back to log in</Link>
          </Button>
        </div>
      )}

      {state === "updated" && (
        <div className="space-y-5 py-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md bg-brand-soft text-brand">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-ink">Password updated</h1>
            <p className="text-sm leading-relaxed text-ink-muted">
              Your new password is saved and your account is ready to use.
            </p>
          </div>
          <Button
            type="button"
            size="lg"
            className="w-full"
            onClick={() => {
              router.push("/dashboard");
              router.refresh();
            }}
          >
            Go to dashboard
          </Button>
        </div>
      )}

      {state === "ready" && (
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-brand-soft text-brand">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-xl font-bold text-ink">Set a new password</h1>
              <p className="text-sm text-ink-muted">
                Enter and confirm your new account password.
              </p>
            </div>
          </div>

          {serverError && <FormAlert>{serverError}</FormAlert>}

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              id="reset-password"
              label="New password"
              error={form.formState.errors.password?.message}
            >
              <div className="relative">
                <Input
                  id="reset-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  aria-invalid={Boolean(form.formState.errors.password)}
                  placeholder="At least 8 characters"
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
              {passwordValue && (
                <div className="space-y-1.5 pt-1">
                  <div className="grid grid-cols-4 gap-1.5">
                    {[1, 2, 3, 4].map((level) => (
                      <div
                        key={level}
                        className={cn(
                          "h-1.5 rounded-full transition-colors",
                          strength.score >= level ? strength.colorClass : "bg-line"
                        )}
                      />
                    ))}
                  </div>
                  <p className="text-xs text-ink-muted">
                    Strength: <span className="font-semibold text-ink">{strength.label}</span>
                  </p>
                </div>
              )}
            </FormField>

            <FormField
              id="reset-confirm"
              label="Confirm new password"
              error={form.formState.errors.confirmPassword?.message}
            >
              <Input
                id="reset-confirm"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                aria-invalid={Boolean(form.formState.errors.confirmPassword)}
                placeholder="Re-enter your new password"
                {...form.register("confirmPassword")}
              />
            </FormField>

            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting && <Loader2 className="animate-spin" />}
              Update password
            </Button>
          </form>

          <p className="text-center text-sm text-ink-muted">
            Remembered your password?{" "}
            <Link href="/login" className="font-semibold text-brand hover:underline">
              Back to log in
            </Link>
          </p>
        </div>
      )}
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-[calc(100dvh-4rem)] bg-canvas py-20 text-center text-sm text-ink-muted">
          Loading…
        </div>
      }
    >
      <ResetPasswordContent />
    </React.Suspense>
  );
}
