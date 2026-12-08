"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { CheckCircle2, Eye, EyeOff, Loader2, MailCheck, Repeat2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn, getPasswordStrength } from "@/lib/utils";
import { signupSchema, type SignupInput } from "@/lib/validations";

export default function SignupPage() {
  const router = useRouter();
  const { refreshAuth } = useAuth();
  const [showPassword, setShowPassword] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = React.useState(false);
  const [verificationState, setVerificationState] = React.useState<{
    email: string;
    demoVerificationUrl?: string;
  } | null>(null);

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

  const passwordValue = form.watch("password");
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
        setVerificationState({
          email: data.email,
          demoVerificationUrl: data.demoVerificationUrl,
        });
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
      const res = await fetch("/api/auth/google?next=/dashboard", {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error || "Could not start Google sign-in.");
        return;
      }
      if (data.url) {
        window.location.assign(data.url);
        return;
      }
      await refreshAuth();
      toast.success("Account connected with Google!");
      router.push(data.redirectTo || "/dashboard");
      router.refresh();
    } catch {
      setServerError("Could not connect to Google.");
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="mx-auto grid min-h-[calc(100vh-8rem)] max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:px-8 animate-fade-in">
      <div className="flex justify-center">
        <Card className="w-full max-w-md border-stone-200/80 shadow-sm">
          {verificationState ? (
            <CardContent className="space-y-5 p-8 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-[#0D9488] dark:bg-teal-950/60 dark:text-teal-400">
                <MailCheck className="h-7 w-7" />
              </div>
              <div className="space-y-2">
                <h1 className="text-2xl font-bold tracking-tight">
                  Verify your email
                </h1>
                <p className="text-sm text-stone-600 dark:text-stone-400">
                  We&apos;ve sent a verification link to{" "}
                  <span className="font-medium text-stone-900 dark:text-stone-100">
                    {verificationState.email}
                  </span>
                  . Click the link to confirm your account and open your dashboard.
                </p>
              </div>

              {verificationState.demoVerificationUrl && (
                <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4 text-left dark:border-teal-900 dark:bg-teal-950/30">
                  <p className="text-xs font-medium text-teal-900 dark:text-teal-200">
                    Local preview mode
                  </p>
                  <p className="mt-1 text-xs text-teal-800/80 dark:text-teal-300/80">
                    Click below to simulate opening the verification email link.
                  </p>
                  <Button asChild size="sm" className="mt-3 w-full">
                    <a href={verificationState.demoVerificationUrl}>
                      Verify email &amp; continue to dashboard
                    </a>
                  </Button>
                </div>
              )}

              <Button asChild variant="outline" className="w-full">
                <Link href="/login">Back to log in</Link>
              </Button>
            </CardContent>
          ) : (
            <>
              <CardHeader className="space-y-2 pb-4">
                <CardTitle className="text-2xl font-bold tracking-tight">
                  Create your account
                </CardTitle>
                <CardDescription>
                  Start swapping, lending, and sharing with neighbors today.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-5">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleGoogleSignup}
                  disabled={googleLoading}
                  className="w-full gap-2.5"
                >
                  {googleLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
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
                  )}
                  Continue with Google
                </Button>

                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-stone-200 dark:border-stone-800" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-white px-2 text-stone-500 dark:bg-stone-900">
                      Or sign up with email
                    </span>
                  </div>
                </div>

                {serverError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                  >
                    {serverError}
                  </div>
                )}

                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="signup-name">Full name</Label>
                    <Input
                      id="signup-name"
                      autoComplete="name"
                      placeholder="Jordan Taylor"
                      {...form.register("fullName")}
                    />
                    {form.formState.errors.fullName && (
                      <p className="text-xs text-rose-600">
                        {form.formState.errors.fullName.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="signup-email">Email</Label>
                    <Input
                      id="signup-email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      {...form.register("email")}
                    />
                    {form.formState.errors.email && (
                      <p className="text-xs text-rose-600">
                        {form.formState.errors.email.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="signup-password">Password</Label>
                    <div className="relative">
                      <Input
                        id="signup-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder="At least 8 characters"
                        className="pr-10"
                        {...form.register("password")}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-stone-400 hover:text-stone-700"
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
                                strength.score >= level
                                  ? strength.colorClass
                                  : "bg-stone-200 dark:bg-stone-800"
                              )}
                            />
                          ))}
                        </div>
                        <p className="text-xs text-stone-500">
                          Strength: <span className="font-medium">{strength.label}</span>
                        </p>
                      </div>
                    )}

                    {form.formState.errors.password && (
                      <p className="text-xs text-rose-600">
                        {form.formState.errors.password.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="signup-confirm">Confirm password</Label>
                    <Input
                      id="signup-confirm"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="Re-enter your password"
                      {...form.register("confirmPassword")}
                    />
                    {form.formState.errors.confirmPassword && (
                      <p className="text-xs text-rose-600">
                        {form.formState.errors.confirmPassword.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-start gap-2.5">
                      <Checkbox
                        id="accept-terms"
                        checked={form.watch("acceptTerms")}
                        onCheckedChange={(checked) =>
                          form.setValue("acceptTerms", checked === true, {
                            shouldValidate: true,
                          })
                        }
                        className="mt-0.5"
                      />
                      <Label
                        htmlFor="accept-terms"
                        className="text-xs font-normal leading-relaxed text-stone-600 dark:text-stone-400"
                      >
                        I agree to the SwapMate community guidelines and to treat fellow
                        members respectfully.
                      </Label>
                    </div>
                    {form.formState.errors.acceptTerms && (
                      <p className="text-xs text-rose-600">
                        {form.formState.errors.acceptTerms.message}
                      </p>
                    )}
                  </div>

                  <Button
                    type="submit"
                    className="w-full"
                    size="lg"
                    disabled={form.formState.isSubmitting}
                  >
                    {form.formState.isSubmitting && (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}
                    Create account
                  </Button>
                </form>

                <p className="text-center text-sm text-stone-600 dark:text-stone-400">
                  Already have an account?{" "}
                  <Link
                    href="/login"
                    className="font-medium text-[#0D9488] hover:underline dark:text-teal-400"
                  >
                    Log in
                  </Link>
                </p>
              </CardContent>
            </>
          )}
        </Card>
      </div>

      {/* Right Brand Panel */}
      <div className="hidden lg:flex flex-col justify-between rounded-3xl border border-stone-200/80 bg-gradient-to-br from-teal-50 via-white to-stone-100 p-10 dark:border-stone-800 dark:from-teal-950/40 dark:via-stone-900 dark:to-stone-900">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0D9488] text-white shadow-sm">
          <Repeat2 className="h-6 w-6" />
        </div>

        <div className="my-10 space-y-5">
          <h2 className="text-3xl font-bold tracking-tight text-stone-900 dark:text-stone-50">
            Why neighbors love SwapMate
          </h2>
          <ul className="space-y-4 text-sm text-stone-700 dark:text-stone-300">
            {[
              "List items in under 60 seconds with drag-and-drop photos.",
              "Swap, give away, or lend tools and gear in your neighborhood.",
              "Track incoming and outgoing offers from one clean dashboard.",
              "Share any listing link directly to WhatsApp, X, or email.",
            ].map((point) => (
              <li key={point} className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488]" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-stone-500">
          Free forever for community members. Protected by row-level security.
        </p>
      </div>
    </div>
  );
}
