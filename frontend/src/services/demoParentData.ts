import { DEMO_STUDENT, BUSES, estimateEtaToStop, getRoute, liveState } from "./demoFleet";

export type AbsenceReason = "Not riding today" | "Schedule change" | "Other";
export interface ParentAbsenceNotice {
  id: string;
  studentId: string;
  studentName: string;
  date: string;
  reason: AbsenceReason;
  status: "ACTIVE" | "CANCELLED";
  submittedAt: string;
}

const bus = BUSES.find((item) => item.id === DEMO_STUDENT.busId);
if (!bus) throw new Error("The demo parent's assigned bus is missing from the sample fleet.");
const route = getRoute(bus.routeId);
const student = {
  id: "demo-student",
  name: "Demo Student",
  registerNumber: "DEMO0001",
  department: "CSE",
  year: 3,
  phone: "9000000001",
  pickupStop: route.stops[DEMO_STUDENT.stopIndex]?.name ?? "Assigned stop",
};

const localDateKey = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

let notices: ParentAbsenceNotice[] = [];
let nextNoticeId = 1;

const validateDate = (date: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Choose a valid absence date.");
  const [year, month, day] = date.split("-").map(Number);
  const parsed = new Date(year, month - 1, day);
  if (parsed.getFullYear() !== year || parsed.getMonth() !== month - 1 || parsed.getDate() !== day) {
    throw new Error("Choose a valid absence date.");
  }
  if (date < localDateKey(new Date())) throw new Error("Absence notices can only be sent for today or a future date.");
};

export const demoParentData = {
  getOverview(now = Date.now()) {
    const state = liveState(bus, now);
    return {
      student,
      bus,
      route,
      state,
      etaToPickupMin: estimateEtaToStop(state, DEMO_STUDENT.stopIndex),
      activeNotices: notices.filter((notice) => notice.status === "ACTIVE").length,
      recentRideSummary: { ridesThisWeek: 4, absencesThisWeek: 1, attendancePct: 80 },
      emergencyContact: { name: "Demo Parent", relationship: "Parent / guardian", phone: "9000000003" },
    };
  },

  listAbsenceNotices(): ParentAbsenceNotice[] {
    return notices.map((notice) => ({ ...notice })).sort((a, b) => b.date.localeCompare(a.date) || b.submittedAt.localeCompare(a.submittedAt));
  },

  listDriverAbsenceNotices(date?: string): ParentAbsenceNotice[] {
    return this.listAbsenceNotices().filter((notice) => notice.status === "ACTIVE" && (!date || notice.date === date));
  },

  createAbsenceNotice(date: string, reason: AbsenceReason): ParentAbsenceNotice {
    validateDate(date);
    if (!["Not riding today", "Schedule change", "Other"].includes(reason)) throw new Error("Choose an absence reason.");
    if (notices.some((notice) => notice.date === date && notice.status === "ACTIVE")) {
      throw new Error("An active absence notice already exists for that date.");
    }

    const notice: ParentAbsenceNotice = {
      id: `demo-parent-absence-${nextNoticeId++}`,
      studentId: student.id,
      studentName: student.name,
      date,
      reason,
      status: "ACTIVE",
      submittedAt: new Date().toISOString(),
    };
    notices = [notice, ...notices];
    return { ...notice };
  },

  cancelAbsenceNotice(id: string): ParentAbsenceNotice {
    const notice = notices.find((item) => item.id === id);
    if (!notice) throw new Error("Absence notice was not found.");
    if (notice.status !== "ACTIVE") throw new Error("This absence notice has already been cancelled.");
    validateDate(notice.date);
    notices = notices.map((item) => item.id === id ? { ...item, status: "CANCELLED" } : item);
    return { ...notices.find((item) => item.id === id)! };
  },
};
