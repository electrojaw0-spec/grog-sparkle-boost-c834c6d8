import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { InstallBanner, InstallButton } from "@/components/InstallButton";
import { buttonVariants } from "@/components/ui/button";
import { useMyProfile } from "@/lib/profile";
import { usePwaInstall } from "@/lib/pwaInstall";
import { SUBJECTS } from "@/lib/subjects";
import { cn } from "@/lib/utils";
import {
  ArrowRight,
  BookOpen,
  MessageSquare,
  Swords,
  Trophy,
  UserCircle2,
  Users,
  Wifi,
} from "lucide-react";



export const Route = createFileRoute("/")({
  component: HomePage,
  head: () => ({
    meta: [
      { title: "Scholly.AI — AI WAEC & WASSCE Study App" },
      { name: "description", content: "AI tutor, real WAEC past questions and timed mock exams. Free 1-month (30-day) trial, then D10/week or D50/month." },
      { property: "og:title", content: "Scholly.AI — AI WAEC & WASSCE Study App" },
      { property: "og:description", content: "Ask the AI tutor, practice past papers, take mock exams. Try free for 1 month (30 days)." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Scholly.AI — AI WAEC & WASSCE Study App" },
      { name: "twitter:description", content: "Ask the AI tutor, practice past papers, take mock exams. Try free for 1 month (30 days)." },
    ],
  }),
});

const DASHBOARD_FEATURES = [
  {
    label: "AI Tutor",
    to: "/tutor",
    icon: MessageSquare,
    iconClass: "bg-dashboard-learn/12 text-dashboard-learn",
  },
  {
    label: "Subjects",
    to: "/subjects",
    icon: BookOpen,
    iconClass: "bg-dashboard-subjects/12 text-dashboard-subjects",
  },
  {
    label: "Community",
    to: "/community",
    icon: Users,
    iconClass: "bg-dashboard-connect/12 text-dashboard-connect",
  },
  {
    label: "Versus Mode",
    to: "/versus",
    icon: Swords,
    iconClass: "bg-dashboard-battle/12 text-dashboard-battle",
  },
  {
    label: "Online Battle",
    to: "/versus-online",
    icon: Wifi,
    iconClass: "bg-dashboard-online/12 text-dashboard-online",
  },
  {
    label: "Tournament",
    to: "/versus-tournament",
    icon: Trophy,
    iconClass: "bg-dashboard-champion/15 text-dashboard-champion",
  },
  {
    label: "Profile",
    to: "/profile",
    icon: UserCircle2,
    iconClass: "bg-primary/12 text-primary",
  },
] as const;

function HomePage() {
  const { profile } = useMyProfile();
  const pwa = usePwaInstall();
  const firstName = profile?.display_name?.trim().split(/\s+/)[0];
  const greeting = firstName && !/^scholar\d*$/i.test(firstName) ? `Hi, ${firstName}` : "Welcome back";

  return (
    <AppShell>
      <InstallBanner />
      <div className="mx-auto w-full max-w-3xl px-4 pt-5 pb-10 sm:pt-8 sm:pb-14">
        <section aria-labelledby="dashboard-heading">
          <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 mb-5 sm:mb-6">
            <div className="min-w-0">
              <h1 id="dashboard-heading" className="truncate font-display text-2xl sm:text-3xl font-bold">
                {greeting}
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                What would you like to study today?
              </p>
            </div>
            {!pwa.showBanner && (
              <InstallButton className="shrink-0 px-3.5 py-2 text-xs sm:text-sm" />
            )}
          </header>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
            {DASHBOARD_FEATURES.map(({ label, to, icon: Icon, iconClass }) => (
              <Link
                key={to}
                to={to}
                className={cn(
                  buttonVariants({ variant: "dashboard" }),
                  "h-[116px] sm:h-[136px] rounded-2xl p-3 sm:p-5 gap-2.5 sm:gap-3 text-center [&_svg]:size-6 sm:[&_svg]:size-7"
                )}
              >
                <span className={cn("grid h-12 w-12 sm:h-14 sm:w-14 shrink-0 place-items-center rounded-2xl", iconClass)}>
                  <Icon aria-hidden="true" />
                </span>
                <span className="text-xs sm:text-sm font-semibold leading-tight text-foreground">
                  {label}
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section aria-labelledby="quick-subjects-heading" className="mt-7 sm:mt-10">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 mb-3.5">
            <h2 id="quick-subjects-heading" className="truncate font-display text-base sm:text-lg font-bold">
              Quick Subjects
            </h2>
            <Link to="/subjects" className="inline-flex shrink-0 items-center gap-1 text-xs sm:text-sm font-semibold text-primary hover:underline">
              All subjects <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
            {SUBJECTS.slice(0, 6).map((s) => (
              <Link
                key={s.id}
                to="/subjects/$subjectId"
                params={{ subjectId: s.id }}
                className={cn(
                  buttonVariants({ variant: "dashboard" }),
                  "h-auto min-h-[84px] sm:min-h-[96px] rounded-2xl px-2.5 py-3 sm:p-4 gap-1.5 text-center"
                )}
              >
                <span className="text-2xl sm:text-3xl leading-none" aria-hidden="true">{s.emoji}</span>
                <span className="w-full truncate text-xs sm:text-sm font-medium text-foreground">
                  {s.name}
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
