import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDownToLine, Bus, CalendarDays, ChevronDown, Clock3, MapPin, Route as RouteIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Title } from "@/pages/DashboardPages";
import { DEMO_MODE } from "@/services/auth";
import { BUSES, DEMO_STUDENT, getRoute } from "@/services/demoFleet";

type DayGroup = "weekdays" | "saturday";

const SAMPLE_SCHEDULE = [
  { id: "weekday-campus", day: "weekdays" as DayGroup, direction: "Morning · to campus", board: "7:35–7:45 AM", arrival: "Approx. 8:15 AM" },
  { id: "weekday-home", day: "weekdays" as DayGroup, direction: "Afternoon · from campus", board: "4:15–4:25 PM", arrival: "Approx. 5:45 PM" },
  { id: "saturday-campus", day: "saturday" as DayGroup, direction: "Morning · to campus", board: "7:20–7:30 AM", arrival: "Approx. 8:40 AM" },
  { id: "saturday-home", day: "saturday" as DayGroup, direction: "Afternoon · from campus", board: "1:15–1:25 PM", arrival: "Approx. 2:45 PM" },
];

export function StudentSchedulePage() {
  const [day, setDay] = useState<DayGroup>("weekdays");
  const [reminders, setReminders] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState("");
  const bus = BUSES.find((item) => item.id === DEMO_STUDENT.busId);
  const route = bus ? getRoute(bus.routeId) : null;
  const boardingStop = route?.stops[DEMO_STUDENT.stopIndex]?.name ?? "Assigned stop";
  const services = SAMPLE_SCHEDULE.filter((service) => service.day === day);

  if (!DEMO_MODE) {
    return (
      <>
        <Title sub="Your assigned campus transport timetable.">Schedule</Title>
        <Card><CardContent className="pt-5 text-sm text-muted-foreground">A verified timetable has not been published for this account yet. Contact the transport office for current service times.</CardContent></Card>
      </>
    );
  }

  return (
    <div className="grid gap-5">
      <Title sub="Plan your campus commute and review the sample service windows.">Schedule</Title>
      <p className="rounded-md border border-blue/20 bg-blue/5 px-3 py-2 text-sm text-muted-foreground">
        Preview timetable only. Times and routes are illustrative; toggling a reminder changes this page session only and does not send a device notification.
      </p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Choose timetable day">
        <Button variant={day === "weekdays" ? "blue" : "outline"} aria-pressed={day === "weekdays"} onClick={() => setDay("weekdays")}>Monday–Friday</Button>
        <Button variant={day === "saturday" ? "blue" : "outline"} aria-pressed={day === "saturday"} onClick={() => setDay("saturday")}>Saturday</Button>
      </div>
      <section className="grid gap-4 lg:grid-cols-2" aria-label={`${day} sample services`}>
        {services.map((service) => {
          const reminderOn = reminders[service.id] ?? false;
          return (
            <Card key={service.id}>
              <CardHeader className="flex-row items-start justify-between gap-3">
                <div>
                  <CardDescription>{day === "weekdays" ? "Monday–Friday" : "Saturday"} service</CardDescription>
                  <CardTitle className="mt-1 text-lg">{service.direction}</CardTitle>
                </div>
                <Badge tone="info">Sample</Badge>
              </CardHeader>
              <CardContent className="grid gap-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex gap-2"><Clock3 className="mt-0.5 size-4 text-blue" /><div><p className="text-xs text-muted-foreground">Boarding window</p><p className="font-semibold">{service.board}</p></div></div>
                  <div className="flex gap-2"><CalendarDays className="mt-0.5 size-4 text-blue" /><div><p className="text-xs text-muted-foreground">Campus arrival</p><p className="font-semibold">{service.arrival}</p></div></div>
                  <div className="flex gap-2"><MapPin className="mt-0.5 size-4 text-blue" /><div><p className="text-xs text-muted-foreground">Your boarding stop</p><p className="font-semibold">{boardingStop}</p></div></div>
                  <div className="flex gap-2"><Bus className="mt-0.5 size-4 text-blue" /><div><p className="text-xs text-muted-foreground">Assigned bus</p><p className="font-semibold">{bus?.number ?? "Sample bus"} · {route?.name ?? "Sample route"}</p></div></div>
                </div>
                <Button
                  variant={reminderOn ? "blue" : "outline"}
                  aria-pressed={reminderOn}
                  onClick={() => {
                    setReminders((current) => ({ ...current, [service.id]: !reminderOn }));
                    setFeedback(reminderOn ? "Sample reminder turned off." : "Sample reminder enabled for this session.");
                  }}
                >
                  {reminderOn ? "Reminder enabled" : "Remind me"}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </section>
      {feedback && <p role="status" className="text-sm text-muted-foreground">{feedback}</p>}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-5">
          <div><p className="font-semibold">Need to check the live bus?</p><p className="text-sm text-muted-foreground">The tracking screen shows the current simulated position and ETA.</p></div>
          <Button asChild variant="outline"><Link to="/student/track">Open bus tracking</Link></Button>
        </CardContent>
      </Card>
    </div>
  );
}

type RideStatus = "COMPLETED" | "CANCELLED" | "MISSED";

const SAMPLE_RIDES: {
  id: string;
  daysAgo: number;
  direction: string;
  status: RideStatus;
  from: string;
  to: string;
  start: string;
  finish: string;
  durationMinutes: number | null;
}[] = [
  { id: "ride-001", daysAgo: 0, direction: "Morning · to campus", status: "COMPLETED", from: "Eshwar Nagar", to: "Sri Eshwar College", start: "7:42 AM", finish: "8:18 AM", durationMinutes: 36 },
  { id: "ride-002", daysAgo: 0, direction: "Afternoon · from campus", status: "COMPLETED", from: "Sri Eshwar College", to: "Eshwar Nagar", start: "4:22 PM", finish: "5:01 PM", durationMinutes: 39 },
  { id: "ride-003", daysAgo: 1, direction: "Morning · to campus", status: "COMPLETED", from: "Eshwar Nagar", to: "Sri Eshwar College", start: "7:39 AM", finish: "8:17 AM", durationMinutes: 38 },
  { id: "ride-004", daysAgo: 2, direction: "Afternoon · from campus", status: "CANCELLED", from: "Sri Eshwar College", to: "Eshwar Nagar", start: "4:20 PM", finish: "—", durationMinutes: null },
  { id: "ride-005", daysAgo: 4, direction: "Morning · to campus", status: "MISSED", from: "Eshwar Nagar", to: "Sri Eshwar College", start: "7:40 AM", finish: "—", durationMinutes: null },
];

const statusTone = (status: RideStatus) => status === "COMPLETED" ? "success" : status === "CANCELLED" ? "neutral" : "warning";
const csvCell = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`;

export function StudentRideHistoryPage() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | RideStatus>("all");
  const rides = useMemo(() => SAMPLE_RIDES.map((ride) => ({
    ...ride,
    date: new Date(Date.now() - ride.daysAgo * 24 * 60 * 60_000),
  })), []);
  const visibleRides = rides.filter((ride) => {
    const matchesStatus = filter === "all" || ride.status === filter;
    const matchesSearch = `${ride.direction} ${ride.from} ${ride.to}`.toLowerCase().includes(search.trim().toLowerCase());
    return matchesStatus && matchesSearch;
  });
  const completedCount = rides.filter((ride) => ride.status === "COMPLETED").length;
  const totalMinutes = rides.reduce((sum, ride) => sum + (ride.durationMinutes ?? 0), 0);

  const downloadCsv = () => {
    const rows = [
      ["Date", "Journey", "From", "To", "Status", "Duration (minutes)"],
      ...visibleRides.map((ride) => [
        ride.date.toLocaleDateString(),
        ride.direction,
        ride.from,
        ride.to,
        ride.status,
        ride.durationMinutes ?? "",
      ]),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "bussaathi-sample-ride-history.csv";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  if (!DEMO_MODE) {
    return (
      <>
        <Title sub="Review completed campus journeys.">Ride History</Title>
        <Card><CardContent className="pt-5 text-sm text-muted-foreground">Ride history is not available for this account yet. Completed trips will appear here when the transport office enables student trip records.</CardContent></Card>
      </>
    );
  }

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <Title sub="Explore and export a sample of your recent campus journeys.">Ride History</Title>
        <Button variant="outline" onClick={downloadCsv} disabled={visibleRides.length === 0}><ArrowDownToLine /> Export CSV</Button>
      </div>
      <p className="rounded-md border border-blue/20 bg-blue/5 px-3 py-2 text-sm text-muted-foreground">
        Fictional preview records only. This sample history is not an attendance record or proof of a real journey.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Card><CardContent className="pt-5"><p className="text-sm text-muted-foreground">Sample journeys</p><p className="mt-1 font-display text-2xl font-bold">{rides.length}</p></CardContent></Card>
        <Card><CardContent className="pt-5"><p className="text-sm text-muted-foreground">Completed</p><p className="mt-1 font-display text-2xl font-bold">{completedCount}</p></CardContent></Card>
        <Card><CardContent className="pt-5"><p className="text-sm text-muted-foreground">Time on bus</p><p className="mt-1 font-display text-2xl font-bold">{Math.floor(totalMinutes / 60)}h {totalMinutes % 60}m</p></CardContent></Card>
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <Input aria-label="Search ride history" placeholder="Search route or stop" value={search} onChange={(event) => setSearch(event.target.value)} />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter ride status">
          {(["all", "COMPLETED", "CANCELLED", "MISSED"] as const).map((value) => (
            <Button key={value} variant={filter === value ? "blue" : "outline"} size="sm" aria-pressed={filter === value} onClick={() => setFilter(value)}>
              {value === "all" ? "All" : value[0] + value.slice(1).toLowerCase()}
            </Button>
          ))}
        </div>
      </div>
      <section className="grid gap-3" aria-label="Sample ride records">
        {visibleRides.map((ride) => (
          <details key={ride.id} className="group rounded-lg border bg-surface p-4">
            <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-md bg-blue/10 text-blue"><RouteIcon className="size-5" /></span>
                <span className="min-w-0"><span className="block truncate font-semibold">{ride.direction}</span><span className="text-sm text-muted-foreground">{ride.date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })} · {ride.start}</span></span>
              </span>
              <span className="flex items-center gap-2"><Badge tone={statusTone(ride.status)}>{ride.status}</Badge><ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" /></span>
            </summary>
            <div className="mt-4 grid gap-3 border-t pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div><p className="text-xs text-muted-foreground">Boarded at</p><p className="mt-1 flex items-center gap-1 font-semibold"><MapPin className="size-3.5 text-blue" />{ride.from}</p></div>
              <div><p className="text-xs text-muted-foreground">Destination</p><p className="mt-1 flex items-center gap-1 font-semibold"><MapPin className="size-3.5 text-blue" />{ride.to}</p></div>
              <div><p className="text-xs text-muted-foreground">Arrival time</p><p className="mt-1 font-semibold">{ride.finish}</p></div>
              <div><p className="text-xs text-muted-foreground">Journey duration</p><p className="mt-1 flex items-center gap-1 font-semibold"><Clock3 className="size-3.5 text-blue" />{ride.durationMinutes == null ? "—" : `${ride.durationMinutes} min`}</p></div>
            </div>
          </details>
        ))}
        {visibleRides.length === 0 && <Card><CardContent className="pt-5 text-sm text-muted-foreground">No sample journeys match your search and status filter.</CardContent></Card>}
      </section>
    </div>
  );
}
