"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { Eye, EyeOff, Loader2, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { AuthShell, GoogleIcon } from "@/components/auth/auth-shell";
import { useAuth } from "@/components/providers/auth-provider";
import { FormAlert, FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { cn, getPasswordStrength } from "@/lib/utils";
import { signupSchema, type SignupInput } from "@/lib/validations";

export default function SignupPage() {
  const router = useRouter();
  const { refreshAuth } = useAuth();
  const [showPassword, setShowPassword] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = React.useState(false);
  const [verificationEmail, setVerificationEmail] = React.useState<string | null>(null);

  const form = useForm<SignupInput>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      confirmPassword: "",
      acceptTerms: false,
    },
  });

  const passwordValue = useWatch({ control: form.control, name: "password" }) ?? "";
  const acceptTerms = useWatch({ control: form.control, name: "acceptTerms" }) ?? false;
  const strength = getPasswordStrength(passwordValue);

  const onSubmit = async (values: SignupInput) => {
    setServerError(null);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error || "Unable to create your account.");
        return;
      }

      if (data.needsEmailVerification) {
        setVerificationEmail(data.email);
        toast.success("Account created! Please verify your email.");
        return;
      }

      await refreshAuth();
      toast.success("Welcome to SwapMate!");
      router.push("/dashboard");
      router.refresh();
    } catch {
      setServerError("Something went wrong. Please try again.");
    }
  };

  const handleGoogleSignup = async () => {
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

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(
            "/dashboard"
          )}`,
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
      setServerError("Could not connect to Google.");
      setGoogleLoading(false);
    }
  };

  return (
    <AuthShell
      headline="Join your campus sharing community."
      subcopy="List unused items in seconds, discover essentials nearby, and keep exchanges simple and reliable."
      highlights={[
        "List items with up to 5 drag-and-drop photos",
        "Swap, give away, or lend with clear availability badges",
        "Manage incoming offers and outgoing requests in one place",
        "Share any listing link directly to WhatsApp, X, or email",
      ]}
    >
      {verificationEmail ? (
        <div className="space-y-5 py-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md bg-brand-soft text-brand">
            <MailCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-ink">Verify your email</h1>
            <p className="text-sm leading-relaxed text-ink-muted">
              We&apos;ve sent a verification link to{" "}
              <span className="font-semibold text-ink">{verificationEmail}</span>. Open
              the link in your inbox to confirm your account and continue to your dashboard.
            </p>
          </div>
          <Button asChild variant="outline" className="w-full">
            <Link href="/login">Back to log in</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold text-ink">Create your account</h1>
            <p className="text-sm text-ink-muted">
              Start swapping, lending, and sharing with students today.
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={handleGoogleSignup}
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
              id="signup-name"
              label="Full name"
              error={form.formState.errors.fullName?.message}
            >
              <Input
                id="signup-name"
                autoComplete="name"
                aria-invalid={Boolean(form.formState.errors.fullName)}
                placeholder="Jordan Taylor"
                {...form.register("fullName")}
              />
            </FormField>

            <FormField
              id="signup-email"
              label="Email"
              error={form.formState.errors.email?.message}
            >
              <Input
                id="signup-email"
                type="email"
                autoComplete="email"
                aria-invalid={Boolean(form.formState.errors.email)}
                placeholder="you@campus.edu"
                {...form.register("email")}
              />
            </FormField>

            <FormField
              id="signup-password"
              label="Password"
              error={form.formState.errors.password?.message}
            >
              <div className="relative">
                <Input
                  id="signup-password"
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
              id="signup-confirm"
              label="Confirm password"
              error={form.formState.errors.confirmPassword?.message}
            >
              <Input
                id="signup-confirm"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                aria-invalid={Boolean(form.formState.errors.confirmPassword)}
                placeholder="Re-enter your password"
                {...form.register("confirmPassword")}
              />
            </FormField>

            <div className="space-y-1.5 pt-1">
              <div className="flex items-start gap-2.5">
                <Checkbox
                  id="accept-terms"
                  checked={acceptTerms}
                  onCheckedChange={(checked) =>
                    form.setValue("acceptTerms", checked === true, {
                      shouldValidate: true,
                    })
                  }
                  className="mt-0.5"
                />
                <Label
                  htmlFor="accept-terms"
                  className="text-xs font-normal leading-relaxed text-ink-muted"
                >
                  I agree to the SwapMate community guidelines and to treat fellow
                  members respectfully.
                </Label>
              </div>
              {form.formState.errors.acceptTerms && (
                <p role="alert" className="text-xs font-medium text-danger">
                  {form.formState.errors.acceptTerms.message}
                </p>
              )}
            </div>

            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting && <Loader2 className="animate-spin" />}
              Create account
            </Button>
          </form>

          <p className="text-center text-sm text-ink-muted">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-brand hover:underline">
              Log in
            </Link>
          </p>
        </div>
      )}
    </AuthShell>
  );
}
