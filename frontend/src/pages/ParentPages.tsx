import { lazy, Suspense, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Bell, Bus, CalendarDays, CheckCircle2, Clock3, MapPin, Navigation, Phone, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/badge";
import { LiveDot } from "@/components/brand/LiveDot";
import { Title } from "@/pages/DashboardPages";
import { demoParentData, type AbsenceReason } from "@/services/demoParentData";
import { useClock } from "@/services/demoFleet";

const FleetMap = lazy(() => import("@/components/map/FleetMap"));
const MapFallback = () => <div className="h-72 animate-pulse rounded-lg bg-muted" />;

const localDateKey = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const SampleDataNote = () => (
  <p className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-muted-foreground">
    Fictional demo information only. Absence notices are session-only and do not send a real message or change bus dispatch.
  </p>
);

export function ParentOverview() {
  const now = useClock();
  const overview = demoParentData.getOverview(now);
  const nextStop = overview.state.route.stops[overview.state.nextIdx];

  return (
    <div className="grid gap-5">
      <Title sub="A family view of your linked student's school transport.">Welcome, Demo Parent</Title>
      <SampleDataNote />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card><CardHeader className="flex-row items-center justify-between pb-2"><CardDescription>Linked student</CardDescription><UserRound className="size-4 text-blue" /></CardHeader><CardContent><p className="font-display text-lg font-bold">{overview.student.name}</p><p className="text-sm text-muted-foreground">{overview.student.registerNumber} · Year {overview.student.year} {overview.student.department}</p></CardContent></Card>
        <Card><CardHeader className="flex-row items-center justify-between pb-2"><CardDescription>Assigned bus</CardDescription><Bus className="size-4 text-blue" /></CardHeader><CardContent><p className="font-display text-lg font-bold">{overview.bus.number}</p><p className="text-sm text-muted-foreground">{overview.bus.plate}</p></CardContent></Card>
        <Card><CardHeader className="flex-row items-center justify-between pb-2"><CardDescription>Pickup stop ETA</CardDescription><Clock3 className="size-4 text-blue" /></CardHeader><CardContent><p className="font-display text-lg font-bold">{overview.etaToPickupMin === null ? "Not available" : `${overview.etaToPickupMin} min`}</p><p className="text-sm text-muted-foreground">{overview.student.pickupStop}</p></CardContent></Card>
        <Card><CardHeader className="flex-row items-center justify-between pb-2"><CardDescription>Notices this session</CardDescription><CalendarDays className="size-4 text-blue" /></CardHeader><CardContent><p className="font-display text-lg font-bold">{overview.activeNotices}</p><p className="text-sm text-muted-foreground">Active absence notices</p></CardContent></Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-3">
            <div><CardTitle className="flex items-center gap-2"><Navigation className="size-5 text-blue" /> {overview.bus.number}</CardTitle><CardDescription>{overview.route.name}</CardDescription></div>
            <div className="flex items-center gap-2"><StatusBadge kind="trip" status={overview.state.status} /><LiveDot active={overview.bus.active} /></div>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm">
            <p>Next stop: <strong>{nextStop?.name ?? "Route complete"}</strong> · {overview.state.etaMin} min</p>
            <p>Student pickup: <strong>{overview.student.pickupStop}</strong></p>
            <p className="text-muted-foreground">Bus position is simulated and refreshes on this page.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Weekly ride snapshot</CardTitle><CardDescription>Illustrative attendance totals</CardDescription></CardHeader>
          <CardContent className="grid grid-cols-3 gap-3 text-center">
            <div><p className="font-display text-2xl font-bold">{overview.recentRideSummary.ridesThisWeek}</p><p className="text-xs text-muted-foreground">Rides</p></div>
            <div><p className="font-display text-2xl font-bold">{overview.recentRideSummary.absencesThisWeek}</p><p className="text-xs text-muted-foreground">Absences</p></div>
            <div><p className="font-display text-2xl font-bold">{overview.recentRideSummary.attendancePct}%</p><p className="text-xs text-muted-foreground">Attendance</p></div>
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader><CardTitle>Emergency contact</CardTitle><CardDescription>Contact details shown for the linked demo family</CardDescription></CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3 text-sm"><Phone className="size-4 text-blue" /><strong>{overview.emergencyContact.name}</strong><span className="text-muted-foreground">{overview.emergencyContact.relationship}</span><span>{overview.emergencyContact.phone}</span></CardContent>
      </Card>
    </div>
  );
}

export function ParentTrackPage() {
  const now = useClock();
  const overview = demoParentData.getOverview(now);
  const position = overview.state.pos;

  return (
    <div className="grid gap-5">
      <Title sub="Follow the assigned bus and review the linked student's pickup stop.">Track Bus</Title>
      <SampleDataNote />
      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <Card className="overflow-hidden p-2">
          <Suspense fallback={<MapFallback />}>
            <FleetMap
              className="h-[28rem] w-full rounded-md"
              routes={[overview.route]}
              selectedRouteId={overview.route.id}
              focus={position}
              buses={[{ id: overview.bus.id, pos: position, label: overview.bus.number, selected: true }]}
            />
          </Suspense>
        </Card>
        <div className="grid content-start gap-4">
          <Card>
            <CardHeader><CardTitle>{overview.bus.number}</CardTitle><CardDescription>{overview.route.name}</CardDescription></CardHeader>
            <CardContent className="grid gap-3 text-sm">
              <p className="flex items-center gap-2"><MapPin className="size-4 text-blue" /> Next stop: <strong>{overview.state.route.stops[overview.state.nextIdx]?.name ?? "Route complete"}</strong></p>
              <p>ETA to next stop: <strong>{overview.state.etaMin} min</strong></p>
              <p>ETA to student's stop: <strong>{overview.etaToPickupMin === null ? "Passed / unavailable" : `${overview.etaToPickupMin} min`}</strong></p>
              <p>Pickup: <strong>{overview.student.pickupStop}</strong></p>
              <div className="flex items-center gap-2"><StatusBadge kind="trip" status={overview.state.status} /><LiveDot active={overview.bus.active} /><span className="text-xs text-muted-foreground">Simulated location</span></div>
            </CardContent>
          </Card>
          <Card><CardContent className="flex gap-3 pt-5 text-sm text-muted-foreground"><AlertCircle className="size-5 shrink-0 text-warning" /> Demo map coordinates are fictional examples and must not be used for real travel or safety decisions.</CardContent></Card>
        </div>
      </div>
    </div>
  );
}

export function ParentAbsencePage() {
  const qc = useQueryClient();
  const today = localDateKey(new Date());
  const [date, setDate] = useState(today);
  const [reason, setReason] = useState<AbsenceReason>("Not riding today");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const { data: notices = [], isLoading } = useQuery({
    queryKey: ["parent", "absence-notices"],
    queryFn: () => demoParentData.listAbsenceNotices(),
  });

  const invalidateNotices = () => {
    void qc.invalidateQueries({ queryKey: ["parent", "absence-notices"] });
    void qc.invalidateQueries({ queryKey: ["parent", "overview"] });
    void qc.invalidateQueries({ queryKey: ["driver", "parent-absences"] });
  };
  const create = useMutation({
    mutationFn: async () => demoParentData.createAbsenceNotice(date, reason),
    onSuccess: () => { setError(""); setMessage("Absence notice recorded for the linked student. The demo driver view now shows today's notice."); invalidateNotices(); },
    onError: (cause) => { setMessage(""); setError(cause instanceof Error ? cause.message : "Could not record absence notice."); },
  });
  const cancel = useMutation({
    mutationFn: async (id: string) => demoParentData.cancelAbsenceNotice(id),
    onSuccess: () => { setError(""); setMessage("Absence notice cancelled."); invalidateNotices(); },
    onError: (cause) => { setMessage(""); setError(cause instanceof Error ? cause.message : "Could not cancel absence notice."); },
  });
  const submit = (event: FormEvent) => { event.preventDefault(); setMessage(""); setError(""); create.mutate(); };

  return (
    <div className="grid max-w-3xl gap-5">
      <Title sub="Notify the transport team when the linked student will not ride.">Absence Notices</Title>
      <SampleDataNote />
      <Card>
        <CardHeader><CardTitle>Submit a notice</CardTitle><CardDescription>Notices are linked to Demo Student and are visible to the demo driver for the selected date.</CardDescription></CardHeader>
        <CardContent className="grid gap-4">
          {error && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
          {message && <p role="status" className="rounded-md bg-success/10 px-3 py-2 text-sm text-foreground">{message}</p>}
          <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <label className="grid gap-1 text-sm font-medium">Date<Input aria-label="Absence date" type="date" min={today} value={date} onChange={(event) => setDate(event.target.value)} required /></label>
            <label className="grid gap-1 text-sm font-medium">Reason
              <select aria-label="Absence reason" className="h-10 rounded-md border border-input bg-surface px-3 text-sm" value={reason} onChange={(event) => setReason(event.target.value as AbsenceReason)}>
                <option>Not riding today</option><option>Schedule change</option><option>Other</option>
              </select>
            </label>
            <Button className="self-end" variant="blue" disabled={create.isPending}><CalendarDays /> {create.isPending ? "Sending…" : "Notify driver"}</Button>
          </form>
          <p className="text-xs text-muted-foreground">This creates a notice only. It does not automatically alter a route, stop, or dispatch schedule.</p>
        </CardContent>
      </Card>

      <section className="grid gap-3">
        <h2 className="font-display text-lg font-semibold">Notice history</h2>
        {isLoading ? <div className="h-24 animate-pulse rounded-lg bg-muted" /> : notices.length === 0 ? (
          <Card><CardContent className="pt-5 text-sm text-muted-foreground">No absence notices submitted in this session.</CardContent></Card>
        ) : notices.map((notice) => (
          <Card key={notice.id}><CardContent className="flex flex-wrap items-center justify-between gap-3 pt-5">
            <div className="grid gap-1"><div className="flex items-center gap-2"><Badge tone={notice.status === "ACTIVE" ? "warning" : "neutral"}>{notice.status}</Badge><strong>{notice.studentName}</strong></div><p className="text-sm">{new Date(`${notice.date}T00:00:00`).toLocaleDateString()} · {notice.reason}</p><p className="text-xs text-muted-foreground">Submitted {new Date(notice.submittedAt).toLocaleString()}</p></div>
            {notice.status === "ACTIVE" && notice.date >= today && <Button variant="outline" size="sm" disabled={cancel.isPending} onClick={() => cancel.mutate(notice.id)}>Cancel notice</Button>}
          </CardContent></Card>
        ))}
      </section>
    </div>
  );
}

export function ParentNotificationsPage() {
  const { data: notices = [] } = useQuery({
    queryKey: ["parent", "absence-notices"],
    queryFn: () => demoParentData.listAbsenceNotices(),
  });
  const latest = demoParentData.getOverview();
  const items = [
    { id: "bus", title: `${latest.bus.number} location simulation`, message: `${latest.state.route.stops[latest.state.nextIdx]?.name ?? "Route complete"} is the next stop on ${latest.route.name}.`, time: "Live demo" },
    ...notices.map((notice) => ({ id: notice.id, title: `Absence notice ${notice.status.toLowerCase()}`, message: `${notice.studentName} · ${notice.date} · ${notice.reason}`, time: new Date(notice.submittedAt).toLocaleString() })),
  ];

  return (
    <div className="grid max-w-3xl gap-5">
      <Title sub="Transport updates and family-submitted absence notices.">Notifications</Title>
      <SampleDataNote />
      {items.map((item) => <Card key={item.id}><CardContent className="flex gap-3 pt-5"><Bell className="mt-0.5 size-4 shrink-0 text-blue" /><div className="grid gap-1"><p className="font-semibold">{item.title}</p><p className="text-sm text-muted-foreground">{item.message}</p><p className="text-xs text-muted-foreground">{item.time}</p></div></CardContent></Card>)}
      {items.length === 0 && <Card><CardContent className="pt-5 text-sm text-muted-foreground">No new notifications.</CardContent></Card>}
    </div>
  );
}

export function ParentChildPage() {
  const { student, bus, route, emergencyContact, recentRideSummary } = demoParentData.getOverview();
  return (
    <div className="grid max-w-3xl gap-5">
      <Title sub="Review linked student, pickup, and family contact information.">Child Details</Title>
      <SampleDataNote />
      <Card><CardHeader><CardTitle>{student.name}</CardTitle><CardDescription>Linked student profile</CardDescription></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <Detail label="Register number" value={student.registerNumber} />
          <Detail label="Department" value={student.department} />
          <Detail label="Academic year" value={`Year ${student.year}`} />
          <Detail label="Student phone" value={student.phone} />
          <Detail label="Assigned bus" value={`${bus.number} · ${bus.plate}`} />
          <Detail label="Route" value={route.name} />
          <Detail label="Pickup stop" value={student.pickupStop} />
          <Detail label="Weekly attendance sample" value={`${recentRideSummary.attendancePct}%`} />
          <Detail label="Guardian" value={`${emergencyContact.name} (${emergencyContact.relationship})`} />
          <Detail label="Guardian phone" value={emergencyContact.phone} />
        </CardContent>
      </Card>
      <Card><CardContent className="flex gap-3 pt-5 text-sm text-muted-foreground"><CheckCircle2 className="size-5 shrink-0 text-blue" /> In a production system, child access must be verified and managed by the transport administrator. This demo links one fictional student.</CardContent></Card>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div className="grid gap-1 border-b pb-2"><span className="text-xs text-muted-foreground">{label}</span><strong className="text-sm">{value}</strong></div>;
}
