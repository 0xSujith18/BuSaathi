import { lazy, Suspense, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Bus, CalendarDays, CheckCircle2, ClipboardList, History, MapPin, Mic, Navigation, Play, Radio, Users, Volume2, XCircle } from "lucide-react";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { LiveDot } from "@/components/brand/LiveDot";
import { useDriverGps } from "@/hooks/useDriverGps";
import { speakText, useAutoSpeakPreference } from "@/hooks/useVoiceSynthesis";
import { Title } from "@/pages/DashboardPages";
import { Plate } from "@/pages/TrackingPages";
import { DEMO_MODE } from "@/services/auth";
import { BUSES, DEMO_DRIVER_BUS, getRoute } from "@/services/demoFleet";
import { driverApi, type VoiceLanguage } from "@/services/driver";
import { pickupRequestsApi } from "@/services/pickupRequests";
import { demoParentData } from "@/services/demoParentData";

const FleetMap = lazy(() => import("@/components/map/FleetMap"));
const MapFallback = () => <div className="h-64 w-full animate-pulse rounded-lg bg-muted" />;

export function DriverBusPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["driver", "assignment"],
    queryFn: driverApi.getAssignment,
    enabled: !DEMO_MODE,
  });

  const demoBus = DEMO_MODE ? BUSES.find((b) => b.id === DEMO_DRIVER_BUS)! : null;
  const bus = DEMO_MODE ? demoBus : data?.bus ?? null;

  return (
    <div className="grid max-w-2xl gap-5">
      <Title sub="Vehicle assigned to your driver account by the transport office.">My Bus</Title>
      {isLoading && !DEMO_MODE ? (
        <div className="h-36 animate-pulse rounded-lg bg-muted" />
      ) : !bus ? (
        <Card><CardContent className="pt-5 text-muted-foreground">No bus assigned yet.</CardContent></Card>
      ) : (
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div><CardTitle className="flex items-center gap-2"><Bus className="size-5 text-blue" /> {bus.number}</CardTitle><CardDescription>Assigned Campus Vehicle</CardDescription></div>
            <Plate>{bus.plate}</Plate>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3">
            <div className="rounded-md bg-muted p-3"><p className="text-xs text-muted-foreground">Assigned students</p><p className="font-display text-xl font-bold">{DEMO_MODE ? demoBus?.students : data?.studentCount ?? 0}</p></div>
            <div className="rounded-md bg-muted p-3"><p className="text-xs text-muted-foreground">Capacity</p><p className="font-display text-xl font-bold">{DEMO_MODE ? 45 : data?.bus?.capacity ?? 0}</p></div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export function DriverRoutePage() {
  const { data, isLoading } = useQuery({
    queryKey: ["driver", "assignment"],
    queryFn: driverApi.getAssignment,
    enabled: !DEMO_MODE,
  });

  const demoBus = DEMO_MODE ? BUSES.find((b) => b.id === DEMO_DRIVER_BUS)! : null;
  const route = DEMO_MODE && demoBus ? getRoute(demoBus.routeId) : data?.route ?? null;

  return (
    <div className="grid gap-5">
      <Title sub="Ordered stops on your assigned route.">My Route</Title>
      {isLoading && !DEMO_MODE ? (
        <div className="h-64 animate-pulse rounded-lg bg-muted" />
      ) : !route ? (
        <Card className="max-w-xl"><CardContent className="pt-5 text-muted-foreground">No route assigned yet.</CardContent></Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
          <Card className="overflow-hidden p-2">
            <Suspense fallback={<MapFallback />}>
              <FleetMap className="h-80 w-full rounded-md" routes={[route]} selectedRouteId={route.id} buses={[]} />
            </Suspense>
          </Card>
          <Card>
            <CardHeader><CardTitle>{route.name}</CardTitle><CardDescription>{route.stops.length} ordered stops</CardDescription></CardHeader>
            <CardContent>
              <ol className="grid gap-2">
                {route.stops.map((s, i) => (
                  <li key={s.name} className="flex items-center gap-2.5 rounded-md border px-3 py-2 text-sm">
                    <span className="grid size-6 place-items-center rounded-full bg-navy text-xs font-bold text-white dark:bg-blue">{i + 1}</span>
                    <span className="font-semibold">{s.name}</span>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

export function DriverTripPage() {
  const qc = useQueryClient();
  const [manualLat, setManualLat] = useState("");
  const [manualLng, setManualLng] = useState("");
  const [msg, setMsg] = useState("");

  const { data: activeTrip, isLoading } = useQuery({
    queryKey: ["driver", "active-trip"],
    queryFn: driverApi.getActiveTrip,
    refetchInterval: 10_000,
  });

  const gps = useDriverGps(activeTrip?.id, Boolean(activeTrip && activeTrip.status !== "COMPLETED"));

  const startMutation = useMutation({
    mutationFn: () => driverApi.startTrip("PICKUP"),
    onSuccess: () => {
      setMsg("");
      void qc.invalidateQueries({ queryKey: ["driver", "active-trip"] });
    },
    onError: (e) => setMsg(e instanceof Error ? e.message : "Could not start trip."),
  });

  const updateStateMutation = useMutation({
    mutationFn: (payload: { boardedCount?: number; status?: "ON_ROUTE" | "DELAYED" }) =>
      driverApi.updateStopState(activeTrip!.id, payload),
    onSuccess: () => {
      setMsg("");
      void qc.invalidateQueries({ queryKey: ["driver", "active-trip"] });
    },
    onError: (e) => setMsg(e instanceof Error ? e.message : "Could not update trip state."),
  });

  const completeMutation = useMutation({
    mutationFn: () => driverApi.completeTrip(activeTrip!.id),
    onSuccess: () => {
      setMsg("");
      void qc.invalidateQueries({ queryKey: ["driver", "active-trip"] });
      void qc.invalidateQueries({ queryKey: ["driver", "history"] });
    },
    onError: (e) => setMsg(e instanceof Error ? e.message : "Could not complete trip."),
  });

  const manualLocation = useMutation({
    mutationFn: (position: { latitude: number; longitude: number; accuracy: number }) =>
      driverApi.submitLocation(activeTrip!.id, position),
    onSuccess: () => { setMsg(""); void qc.invalidateQueries({ queryKey: ["driver", "active-trip"] }); },
    onError: (cause) => setMsg(cause instanceof Error ? cause.message : "Could not update the simulated position."),
  });

  if (isLoading && !DEMO_MODE) return <div className="h-64 animate-pulse rounded-lg bg-muted" />;

  if (!activeTrip) {
    return (
      <div className="grid max-w-xl gap-5">
        <Title sub={DEMO_MODE ? "Start a session-only simulated trip and manage its sample status." : "Start your trip to enable smartphone GPS sharing and voice pickup alerts."}>Active Trip</Title>
        {msg && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{msg}</p>}
        <Card><CardContent className="grid gap-4 pt-5">
          <p className="text-sm text-muted-foreground">{DEMO_MODE ? "No simulated trip is currently running." : "No trip is currently running."}</p>
          <Button variant="success" size="lg" disabled={startMutation.isPending} onClick={() => startMutation.mutate()}>
            <Navigation /> {startMutation.isPending ? "Starting…" : DEMO_MODE ? "Start simulated trip" : "Start trip"}
          </Button>
        </CardContent></Card>
      </div>
    );
  }

  const pos = gps.lastCoords ?? (activeTrip.latestLatitude !== null && activeTrip.latestLongitude !== null ? { lat: activeTrip.latestLatitude, lng: activeTrip.latestLongitude } : null);
  const nextStop = activeTrip.nextStopIndex !== null ? activeTrip.route.stops[activeTrip.nextStopIndex] : null;

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Title sub={`${activeTrip.bus.number} · ${activeTrip.route.name}`}>Active Trip</Title>
        <div className="flex items-center gap-2">
          <StatusBadge kind="trip" status={activeTrip.status} />
          <LiveDot active={gps.sharing} />
        </div>
      </div>

      {DEMO_MODE && <p className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-muted-foreground">Simulated trip controls only. No driver location is collected or sent to a live fleet.</p>}
      {msg && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{msg}</p>}

      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <Card className="overflow-hidden p-2">
          <Suspense fallback={<MapFallback />}>
            <FleetMap
              className="h-80 w-full rounded-md"
              routes={[activeTrip.route]}
              selectedRouteId={activeTrip.route.id}
              focus={pos}
              buses={pos ? [{ id: activeTrip.bus.id, pos, label: activeTrip.bus.number, selected: true }] : []}
            />
          </Suspense>
        </Card>

        <div className="grid gap-4 content-start">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Radio className="size-4 text-accent" /> Smartphone GPS</CardTitle></CardHeader>
            <CardContent className="grid gap-2 text-sm">
              <p>Status: <b>{DEMO_MODE ? "Using sample bus position" : gps.sharing ? "Sharing live coordinates" : "Paused / waiting"}</b></p>
              <p>Next stop: <b>{nextStop?.name ?? "Final stop"}</b> {activeTrip.etaMin ? `(${activeTrip.etaMin} min)` : ""}</p>
              {gps.lastAccuracyM !== null && <p>Last GPS accuracy: <b>{gps.lastAccuracyM}m</b></p>}
              {gps.error && <p className="text-destructive">{gps.error}</p>}
              <div className="mt-2 grid grid-cols-[1fr_1fr_auto] gap-2">
                <Input placeholder="Lat" value={manualLat} onChange={(e) => setManualLat(e.target.value)} />
                <Input placeholder="Lng" value={manualLng} onChange={(e) => setManualLng(e.target.value)} />
                <Button size="sm" variant="outline" disabled={manualLocation.isPending} onClick={() => {
                  const latRaw = manualLat.trim();
                  const lngRaw = manualLng.trim();
                  const la = Number(latRaw), lo = Number(lngRaw);
                  if (!latRaw || !lngRaw || !Number.isFinite(la) || !Number.isFinite(lo)) {
                    setMsg("Enter valid latitude and longitude values.");
                    return;
                  }
                  setMsg("");
                  if (DEMO_MODE) manualLocation.mutate({ latitude: la, longitude: lo, accuracy: 15 });
                  else void gps.sendPoint(la, lo, 15);
                }}>{manualLocation.isPending ? "Sending…" : DEMO_MODE ? "Simulate position" : "Send GPS"}</Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="grid gap-3 pt-5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-semibold"><Users className="size-4 text-blue" /> Boarded students</span>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => updateStateMutation.mutate({ boardedCount: Math.max(0, activeTrip.boardedCount - 1) })}>-</Button>
                  <span className="font-display text-lg font-bold">{activeTrip.boardedCount} / {activeTrip.bus.capacity}</span>
                  <Button size="sm" variant="outline" onClick={() => updateStateMutation.mutate({ boardedCount: activeTrip.boardedCount + 1 })}>+</Button>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  variant={activeTrip.status === "DELAYED" ? "blue" : "warning"}
                  className="flex-1"
                  onClick={() => updateStateMutation.mutate({ status: activeTrip.status === "DELAYED" ? "ON_ROUTE" : "DELAYED" })}
                >
                  {activeTrip.status === "DELAYED" ? "Resume on route" : "Mark delayed"}
                </Button>
                <Button variant="destructive" className="flex-1" disabled={completeMutation.isPending} onClick={() => completeMutation.mutate()}>
                  {completeMutation.isPending ? "Ending…" : "Stop & complete trip"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export function DriverVoicePage() {
  const qc = useQueryClient();
  const [autoSpeak, setAutoSpeak] = useAutoSpeakPreference();

  const { data: assignment } = useQuery({
    queryKey: ["driver", "assignment"],
    queryFn: driverApi.getAssignment,
  });

  const { data: announcements = [], isLoading } = useQuery({
    queryKey: ["driver", "voice-announcements"],
    queryFn: () => driverApi.getVoiceAnnouncements(),
    refetchInterval: 10_000,
  });

  const prefMutation = useMutation({
    mutationFn: (lang: VoiceLanguage) => driverApi.updatePreferences(lang),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["driver", "assignment"] }),
  });

  const currentLang: VoiceLanguage = assignment?.preferredLanguage ?? "ENGLISH";

  return (
    <div className="grid max-w-3xl gap-5">
      <Title sub="Automatic English & Tamil spoken announcements when approaching missed-bus pickup stops.">AI Voice Assistant</Title>
      {DEMO_MODE && <p className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-muted-foreground">Language preferences and announcement history are session-only demo data. Browser speech is played only when you use the test or replay controls.</p>}

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Mic className="size-4 text-accent" /> Voice Settings</CardTitle></CardHeader>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold">Preferred language:</span>
            <Button size="sm" variant={currentLang === "ENGLISH" ? "blue" : "outline"} disabled={prefMutation.isPending} onClick={() => prefMutation.mutate("ENGLISH")}>English</Button>
            <Button size="sm" variant={currentLang === "TAMIL" ? "blue" : "outline"} disabled={prefMutation.isPending} onClick={() => prefMutation.mutate("TAMIL")}>தமிழ் (Tamil)</Button>
            <Button size="sm" variant="outline" onClick={() => void speakText(currentLang === "TAMIL" ? "Eshwar Nagar நிறுத்தத்தில் ஒரு மாணவர் காத்திருக்கிறார். உங்கள் பேருந்து அருகில் வருகிறது." : "A student is waiting at Eshwar Nagar. Your bus is approaching.", currentLang)}>
              <Volume2 /> Test voice
            </Button>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-[hsl(var(--blue))]" checked={autoSpeak} onChange={(e) => setAutoSpeak(e.target.checked)} />
            Auto-play spoken announcements via browser speech synthesis
          </label>
        </CardContent>
      </Card>

      <section className="grid gap-3">
        <h2 className="font-display text-lg font-semibold">Announcement log</h2>
        {isLoading ? (
          <div className="h-24 animate-pulse rounded-lg bg-muted" />
        ) : announcements.length === 0 ? (
          <Card><CardContent className="pt-5 text-sm text-muted-foreground">No announcements triggered on the current trip yet.</CardContent></Card>
        ) : (
          announcements.map((a) => (
            <Card key={a.id}>
              <CardContent className="flex flex-col justify-between gap-3 pt-5 sm:flex-row sm:items-center">
                <div className="grid gap-1">
                  <div className="flex items-center gap-2">
                    <Badge tone="info">{a.language}</Badge>
                    <Badge tone={a.status === "DELIVERED" ? "success" : "neutral"}>{a.status}</Badge>
                    <span className="text-xs text-muted-foreground">{Math.round(a.triggerDistanceM)}m · {new Date(a.createdAt).toLocaleTimeString()}</span>
                  </div>
                  <p className="font-semibold">{a.announcementText}</p>
                </div>
                <Button size="sm" variant="outline" onClick={() => void speakText(a.announcementText, a.language)}>
                  <Play /> Replay
                </Button>
              </CardContent>
            </Card>
          ))
        )}
      </section>
    </div>
  );
}

export function DriverRequestsPage() {
  const qc = useQueryClient();
  const [err, setErr] = useState("");
  const { data: requests = [], isLoading } = useQuery({
    queryKey: ["driver", "pickup-requests"],
    queryFn: () => pickupRequestsApi.listDriver(),
    refetchInterval: DEMO_MODE ? false : 8_000,
  });
  const { data: parentAbsences = [] } = useQuery({
    queryKey: ["driver", "parent-absences"],
    queryFn: () => demoParentData.listDriverAbsenceNotices(),
    enabled: DEMO_MODE,
    refetchInterval: 8_000,
  });

  const action = useMutation({
    mutationFn: ({ id, kind }: { id: string; kind: "acknowledge" | "accept" | "reject" | "complete" }) =>
      pickupRequestsApi[kind](id),
    onSuccess: () => {
      setErr("");
      void qc.invalidateQueries({ queryKey: ["driver", "pickup-requests"] });
    },
    onError: (e) => setErr(e instanceof Error ? e.message : "Could not update pickup request."),
  });

  return (
    <div className="grid max-w-3xl gap-5">
      <Title sub="Review missed-bus pickup assistance requests safely when stopped.">Pickup Requests</Title>
      {DEMO_MODE && <p className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-muted-foreground">Session-only demo records. Parent absence notices inform the driver but do not alter dispatch or stop schedules.</p>}
      {err && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{err}</p>}
      {DEMO_MODE && (
        <section className="grid gap-3">
          <h2 className="font-display text-lg font-semibold">Parent absence notices</h2>
          {parentAbsences.length === 0 ? (
            <Card><CardContent className="pt-5 text-sm text-muted-foreground">No active parent notices. Notices submitted in the Parent portal appear here for their selected date.</CardContent></Card>
          ) : parentAbsences.map((notice) => (
            <Card key={notice.id}>
              <CardContent className="grid gap-2 pt-5">
                <div className="flex flex-wrap items-center gap-2"><CalendarDays className="size-4 text-blue" /><strong>{notice.studentName}</strong><Badge tone="warning">Absent · {new Date(`${notice.date}T00:00:00`).toLocaleDateString()}</Badge></div>
                <p className="text-sm">Guardian report: {notice.reason}. No pickup is expected for this student on this date; continue the route as scheduled unless other students need this stop.</p>
                <p className="flex items-start gap-2 text-xs text-muted-foreground"><AlertCircle className="size-4 shrink-0" /> Review the notice under transport policy. The demo does not automatically skip or change a route stop.</p>
              </CardContent>
            </Card>
          ))}
        </section>
      )}
      {isLoading ? (
        <div className="h-28 animate-pulse rounded-lg bg-muted" />
      ) : requests.length === 0 ? (
        <Card><CardContent className="pt-5 text-sm text-muted-foreground">No pickup requests for the active trip.</CardContent></Card>
      ) : (
        requests.map((r) => (
          <Card key={r.id}>
            <CardContent className="flex flex-col justify-between gap-4 pt-5 sm:flex-row sm:items-center">
              <div className="grid gap-1">
                <div className="flex items-center gap-2">
                  <StatusBadge kind="request" status={r.status} />
                  <span className="font-display font-semibold">{r.student?.name ?? "Student"}</span>
                  {r.student?.registerNumber && <span className="text-xs text-muted-foreground">({r.student.registerNumber})</span>}
                </div>
                <p className="flex items-center gap-1.5 text-sm text-muted-foreground"><MapPin className="size-4 text-blue" /> {r.stop?.name ?? "Stop"}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {["PENDING", "MONITORING", "ANNOUNCED"].includes(r.status) && (
                  <Button size="sm" variant="outline" disabled={action.isPending} onClick={() => action.mutate({ id: r.id, kind: "acknowledge" })}><ClipboardList /> Acknowledge</Button>
                )}
                {["PENDING", "MONITORING", "ANNOUNCED", "ACKNOWLEDGED"].includes(r.status) && (
                  <>
                    <Button size="sm" variant="success" disabled={action.isPending} onClick={() => action.mutate({ id: r.id, kind: "accept" })}><CheckCircle2 /> Accept</Button>
                    <Button size="sm" variant="destructive" disabled={action.isPending} onClick={() => action.mutate({ id: r.id, kind: "reject" })}><XCircle /> Reject</Button>
                  </>
                )}
                {["ACKNOWLEDGED", "ACCEPTED"].includes(r.status) && (
                  <Button size="sm" variant="blue" disabled={action.isPending} onClick={() => action.mutate({ id: r.id, kind: "complete" })}>Mark picked up</Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}

export function DriverHistoryPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["driver", "history"],
    queryFn: () => driverApi.getTripHistory(1, 20),
  });

  const items = data?.items ?? [];
  return (
    <div className="grid max-w-3xl gap-5">
      <Title sub="Past and active trips driven on your account.">Trip History</Title>
      {DEMO_MODE && <p className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-muted-foreground">Illustrative sample history. Trips created in this session appear here after completion.</p>}
      {isLoading ? (
        <div className="h-28 animate-pulse rounded-lg bg-muted" />
      ) : items.length === 0 ? (
        <Card><CardContent className="pt-5 text-sm text-muted-foreground">No trips recorded yet.</CardContent></Card>
      ) : (
        items.map((t) => (
          <Card key={t.id}>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-5">
              <div className="grid gap-1">
                <div className="flex items-center gap-2"><History className="size-4 text-blue" /><span className="font-display font-semibold">{t.route.name}</span><Badge tone="info">{t.direction}</Badge></div>
                <p className="text-xs text-muted-foreground">Started: {new Date(t.startedAt).toLocaleString()} {t.endedAt ? `· Ended: ${new Date(t.endedAt).toLocaleTimeString()}` : ""}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm text-muted-foreground">Boarded: <b>{t.boardedCount}</b></span>
                <StatusBadge kind="trip" status={t.status} />
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
