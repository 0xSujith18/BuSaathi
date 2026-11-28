import { lazy, Suspense } from "react";
import { Bus, MapPin, Mic, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Logo } from "@/components/brand/Logo";
import { LiveDot } from "@/components/brand/LiveDot";
import { ThemeToggle } from "@/components/brand/ThemeToggle";
import { REQUEST_STATUS, TRIP_STATUS } from "@/lib/status";

const MapPreview = lazy(() => import("@/components/map/MapPreview"));

const swatches = [
  { name: "Navy", token: "bg-navy", hex: "#0F172A", note: "Primary, headings" },
  { name: "Blue", token: "bg-blue", hex: "#2563EB", note: "Actions, buses, routes" },
  { name: "Emerald", token: "bg-accent", hex: "#10B981", note: "Live, success" },
  { name: "Amber", token: "bg-warning", hex: "#F59E0B", note: "Pending, delayed" },
  { name: "Red", token: "bg-destructive", hex: "#DC2626", note: "Errors, lost signal" },
  { name: "Background", token: "bg-background border", hex: "#F8FAFC", note: "Page" },
];

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="grid gap-4">
    <h2 className="text-xl font-semibold">{title}</h2>
    {children}
  </section>
);

export default function DesignSystemPage() {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b bg-surface/90 backdrop-blur">
        <div className="container flex h-16 items-center justify-between">
          <Logo showTagline />
          <ThemeToggle />
        </div>
      </header>

      <main className="container grid gap-12 py-10">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-bold sm:text-4xl">Design system</h1>
          <p className="mt-2 text-muted-foreground">
            Tokens and components shared by the landing page and the student, driver and admin dashboards.
          </p>
        </div>

        <Section title="Colour">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {swatches.map((s) => (
              <Card key={s.name} className="overflow-hidden">
                <div className={`h-16 ${s.token}`} />
                <div className="p-3">
                  <p className="text-sm font-semibold">{s.name}</p>
                  <p className="text-xs text-muted-foreground">{s.hex}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{s.note}</p>
                </div>
              </Card>
            ))}
          </div>
        </Section>

        <Section title="Typography">
          <Card>
            <CardContent className="grid gap-3 pt-5">
              <p className="font-display text-4xl font-bold">Never miss your college bus again.</p>
              <p className="font-display text-xl font-semibold">Sora for headings and numbers</p>
              <p className="max-w-prose">Manrope for interface text, forms and tables. Line length stays under 75 characters for comfortable reading.</p>
              <p className="font-tamil max-w-prose text-lg" lang="ta">ஓட்டுநரின் கவனத்திற்கு. பாதுகாப்பாக செயல்படவும்.</p>
            </CardContent>
          </Card>
        </Section>

        <Section title="Buttons">
          <div className="flex flex-wrap items-center gap-3">
            <Button>Get started</Button>
            <Button variant="blue">Track your bus</Button>
            <Button variant="success">Start trip</Button>
            <Button variant="warning">Cancel request</Button>
            <Button variant="destructive">Stop trip</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button disabled>Disabled</Button>
          </div>
          <Button variant="destructive" size="hero" className="w-full sm:w-auto"><Bus className="!size-6" /> I missed my bus</Button>
        </Section>

        <Section title="Status vocabulary">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Trip status</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {Object.keys(TRIP_STATUS).map((k) => <StatusBadge key={k} kind="trip" status={k} />)}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Pickup request status</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {Object.keys(REQUEST_STATUS).map((k) => <StatusBadge key={k} kind="request" status={k} />)}
              </CardContent>
            </Card>
          </div>
        </Section>

        <Section title="Widgets and forms">
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="flex-row items-center justify-between">
                <CardDescription>Estimated arrival</CardDescription><Timer className="size-4 text-blue" />
              </CardHeader>
              <CardContent><p className="font-display text-3xl font-bold">12 min</p><p className="text-sm text-muted-foreground">to Kinathukadavu stop</p></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex-row items-center justify-between">
                <CardDescription>Bus location</CardDescription><LiveDot />
              </CardHeader>
              <CardContent className="flex items-center gap-2"><MapPin className="size-4 text-blue" /><span className="text-sm">Updated 4 seconds ago</span></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex-row items-center justify-between">
                <CardDescription>AI voice companion</CardDescription><Mic className="size-4 text-accent" />
              </CardHeader>
              <CardContent className="flex gap-2"><Badge tone="success">Active</Badge><Badge>English</Badge><Badge>தமிழ்</Badge></CardContent>
            </Card>
          </div>
          <Card className="max-w-md">
            <CardHeader><CardTitle>Sign in</CardTitle><CardDescription>Use your college email or user ID.</CardDescription></CardHeader>
            <CardContent className="grid gap-4">
              <Field id="ds-email" label="Email or user ID"><Input id="ds-email" placeholder="name@college.edu" /></Field>
              <Field id="ds-pass" label="Password" error="Enter your password."><Input id="ds-pass" type="password" aria-invalid="true" aria-describedby="ds-pass-error" /></Field>
              <Button>Sign in</Button>
            </CardContent>
          </Card>
        </Section>

        <Section title="Map">
          <Card className="overflow-hidden p-2">
            <Suspense fallback={<div className="h-72 animate-pulse rounded-lg bg-muted" />}><MapPreview /></Suspense>
          </Card>
          <p className="text-sm text-muted-foreground">Sample geometry for styling only. Live positions come from the driver's phone.</p>
        </Section>
      </main>
    </div>
  );
}
