import { Link, useLocation } from "@tanstack/react-router";
import { Sparkles, Home, MessageSquare, BookOpen, Swords, Users } from "lucide-react";
import schollyLogo from "@/assets/scholly-logo.png";
import { useMyProfile } from "@/lib/profile";
import { UserAvatar } from "@/components/UserAvatar";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TutorPaywall, useTutorAccess } from "@/components/TutorPaywall";

const NAV = [
  { to: "/", label: "Home", icon: Home },
  { to: "/tutor", label: "Tutor", icon: MessageSquare },
  { to: "/community", label: "Community", icon: Users },
  { to: "/subjects", label: "Subjects", icon: BookOpen },
  { to: "/versus", label: "Versus", icon: Swords },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const { profile } = useMyProfile();
  const access = useTutorAccess();
  const isAdmin = pathname.startsWith("/admin");
  // The Tutor page enforces its own limit: 7 free messages, then the paywall.
  const isTutor = pathname.startsWith("/tutor");
  const locked = !isAdmin && !isTutor && (!access.ready || !access.hasAccess);


  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 glass">
        <div className="container mx-auto flex items-center justify-between px-4 py-3 gap-2">
          <Link to="/" className="flex items-center gap-2.5 group">
            <img src={schollyLogo} alt="Scholly AI logo" className="h-10 w-10 rounded-xl object-contain bg-white" />
            <div className="leading-tight">
              <div className="font-display text-lg font-bold">
                Scholly<span className="text-gradient-gold">AI</span>
              </div>
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground">WAEC companion</div>
            </div>
          </Link>
          <nav className="hidden md:flex items-center gap-1">
            {NAV.map(({ to, label, icon: Icon }) => {
              const active = pathname === to || (to !== "/" && pathname.startsWith(to));
              return (
                <Link
                  key={to}
                  to={to}
                  className={`flex items-center gap-1.5 lg:gap-2 px-2.5 lg:px-3 py-2 rounded-lg text-sm transition-colors whitespace-nowrap ${
                    active ? "bg-primary/15 text-foreground" : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                  }`}
                >
                  <Icon className="h-4 w-4" /> {label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 shrink-0">
          <ThemeToggle />
          <Link
            to="/profile"
            className="flex items-center gap-2 rounded-full p-1 lg:pr-3 hover:bg-secondary"
            aria-label="Open your profile"
          >
            <UserAvatar avatarId={profile?.avatar_id ?? 1} name={profile?.display_name} size={32} />
            <span className="hidden lg:inline text-xs font-semibold max-w-[100px] truncate">
              {profile?.display_name ?? "Scholar"}
            </span>
          </Link>
          </div>

        </div>
      </header>

      <main className="flex-1">
        {!isAdmin && access.ready && access.onTrial && access.trialUntil && (
          <div className="bg-primary/15 text-foreground text-center text-xs font-semibold py-2 px-4">
            Free trial: {Math.max(1, Math.ceil((access.trialUntil - Date.now()) / 86400000))} days left of your 1-month (30-day) trial
          </div>
        )}
        {!locked ? (
          children
        ) : !access.ready ? (
          <div className="py-24 text-center text-sm text-muted-foreground">Loading…</div>
        ) : (
          <TutorPaywall
            title="Subscribe to Scholly AI"
            reason="An active subscription is needed to use Scholly AI — subjects, mock exams, versus, community and the AI Tutor."
            onUnlock={(until) => access.grant(until - Date.now())}
          />
        )}
      </main>

      <nav className="md:hidden sticky bottom-0 z-40 glass border-t">
        <div className="grid grid-cols-5">
          {NAV.map(({ to, label, icon: Icon }) => {
            const active = pathname === to || (to !== "/" && pathname.startsWith(to));
            return (
              <Link
                key={to}
                to={to}
                className={`flex flex-col items-center gap-1 py-2.5 text-xs ${
                  active ? "text-foreground" : "text-muted-foreground"
                }`}
              >
                <Icon className="h-5 w-5" />
                {label}
              </Link>
            );
          })}
        </div>
      </nav>

      <footer className="hidden md:block py-6 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} Scholly.AI · Built for West African scholars
      </footer>

      {/* Suppress unused import warning */}
      <span className="hidden"><Sparkles /></span>
    </div>
  );
}
