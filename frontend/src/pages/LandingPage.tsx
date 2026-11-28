import { lazy, Suspense, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, Bus, Headset, Menu, Mic, Navigation, Settings2, Timer, X, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Logo } from "@/components/brand/Logo";
import { LiveDot } from "@/components/brand/LiveDot";
import { ThemeToggle } from "@/components/brand/ThemeToggle";

const MapPreview = lazy(() => import("@/components/map/MapPreview"));

const NAV = [["Home", "#home"], ["Features", "#features"], ["How it works", "#how"], ["About", "#about"], ["Contact", "#contact"]];

const FEATURES: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Navigation, title: "Live bus tracking", text: "See your bus on the map, powered by the driver's smartphone. No GPS hardware to buy or install." },
  { icon: Mic, title: "AI voice assistant", text: "Pickup requests are spoken to the driver as the bus nears your stop, so nobody types or takes calls while driving." },
  { icon: Bus, title: "Missed bus assistance", text: "Pick a nearby approved stop and request a pickup. The driver decides, and you see every status change." },
  { icon: Timer, title: "Smart arrival estimates", text: "Estimated arrival times update from the bus's real position and your route's stop order." },
  { icon: Headset, title: "Driver communication", text: "One channel connects students and drivers, replacing scattered phone calls and messages." },
  { icon: Settings2, title: "Transport management", text: "Admins manage buses, routes, drivers and students, and watch active trips and reports in one place." },
];

const STEPS = [
  "Student logs in.", "Student views the assigned bus.", "Driver starts the trip.", "Location is shared from the driver's phone.",
  "Student tracks the bus.", "Student can request assistance.", "The AI Voice Agent announces the request at the right stop.",
];

const TEAM = ["Sanjay Ram S", "Sujith M.S", "Kanish M.R", "Keerthi R V"];

export default function LandingPage() {
  const [open, setOpen] = useState(false);
  return (
    <div id="home">
      <header className="sticky top-0 z-20 border-b bg-surface/90 backdrop-blur">
        <div className="container flex h-16 items-center justify-between">
          <a href="#home" aria-label="BusSaathi home"><Logo /></a>
          <nav aria-label="Primary" className="hidden items-center gap-6 lg:flex">
            {NAV.map(([l, h]) => <a key={h} href={h} className="text-sm font-semibold text-muted-foreground hover:text-foreground">{l}</a>)}
          </nav>
          <div className="hidden items-center gap-2 lg:flex">
            <ThemeToggle />
            <Button asChild variant="ghost"><Link to="/login">Login</Link></Button>
            <Button asChild variant="blue"><Link to="/register">Get started</Link></Button>
          </div>
          <div className="flex items-center gap-2 lg:hidden">
            <ThemeToggle />
            <Button variant="outline" size="icon" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</Button>
          </div>
        </div>
        {open && (
          <nav aria-label="Mobile" className="container grid gap-1 pb-4 lg:hidden">
            {NAV.map(([l, h]) => <a key={h} href={h} onClick={() => setOpen(false)} className="rounded-md px-3 py-2 font-semibold hover:bg-muted">{l}</a>)}
            <div className="mt-2 flex gap-2"><Button asChild variant="outline" className="flex-1"><Link to="/login">Login</Link></Button><Button asChild variant="blue" className="flex-1"><Link to="/register">Get started</Link></Button></div>
          </nav>
        )}
      </header>

      <section className="container grid items-center gap-10 py-14 lg:grid-cols-[1fr_1.1fr] lg:py-20">
        <div>
          <h1 className="text-4xl font-bold leading-[1.1] sm:text-5xl">Never miss your college bus again.</h1>
          <p className="mt-5 max-w-lg text-lg text-muted-foreground">Track your college bus, receive smart arrival alerts and request pickup assistance through your intelligent campus transportation companion.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild variant="blue" size="lg"><Link to="/login">Track your bus</Link></Button>
            <Button asChild variant="outline" size="lg"><Link to="/register">Get started</Link></Button>
          </div>
        </div>
        <div className="relative" aria-label="Product preview">
          <Card className="overflow-hidden p-2 shadow-lift">
            <Suspense fallback={<div className="h-72 animate-pulse rounded-lg bg-muted" />}><MapPreview /></Suspense>
          </Card>
          <Card className="absolute z-[1100] -bottom-5 left-3 right-3 shadow-lift sm:left-auto sm:right-6 sm:w-72">
            <CardContent className="grid gap-2 p-4">
              <div className="flex items-center justify-between"><span className="font-display font-semibold">SECE-02</span><span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-accent"><LiveDot /> Live</span></div>
              <p className="text-sm text-muted-foreground">Approaching your stop · 12 min away</p>
              <p className="flex items-center gap-2 rounded-md bg-blue/10 px-2.5 py-1.5 text-xs font-semibold text-blue"><Bell className="size-3.5" /> Voice alert sent to driver</p>
            </CardContent>
          </Card>
          <p className="mt-8 text-xs text-muted-foreground">Sample preview with illustrative data.</p>
        </div>
      </section>

      <section id="features" className="border-y bg-surface py-16">
        <div className="container">
          <h2 className="max-w-xl text-3xl font-bold">Everything your campus commute needs</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <Card key={title}><CardContent className="grid gap-3 pt-5">
                <span className="grid size-10 place-items-center rounded-md bg-blue/10 text-blue"><Icon className="size-5" /></span>
                <h3 className="font-display text-lg font-semibold">{title}</h3><p className="text-sm text-muted-foreground">{text}</p>
              </CardContent></Card>
            ))}
          </div>
        </div>
      </section>

      <section id="how" className="container py-16">
        <h2 className="text-3xl font-bold">How it works</h2>
        <ol className="mt-8 grid gap-3 md:grid-cols-2">
          {STEPS.map((s, i) => (
            <li key={s} className="flex items-center gap-4 rounded-lg border bg-surface p-4 shadow-soft">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-navy font-display text-sm font-bold text-white dark:bg-blue">{i + 1}</span>
              <span className="font-semibold">{s}</span>
            </li>
          ))}
        </ol>
      </section>

      <section id="about" className="border-y bg-surface py-16">
        <div className="container grid gap-10 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-bold">About BusSaathi</h2>
            <p className="mt-4 max-w-prose text-muted-foreground">Students on private college buses cannot easily see where the bus is, when it will arrive, or how to reach the driver. BusSaathi connects students, drivers and transport administrators on one platform, using the driver's smartphone as the tracking device.</p>
            <p className="mt-3 max-w-prose text-muted-foreground">The AI Voice Companion announces a student's missed-bus request to the driver by voice when the bus approaches the selected stop. An announcement is only a heads-up: the driver makes the pickup decision, following safe operating procedures.</p>
          </div>
          <div className="grid content-start gap-4">
            <Card><CardContent className="pt-5"><p className="text-sm text-muted-foreground">Institution</p><p className="font-display text-lg font-semibold">Sri Eshwar College of Engineering</p></CardContent></Card>
            <Card><CardContent className="pt-5"><p className="text-sm text-muted-foreground">Team Campus2Cloud Crew</p><ul className="mt-2 grid grid-cols-2 gap-2 font-semibold">{TEAM.map((t) => <li key={t}>{t}</li>)}</ul></CardContent></Card>
          </div>
        </div>
      </section>

      <section id="contact" className="container py-16">
        <h2 className="text-3xl font-bold">Contact</h2>
        <p className="mt-3 max-w-prose text-muted-foreground">BusSaathi is built by Team Campus2Cloud Crew at Sri Eshwar College of Engineering. Students should contact the college transport office for bus and route assignments. Driver and admin accounts are issued by the transport office.</p>
      </section>

      <footer className="border-t bg-surface py-8">
        <div className="container flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <Logo showTagline />
          <p className="text-sm text-muted-foreground">© {new Date().getFullYear()} Campus2Cloud Crew · Sri Eshwar College of Engineering</p>
        </div>
      </footer>
    </div>
  );
}
