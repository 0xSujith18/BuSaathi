import { Link, Navigate, Route, Routes } from "react-router-dom";
import LandingPage from "@/pages/LandingPage";
import DesignSystemPage from "@/pages/DesignSystemPage";
import { ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage } from "@/pages/AuthPages";
import DashboardLayout from "@/layouts/DashboardLayout";
import ProtectedRoute from "./ProtectedRoute";
import {
  AdminOverview, ComingSoon, ProfilePage, StudentOverview, adminNav, driverNav, parentNav, studentNav,
} from "@/pages/DashboardPages";
import { AdminTracking, DriverHome, StudentTrack } from "@/pages/TrackingPages";
import { StudentMissedBusPage, StudentNotificationsPage, StudentRoutePage } from "@/pages/StudentFeaturePages";
import { StudentRideHistoryPage, StudentSchedulePage } from "@/pages/StudentToolsPages";
import {
  DriverBusPage, DriverHistoryPage, DriverRequestsPage, DriverRoutePage, DriverTripPage, DriverVoicePage,
} from "@/pages/DriverFeaturePages";
import {
  AdminBusesPage, AdminDriversPage, AdminReportsPage, AdminRoutesPage, AdminStudentsPage, AdminTripsPage,
} from "@/pages/AdminFeaturePages";
import { ParentAbsencePage, ParentChildPage, ParentNotificationsPage, ParentOverview, ParentTrackPage } from "@/pages/ParentPages";
import { useAuth } from "@/context/AuthContext";
import { roleHome, type Role } from "@/types";
import type { NavItem } from "@/layouts/DashboardLayout";

const dashboard = (base: string, role: Role, label: string, nav: NavItem[], Overview: React.ComponentType, pages: Record<string, React.ComponentType> = {}) => (
  <Route path={base} element={<ProtectedRoute role={role} />}>
    <Route element={<DashboardLayout items={nav} roleLabel={label} />}>
      <Route index element={<Overview />} />
      <Route path="profile" element={<ProfilePage />} />
      {nav.filter((n) => !n.end && !n.to.endsWith("/profile")).map((n) => {
        const slug = n.to.split("/").pop()!;
        const Page = pages[slug];
        if (Page) return <Route key={slug} path={slug} element={<Page />} />;
        return <Route key={slug} path={slug} element={<ComingSoon title={n.label} phase="a later phase" />} />;
      })}
    </Route>
  </Route>
);

function Redirector() {
  const { user } = useAuth();
  return <Navigate to={user ? roleHome(user.role) : "/login"} replace />;
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/app" element={<Redirector />} />
      {dashboard("/student", "STUDENT", "Student", studentNav, StudentOverview, {
        track: StudentTrack,
        route: StudentRoutePage,
        "missed-bus": StudentMissedBusPage,
        notifications: StudentNotificationsPage,
        schedule: StudentSchedulePage,
        history: StudentRideHistoryPage,
      })}
      {dashboard("/driver", "DRIVER", "Driver", driverNav, DriverHome, {
        bus: DriverBusPage,
        route: DriverRoutePage,
        trip: DriverTripPage,
        voice: DriverVoicePage,
        requests: DriverRequestsPage,
        history: DriverHistoryPage,
      })}
      {dashboard("/admin", "ADMIN", "Administrator", adminNav, AdminOverview, {
        tracking: AdminTracking,
        students: AdminStudentsPage,
        drivers: AdminDriversPage,
        buses: AdminBusesPage,
        routes: AdminRoutesPage,
        trips: AdminTripsPage,
        reports: AdminReportsPage,
      })}
      {dashboard("/parent", "PARENT", "Parent", parentNav, ParentOverview, {
        track: ParentTrackPage,
        absences: ParentAbsencePage,
        notifications: ParentNotificationsPage,
        child: ParentChildPage,
      })}
      {import.meta.env.DEV && <Route path="/design-system" element={<DesignSystemPage />} />}
      <Route path="*" element={<main className="grid min-h-dvh place-content-center text-center"><h1 className="text-2xl font-bold">Page not found</h1><Link className="mt-2 font-semibold text-blue" to="/">Back to home</Link></main>} />
    </Routes>
  );
}
