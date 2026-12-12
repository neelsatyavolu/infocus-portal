import type { ComponentType } from "react";
import {
  House,
  CalendarDays,
  CheckSquare,
  Clapperboard,
  Cloud,
  Edit3,
  FileText,
  Hourglass,
  Film,
  ListChecks,
  MapPinned,
  Megaphone,
  Newspaper,
  Radio,
  ScrollText,
  Settings,
  Shield,
  Trophy,
  Tv,
  UserCog,
  Users,
  UsersRound,
  Video
} from "lucide-react";
import { isInHub, isPackageRoute, type SidebarNavItem, type SidebarNavItemId } from "@/src/lib/sidebar-nav";

type NavIcon = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

export const NAV_ICONS: Record<SidebarNavItemId, NavIcon> = {
  dashboard: House,
  "my-package": Film,
  grades: CheckSquare,
  calendar: CalendarDays,
  groups: UsersRound,
  "package-progress": ListChecks,
  people: Users,
  meetings: Video,
  "extension-requests": Hourglass,
  "grade-editor": Edit3,
  show: Clapperboard,
  livestreams: Radio,
  announcements: Megaphone,
  ideas: Newspaper,
  coverage: MapPinned,
  managers: UserCog,
  "class-board": Tv,
  leaderboard: Trophy,
  drive: Cloud,
  teleprompter: ScrollText,
  applications: FileText,
  admin: Shield,
  settings: Settings
};

/** Whether a sidebar or phone tab item is the page you're on (hub items stay lit on every tab). */
export function isNavItemActive(item: SidebarNavItem, pathname: string, onMeetHost: boolean) {
  switch (item.id) {
    case "dashboard":
      return pathname.startsWith("/dashboard") || pathname.startsWith("/projects");
    case "my-package":
      // Everyone has their own Extension Requests link, so that page lights only that one.
      return isPackageRoute(pathname, { includeExtensionRequests: false });
    case "meetings":
      return pathname.startsWith("/meetings") || (onMeetHost && pathname === "/");
    case "show":
      return isInHub("show", pathname);
    case "people":
      return isInHub("people", pathname);
    case "calendar":
      return isInHub("calendar", pathname);
    case "announcements":
      return isInHub("announcements", pathname);
    default:
      return !item.external && pathname.startsWith(item.href);
  }
}
