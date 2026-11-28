import { Link } from "react-router-dom";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bell, Bus, CalendarDays, ClipboardList, LayoutDashboard, MapPin, Mic, Navigation, Route as RouteIcon, Timer, UserRound, Users, Hourglass, BarChart3, History, Wrench, Radio } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/badge";
import { LiveDot } from "@/components/brand/LiveDot";
import { useAuth } from "@/context/AuthContext";
import { DEMO_MODE } from "@/services/auth";
import { adminApi } from "@/services/admin";
import { studentApi } from "@/services/student";
import { BUSES, DEMO_STUDENT, estimateEtaToStop, getRoute, liveState, useClock } from "@/services/demoFleet";
import type { NavItem } from "@/layouts/DashboardLayout";

export const studentNav: NavItem[] = [
  { to: "/student", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/student/track", label: "Track My Bus", icon: Navigation },
  { to: "/student/route", label: "My Route", icon: RouteIcon },
  { to: "/student/missed-bus", label: "Missed Bus Assistance", icon: Hourglass },
  { to: "/student/notifications", label: "Notifications", icon: Bell },
  { to: "/student/schedule", label: "Schedule", icon: CalendarDays },
  { to: "/student/history", label: "Ride History", icon: History },
  { to: "/student/profile", label: "Profile", icon: UserRound },
];
export const driverNav: NavItem[] = [
  { to: "/driver", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/driver/bus", label: "My Bus", icon: Bus },
  { to: "/driver/route", label: "My Route", icon: RouteIcon },
  { to: "/driver/trip", label: "Active Trip", icon: Navigation },
  { to: "/driver/voice", label: "AI Voice Assistant", icon: Mic },
  { to: "/driver/requests", label: "Pickup Requests", icon: ClipboardList },
  { to: "/driver/history", label: "Trip History", icon: History },
  { to: "/driver/profile", label: "Profile", icon: UserRound },
];
export const adminNav: NavItem[] = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/tracking", label: "Tracking", icon: Radio },
  { to: "/admin/students", label: "Students", icon: Users },
  { to: "/admin/drivers", label: "Drivers", icon: UserRound },
  { to: "/admin/buses", label: "Buses", icon: Bus },
  { to: "/admin/routes", label: "Routes", icon: RouteIcon },
  { to: "/admin/trips", label: "Trips", icon: MapPin },
  { to: "/admin/reports", label: "Reports", icon: BarChart3 },
];
export const parentNav: NavItem[] = [
  { to: "/parent", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/parent/track", label: "Track Bus", icon: Navigation },
  { to: "/parent/absences", label: "Absence Notices", icon: CalendarDays },
  { to: "/parent/notifications", label: "Notifications", icon: Bell },
  { to: "/parent/child", label: "Child Details", icon: Users },
  { to: "/parent/profile", label: "Profile", icon: UserRound },
];

export const Title = ({ children, sub }: { children: React.ReactNode; sub?: string }) => (
  <div className="mb-5"><h1 className="text-2xl font-bold">{children}</h1>{sub && <p className="mt-1 text-muted-foreground">{sub}</p>}</div>
);

const Widget = ({ label, icon: Icon, value, hint }: { label: string; icon: NavItem["icon"]; value: React.ReactNode; hint: string }) => (
  <Card>
    <CardHeader className="flex-row items-center justify-between pb-2"><CardDescription>{label}</CardDescription><Icon className="size-4 text-blue" /></CardHeader>
    <CardContent><p className="font-display text-xl font-bold">{value}</p><p className="mt-1 text-sm text-muted-foreground">{hint}</p></CardContent>
  </Card>
);

const Unassigned = "Not assigned";

export function StudentOverview() {
  const { user } = useAuth();
  const now = useClock();
  const { data, isLoading, error } = useQuery({
    queryKey: ["student", "overview"],
    queryFn: studentApi.getOverview,
    enabled: !DEMO_MODE,
    refetchInterval: 30_000,
  });

  const demo = DEMO_MODE ? liveState(BUSES.find((b) => b.id === DEMO_STUDENT.busId)!, now) : null;

  const busVal = DEMO_MODE ? demo?.bus.number : data?.bus?.number ?? Unassigned;
  const busHint = DEMO_MODE ? `${demo?.bus.plate} · Demo simulation` : data?.bus ? data.bus.plate : "Waiting for transport office";
  const driverVal = DEMO_MODE ? demo?.bus.driver : data?.driver?.name ?? Unassigned;
  const driverHint = DEMO_MODE ? "Demo driver" : data?.driver?.phone ? data.driver.phone : "Shown with your bus";
  const routeVal = DEMO_MODE ? demo?.route.name : data?.route?.name ?? Unassigned;
  const routeHint = DEMO_MODE ? `${demo?.route.stops.length} stops` : data?.myStop ? `Your stop: ${data.myStop.name}` : "Stops appear with your route";

  const tripStatus = DEMO_MODE ? demo?.status ?? "NOT_STARTED" : data?.liveState?.status ?? "NOT_STARTED";
  const isLive = DEMO_MODE ? Boolean(demo?.bus.active) : Boolean(data?.trip && tripStatus !== "LOCATION_UNAVAILABLE");

  const nextStopVal = DEMO_MODE
    ? demo?.route.stops[demo.nextIdx]?.name ?? "No active trip"
    : data?.liveState && data.route
      ? data.route.stops[data.liveState.nextIdx]?.name ?? "In progress"
      : "No active trip";
  const nextStopHint = DEMO_MODE
    ? "Live stop order"
    : data?.trip
      ? `Trip ${data.trip.direction.toLowerCase()} in progress`
      : "Starts when the driver begins";

  const demoEta = demo ? estimateEtaToStop(demo, DEMO_STUDENT.stopIndex) : null;
  const etaVal = DEMO_MODE
    ? demo?.bus.active ? demoEta === null ? "Passed" : `${demoEta} min` : "No trip"
    : data?.liveState?.etaToMyStopMin != null
      ? `${data.liveState.etaToMyStopMin} min`
      : data?.liveState?.etaMin != null
        ? `${data.liveState.etaMin} min`
        : "N/A";
  const etaHint = DEMO_MODE
    ? demo?.bus.active
      ? demoEta === null ? "Bus has passed your boarding stop" : "Simulated arrival at your boarding stop"
      : "No active trip"
    : data?.liveState?.etaToMyStopMin != null
      ? "Estimated arrival at your stop"
      : data?.trip
        ? "Waiting for fresh GPS update"
        : "Needs live bus location";
  const routeProgress = DEMO_MODE
    ? Math.round((demo?.progress ?? 0) * 100)
    : data?.route && data.liveState
      ? Math.min(100, Math.round((data.liveState.nextIdx / Math.max(data.route.stops.length - 1, 1)) * 100))
      : 0;
  const boarded = DEMO_MODE ? demo?.bus.boarded : data?.trip?.boardedCount;
  const riders = DEMO_MODE ? demo?.bus.students : data?.bus?.capacity;

  return (
    <>
      <Title sub={DEMO_MODE ? "Demo simulation is active. Live status loads from demo fleet." : "Your assigned bus, route and live status."}>Hello, {user?.name.split(" ")[0]}</Title>
      {error && !DEMO_MODE && <p role="alert" className="mb-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error instanceof Error ? error.message : "Could not load student overview."}</p>}
      {isLoading && !DEMO_MODE ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-32 animate-pulse rounded-lg bg-muted" />)}</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <Widget label="Assigned bus" icon={Bus} value={busVal} hint={busHint} />
          <Widget label="Driver" icon={UserRound} value={driverVal} hint={driverHint} />
          <Widget label="Route" icon={RouteIcon} value={routeVal} hint={routeHint} />
          <Widget label="Next bus stop" icon={MapPin} value={nextStopVal} hint={nextStopHint} />
          <Widget label="Estimated arrival" icon={Timer} value={etaVal} hint={etaHint} />
          <Card>
            <CardHeader className="pb-2"><CardDescription>Bus status</CardDescription></CardHeader>
            <CardContent className="flex items-center gap-2"><StatusBadge kind="trip" status={tripStatus} /><LiveDot active={isLive} /></CardContent>
          </Card>
        </div>
      )}
      <section className="mt-6 grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div><CardDescription>Commute snapshot</CardDescription><p className="mt-1 font-display text-lg font-semibold">{routeVal} · {busVal}</p></div>
            <StatusBadge kind="trip" status={tripStatus} />
          </CardHeader>
          <CardContent className="grid gap-4">
            <div>
              <div className="mb-2 flex justify-between text-sm"><span className="text-muted-foreground">Route progress</span><span className="font-semibold">{isLive ? `${routeProgress}%` : "Waiting for trip"}</span></div>
              <div role="progressbar" aria-label="Route progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={isLive ? routeProgress : 0} className="h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-blue transition-[width]" style={{ width: `${isLive ? routeProgress : 0}%` }} />
              </div>
            </div>
            <div className="grid gap-3 border-t pt-4 sm:grid-cols-3">
              <div><p className="text-xs text-muted-foreground">Boarding stop</p><p className="mt-1 font-semibold">{DEMO_MODE ? demo?.route.stops[DEMO_STUDENT.stopIndex]?.name : data?.myStop?.name ?? Unassigned}</p></div>
              <div><p className="text-xs text-muted-foreground">Next stop</p><p className="mt-1 font-semibold">{nextStopVal}</p></div>
              <div><p className="text-xs text-muted-foreground">{DEMO_MODE ? "Boarded / assigned" : "Boarded / capacity"}</p><p className="mt-1 font-semibold">{boarded ?? 0} / {riders ?? "—"}</p></div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardDescription>Quick actions</CardDescription></CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2">
            {[
              { icon: Navigation, label: "Track my bus", to: "/student/track" },
              { icon: RouteIcon, label: "View my route", to: "/student/route" },
              { icon: CalendarDays, label: "Check schedule", to: "/student/schedule" },
              { icon: History, label: "Ride history", to: "/student/history" },
            ].map(({ icon: Icon, label, to }) => (
              <Link key={to} to={to} className="flex items-center gap-2 rounded-md border p-3 text-sm font-semibold transition-colors hover:border-blue hover:bg-blue/5">
                <Icon className="size-4 text-blue" />{label}
              </Link>
            ))}
          </CardContent>
        </Card>
      </section>
      <Card className="mt-6 border-destructive/30">
        <CardContent className="flex flex-col items-start gap-3 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div><p className="font-display font-semibold">Missed your bus?</p><p className="text-sm text-muted-foreground">Request pickup assistance at an approved stop. The driver decides; a request is not a guarantee.</p></div>
          <Button asChild variant="destructive" size="lg"><Link to="/student/missed-bus"><Hourglass /> I missed my bus</Link></Button>
        </CardContent>
      </Card>
    </>
  );
}

export function AdminOverview() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "dashboard"],
    queryFn: adminApi.getDashboard,
    refetchInterval: 30_000,
  });

  const stats = [
    ["Total students", Users, data?.totalStudents ?? 0, DEMO_MODE ? "Active sample records" : "Active student accounts"],
    ["Total drivers", UserRound, data?.totalDrivers ?? 0, DEMO_MODE ? "Sample directory" : "Active drivers"],
    ["Total buses", Bus, data?.totalBuses ?? 0, DEMO_MODE ? "Sample fleet" : "Active fleet vehicles"],
    ["Total routes", RouteIcon, data?.totalRoutes ?? 0, DEMO_MODE ? "Configured samples" : "Configured corridors"],
    ["Active trips", Navigation, data?.activeTrips ?? 0, DEMO_MODE ? "Simulated trips" : "Live trips right now"],
    ["Pickup requests", ClipboardList, data?.pickupRequests ?? 0, DEMO_MODE ? "Session sample requests" : "Total recorded requests"],
    ["Completed trips", History, data?.completedTrips ?? 0, DEMO_MODE ? "Sample history" : "Finished trips"],
  ] as const;

  return (
    <>
      <Title sub={DEMO_MODE ? "Showing demo fleet counts." : "Live counts loaded from PostgreSQL."}>Transport overview</Title>
      {error && <p role="alert" className="mb-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error instanceof Error ? error.message : "Failed to load dashboard metrics."}</p>}
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 7 }).map((_, i) => <div key={i} className="h-32 animate-pulse rounded-lg bg-muted" />)}</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map(([label, Icon, val, hint]) => <Widget key={label} label={label} icon={Icon} value={String(val)} hint={hint} />)}
        </div>
      )}
    </>
  );
}

export function ProfilePage() {
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const [profile, setProfile] = useState({
    name: user?.name ?? "",
    phone: user?.phone ?? "",
    registerNumber: user?.registerNumber ?? "",
    department: user?.department ?? "",
    year: user?.year ?? 1,
    emergencyContact: "Demo Family Contact",
    emergencyPhone: "9000000099",
    preferredLanguage: "ENGLISH",
    pickupStop: DEMO_MODE
      ? getRoute(BUSES.find((bus) => bus.id === DEMO_STUDENT.busId)!.routeId).stops[DEMO_STUDENT.stopIndex].name
      : "Not assigned",
  });
  const rows: [string, string | number | undefined][] = [
    ["Name", profile.name],
    ["Email", user?.email],
    ["Role", user?.role],
    ["Phone", profile.phone],
    ["Register number", profile.registerNumber],
    ["Department", profile.department],
    ["Year", profile.year],
    ...(user?.role === "STUDENT"
      ? [
          ["Boarding stop", profile.pickupStop] as [string, string],
          ["Emergency contact", profile.emergencyContact] as [string, string],
          ["Emergency phone", profile.emergencyPhone] as [string, string],
          ["Preferred language", profile.preferredLanguage] as [string, string],
        ]
      : []),
  ];

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <Title sub="Your account and student transport details.">Profile</Title>
        {DEMO_MODE && !editing && <Button variant="outline" onClick={() => { setSaved(false); setEditing(true); }}>Edit demo profile</Button>}
      </div>
      {saved && <p role="status" className="mb-4 rounded-md bg-accent/15 px-3 py-2 text-sm text-emerald-800 dark:text-accent">Profile updated for this browser session.</p>}
      {DEMO_MODE && editing ? (
        <Card className="max-w-2xl">
          <CardContent className="grid gap-4 pt-5 sm:grid-cols-2">
            <label className="grid gap-1 text-sm font-medium">Name<Input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></label>
            <label className="grid gap-1 text-sm font-medium">Phone<Input type="tel" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} /></label>
            {user?.role === "STUDENT" && (
              <>
                <label className="grid gap-1 text-sm font-medium">Register number<Input value={profile.registerNumber} onChange={(e) => setProfile({ ...profile, registerNumber: e.target.value })} /></label>
                <label className="grid gap-1 text-sm font-medium">Department<Input value={profile.department} onChange={(e) => setProfile({ ...profile, department: e.target.value })} /></label>
                <label className="grid gap-1 text-sm font-medium">Academic year
                  <select className="h-10 rounded-md border border-input bg-surface px-3 text-sm" value={profile.year} onChange={(e) => setProfile({ ...profile, year: Number(e.target.value) })}>
                    {[1, 2, 3, 4].map((year) => <option key={year} value={year}>Year {year}</option>)}
                  </select>
                </label>
                <label className="grid gap-1 text-sm font-medium">Preferred alert language
                  <select className="h-10 rounded-md border border-input bg-surface px-3 text-sm" value={profile.preferredLanguage} onChange={(e) => setProfile({ ...profile, preferredLanguage: e.target.value })}>
                    <option value="ENGLISH">English</option><option value="TAMIL">Tamil</option>
                  </select>
                </label>
                <label className="grid gap-1 text-sm font-medium">Emergency contact name<Input value={profile.emergencyContact} onChange={(e) => setProfile({ ...profile, emergencyContact: e.target.value })} /></label>
                <label className="grid gap-1 text-sm font-medium">Emergency contact phone<Input type="tel" value={profile.emergencyPhone} onChange={(e) => setProfile({ ...profile, emergencyPhone: e.target.value })} /></label>
              </>
            )}
            <div className="flex gap-2 sm:col-span-2">
              <Button variant="blue" onClick={() => { setEditing(false); setSaved(true); }}>Save changes</Button>
              <Button variant="outline" onClick={() => setEditing(false)}>Cancel</Button>
            </div>
            <p className="text-xs text-muted-foreground sm:col-span-2">Demo profile edits are temporary and reset when the page reloads. Email and role are read-only.</p>
          </CardContent>
        </Card>
      ) : (
        <Card className="max-w-2xl"><CardContent className="grid gap-3 pt-5 sm:grid-cols-2">
          {rows.filter(([, value]) => value !== undefined && value !== "").map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 border-b pb-2 last:border-0 sm:col-span-1">
              <span className="text-muted-foreground">{label}</span><span className="text-right font-semibold">{value}</span>
            </div>
          ))}
        </CardContent></Card>
      )}
    </>
  );
}

export function ComingSoon({ title, phase }: { title: string; phase: string }) {
  return (
    <>
      <Title>{title}</Title>
      <Card className="max-w-xl"><CardContent className="flex items-start gap-3 pt-5">
        <Wrench className="mt-0.5 size-5 text-blue" />
        <p className="text-muted-foreground">This module is built in <strong className="text-foreground">{phase}</strong> and needs the backend and database to work with real data.</p>
      </CardContent></Card>
    </>
  );
}
