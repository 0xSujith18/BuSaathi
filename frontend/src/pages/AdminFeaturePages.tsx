import { lazy, Suspense, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowDown, ArrowUp, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Title } from "@/pages/DashboardPages";
import { adminApi, type AdminStudent } from "@/services/admin";
import { DEMO_MODE } from "@/services/auth";
import type { VoiceLanguage } from "@/services/driver";
import { routesApi } from "@/services/routes";

const FleetMap = lazy(() => import("@/components/map/FleetMap"));

const SampleDataNote = () => DEMO_MODE ? (
  <p className="rounded-md border border-blue/20 bg-blue/5 px-3 py-2 text-sm text-muted-foreground">
    Demo operations update sample data in memory for this session only. No account credentials or database records are stored.
  </p>
) : null;

export function AdminStudentsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [busId, setBusId] = useState("");
  const [routeId, setRouteId] = useState("");
  const [stopId, setStopId] = useState("");
  const [err, setErr] = useState("");
  const [newStudent, setNewStudent] = useState({ name: "", email: "", phone: "", registerNumber: "", department: "CSE", year: "1", password: "" });

  const { data: students } = useQuery({ queryKey: ["admin", "students", search], queryFn: () => adminApi.listStudents({ search, limit: 50 }) });
  const { data: buses } = useQuery({ queryKey: ["admin", "buses"], queryFn: () => adminApi.listBuses({ limit: 100 }) });
  const { data: routes = [] } = useQuery({ queryKey: ["routes"], queryFn: routesApi.list });

  const createMutation = useMutation({
    mutationFn: () => adminApi.createStudent({
      name: newStudent.name.trim(),
      email: newStudent.email.trim(),
      phone: newStudent.phone.trim(),
      registerNumber: newStudent.registerNumber.trim(),
      department: newStudent.department.trim(),
      year: Number(newStudent.year),
      password: newStudent.password || undefined,
    }),
    onSuccess: () => {
      setNewStudent({ name: "", email: "", phone: "", registerNumber: "", department: "CSE", year: "1", password: "" });
      setErr("");
      void qc.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (error) => setErr(error instanceof Error ? error.message : "Could not create student."),
  });

  const assignMutation = useMutation({
    mutationFn: (studentId: string) =>
      busId ? adminApi.assignStudent(studentId, { busId, routeId, stopId }) : adminApi.assignStudent(studentId, { busId: null }),
    onSuccess: () => {
      setAssigningId(null);
      setErr("");
      void qc.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (e) => setErr(e instanceof Error ? e.message : "Failed to save assignment."),
  });

  const selectedRoute = routes.find((r) => r.id === routeId);
  const selectedBus = buses?.items.find((bus) => bus.id === busId);
  const eligibleRoutes = routes.filter((route) => !selectedBus?.assignedRouteId || route.id === selectedBus.assignedRouteId);

  const openAssign = (s: AdminStudent) => {
    setAssigningId(s.id);
    const defaultBus = s.assignment?.busId ?? buses?.items[0]?.id ?? "";
    const busObj = buses?.items.find((b) => b.id === defaultBus);
    const defaultRoute = s.assignment?.routeId ?? busObj?.assignedRouteId ?? routes[0]?.id ?? "";
    const routeObj = routes.find((r) => r.id === defaultRoute);
    const defaultStop = s.assignment?.stopId ?? routeObj?.stops[0]?.id ?? "";
    setBusId(defaultBus);
    setRouteId(defaultRoute);
    setStopId(defaultStop);
    setErr("");
  };

  return (
    <div className="grid gap-5">
      <Title sub="Search students and assign their campus bus, route, and boarding stop.">Students</Title>
      <SampleDataNote />
      <Card className="max-w-4xl">
        <CardHeader><CardTitle>Add student</CardTitle><CardDescription>Demo accounts are sample records only; no password is created or stored.</CardDescription></CardHeader>
        <CardContent>
          <form className="grid gap-3 sm:grid-cols-3" onSubmit={(event: FormEvent) => { event.preventDefault(); createMutation.mutate(); }}>
            <Field id="student-name" label="Full name"><Input id="student-name" value={newStudent.name} onChange={(event) => setNewStudent({ ...newStudent, name: event.target.value })} required /></Field>
            <Field id="student-email" label="Email"><Input id="student-email" type="email" value={newStudent.email} onChange={(event) => setNewStudent({ ...newStudent, email: event.target.value })} required /></Field>
            <Field id="student-phone" label="Phone"><Input id="student-phone" type="tel" value={newStudent.phone} onChange={(event) => setNewStudent({ ...newStudent, phone: event.target.value })} required /></Field>
            <Field id="student-register" label="Register number"><Input id="student-register" value={newStudent.registerNumber} onChange={(event) => setNewStudent({ ...newStudent, registerNumber: event.target.value })} required /></Field>
            <Field id="student-department" label="Department"><Input id="student-department" value={newStudent.department} onChange={(event) => setNewStudent({ ...newStudent, department: event.target.value })} required /></Field>
            <Field id="student-year" label="Academic year"><select id="student-year" className="h-10 w-full rounded-md border bg-surface px-3 text-sm" value={newStudent.year} onChange={(event) => setNewStudent({ ...newStudent, year: event.target.value })}>{[1, 2, 3, 4].map((year) => <option key={year} value={year}>Year {year}</option>)}</select></Field>
            {!DEMO_MODE && <Field id="student-password" label="Initial password"><Input id="student-password" type="password" autoComplete="new-password" value={newStudent.password} onChange={(event) => setNewStudent({ ...newStudent, password: event.target.value })} required /></Field>}
            <div className="flex items-end sm:col-span-3"><Button type="submit" variant="blue" disabled={createMutation.isPending}><Plus /> {createMutation.isPending ? "Creating…" : "Create student"}</Button></div>
          </form>
        </CardContent>
      </Card>
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
        <Input className="pl-9" placeholder="Search by name, email or register no" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      {err && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{err}</p>}
      <div className="grid gap-3">
        {(students?.items ?? []).map((s) => (
          <Card key={s.id}>
            <CardContent className="grid gap-3 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-display font-semibold">{s.name} <span className="text-xs text-muted-foreground">({s.registerNumber})</span></p>
                  <p className="text-sm text-muted-foreground">{s.email} · {s.department} Year {s.year}</p>
                </div>
                <div className="flex items-center gap-2">
                  {s.assignment ? (
                    <Badge tone="success">{s.assignment.bus?.number} · {s.assignment.stop?.name}</Badge>
                  ) : (
                    <Badge tone="warning">Unassigned</Badge>
                  )}
                  <Badge tone={s.isActive ? "success" : "neutral"}>{s.isActive ? "Active" : "Inactive"}</Badge>
                  <Button size="sm" variant="outline" onClick={() => (assigningId === s.id ? setAssigningId(null) : openAssign(s))}>
                    {assigningId === s.id ? "Close" : "Assign bus"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => adminApi.updateStudent(s.id, { isActive: !s.isActive }).then(() => qc.invalidateQueries({ queryKey: ["admin"] })).catch((error: unknown) => setErr(error instanceof Error ? error.message : "Could not update student status."))}>
                    {s.isActive ? "Deactivate" : "Reactivate"}
                  </Button>
                </div>
              </div>
              {assigningId === s.id && (
                <div className="grid gap-3 border-t pt-3 sm:grid-cols-4">
                  <select className="h-10 rounded-md border bg-surface px-3 text-sm" value={busId} onChange={(e) => {
                    const nextBus = e.target.value;
                    setBusId(nextBus);
                    const bObj = buses?.items.find((b) => b.id === nextBus);
                    if (bObj?.assignedRouteId) {
                      setRouteId(bObj.assignedRouteId);
                      const rObj = routes.find((r) => r.id === bObj.assignedRouteId);
                      setStopId(rObj?.stops[0]?.id ?? "");
                    } else if (!nextBus) {
                      setRouteId("");
                      setStopId("");
                    }
                  }}>
                    <option value="">Unassign bus</option>
                    {(buses?.items ?? []).map((b) => <option key={b.id} value={b.id}>{b.number} ({b.plate})</option>)}
                  </select>
                  <select className="h-10 rounded-md border bg-surface px-3 text-sm" value={routeId} disabled={!busId} onChange={(e) => {
                    setRouteId(e.target.value);
                    const rObj = routes.find((r) => r.id === e.target.value);
                    setStopId(rObj?.stops[0]?.id ?? "");
                  }}>
                    <option value="">Select route</option>
                    {eligibleRoutes.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                  <select className="h-10 rounded-md border bg-surface px-3 text-sm" value={stopId} disabled={!busId} onChange={(e) => setStopId(e.target.value)}>
                    <option value="">Select stop</option>
                    {(selectedRoute?.stops ?? []).map((st) => <option key={st.id} value={st.id}>{st.sequence}. {st.name}</option>)}
                  </select>
                  <Button variant="blue" disabled={assignMutation.isPending} onClick={() => assignMutation.mutate(s.id)}>Save assignment</Button>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function AdminDriversPage() {
  const qc = useQueryClient();
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", employeeId: "", preferredLanguage: "ENGLISH" as VoiceLanguage });
  const [err, setErr] = useState("");
  const [search, setSearch] = useState("");
  const { data } = useQuery({ queryKey: ["admin", "drivers", search], queryFn: () => adminApi.listDrivers({ search, limit: 50 }) });

  const createMutation = useMutation({
    mutationFn: () => adminApi.createDriver({ ...form, password: form.password || undefined, employeeId: form.employeeId || undefined }),
    onSuccess: () => {
      setForm({ name: "", email: "", phone: "", password: "", employeeId: "", preferredLanguage: "ENGLISH" });
      setErr("");
      void qc.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (e) => setErr(e instanceof Error ? e.message : "Could not create driver."),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, changes }: { id: string; changes: Parameters<typeof adminApi.updateDriver>[1] }) => adminApi.updateDriver(id, changes),
    onSuccess: () => { setErr(""); void qc.invalidateQueries({ queryKey: ["admin"] }); },
    onError: (error) => setErr(error instanceof Error ? error.message : "Could not update driver."),
  });

  return (
    <div className="grid gap-6">
      <Title sub="Transport office provisions driver accounts and preferred voice alert languages.">Drivers</Title>
      <SampleDataNote />
      <Card className="max-w-3xl">
        <CardHeader><CardTitle>Add driver</CardTitle><CardDescription>{DEMO_MODE ? "This creates a sample directory record only; it does not create login credentials." : "Create a driver account and set its voice language."}</CardDescription></CardHeader>
        <CardContent>
          <form className="grid gap-3 sm:grid-cols-3" onSubmit={(e: FormEvent) => { e.preventDefault(); createMutation.mutate(); }}>
            <Field id="drv-name" label="Name"><Input id="drv-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
            <Field id="drv-email" label="Email"><Input id="drv-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></Field>
            <Field id="drv-phone" label="Phone"><Input id="drv-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required /></Field>
            <Field id="drv-emp" label="Employee ID"><Input id="drv-emp" value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} /></Field>
            <Field id="drv-lang" label="Voice language">
              <select id="drv-lang" className="h-10 w-full rounded-md border bg-surface px-3 text-sm" value={form.preferredLanguage} onChange={(e) => setForm({ ...form, preferredLanguage: e.target.value as typeof form.preferredLanguage })}>
                <option value="ENGLISH">English</option><option value="TAMIL">Tamil</option>
              </select>
            </Field>
            {!DEMO_MODE && <Field id="drv-pass" label="Initial password"><Input id="drv-pass" type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required /></Field>}
            <div className="sm:col-span-3 flex items-center justify-between gap-2">
              {err ? <span className="text-sm text-destructive">{err}</span> : <span />}
              <Button type="submit" variant="blue" disabled={createMutation.isPending}><Plus /> {createMutation.isPending ? "Creating…" : "Create driver"}</Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <label className="relative block max-w-sm"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><Input className="pl-9" placeholder="Search drivers" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
      <div className="grid gap-3 md:grid-cols-2">
        {(data?.items ?? []).map((d) => (
          <Card key={d.id}><CardContent className="grid gap-4 pt-5">
            <div>
              <p className="font-display font-semibold">{d.name}</p>
              <p className="text-sm text-muted-foreground">{d.email} · {d.phone}</p>
              <p className="mt-1 text-xs text-muted-foreground">{d.employeeId ?? "No employee ID"} · {d.assignedBus ? `Bus: ${d.assignedBus.number} · ${d.assignedBus.routeName ?? "No route"}` : "No bus assigned"}</p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2"><Badge tone={d.isAvailable ? "success" : "warning"}>{d.isAvailable ? "Available" : "Off duty"}</Badge><Badge tone={d.isActive ? "success" : "neutral"}>{d.isActive ? "Active" : "Inactive"}</Badge></div>
              <div className="flex flex-wrap gap-2">
                <select aria-label={`Voice language for ${d.name}`} className="h-9 rounded-md border bg-surface px-2 text-sm" value={d.preferredLanguage} disabled={updateMutation.isPending} onChange={(event) => updateMutation.mutate({ id: d.id, changes: { preferredLanguage: event.target.value as VoiceLanguage } })}>
                  <option value="ENGLISH">English</option><option value="TAMIL">Tamil</option>
                </select>
                <Button size="sm" variant="outline" disabled={updateMutation.isPending} onClick={() => updateMutation.mutate({ id: d.id, changes: { isAvailable: !d.isAvailable } })}>{d.isAvailable ? "Set off duty" : "Set available"}</Button>
                <Button size="sm" variant="ghost" disabled={updateMutation.isPending} onClick={() => updateMutation.mutate({ id: d.id, changes: { isActive: !d.isActive } })}>{d.isActive ? "Deactivate" : "Reactivate"}</Button>
              </div>
            </div>
          </CardContent></Card>
        ))}
      </div>
      {data?.items.length === 0 && <Card><CardContent className="pt-5 text-sm text-muted-foreground">No drivers match your search.</CardContent></Card>}
    </div>
  );
}

export function AdminBusesPage() {
  const qc = useQueryClient();
  const [form, setForm] = useState({ number: "", plate: "", capacity: "45", assignedDriverId: "", assignedRouteId: "" });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ number: "", plate: "", capacity: "", assignedDriverId: "", assignedRouteId: "", isActive: true });
  const [err, setErr] = useState("");
  const { data: buses } = useQuery({ queryKey: ["admin", "buses"], queryFn: () => adminApi.listBuses({ limit: 50 }) });
  const { data: drivers } = useQuery({ queryKey: ["admin", "drivers"], queryFn: () => adminApi.listDrivers({ limit: 100 }) });
  const { data: routes = [] } = useQuery({ queryKey: ["routes"], queryFn: routesApi.list });

  const createMutation = useMutation({
    mutationFn: () => adminApi.createBus({
      number: form.number,
      plate: form.plate,
      capacity: Number(form.capacity),
      assignedDriverId: form.assignedDriverId || null,
      assignedRouteId: form.assignedRouteId || null,
    }),
    onSuccess: () => {
      setForm({ number: "", plate: "", capacity: "45", assignedDriverId: "", assignedRouteId: "" });
      setErr("");
      void qc.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (e) => setErr(e instanceof Error ? e.message : "Could not create bus."),
  });

  const updateMutation = useMutation({
    mutationFn: (id: string) => adminApi.updateBus(id, {
      number: editForm.number.trim(),
      plate: editForm.plate.trim(),
      capacity: Number(editForm.capacity),
      assignedDriverId: editForm.assignedDriverId || null,
      assignedRouteId: editForm.assignedRouteId || null,
      isActive: editForm.isActive,
    }),
    onSuccess: () => { setEditingId(null); setErr(""); void qc.invalidateQueries({ queryKey: ["admin"] }); },
    onError: (error) => setErr(error instanceof Error ? error.message : "Could not update bus."),
  });

  const startEditing = (bus: NonNullable<typeof buses>["items"][number]) => {
    setEditingId(bus.id);
    setEditForm({
      number: bus.number,
      plate: bus.plate,
      capacity: String(bus.capacity),
      assignedDriverId: bus.assignedDriverId ?? "",
      assignedRouteId: bus.assignedRouteId ?? "",
      isActive: bus.isActive,
    });
    setErr("");
  };

  return (
    <div className="grid gap-6">
      <Title sub="Manage fleet vehicles and assign drivers and routes.">Buses</Title>
      <SampleDataNote />
      <Card className="max-w-3xl">
        <CardHeader><CardTitle>Add bus</CardTitle></CardHeader>
        <CardContent>
          <form className="grid gap-3 sm:grid-cols-3" onSubmit={(e: FormEvent) => { e.preventDefault(); createMutation.mutate(); }}>
            <Field id="bus-num" label="Bus number"><Input id="bus-num" placeholder="SECE-04" value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} required /></Field>
            <Field id="bus-plate" label="Plate"><Input id="bus-plate" placeholder="TN 38 AB 1204" value={form.plate} onChange={(e) => setForm({ ...form, plate: e.target.value })} required /></Field>
            <Field id="bus-cap" label="Capacity"><Input id="bus-cap" type="number" min={1} step={1} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} required /></Field>
            <Field id="bus-drv" label="Assigned driver">
              <select id="bus-drv" className="h-10 w-full rounded-md border bg-surface px-3 text-sm" value={form.assignedDriverId} onChange={(e) => setForm({ ...form, assignedDriverId: e.target.value })}>
                <option value="">Unassigned</option>
                {(drivers?.items ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </Field>
            <Field id="bus-rt" label="Assigned route">
              <select id="bus-rt" className="h-10 w-full rounded-md border bg-surface px-3 text-sm" value={form.assignedRouteId} onChange={(e) => setForm({ ...form, assignedRouteId: e.target.value })}>
                <option value="">Unassigned</option>
                {routes.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </Field>
            <div className="flex items-end"><Button type="submit" variant="blue" className="w-full" disabled={createMutation.isPending}><Plus /> Add bus</Button></div>
            {err && <p className="sm:col-span-3 text-sm text-destructive">{err}</p>}
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-3 md:grid-cols-2">
        {(buses?.items ?? []).map((b) => (
          <Card key={b.id}><CardContent className="grid gap-3 pt-5">
            <div className="flex items-center justify-between gap-2"><span className="font-display text-lg font-bold">{b.number}</span><Badge tone={b.isActive ? "success" : "neutral"}>{b.isActive ? "Active" : "Inactive"} · {b.plate}</Badge></div>
            <p className="text-sm text-muted-foreground">Driver: <b>{b.assignedDriver?.name ?? "Unassigned"}</b> · Route: <b>{b.assignedRoute?.name ?? "Unassigned"}</b></p>
            <div>
              <div className="mb-1 flex justify-between text-xs text-muted-foreground"><span>Assigned students</span><span>{b.studentCount} / {b.capacity}</span></div>
              <div role="progressbar" aria-label={`${b.number} assigned students`} aria-valuemin={0} aria-valuemax={b.capacity} aria-valuenow={Math.min(b.studentCount, b.capacity)} className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-blue" style={{ width: `${b.capacity ? Math.min(100, Math.round((b.studentCount / b.capacity) * 100)) : 0}%` }} /></div>
            </div>
            <Button size="sm" variant="outline" className="w-fit" onClick={() => editingId === b.id ? setEditingId(null) : startEditing(b)}><Pencil /> {editingId === b.id ? "Close editor" : "Edit bus"}</Button>
            {editingId === b.id && (
              <form className="grid gap-3 border-t pt-3 sm:grid-cols-2" onSubmit={(event: FormEvent) => { event.preventDefault(); updateMutation.mutate(b.id); }}>
                <Field id={`edit-bus-number-${b.id}`} label="Bus number"><Input id={`edit-bus-number-${b.id}`} value={editForm.number} onChange={(event) => setEditForm({ ...editForm, number: event.target.value })} required /></Field>
                <Field id={`edit-bus-plate-${b.id}`} label="Registration plate"><Input id={`edit-bus-plate-${b.id}`} value={editForm.plate} onChange={(event) => setEditForm({ ...editForm, plate: event.target.value })} required /></Field>
                <Field id={`edit-bus-capacity-${b.id}`} label="Capacity"><Input id={`edit-bus-capacity-${b.id}`} type="number" min={1} step={1} value={editForm.capacity} onChange={(event) => setEditForm({ ...editForm, capacity: event.target.value })} required /></Field>
                <Field id={`edit-bus-driver-${b.id}`} label="Driver">
                  <select id={`edit-bus-driver-${b.id}`} className="h-10 w-full rounded-md border bg-surface px-3 text-sm" value={editForm.assignedDriverId} onChange={(event) => setEditForm({ ...editForm, assignedDriverId: event.target.value })}>
                    <option value="">Unassigned</option>{(drivers?.items ?? []).filter((driver) => driver.isActive || driver.id === editForm.assignedDriverId).map((driver) => <option key={driver.id} value={driver.id}>{driver.name}</option>)}
                  </select>
                </Field>
                <Field id={`edit-bus-route-${b.id}`} label="Route">
                  <select id={`edit-bus-route-${b.id}`} className="h-10 w-full rounded-md border bg-surface px-3 text-sm" value={editForm.assignedRouteId} onChange={(event) => setEditForm({ ...editForm, assignedRouteId: event.target.value })}>
                    <option value="">Unassigned</option>{routes.map((route) => <option key={route.id} value={route.id}>{route.name}</option>)}
                  </select>
                </Field>
                <Field id={`edit-bus-active-${b.id}`} label="Fleet status">
                  <select id={`edit-bus-active-${b.id}`} className="h-10 w-full rounded-md border bg-surface px-3 text-sm" value={editForm.isActive ? "active" : "inactive"} onChange={(event) => setEditForm({ ...editForm, isActive: event.target.value === "active" })}>
                    <option value="active">Active</option><option value="inactive">Out of service</option>
                  </select>
                </Field>
                <div className="flex gap-2 sm:col-span-2"><Button type="submit" variant="blue" disabled={updateMutation.isPending}>{updateMutation.isPending ? "Saving…" : "Save bus"}</Button><Button type="button" variant="ghost" onClick={() => setEditingId(null)}>Cancel</Button></div>
              </form>
            )}
          </CardContent></Card>
        ))}
      </div>
    </div>
  );
}

export function AdminRoutesPage() {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [stopForm, setStopForm] = useState({ name: "", latitude: "", longitude: "" });
  const [err, setErr] = useState("");
  const { data: routes = [] } = useQuery({ queryKey: ["routes"], queryFn: routesApi.list });

  const createRoute = useMutation({
    mutationFn: () => adminApi.createRoute({ name }),
    onSuccess: (r) => { setName(""); setSelectedId(r.id); setErr(""); void qc.invalidateQueries({ queryKey: ["routes"] }); },
    onError: (e) => setErr(e instanceof Error ? e.message : "Could not create route."),
  });

  const addStop = useMutation({
    mutationFn: (routeId: string) => adminApi.addStop(routeId, { name: stopForm.name, latitude: Number(stopForm.latitude), longitude: Number(stopForm.longitude) }),
    onSuccess: () => { setStopForm({ name: "", latitude: "", longitude: "" }); setErr(""); void qc.invalidateQueries({ queryKey: ["routes"] }); },
    onError: (e) => setErr(e instanceof Error ? e.message : "Could not add stop."),
  });

  const reorderStop = useMutation({
    mutationFn: ({ id, sequence }: { id: string; sequence: number }) => adminApi.updateStop(id, { sequence }),
    onSuccess: () => { setErr(""); void qc.invalidateQueries({ queryKey: ["routes"] }); },
    onError: (e) => setErr(e instanceof Error ? e.message : "Could not reorder stop."),
  });

  const deleteStop = useMutation({
    mutationFn: (id: string) => adminApi.deleteStop(id),
    onSuccess: () => { setErr(""); void qc.invalidateQueries({ queryKey: ["routes"] }); },
    onError: (e) => setErr(e instanceof Error ? e.message : "Could not delete stop."),
  });

  const deleteRoute = useMutation({
    mutationFn: (id: string) => adminApi.deleteRoute(id),
    onSuccess: () => { setSelectedId(null); setErr(""); void qc.invalidateQueries({ queryKey: ["routes"] }); void qc.invalidateQueries({ queryKey: ["admin"] }); },
    onError: (e) => setErr(e instanceof Error ? e.message : "Could not delete route."),
  });

  const selected = routes.find((r) => r.id === (selectedId ?? routes[0]?.id)) ?? null;

  return (
    <div className="grid gap-6">
      <Title sub="Create bus corridors and manage ordered route stops.">Routes</Title>
      <SampleDataNote />
      <form className="flex max-w-md gap-2" onSubmit={(e: FormEvent) => { e.preventDefault(); createRoute.mutate(); }}>
        <Input placeholder="New route name (e.g. Pollachi to College)" value={name} onChange={(e) => setName(e.target.value)} required />
        <Button type="submit" variant="blue" disabled={createRoute.isPending}><Plus /> Create</Button>
      </form>
      {err && <p role="alert" className="text-sm text-destructive">{err}</p>}

      <div className="grid gap-5 lg:grid-cols-[1fr_1.3fr]">
        <div className="grid gap-3 content-start">
          {routes.length === 0 && <Card><CardContent className="pt-5 text-sm text-muted-foreground">No routes yet. Create a route to begin adding stops.</CardContent></Card>}
          {routes.map((r) => (
            <Card key={r.id} className={selected?.id === r.id ? "border-blue ring-1 ring-blue" : ""}>
              <CardContent className="flex items-center justify-between pt-5">
                <div><p className="font-display font-semibold">{r.name}</p><p className="text-xs text-muted-foreground">{r.stops.length} stops · {r.busCount ?? 0} buses</p></div>
                <Button size="sm" variant="outline" onClick={() => setSelectedId(r.id)}>Manage</Button>
              </CardContent>
            </Card>
          ))}
        </div>

        {selected && (
          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div><CardTitle>{selected.name}</CardTitle><CardDescription>Ordered stops ({selected.stops.length})</CardDescription></div>
              <Button variant="destructive" size="sm" disabled={deleteRoute.isPending} onClick={() => deleteRoute.mutate(selected.id)}><Trash2 /> Delete route</Button>
            </CardHeader>
            <CardContent className="grid gap-4">
              <Suspense fallback={<div className="h-56 animate-pulse rounded bg-muted" />}>
                <FleetMap className="h-56 w-full rounded-md" routes={[selected]} selectedRouteId={selected.id} buses={[]} />
              </Suspense>
              <ol className="grid gap-2">
                {selected.stops.map((st, idx) => (
                  <li key={st.id} className="flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm">
                    <span><b>{st.sequence}.</b> {st.name} <span className="text-xs text-muted-foreground">({st.latitude.toFixed(4)}, {st.longitude.toFixed(4)})</span></span>
                    <div className="flex gap-1">
                      <Button size="icon" variant="ghost" aria-label={`Move ${st.name} up`} disabled={idx === 0 || reorderStop.isPending} onClick={() => reorderStop.mutate({ id: st.id, sequence: st.sequence - 1 })}><ArrowUp /></Button>
                      <Button size="icon" variant="ghost" aria-label={`Move ${st.name} down`} disabled={idx === selected.stops.length - 1 || reorderStop.isPending} onClick={() => reorderStop.mutate({ id: st.id, sequence: st.sequence + 1 })}><ArrowDown /></Button>
                      <Button size="icon" variant="ghost" aria-label={`Delete ${st.name}`} disabled={deleteStop.isPending} onClick={() => deleteStop.mutate(st.id)}><Trash2 className="text-destructive" /></Button>
                    </div>
                  </li>
                ))}
              </ol>
              <form className="grid gap-2 sm:grid-cols-[1.4fr_1fr_1fr_auto]" onSubmit={(e: FormEvent) => { e.preventDefault(); addStop.mutate(selected.id); }}>
                <Input placeholder="Stop name" value={stopForm.name} onChange={(e) => setStopForm({ ...stopForm, name: e.target.value })} required />
                <Input type="number" step="any" min={-90} max={90} placeholder="Latitude" value={stopForm.latitude} onChange={(e) => setStopForm({ ...stopForm, latitude: e.target.value })} required />
                <Input type="number" step="any" min={-180} max={180} placeholder="Longitude" value={stopForm.longitude} onChange={(e) => setStopForm({ ...stopForm, longitude: e.target.value })} required />
                <Button type="submit" variant="blue" disabled={addStop.isPending}>{addStop.isPending ? "Adding…" : "Add stop"}</Button>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

export function AdminTripsPage() {
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "trips", status],
    queryFn: () => adminApi.listTrips({ status: status || undefined, limit: 30 }),
  });
  const visibleTrips = (data?.items ?? []).filter((trip) =>
    `${trip.bus.number} ${trip.driver.name} ${trip.route.name} ${trip.direction}`.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Title sub="Active and historical bus trips across the fleet.">Trips</Title>
        <select aria-label="Filter trips by status" className="h-10 rounded-md border bg-surface px-3 text-sm" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          <option value="ON_ROUTE">On route</option>
          <option value="APPROACHING_STOP">Approaching stop</option>
          <option value="DELAYED">Delayed</option>
          <option value="LOCATION_UNAVAILABLE">Location unavailable</option>
          <option value="COMPLETED">Completed</option>
        </select>
      </div>
      <SampleDataNote />
      {error && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error instanceof Error ? error.message : "Could not load trips."}</p>}
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <label className="relative block"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><Input className="pl-9" placeholder="Search bus, driver, route" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        <p className="self-center text-sm text-muted-foreground">{visibleTrips.length} shown · {data?.total ?? 0} total</p>
      </div>
      <div className="grid gap-3">
        {isLoading && <div className="h-24 animate-pulse rounded-lg bg-muted" />}
        {visibleTrips.map((t) => (
          <Card key={t.id}><CardContent className="flex flex-wrap items-center justify-between gap-3 pt-5">
            <div>
              <p className="font-display font-semibold">{t.bus.number} · {t.route.name}</p>
              <p className="text-xs text-muted-foreground">Driver: {t.driver.name} · Started: {new Date(t.startedAt).toLocaleString()}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm text-muted-foreground">Boarded: <b>{t.boardedCount}</b></span>
              <StatusBadge kind="trip" status={t.status} />
            </div>
          </CardContent></Card>
        ))}
        {!isLoading && visibleTrips.length === 0 && <Card><CardContent className="pt-5 text-sm text-muted-foreground">No trips match the selected filters.</CardContent></Card>}
      </div>
    </div>
  );
}

const PIE_COLORS = ["#2563EB", "#10B981", "#F59E0B", "#DC2626", "#64748B"];

export function AdminReportsPage() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const invalidDateRange = Boolean(from && to && from > to);
  const { data: overview } = useQuery({
    queryKey: ["admin", "reports", "overview", from, to],
    queryFn: () => adminApi.getOverviewReport(from || undefined, to || undefined),
    enabled: !invalidDateRange,
  });
  const { data: students } = useQuery({
    queryKey: ["admin", "reports", "students"],
    queryFn: adminApi.getStudentsReport,
  });

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Title sub="Operational performance, bus utilization, and student coverage analytics.">Reports</Title>
        <div className="flex gap-2">
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
        </div>
      </div>
      <SampleDataNote />
      {invalidDateRange && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">The start date must be on or before the end date.</p>}

      {overview && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <Card><CardHeader className="pb-1"><CardDescription>Total trips</CardDescription></CardHeader><CardContent><p className="font-display text-2xl font-bold">{overview.summary.totalTrips}</p></CardContent></Card>
          <Card><CardHeader className="pb-1"><CardDescription>Completion rate</CardDescription></CardHeader><CardContent><p className="font-display text-2xl font-bold">{overview.summary.completionRatePct}%</p></CardContent></Card>
          <Card><CardHeader className="pb-1"><CardDescription>Avg trip duration</CardDescription></CardHeader><CardContent><p className="font-display text-2xl font-bold">{overview.summary.avgTripDurationMin} min</p></CardContent></Card>
          <Card><CardHeader className="pb-1"><CardDescription>Pickup requests</CardDescription></CardHeader><CardContent><p className="font-display text-2xl font-bold">{overview.summary.totalPickupRequests}</p></CardContent></Card>
          <Card><CardHeader className="pb-1"><CardDescription>Accepted / completed requests</CardDescription></CardHeader><CardContent><p className="font-display text-2xl font-bold">{overview.summary.acceptedPickupRequests}</p></CardContent></Card>
          {students && <Card><CardHeader className="pb-1"><CardDescription>Assigned students</CardDescription></CardHeader><CardContent><p className="font-display text-2xl font-bold">{students.assigned} / {students.total}</p></CardContent></Card>}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Trips by day</CardTitle></CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overview?.tripsByDay ?? []}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="total" name="Trips" fill="#2563EB" radius={[6, 6, 0, 0]} />
                <Bar dataKey="completed" name="Completed" fill="#10B981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Bus capacity utilization (%)</CardTitle></CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overview?.busUtilization ?? []}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="busNumber" />
                <YAxis unit="%" />
                <Tooltip />
                <Bar dataKey="utilizationPct" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Pickup requests by status</CardTitle></CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overview?.requestsByStatus ?? []}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="status" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" name="Requests" fill="#F59E0B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Students by department</CardTitle></CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={students?.byDepartment ?? []} dataKey="count" nameKey="department" outerRadius={90} label>
                  {(students?.byDepartment ?? []).map((_, idx) => <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
