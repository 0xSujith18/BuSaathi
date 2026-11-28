import { lazy, Suspense, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck, Hourglass, MapPin, Route as RouteIcon, Search } from "lucide-react";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Title } from "@/pages/DashboardPages";
import { DEMO_MODE } from "@/services/auth";
import { BUSES, DEMO_STUDENT, getRoute } from "@/services/demoFleet";
import { notificationsApi } from "@/services/notifications";
import { pickupRequestsApi } from "@/services/pickupRequests";
import { studentApi } from "@/services/student";
import { cn } from "@/lib/utils";
import { haversineMeters } from "@/utils/geo";

const FleetMap = lazy(() => import("@/components/map/FleetMap"));
const MapFallback = () => <div className="h-64 w-full animate-pulse rounded-lg bg-muted" />;

export function StudentRoutePage() {
  const [selectedStopIndex, setSelectedStopIndex] = useState<number | null>(null);
  const [stopQuery, setStopQuery] = useState("");
  const { data, isLoading, error } = useQuery({
    queryKey: ["student", "route"],
    queryFn: studentApi.getRoute,
    enabled: !DEMO_MODE,
  });

  const demoBus = DEMO_MODE ? BUSES.find((b) => b.id === DEMO_STUDENT.busId)! : null;
  const demoRoute = demoBus ? getRoute(demoBus.routeId) : null;
  const route = DEMO_MODE ? demoRoute : data?.route ?? null;
  const bus = DEMO_MODE ? demoBus : data?.bus ?? null;
  const myStop = DEMO_MODE ? demoRoute?.stops[DEMO_STUDENT.stopIndex] ?? null : data?.myStop ?? null;
  const matchingStopIndices = route
    ? route.stops.map((stop, index) => ({ stop, index })).filter(({ stop }) => stop.name.toLowerCase().includes(stopQuery.trim().toLowerCase())).map(({ index }) => index)
    : [];
  const defaultStopIndex = route ? (myStop ? route.stops.findIndex((stop) => stop.name === myStop.name) : 0) : -1;
  const activeStopIndex = selectedStopIndex !== null && matchingStopIndices.includes(selectedStopIndex)
    ? selectedStopIndex
    : matchingStopIndices.includes(defaultStopIndex)
      ? defaultStopIndex
      : matchingStopIndices[0];
  const selectedStop = route && activeStopIndex !== undefined ? route.stops[activeStopIndex] ?? null : null;
  const routeDistanceKm = route
    ? route.stops.slice(1).reduce((sum, stop, index) => {
        const previous = route.stops[index];
        return previous ? sum + haversineMeters(previous, stop) / 1000 : sum;
      }, 0)
    : 0;

  return (
    <div className="grid gap-5">
      <Title sub="Your assigned route and ordered stops.">My Route</Title>
      {error && !DEMO_MODE && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error instanceof Error ? error.message : "Could not load route."}</p>}
      {isLoading && !DEMO_MODE ? (
        <div className="h-64 animate-pulse rounded-lg bg-muted" />
      ) : !route || !bus ? (
        <Card className="max-w-xl"><CardContent className="pt-5 text-muted-foreground">No bus or route assigned yet. Contact the college transport office.</CardContent></Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
          <Card className="overflow-hidden p-2">
            <Suspense fallback={<MapFallback />}>
              <FleetMap
                className="h-80 w-full rounded-md"
                routes={[route]}
                selectedRouteId={route.id}
                studentStop={selectedStop ? { lat: selectedStop.lat, lng: selectedStop.lng } : null}
                buses={[]}
              />
            </Suspense>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><RouteIcon className="size-4 text-blue" /> {route.name}</CardTitle>
              <CardDescription>Bus {bus.number} · {bus.plate} · {route.stops.length} stops · approx. {routeDistanceKm.toFixed(1)} km direct distance</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="mb-3 grid gap-2">
                <p className="text-xs text-muted-foreground">Search stops, then select one to preview it on the map.</p>
                <label className="relative block">
                  <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
                  <Input aria-label="Search route stops" placeholder="Search stops" value={stopQuery} onChange={(event) => setStopQuery(event.target.value)} className="pl-9" />
                </label>
              </div>
              <ol className="grid gap-2.5">
                {matchingStopIndices.map((idx) => {
                  const stop = route.stops[idx];
                  if (!stop) return null;
                  const isMine = myStop ? stop.name === myStop.name : false;
                  const isSelected = selectedStop?.name === stop.name;
                  const previous = route.stops[idx - 1];
                  const segmentKm = previous ? (haversineMeters(previous, stop) / 1000).toFixed(1) : null;
                  return (
                    <li key={stop.name}>
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setSelectedStopIndex(idx)}
                        className={cn(
                          "flex w-full items-center justify-between rounded-md border px-3 py-2 text-left text-sm transition-colors hover:border-blue",
                          isMine && "border-accent bg-accent/10",
                          isSelected && "ring-2 ring-blue/40",
                        )}
                      >
                        <span className="flex items-center gap-2.5">
                          <span className="grid size-6 place-items-center rounded-full bg-navy text-xs font-bold text-white dark:bg-blue">{idx + 1}</span>
                          <span><span className="block font-semibold">{stop.name}</span><span className="text-xs text-muted-foreground">{segmentKm ? `${segmentKm} km from previous stop` : "Route origin"}</span></span>
                        </span>
                        {isMine && <Badge tone="success">Your stop</Badge>}
                      </button>
                    </li>
                  );
                })}
              </ol>
              {matchingStopIndices.length === 0 && <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">No stops match “{stopQuery}”. Try another name.</p>}
              {selectedStop && (
                <div className="mt-4 rounded-md bg-muted p-3 text-sm">
                  <p className="font-semibold">{selectedStop.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {selectedStop.lat.toFixed(5)}, {selectedStop.lng.toFixed(5)}
                    {myStop?.name === selectedStop.name ? " · Your assigned boarding stop" : ""}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

export function StudentMissedBusPage() {
  const qc = useQueryClient();
  const [selectedStopId, setSelectedStopId] = useState("");
  const [requestFilter, setRequestFilter] = useState<"all" | "active" | "closed">("all");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const { data: track } = useQuery({
    queryKey: ["student", "track"],
    queryFn: studentApi.getTrack,
    enabled: !DEMO_MODE,
  });

  const demoBus = DEMO_MODE ? BUSES.find((bus) => bus.id === DEMO_STUDENT.busId) ?? null : null;
  const demoRoute = demoBus ? getRoute(demoBus.routeId) : null;
  const demoStops = demoRoute?.stops.map((stop, index) => ({
    id: `${demoRoute.id}-stop-${index + 1}`,
    routeId: demoRoute.id,
    name: stop.name,
    sequence: index + 1,
    latitude: stop.lat,
    longitude: stop.lng,
    lat: stop.lat,
    lng: stop.lng,
  })) ?? [];

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ["student", "pickup-requests"],
    queryFn: pickupRequestsApi.listStudent,
    enabled: true,
    refetchInterval: DEMO_MODE ? false : 10_000,
  });

  const activeTripId = DEMO_MODE ? "demo-trip-sece-02" : track?.trip?.id;
  const createMutation = useMutation({
    mutationFn: (stopId: string) => pickupRequestsApi.create(stopId, activeTripId),
    onSuccess: () => {
      setFeedback({
        type: "ok",
        text: DEMO_MODE
          ? "Sample request added. It is stored for this browser session; no driver was notified."
          : "Pickup assistance request sent. The driver will be alerted when approaching your stop.",
      });
      void qc.invalidateQueries({ queryKey: ["student", "pickup-requests"] });
    },
    onError: (err) => setFeedback({ type: "err", text: err instanceof Error ? err.message : "Could not submit pickup request." }),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => pickupRequestsApi.cancelStudent(id),
    onSuccess: () => {
      setFeedback({ type: "ok", text: "Pickup request cancelled." });
      void qc.invalidateQueries({ queryKey: ["student", "pickup-requests"] });
    },
    onError: (err) => setFeedback({ type: "err", text: err instanceof Error ? err.message : "Could not cancel request." }),
  });

  const stops = DEMO_MODE ? demoStops : track?.route?.stops ?? [];
  const demoMyStopId = DEMO_MODE ? demoStops[DEMO_STUDENT.stopIndex]?.id : undefined;
  const effectiveStopId = selectedStopId || track?.myStop?.id || demoMyStopId || stops[0]?.id || "";
  const canRequest = Boolean((DEMO_MODE || (track?.assigned && track?.trip)) && effectiveStopId);
  const activeStatuses = ["PENDING", "MONITORING", "ANNOUNCED", "ACKNOWLEDGED", "ACCEPTED"];
  const visibleRequests = requests.filter((request) => {
    const active = activeStatuses.includes(request.status);
    return requestFilter === "all" || (requestFilter === "active" ? active : !active);
  });
  const requestCounts = {
    all: requests.length,
    active: requests.filter((request) => activeStatuses.includes(request.status)).length,
    closed: requests.filter((request) => !activeStatuses.includes(request.status)).length,
  };

  return (
    <div className="grid max-w-3xl gap-5">
      <Title sub="Select an approved stop and follow your request status. The driver decides based on road safety.">Missed Bus Assistance</Title>
      {DEMO_MODE && (
        <p className="rounded-md border border-blue/20 bg-blue/5 px-3 py-2 text-sm text-muted-foreground">
          Interactive sample: requests stay in this browser and are not sent to a real driver.
        </p>
      )}

      {feedback && (
        <p role="alert" className={cn("rounded-md px-3 py-2 text-sm", feedback.type === "err" ? "bg-destructive/10 text-destructive" : "bg-accent/15 text-emerald-800 dark:text-accent")}>
          {feedback.text}
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Request pickup</CardTitle>
          <CardDescription>
            {DEMO_MODE && demoBus && demoRoute
              ? `Sample active trip on ${demoBus.number} (${demoRoute.name}).`
              : track?.trip
              ? `Active trip on ${track.bus?.number} (${track.route?.name})`
              : track?.assigned
                ? `Assigned to ${track.bus?.number}, waiting for driver to start the trip.`
                : "No bus assignment found."}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <Field id="pickup-stop" label="Approved boarding stop">
            <select
              id="pickup-stop"
              className="flex h-10 w-full rounded-md border border-input bg-surface px-3 text-sm"
              value={effectiveStopId}
              onChange={(e) => setSelectedStopId(e.target.value)}
              disabled={!stops.length}
            >
              {stops.map((s) => (
                <option key={s.id} value={s.id}>{s.sequence}. {s.name}</option>
              ))}
            </select>
          </Field>
          <Button
            variant="destructive"
            size="hero"
            className="w-full sm:w-auto"
            disabled={!canRequest || createMutation.isPending}
            onClick={() => createMutation.mutate(effectiveStopId)}
          >
            <Hourglass className="!size-6" />
            {createMutation.isPending ? "Sending request…" : "I missed my bus"}
          </Button>
        </CardContent>
      </Card>

      <section className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-display text-lg font-semibold">Your requests</h2><p className="text-sm text-muted-foreground">{requests.length} total · {requestCounts.active} active</p></div>
          <div className="flex gap-2" role="group" aria-label="Filter pickup requests">
            {(["all", "active", "closed"] as const).map((filter) => (
              <Button key={filter} variant={requestFilter === filter ? "blue" : "outline"} size="sm" aria-pressed={requestFilter === filter} onClick={() => setRequestFilter(filter)}>
                {filter[0]?.toUpperCase()}{filter.slice(1)} ({requestCounts[filter]})
              </Button>
            ))}
          </div>
        </div>
        {isLoading ? (
          <div className="h-24 animate-pulse rounded-lg bg-muted" />
        ) : visibleRequests.length === 0 ? (
          <Card><CardContent className="pt-5 text-sm text-muted-foreground">{requests.length === 0 ? "No pickup requests submitted yet." : `No ${requestFilter} requests to show.`}</CardContent></Card>
        ) : (
          visibleRequests.map((r) => {
            const cancellable = ["PENDING", "MONITORING", "ANNOUNCED", "ACKNOWLEDGED", "ACCEPTED"].includes(r.status);
            return (
              <Card key={r.id}>
                <CardContent className="flex flex-col justify-between gap-3 pt-5 sm:flex-row sm:items-center">
                  <div className="grid gap-1">
                    <div className="flex items-center gap-2">
                      <StatusBadge kind="request" status={r.status} />
                      <span className="text-xs text-muted-foreground">{new Date(r.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="flex items-center gap-1.5 font-semibold"><MapPin className="size-4 text-blue" /> {r.stop?.name ?? "Stop"} · {r.trip?.busNumber ?? ""}</p>
                  </div>
                  {cancellable && (
                    <Button variant="warning" size="sm" disabled={cancelMutation.isPending} onClick={() => cancelMutation.mutate(r.id)}>
                      Cancel request
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })
        )}
      </section>
    </div>
  );
}

export function StudentNotificationsPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"all" | "unread" | "read">("all");
  const [search, setSearch] = useState("");
  const [actionError, setActionError] = useState("");
  const { data, isLoading } = useQuery({
    queryKey: ["student", "notifications"],
    queryFn: () => notificationsApi.list(1, 50),
    enabled: true,
  });

  const markRead = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => {
      setActionError("");
      void qc.invalidateQueries({ queryKey: ["student", "notifications"] });
      void qc.invalidateQueries({ queryKey: ["student", "unread-count"] });
    },
    onError: (error) => setActionError(error instanceof Error ? error.message : "Could not update notification."),
  });

  const markAll = useMutation({
    mutationFn: notificationsApi.markAllRead,
    onSuccess: () => {
      setActionError("");
      void qc.invalidateQueries({ queryKey: ["student", "notifications"] });
      void qc.invalidateQueries({ queryKey: ["student", "unread-count"] });
    },
    onError: (error) => setActionError(error instanceof Error ? error.message : "Could not update notifications."),
  });

  const notifications = data?.notifications ?? [];
  const unreadCount = data?.unreadCount ?? 0;
  const visibleNotifications = notifications.filter((notification) => {
    const matchesReadState = filter === "all" || (filter === "unread" ? !notification.isRead : notification.isRead);
    const matchesSearch = `${notification.title} ${notification.message}`.toLowerCase().includes(search.trim().toLowerCase());
    return matchesReadState && matchesSearch;
  });

  return (
    <div className="grid max-w-3xl gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Title sub={`${unreadCount} unread notifications${DEMO_MODE ? " · sample alerts" : ""}`}>Notifications</Title>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" disabled={markAll.isPending} onClick={() => markAll.mutate()}>
            <CheckCheck /> Mark all read
          </Button>
        )}
      </div>
      {DEMO_MODE && (
        <p className="rounded-md border border-blue/20 bg-blue/5 px-3 py-2 text-sm text-muted-foreground">
          Sample notifications are for preview only. Marking them read changes this browser session only.
        </p>
      )}
      {actionError && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{actionError}</p>}
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <label className="relative block">
          <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <Input aria-label="Search notifications" placeholder="Search alerts" value={search} onChange={(event) => setSearch(event.target.value)} className="pl-9" />
        </label>
        <div className="flex gap-2" role="group" aria-label="Filter notifications">
          {(["all", "unread", "read"] as const).map((value) => (
            <Button key={value} variant={filter === value ? "blue" : "outline"} size="sm" aria-pressed={filter === value} onClick={() => setFilter(value)}>
              {value[0]?.toUpperCase()}{value.slice(1)}
            </Button>
          ))}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Showing {visibleNotifications.length} of {notifications.length} alerts</p>

      {isLoading ? (
        <div className="h-32 animate-pulse rounded-lg bg-muted" />
      ) : notifications.length === 0 ? (
        <Card><CardContent className="pt-5 text-sm text-muted-foreground">You are all caught up. Bus arrival and pickup alerts will appear here.</CardContent></Card>
      ) : visibleNotifications.length === 0 ? (
        <Card><CardContent className="pt-5 text-sm text-muted-foreground">No alerts match your search and filter.</CardContent></Card>
      ) : (
        <div className="grid gap-3">
          {visibleNotifications.map((n) => (
            <Card key={n.id} className={cn(!n.isRead && "border-blue/50 bg-blue/5")}>
              <CardContent className="flex items-start justify-between gap-4 pt-5">
                <div className="grid gap-1">
                  <div className="flex items-center gap-2">
                    <Bell className={cn("size-4", n.isRead ? "text-muted-foreground" : "text-blue")} />
                    <span className="font-display font-semibold">{n.title}</span>
                    {!n.isRead && <Badge tone="info">New</Badge>}
                  </div>
                  <p className="text-sm text-muted-foreground">{n.message}</p>
                  <p className="text-xs text-muted-foreground">{new Date(n.createdAt).toLocaleString()}</p>
                </div>
                {!n.isRead && (
                  <Button variant="ghost" size="sm" disabled={markRead.isPending} onClick={() => markRead.mutate(n.id)}>Mark read</Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
