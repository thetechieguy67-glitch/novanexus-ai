import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { GoogleButton } from "@/components/GoogleButton";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { ArrowRight, Loader2, Mail, ShieldCheck, Sparkles, UserX } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";

interface AuthProps {
  redirectAfterAuth?: string;
}

function resolveRedirectAfterAuth(returnTo: string | null, fallback = "/dashboard") {
  if (returnTo?.startsWith("/") && !returnTo.startsWith("//")) return returnTo;
  return fallback;
}

function Auth({ redirectAfterAuth }: AuthProps = {}) {
  const { isLoading: authLoading, isAuthenticated, signIn } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = resolveRedirectAfterAuth(searchParams.get("returnTo"), redirectAfterAuth);

  const authMeta = useQuery(api.misc.authMeta, {});
  const googleEnabled = authMeta?.google ?? false;

  const [step, setStep] = useState<"signIn" | { email: string }>("signIn");
  const [otp, setOtp] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && isAuthenticated) navigate(redirect, { replace: true });
  }, [authLoading, isAuthenticated, navigate, redirect]);

  const handleEmailSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      const formData = new FormData(event.currentTarget);
      await signIn("email-otp", formData);
      setStep({ email: formData.get("email") as string });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send verification code.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      const formData = new FormData(event.currentTarget);
      await signIn("email-otp", formData);
      navigate(redirect, { replace: true });
    } catch {
      setError("The verification code is incorrect.");
      setOtp("");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogle = async () => {
    setIsLoading(true);
    setError(null);
    try {
      await signIn("google");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed.");
      setIsLoading(false);
    }
  };

  const handleGuest = async () => {
    setIsLoading(true);
    setError(null);
    try {
      await signIn("anonymous");
      navigate(redirect, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Guest sign-in failed.");
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-background">
      {/* Brand panel */}
      <div className="relative hidden w-[46%] flex-col justify-between overflow-hidden bg-[#0B0D14] p-10 text-white lg:flex">
        <div className="bg-aurora absolute inset-0" />
        <div className="bg-grid absolute inset-0 opacity-60" />
        <div className="relative">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-400 to-sky-400 text-[#0B0D14]">
              <Sparkles className="size-4.5" />
            </div>
            <span className="text-lg font-semibold tracking-tight">NovaNexus</span>
            <span className="rounded-full border border-white/20 px-2 py-0.5 text-[10px] font-medium tracking-wider text-white/60">
              V2.26
            </span>
          </div>
        </div>
        <div className="relative max-w-md">
          <h1 className="text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
            One workspace.
            <br />
            Sixty-two specialist AIs.
          </h1>
          <p className="mt-4 text-sm leading-6 text-white/60">
            Generate text, code, websites, images, videos, audio and files — each task
            handled by a model chosen for it, powered by OpenRouter.
          </p>
          <div className="mt-8 flex flex-wrap gap-2">
            {["GPT-5", "Claude Opus 4.1", "Gemini 2.5 Pro", "DeepSeek R1", "Qwen3 Coder"].map((m) => (
              <span
                key={m}
                className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/70"
              >
                {m}
              </span>
            ))}
          </div>
        </div>
        <p className="relative text-xs text-white/40">
          © 2026 NovaNexus · Built on OpenRouter
        </p>
      </div>

      {/* Form panel */}
      <div className="flex flex-1 flex-col">
        <div className="flex flex-1 items-center justify-center p-4 sm:p-6">
          <div className="w-full max-w-md">
            <Card className="border-border/60 shadow-card">
              {step === "signIn" ? (
                <>
                  <CardHeader className="text-center">
                    <div className="mb-1 flex justify-center lg:hidden">
                      <div className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-sky-500 text-white">
                        <Sparkles className="size-5" />
                      </div>
                    </div>
                    <CardTitle className="text-xl">Welcome to NovaNexus</CardTitle>
                    <CardDescription>Sign in to your AI workspace</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3">
                    {googleEnabled ? (
                      <GoogleButton onClick={handleGoogle} disabled={isLoading} />
                    ) : (
                      <div className="rounded-xl border border-dashed bg-muted/40 p-3 text-center">
                        <p className="text-xs leading-5 text-muted-foreground">
                          <span className="font-medium text-foreground">Google sign-in</span> — add
                          the <code className="rounded bg-muted px-1">AUTH_GOOGLE_ID</code> and{" "}
                          <code className="rounded bg-muted px-1">AUTH_GOOGLE_SECRET</code> keys to
                          enable.
                        </p>
                      </div>
                    )}

                    <div className="relative py-1">
                      <div className="absolute inset-0 flex items-center">
                        <span className="w-full border-t" />
                      </div>
                      <div className="relative flex justify-center">
                        <span className="bg-card px-2 text-xs uppercase tracking-wider text-muted-foreground">
                          or
                        </span>
                      </div>
                    </div>

                    <form onSubmit={handleEmailSubmit} className="flex flex-col gap-3">
                      <div className="relative">
                        <Mail className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
                        <Input
                          name="email"
                          type="email"
                          placeholder="name@example.com"
                          className="pl-9"
                          disabled={isLoading}
                          required
                        />
                      </div>
                      <Button type="submit" disabled={isLoading}>
                        {isLoading ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <>
                            Continue with email <ArrowRight className="size-4" />
                          </>
                        )}
                      </Button>
                    </form>

                    <Button variant="ghost" onClick={handleGuest} disabled={isLoading} className="gap-2 text-muted-foreground">
                      <UserX className="size-4" />
                      Continue as guest
                    </Button>

                    {error && <p className="text-sm text-destructive">{error}</p>}
                    <p className="flex items-center justify-center gap-1.5 pt-1 text-[11px] text-muted-foreground">
                      <ShieldCheck className="size-3.5" />
                      Accounts & sessions secured by Convex Auth
                    </p>
                  </CardContent>
                </>
              ) : (
                <>
                  <CardHeader className="text-center">
                    <CardTitle className="text-xl">Check your email</CardTitle>
                    <CardDescription>We sent a 6-digit code to {step.email}</CardDescription>
                  </CardHeader>
                  <form onSubmit={handleOtpSubmit}>
                    <CardContent className="flex flex-col items-center gap-4">
                      <input type="hidden" name="email" value={step.email} />
                      <input type="hidden" name="code" value={otp} />
                      <InputOTP value={otp} onChange={setOtp} maxLength={6} disabled={isLoading}>
                        <InputOTPGroup>
                          {Array.from({ length: 6 }).map((_, i) => (
                            <InputOTPSlot key={i} index={i} />
                          ))}
                        </InputOTPGroup>
                      </InputOTP>
                      {error && <p className="text-sm text-destructive">{error}</p>}
                      <p className="text-xs text-muted-foreground">
                        Didn't receive it?{" "}
                        <Button variant="link" className="h-auto p-0" onClick={() => setStep("signIn")}>
                          Try again
                        </Button>
                      </p>
                    </CardContent>
                  </form>
                </>
              )}
            </Card>
            <p className="mt-6 text-center text-xs text-muted-foreground">
              <button
                type="button"
                className="underline underline-offset-2 hover:text-foreground"
                onClick={() => navigate("/")}
              >
                ← Back to home
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AuthPage(props: AuthProps) {
  return (
    <Suspense>
      <Auth {...props} />
    </Suspense>
  );
}
