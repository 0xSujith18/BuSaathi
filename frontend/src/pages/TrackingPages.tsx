import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Bus, Hourglass, MapPin, Navigation, Search, ShieldCheck, Smartphone, Users, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { LiveDot } from "@/components/brand/LiveDot";
import { useAuth } from "@/context/AuthContext";
import { DEMO_MODE } from "@/services/auth";
import { adminApi } from "@/services/admin";
import { driverApi } from "@/services/driver";
import { studentApi } from "@/services/student";
import { BUSES, DEMO_DRIVER_BUS, DEMO_STUDENT, ROUTES, estimateEtaToStop, getRoute, liveState, useClock } from "@/services/demoFleet";
import { cn } from "@/lib/utils";

const FleetMap = lazy(() => import("@/components/map/FleetMap"));
const MapFallback = () => <div className="h-full w-full animate-pulse bg-muted" />;

const DemoChip = () => (
  <span className="rounded-full bg-warning/20 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:text-warning">Demo simulation</span>
);
export const Plate = ({ children }: { children: string }) => (
  <span className="rounded-sm border-2 border-black/70 bg-amber-300 px-2 py-0.5 font-mono text-xs font-bold tracking-wide text-black">{children}</span>
);
const Avatar = ({ name }: { name: string }) => (
  <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-navy font-display text-sm font-bold text-white dark:bg-blue">{name.split(" ").map((p) => p[0]).slice(0, 2).join("")}</span>
);
/** Fill the dashboard content area edge to edge (cancels DashboardLayout padding). */
const Bleed = ({ children }: { children: React.ReactNode }) => (
  <div className="relative -m-4 h-[calc(100dvh-8.5rem)] min-h-[28rem] overflow-hidden md:-m-6 md:h-[calc(100dvh-3.5rem)]">{children}</div>
);

/* ---------------- Admin: fleet tracking ---------------- */
export function AdminTracking() {
  const now = useClock();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "inactive">("all");
  const [selected, setSelected] = useState<string | null>(null);

  const { data: liveVehicles = [], isLoading } = useQuery({
    queryKey: ["admin", "tracking"],
    queryFn: () => adminApi.getTracking(undefined, "all"),
    enabled: !DEMO_MODE,
    refetchInterval: 10_000,
  });

  const demoStates = useMemo(() => (DEMO_MODE ? BUSES.map((b) => liveState(b, now)) : []), [now]);

  const normalized = useMemo(() => {
    if (DEMO_MODE) {
      return demoStates.map((s) => ({
        bus: { id: s.bus.id, number: s.bus.number, plate: s.bus.plate, active: s.bus.active, students: s.bus.students, boarded: s.bus.boarded },
        driverName: s.bus.driver,
        route: s.route,
        status: s.status,
        pos: s.pos,
        currentStopName: s.route.stops[s.prevIdx]?.name ?? "—",
        nextStopName: s.route.stops[s.nextIdx]?.name ?? "—",
        etaMin: s.etaMin,
      }));
    }
    return liveVehicles.map((v) => ({
      bus: v.bus,
      driverName: v.driver?.name ?? "Unassigned",
      route: v.route,
      status: v.liveState?.status ?? "NOT_STARTED",
      pos: v.liveState?.pos ?? null,
      currentStopName: v.route && v.liveState ? v.route.stops[v.liveState.prevIdx]?.name ?? "—" : "—",
      nextStopName: v.route && v.liveState ? v.route.stops[v.liveState.nextIdx]?.name ?? "—" : "—",
      etaMin: v.liveState?.etaMin ?? null,
    }));
  }, [demoStates, liveVehicles]);

  const list = normalized.filter(
    (s) =>
      (filter === "all" || (filter === "active") === s.bus.active) &&
      `${s.bus.number} ${s.bus.plate} ${s.driverName}`.toLowerCase().includes(q.toLowerCase()),
  );
  const sel = normalized.find((s) => s.bus.id === selected);
  const count = (f: typeof filter) => normalized.filter((s) => f === "all" || (f === "active") === s.bus.active).length;
  const chip = (f: typeof filter, label: string) => (
    <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f}
      className={cn("rounded-full px-3 py-1.5 text-sm font-semibold", filter === f ? "bg-navy text-white dark:bg-blue" : "bg-muted text-muted-foreground hover:text-foreground")}>{label} ({count(f)})</button>
  );

  const mapRoutes = useMemo(() => {
    if (DEMO_MODE) return ROUTES;
    const seen = new Map<string, NonNullable<(typeof normalized)[number]["route"]>>();
    for (const item of normalized) {
      if (item.route && !seen.has(item.route.id)) seen.set(item.route.id, item.route);
    }
    return Array.from(seen.values());
  }, [normalized]);

  return (
    <Bleed>
      <Suspense fallback={<MapFallback />}>
        <FleetMap
          routes={mapRoutes}
          selectedRouteId={sel?.route?.id}
          focus={sel?.pos}
          buses={normalized
            .filter((s) => s.bus.active && s.pos)
            .map((s) => ({ id: s.bus.id, pos: s.pos!, label: s.bus.number, selected: s.bus.id === selected }))}
        />
      </Suspense>
      <aside className="absolute inset-x-0 bottom-0 z-[1100] flex max-h-[55%] flex-col rounded-t-2xl bg-surface shadow-lift md:inset-y-4 md:left-4 md:right-auto md:max-h-none md:w-[22rem] md:rounded-lg" aria-label="Vehicles">
        <div className="grid gap-3 p-4 pb-2">
          <div className="flex items-center justify-between"><h2 className="font-display font-semibold">Vehicles</h2>{DEMO_MODE && <DemoChip />}</div>
          <label className="relative block"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
            <input aria-label="Search by vehicle" placeholder="Search by vehicle or driver" value={q} onChange={(e) => setQ(e.target.value)} className="h-10 w-full rounded-md border bg-background pl-9 pr-3 text-sm" /></label>
          <div className="flex gap-2 overflow-x-auto">{chip("all", "All")}{chip("active", "Active")}{chip("inactive", "Inactive")}</div>
        </div>
        <ul className="grid flex-1 gap-3 overflow-y-auto p-4 pt-2">
          {!DEMO_MODE && isLoading && <li className="p-4 text-sm text-muted-foreground">Loading fleet status…</li>}
          {!DEMO_MODE && !isLoading && list.length === 0 && <li className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">No vehicles match your filter. Buses appear here once added by an admin.</li>}
          {DEMO_MODE && list.length === 0 && <li className="p-4 text-sm text-muted-foreground">No vehicles match your search.</li>}
          {list.map((s) => (
            <li key={s.bus.id} className={cn("rounded-lg border p-3", s.bus.id === selected && "border-blue ring-1 ring-blue")}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2"><Bus className="size-5 text-blue" /><div><p className="font-display font-semibold leading-tight">{s.bus.number}</p><p className="text-xs text-muted-foreground">{s.driverName} · {s.bus.plate}</p></div></div>
                {s.bus.active ? <StatusBadge kind="trip" status={s.status} /> : <Badge tone="warning">Off duty</Badge>}
              </div>
              <dl className="mt-3 grid gap-1.5 text-sm">
                <div className="flex gap-2"><MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" /><div><dt className="text-xs text-muted-foreground">Current stop</dt><dd className="font-semibold">{s.currentStopName}</dd></div></div>
                <div className="flex gap-2"><Navigation className="mt-0.5 size-4 shrink-0 text-muted-foreground" /><div><dt className="text-xs text-muted-foreground">Next stop{s.bus.active && s.etaMin ? ` · ${s.etaMin} min` : ""}</dt><dd className="font-semibold">{s.nextStopName}</dd></div></div>
              </dl>
              <p className="mt-2 flex gap-4 text-xs text-muted-foreground"><span className="flex items-center gap-1"><Users className="size-3.5" /> Boarded: <b className="text-foreground">{s.bus.boarded}</b></span><span>Total: <b className="text-foreground">{s.bus.students}</b></span></p>
              <Button className="mt-3 w-full" variant={s.bus.active ? "blue" : "outline"} size="sm" disabled={!s.bus.active} onClick={() => setSelected(s.bus.id === selected ? null : s.bus.id)}>
                <Navigation /> {s.bus.id === selected ? "Stop tracking" : "Track vehicle"}
              </Button>
            </li>
          ))}
        </ul>
      </aside>
    </Bleed>
  );
}

/* ---------------- Student: track my bus ---------------- */
export function StudentTrack() {
  const now = useClock();
  const { user } = useAuth();
  const { data, isLoading, error } = useQuery({
    queryKey: ["student", "track"],
    queryFn: studentApi.getTrack,
    enabled: !DEMO_MODE,
    refetchInterval: 10_000,
  });

  const demo = useMemo(() => (DEMO_MODE ? liveState(BUSES.find((b) => b.id === DEMO_STUDENT.busId)!, now) : null), [now]);

  if (!DEMO_MODE && isLoading) {
    return <div className="h-72 animate-pulse rounded-lg bg-muted" />;
  }
  if (!DEMO_MODE && error) {
    return <Card className="max-w-xl"><CardContent className="pt-5 text-destructive">{error instanceof Error ? error.message : "Could not load tracking data."}</CardContent></Card>;
  }

  if (DEMO_MODE && demo) {
    const myStop = demo.route.stops[DEMO_STUDENT.stopIndex];
    const away = DEMO_STUDENT.stopIndex - demo.nextIdx + 1;
    const next = demo.route.stops[demo.nextIdx];
    const etaToMyStop = estimateEtaToStop(demo, DEMO_STUDENT.stopIndex);
    const boardedPercent = Math.min(100, Math.round((demo.bus.boarded / Math.max(demo.bus.students, 1)) * 100));
    const routeProgress = Math.round(demo.progress * 100);
    return (
      <Bleed>
        <Suspense fallback={<MapFallback />}>
          <FleetMap routes={[demo.route]} selectedRouteId={demo.route.id} studentStop={myStop} focus={null} buses={[{ id: demo.bus.id, pos: demo.pos, label: demo.bus.number, selected: true }]} />
        </Suspense>
        <section aria-label="Bus details" className="absolute inset-x-0 bottom-0 z-[1100] max-h-[70%] overflow-y-auto rounded-t-2xl bg-surface p-4 shadow-lift md:inset-x-auto md:bottom-4 md:left-4 md:max-h-[calc(100%-2rem)] md:w-96 md:rounded-lg">
          <div aria-hidden className="mx-auto mb-3 h-1 w-10 rounded-full bg-muted md:hidden" />
          <div className="mb-3 flex items-center justify-between">
            <StatusBadge kind="trip" status={demo.status} />
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><LiveDot /> Updated just now</span>
          </div>
          <div className="grid gap-3">
            <div className="flex items-center gap-3 rounded-lg border p-3">
              <div className="grid size-16 shrink-0 place-items-center rounded-md bg-accent text-center leading-tight text-white"><span><b className="font-display text-2xl">{etaToMyStop ?? "—"}</b><br /><span className="text-xs">your ETA</span></span></div>
              <div className="min-w-0"><p className="text-xs text-muted-foreground">Next stop</p><p className="truncate font-display font-semibold">{next.name}</p>
                <p className="text-sm text-muted-foreground">{away > 0 ? `${away} ${away === 1 ? "stop" : "stops"} to your stop` : "Bus has passed your stop"}</p></div>
            </div>
            <div className="flex items-center gap-3 rounded-lg border p-3">
              <Avatar name={demo.bus.driver} />
              <div className="min-w-0 flex-1"><p className="text-xs text-muted-foreground">Bus driver</p><p className="font-semibold">{demo.bus.driver}</p></div>
              <div className="text-right"><Plate>{demo.bus.plate}</Plate><p className="mt-1 text-xs text-muted-foreground">{demo.bus.number}</p></div>
            </div>
            <div className="flex items-start gap-2 text-sm text-muted-foreground"><MapPin className="mt-0.5 size-4 shrink-0 text-accent" /><p>Your stop: <b className="text-foreground">{myStop.name}</b> · {demo.route.name}</p></div>
            <div className="grid gap-3 rounded-lg border p-3 text-sm">
              <div>
                <div className="mb-1.5 flex justify-between"><span className="text-muted-foreground">Route progress</span><span className="font-semibold">{routeProgress}%</span></div>
                <div role="progressbar" aria-label="Route progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={routeProgress} className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-blue" style={{ width: `${routeProgress}%` }} /></div>
              </div>
              <div>
                <div className="mb-1.5 flex justify-between"><span className="text-muted-foreground">Students boarded</span><span className="font-semibold">{demo.bus.boarded} / {demo.bus.students}</span></div>
                <div role="progressbar" aria-label="Students boarded" aria-valuemin={0} aria-valuemax={demo.bus.students} aria-valuenow={demo.bus.boarded} className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-accent" style={{ width: `${boardedPercent}%` }} /></div>
                <p className="mt-1 text-xs text-muted-foreground">Sample assigned-student count; not seat availability.</p>
              </div>
            </div>
            <Button asChild variant="destructive" size="lg"><Link to="/student/missed-bus"><Hourglass /> I missed my bus</Link></Button>
            <p className="flex items-center justify-between text-xs text-muted-foreground"><span>Signed in as {user?.name}</span><DemoChip /></p>
          </div>
        </section>
      </Bleed>
    );
  }

  if (!data?.assigned || !data.route || !data.bus || !data.trip || !data.liveState) {
    return (
      <Card className="max-w-xl"><CardContent className="grid gap-3 pt-5">
        <h1 className="font-display text-xl font-bold">Track my bus</h1>
        <p className="text-muted-foreground">
          {data?.assigned && data.bus
            ? `Assigned to ${data.bus.number} (${data.route?.name}). Live location appears once the driver starts the trip.`
            : "Your bus appears here once the transport office assigns it and the driver starts the trip. Live location is shared only during an active trip."}
        </p>
        {data?.assigned && <Button asChild variant="outline" className="w-fit"><Link to="/student/route">View assigned route</Link></Button>}
      </CardContent></Card>
    );
  }

  const nextStop = data.route.stops[data.liveState.nextIdx];
  const away = data.liveState.away ?? 0;
  const etaDisplay = data.liveState.etaToMyStopMin ?? data.liveState.etaMin ?? "—";
  const isFresh = data.liveState.status !== "LOCATION_UNAVAILABLE";
  const routeProgress = Math.min(100, Math.round((data.liveState.nextIdx / Math.max(data.route.stops.length - 1, 1)) * 100));
  const capacity = Math.max(0, data.bus.capacity);
  const boardedCount = Math.max(0, data.trip.boardedCount);
  const boardedForMeter = Math.min(boardedCount, capacity);
  const boardedPercent = capacity > 0 ? Math.round((boardedForMeter / capacity) * 100) : 0;

  return (
    <Bleed>
      <Suspense fallback={<MapFallback />}>
        <FleetMap
          routes={[data.route]}
          selectedRouteId={data.route.id}
          studentStop={data.myStop ? { lat: data.myStop.lat, lng: data.myStop.lng } : null}
          focus={data.liveState.pos}
          buses={data.liveState.pos ? [{ id: data.bus.id, pos: data.liveState.pos, label: data.bus.number, selected: true }] : []}
        />
      </Suspense>
      <section aria-label="Bus details" className="absolute inset-x-0 bottom-0 z-[1100] max-h-[70%] overflow-y-auto rounded-t-2xl bg-surface p-4 shadow-lift md:inset-x-auto md:bottom-4 md:left-4 md:max-h-[calc(100%-2rem)] md:w-96 md:rounded-lg">
        <div aria-hidden className="mx-auto mb-3 h-1 w-10 rounded-full bg-muted md:hidden" />
        <div className="mb-3 flex items-center justify-between">
          <StatusBadge kind="trip" status={data.liveState.status} />
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <LiveDot active={isFresh} />
            {data.liveState.lastLocationAt ? `Updated ${new Date(data.liveState.lastLocationAt).toLocaleTimeString()}` : "Waiting for GPS"}
          </span>
        </div>
        <div className="grid gap-3">
          <div className="flex items-center gap-3 rounded-lg border p-3">
            <div className="grid size-16 shrink-0 place-items-center rounded-md bg-accent text-center leading-tight text-white"><span><b className="font-display text-2xl">{etaDisplay}</b><br /><span className="text-xs">your ETA</span></span></div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Next stop</p>
              <p className="truncate font-display font-semibold">{nextStop?.name ?? "On route"}</p>
              <p className="text-sm text-muted-foreground">{away > 0 ? `${away} ${away === 1 ? "stop" : "stops"} to your stop` : "Bus has passed your stop"}</p>
            </div>
          </div>
          {data.driver && (
            <div className="flex items-center gap-3 rounded-lg border p-3">
              <Avatar name={data.driver.name} />
              <div className="min-w-0 flex-1"><p className="text-xs text-muted-foreground">Bus driver</p><p className="font-semibold">{data.driver.name}</p></div>
              <div className="text-right"><Plate>{data.bus.plate}</Plate><p className="mt-1 text-xs text-muted-foreground">{data.bus.number}</p></div>
            </div>
          )}
          {data.myStop && <div className="flex items-start gap-2 text-sm text-muted-foreground"><MapPin className="mt-0.5 size-4 shrink-0 text-accent" /><p>Your stop: <b className="text-foreground">{data.myStop.name}</b> · {data.route.name}</p></div>}
          <div className="grid gap-3 rounded-lg border p-3 text-sm">
            <div>
              <div className="mb-1.5 flex justify-between"><span className="text-muted-foreground">Route progress</span><span className="font-semibold">{routeProgress}%</span></div>
              <div role="progressbar" aria-label="Route progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={routeProgress} className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-blue" style={{ width: `${routeProgress}%` }} /></div>
            </div>
            <div>
              <div className="mb-1.5 flex justify-between"><span className="text-muted-foreground">Passenger load</span><span className="font-semibold">{boardedCount} / {capacity} seats</span></div>
              <div role="progressbar" aria-label="Passenger load" aria-valuemin={0} aria-valuemax={capacity} aria-valuenow={boardedForMeter} className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-accent" style={{ width: `${boardedPercent}%` }} /></div>
            </div>
            {data.liveState.accuracyM != null && <p className="text-xs text-muted-foreground">GPS accuracy: about {Math.round(data.liveState.accuracyM)} m</p>}
          </div>
          <Button asChild variant="destructive" size="lg"><Link to="/student/missed-bus"><Hourglass /> I missed my bus</Link></Button>
        </div>
      </section>
    </Bleed>
  );
}

/* ---------------- Driver: home ---------------- */
const TIPS = [
  { icon: AlertTriangle, title: "No sharp turns", text: "Smooth driving keeps students comfortable and safe." },
  { icon: Smartphone, title: "Keep this screen open", text: "Location sharing and voice alerts need the app open and unlocked during the trip." },
  { icon: Volume2, title: "Voice alerts are a heads-up", text: "Never touch the phone while driving. Pick up students only where it is safe and approved." },
];

export function DriverHome() {
  const { user } = useAuth();
  const nav = useNavigate();
  const qc = useQueryClient();
  const [tip, setTip] = useState(0);
  const [startError, setStartError] = useState("");
  useEffect(() => { const i = setInterval(() => setTip((t) => (t + 1) % TIPS.length), 6000); return () => clearInterval(i); }, []);

  const { data: assignment } = useQuery({
    queryKey: ["driver", "assignment"],
    queryFn: driverApi.getAssignment,
    enabled: !DEMO_MODE,
  });

  const { data: activeTrip } = useQuery({
    queryKey: ["driver", "active-trip"],
    queryFn: driverApi.getActiveTrip,
    enabled: !DEMO_MODE,
  });

  const startMutation = useMutation({
    mutationFn: () => driverApi.startTrip("PICKUP"),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["driver", "active-trip"] });
      nav("/driver/trip");
    },
    onError: (err) => setStartError(err instanceof Error ? err.message : "Could not start trip."),
  });

  const demoBus = DEMO_MODE ? BUSES.find((b) => b.id === DEMO_DRIVER_BUS)! : null;
  const demoRoute = demoBus ? getRoute(demoBus.routeId) : null;
  const bus = DEMO_MODE ? demoBus : assignment?.bus ?? null;
  const route = DEMO_MODE ? demoRoute : assignment?.route ?? null;
  const studentCount = DEMO_MODE ? demoBus?.students ?? 0 : assignment?.studentCount ?? 0;
  const T = TIPS[tip];

  return (
    <div className="mx-auto grid max-w-2xl gap-5">
      <div className="flex items-center gap-4"><Avatar name={user?.name ?? "D"} /><div><p className="text-sm text-muted-foreground">Welcome back,</p><h1 className="font-display text-2xl font-bold">{user?.name}</h1></div></div>

      <section aria-label="Safety reminders">
        <h2 className="mb-2 font-display font-semibold">Safety reminders</h2>
        <div className="flex items-start gap-3 rounded-lg bg-warning p-4 text-warning-foreground shadow-soft" aria-live="polite">
          <span className="grid size-10 shrink-0 place-items-center rounded-md bg-white/70"><T.icon className="size-5" /></span>
          <div><p className="font-display font-semibold">{T.title}</p><p className="text-sm">{T.text}</p></div>
        </div>
        <div className="mt-2 flex justify-center gap-1.5">{TIPS.map((_, i) => <button key={i} aria-label={`Reminder ${i + 1}`} onClick={() => setTip(i)} className={cn("h-1.5 rounded-full transition-all", i === tip ? "w-5 bg-warning" : "w-1.5 bg-muted-foreground/30")} />)}</div>
      </section>

      <section aria-label="Next route">
        <div className="mb-2 flex items-center justify-between"><h2 className="font-display font-semibold">Next route</h2>{DEMO_MODE && <DemoChip />}</div>
        {startError && <p role="alert" className="mb-3 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{startError}</p>}
        {bus && route ? (
          <Card><CardContent className="grid gap-4 pt-5">
            <div className="flex items-center justify-between">
              <div className="flex gap-2">
                {activeTrip ? <StatusBadge kind="trip" status={activeTrip.status} /> : <Badge tone="warning">Pending</Badge>}
                <Badge tone="info">Pickup</Badge>
              </div>
              <Plate>{bus.plate}</Plate>
            </div>
            <div><p className="font-display text-xl font-bold">{bus.number}</p><p className="text-sm text-muted-foreground">{route.name}</p></div>
            {route.stops.length > 0 && (
              <ol className="grid gap-2 text-sm">
                <li className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-accent" />{route.stops[0].name}</li>
                <li className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-destructive" />{route.stops[route.stops.length - 1].name}</li>
              </ol>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-md bg-muted p-3"><p className="text-xs text-muted-foreground">Stops</p><p className="font-display text-xl font-bold">{route.stops.length}</p></div>
              <div className="rounded-md bg-muted p-3"><p className="text-xs text-muted-foreground">Students</p><p className="font-display text-xl font-bold">{studentCount}</p></div>
            </div>
            {DEMO_MODE ? (
              <Button variant="success" size="lg" disabled title="Switch VITE_DEMO_MODE=false to run live trips">Start trip (demo mode)</Button>
            ) : activeTrip ? (
              <Button asChild variant="blue" size="lg"><Link to="/driver/trip"><Navigation /> Resume active trip</Link></Button>
            ) : (
              <Button variant="success" size="lg" disabled={startMutation.isPending} onClick={() => startMutation.mutate()}>
                {startMutation.isPending ? "Starting trip…" : "Start trip"}
              </Button>
            )}
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><ShieldCheck className="size-4" /> Starting a trip shares your live location with assigned students only.</p>
          </CardContent></Card>
        ) : (
          <Card><CardContent className="pt-5 text-muted-foreground">No route assigned yet. The transport office assigns your bus and route.</CardContent></Card>
        )}
      </section>
    </div>
  );
}
