import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Logo } from "@/components/brand/Logo";
import { ThemeToggle } from "@/components/brand/ThemeToggle";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/services/api";
import { authApi, DEMO_MODE } from "@/services/auth";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/services/demoAuth";
import { roleHome } from "@/types";

const Shell = ({ title, description, children }: { title: string; description: string; children: ReactNode }) => (
  <div className="grid min-h-dvh place-items-center px-4 py-10">
    <div className="absolute right-4 top-4"><ThemeToggle /></div>
    <div className="w-full max-w-md">
      <Link to="/" className="mb-6 inline-block"><Logo /></Link>
      <Card>
        <CardHeader><CardTitle className="text-xl">{title}</CardTitle><CardDescription>{description}</CardDescription></CardHeader>
        <CardContent className="grid gap-4">{children}</CardContent>
      </Card>
    </div>
  </div>
);

const FormError = ({ message }: { message: string }) =>
  message ? <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{message}</p> : null;

export function LoginPage() {
  const { login } = useAuth();
  const nav = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password) return setError("Enter your email or user ID and your password.");
    setBusy(true); setError("");
    try {
      const u = await login(identifier, password, remember);
      const home = roleHome(u.role);
      nav(from && (from === home || from.startsWith(`${home}/`)) ? from : home, { replace: true });
    } catch (err) { setError(err instanceof ApiError ? err.message : "Sign in failed. Try again."); }
    finally { setBusy(false); }
  };

  return (
    <Shell title="Sign in" description="Use your college email or user ID.">
      <form onSubmit={submit} className="grid gap-4" noValidate>
        <FormError message={error} />
        <Field id="identifier" label="Email or user ID"><Input id="identifier" autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} /></Field>
        <Field id="password" label="Password"><Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-[hsl(var(--blue))]" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Remember me</label>
          {!DEMO_MODE && <Link to="/forgot-password" className="font-semibold text-blue">Forgot password?</Link>}
        </div>
        <Button type="submit" variant="blue" size="lg" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</Button>
      </form>
      {!DEMO_MODE && <p className="text-center text-sm text-muted-foreground">New student? <Link to="/register" className="font-semibold text-blue">Create an account</Link></p>}
      {DEMO_MODE && (
        <div className="rounded-md border border-dashed p-3 text-sm">
          <p className="font-semibold">Public demo · fictional sample data</p>
          <p className="mb-2 text-muted-foreground">Do not enter real personal information. Password for all sample accounts: <code>{DEMO_PASSWORD}</code></p>
          <div className="flex flex-wrap gap-2">
            {DEMO_ACCOUNTS.map((a) => (
              <Button key={a.label} type="button" size="sm" variant="outline" onClick={() => { setIdentifier(a.identifier); setPassword(DEMO_PASSWORD); setError(""); }}>{a.label}</Button>
            ))}
          </div>
        </div>
      )}
      <p className="text-center text-xs text-muted-foreground">{DEMO_MODE ? "Parent access is a fictional demo account; production access must be verified by the transport office." : "Parents, drivers, and administrators receive verified accounts from the transport office."}</p>
    </Shell>
  );
}

const DEPARTMENTS = ["CSE", "IT", "AI & DS", "ECE", "EEE", "Mechanical", "Civil", "Other"];
type RegErrors = Partial<Record<"name" | "email" | "registerNumber" | "department" | "year" | "phone" | "password", string>>;

export function RegisterPage() {
  return DEMO_MODE ? <DemoRegistrationNotice /> : <RegisterForm />;
}

function DemoRegistrationNotice() {
  return (
    <Shell title="Registration unavailable" description="This public demo uses fictional sample accounts.">
      <p className="text-sm text-muted-foreground">Registration is disabled in demo mode; no real student accounts can be created here.</p>
      <Button asChild variant="blue"><Link to="/login">Sign in with a sample account</Link></Button>
    </Shell>
  );
}

function RegisterForm() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: "", email: "", registerNumber: "", department: "", year: "", phone: "", password: "" });
  const [errors, setErrors] = useState<RegErrors>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));

  const validate = (): RegErrors => {
    const e: RegErrors = {};
    if (f.name.trim().length < 2) e.name = "Enter your full name.";
    if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = "Enter a valid college email.";
    if (!f.registerNumber.trim()) e.registerNumber = "Enter your register number.";
    if (!f.department) e.department = "Choose your department.";
    if (!f.year) e.year = "Choose your academic year.";
    if (!/^[6-9]\d{9}$/.test(f.phone)) e.phone = "Enter a 10-digit mobile number.";
    if (f.password.length < 8 || !/[A-Za-z]/.test(f.password) || !/\d/.test(f.password)) e.password = "Use at least 8 characters with a letter and a number.";
    return e;
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    const e = validate(); setErrors(e); setFormError("");
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const u = await register({ ...f, name: f.name.trim(), email: f.email.trim(), registerNumber: f.registerNumber.trim(), year: Number(f.year) });
      nav(roleHome(u.role), { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.details?.length) setErrors(Object.fromEntries(err.details.map((d) => [d.path, d.message])));
      setFormError(err instanceof ApiError ? err.message : "Registration failed. Try again.");
    } finally { setBusy(false); }
  };

  const select = "flex h-10 w-full rounded-md border border-input bg-surface px-3 text-sm";
  return (
    <Shell title="Create your student account" description="Admins assign your bus and route after you register.">
      <form onSubmit={submit} className="grid gap-4" noValidate>
        <FormError message={formError} />
        <Field id="name" label="Full name" error={errors.name}><Input id="name" autoComplete="name" value={f.name} onChange={set("name")} aria-invalid={!!errors.name} /></Field>
        <Field id="email" label="College email" error={errors.email}><Input id="email" type="email" autoComplete="email" value={f.email} onChange={set("email")} aria-invalid={!!errors.email} /></Field>
        <Field id="registerNumber" label="Register number" error={errors.registerNumber}><Input id="registerNumber" value={f.registerNumber} onChange={set("registerNumber")} aria-invalid={!!errors.registerNumber} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field id="department" label="Department" error={errors.department}>
            <select id="department" className={select} value={f.department} onChange={set("department")}><option value="">Select</option>{DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}</select>
          </Field>
          <Field id="year" label="Academic year" error={errors.year}>
            <select id="year" className={select} value={f.year} onChange={set("year")}><option value="">Select</option>{[1, 2, 3, 4].map((y) => <option key={y} value={y}>Year {y}</option>)}</select>
          </Field>
        </div>
        <Field id="phone" label="Phone number" error={errors.phone}><Input id="phone" type="tel" inputMode="numeric" maxLength={10} autoComplete="tel" value={f.phone} onChange={set("phone")} aria-invalid={!!errors.phone} /></Field>
        <Field id="password" label="Password" hint="At least 8 characters, with a letter and a number." error={errors.password}><Input id="password" type="password" autoComplete="new-password" value={f.password} onChange={set("password")} aria-invalid={!!errors.password} /></Field>
        <Button type="submit" variant="blue" size="lg" disabled={busy}>{busy ? "Creating account…" : "Create account"}</Button>
      </form>
      <p className="text-center text-sm text-muted-foreground">Already registered? <Link to="/login" className="font-semibold text-blue">Sign in</Link></p>
    </Shell>
  );
}

export function ForgotPasswordPage() {
  return DEMO_MODE ? <DemoForgotPasswordNotice /> : <ForgotPasswordForm />;
}

function DemoForgotPasswordNotice() {
  return (
    <Shell title="Password reset unavailable" description="The public demo does not send email or change account passwords.">
      <p className="text-sm text-muted-foreground">Use one of the sample accounts and its displayed demo password to sign in.</p>
      <Button asChild variant="blue"><Link to="/login">Back to sign in</Link></Button>
    </Shell>
  );
}

function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Enter the email you registered with.");
    try { await authApi.forgotPassword(email); setSent(true); setError(""); }
    catch (err) { setError(err instanceof ApiError ? err.message : "Could not send the reset link."); }
  };
  return (
    <Shell title="Reset your password" description="We will email you a link to choose a new password.">
      {sent ? (
        <p role="status" className="rounded-md bg-accent/10 px-3 py-2 text-sm">If an account exists for {email}, a reset link is on its way.</p>
      ) : (
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <FormError message={error} />
          <Field id="reset-email" label="Email"><Input id="reset-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Button type="submit" variant="blue">Send reset link</Button>
        </form>
      )}
      <Link to="/login" className="text-center text-sm font-semibold text-blue">Back to sign in</Link>
    </Shell>
  );
}

export function ResetPasswordPage() {
  return DEMO_MODE ? <DemoResetNotice /> : <ResetPasswordForm />;
}

function DemoResetNotice() {
  return (
    <Shell title="Password reset unavailable" description="The public demo does not send email or change account passwords.">
      <p className="text-sm text-muted-foreground">Use one of the sample accounts and its displayed demo password to sign in.</p>
      <Button asChild variant="blue"><Link to="/login">Back to sign in</Link></Button>
    </Shell>
  );
}

function ResetPasswordForm() {
  const [params] = useSearchParams();
  const initialToken = params.get("token") ?? "";
  const [token, setToken] = useState(initialToken);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token.trim()) return setError("Reset token is missing or invalid.");
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      return setError("Use at least 8 characters with a letter and a number.");
    }
    if (password !== confirm) return setError("Passwords do not match.");
    setBusy(true); setError("");
    try {
      await authApi.resetPassword(token.trim(), password);
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not reset your password.");
    } finally { setBusy(false); }
  };

  return (
    <Shell title="Choose a new password" description="Enter a strong password for your BusSaathi account.">
      {done ? (
        <div className="grid gap-3">
          <p role="status" className="rounded-md bg-accent/10 px-3 py-2 text-sm">Your password has been updated. You can now sign in.</p>
          <Button asChild variant="blue"><Link to="/login">Go to sign in</Link></Button>
        </div>
      ) : (
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <FormError message={error} />
          {!initialToken && (
            <Field id="reset-token" label="Reset token"><Input id="reset-token" value={token} onChange={(e) => setToken(e.target.value)} /></Field>
          )}
          <Field id="new-pass" label="New password" hint="At least 8 characters, with a letter and a number.">
            <Input id="new-pass" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Field id="confirm-pass" label="Confirm password">
            <Input id="confirm-pass" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </Field>
          <Button type="submit" variant="blue" disabled={busy}>{busy ? "Updating…" : "Update password"}</Button>
        </form>
      )}
      <Link to="/login" className="text-center text-sm font-semibold text-blue">Back to sign in</Link>
    </Shell>
  );
}
