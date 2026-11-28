import { NavLink, Outlet } from "react-router-dom";
import { LogOut, type LucideIcon } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { ThemeToggle } from "@/components/brand/ThemeToggle";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { useSocketSync } from "@/hooks/useSocketSync";
import { useAutoSpeakPreference, useVoiceAnnouncementsListener } from "@/hooks/useVoiceSynthesis";
import { cn } from "@/lib/utils";
import { DEMO_MODE } from "@/services/auth";

export interface NavItem { to: string; label: string; icon: LucideIcon; end?: boolean }

const greeting = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };

export default function DashboardLayout({ items, roleLabel }: { items: NavItem[]; roleLabel: string }) {
  const { user, logout } = useAuth();
  const [autoSpeak] = useAutoSpeakPreference();
  useSocketSync();
  useVoiceAnnouncementsListener(user?.role === "DRIVER" && autoSpeak);
  const link = ({ isActive }: { isActive: boolean }) =>
    cn("flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2 text-sm font-semibold transition-colors",
      isActive ? "bg-blue text-white" : "text-white/70 hover:bg-white/10 hover:text-white");

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[16rem_1fr]">
      <aside className="bg-navy text-white md:sticky md:top-0 md:flex md:h-dvh md:flex-col">
        <div className="flex items-center justify-between px-4 py-3 md:py-5"><Logo className="text-white" /><div className="md:hidden"><ThemeToggle /></div></div>
        <nav aria-label={`${roleLabel} navigation`} className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-1 md:flex-col md:overflow-visible md:pb-0">
          {items.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} className={link}><Icon className="size-4" />{label}</NavLink>)}
        </nav>
        <div className="hidden p-3 md:block"><Button variant="ghost" className="w-full justify-start text-white/70 hover:bg-white/10 hover:text-white" onClick={logout}><LogOut /> Log out</Button></div>
      </aside>
      <div className="min-w-0">
        <header className="hidden h-14 items-center justify-between border-b bg-surface px-6 md:flex">
          <p className="leading-tight"><span className="font-display font-semibold">{greeting()},</span> <span className="text-muted-foreground">{user?.name}</span></p>
          <div className="flex items-center gap-3"><span className="text-xs font-semibold text-muted-foreground">{roleLabel}</span><ThemeToggle /></div>
        </header>
        <main className="p-4 md:p-6"><Outlet /></main>
        {DEMO_MODE && (
          <p className="px-4 pb-4 text-xs text-muted-foreground md:px-6">
            Public demo · fictional sample data only · no real bookings, dispatch, or live GPS.
          </p>
        )}
        <div className="p-4 pt-0 md:hidden"><Button variant="outline" className="w-full" onClick={logout}><LogOut /> Log out</Button></div>
      </div>
    </div>
  );
}
