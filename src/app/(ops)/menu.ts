// One registry for the Super Admin navigation (SCOPE N03/N07: top bar of modules, the sidebar shows only the active module's menu).
// Only built items are listed, so there are no dead links. Hackathons (M6) is added here when it exists.
export type MenuItem = { label: string; href: string };
export type MenuGroup = { title: string; items: MenuItem[] };
export type Module = { id: string; label: string; home: string; prefixes: string[]; groups: MenuGroup[]; soon?: boolean };

export const MODULES: Module[] = [
  {
    id: "events",
    label: "Events",
    home: "/events",
    prefixes: ["/events", "/tips", "/speakers", "/pitches", "/push"],
    groups: [
      { title: "Events", items: [{ label: "Dashboard", href: "/events" }, { label: "Create event", href: "/events/new" }] },
      { title: "Content", items: [{ label: "Speakers", href: "/speakers" }, { label: "Speaker pitches", href: "/pitches" }, { label: "Tips", href: "/tips" }, { label: "Push notifications", href: "/push" }] },
      { title: "History", items: [{ label: "Past events", href: "/events/past" }, { label: "Archived", href: "/events/archived" }, { label: "Event trash", href: "/events/trash" }] },
    ],
  },
  {
    id: "skills",
    label: "Skills",
    home: "/ontology",
    prefixes: ["/ontology", "/announcements", "/internships", "/insights"],
    groups: [
      { title: "Framework", items: [{ label: "Skills ontology", href: "/ontology" }, { label: "Announcements", href: "/announcements" }] },
      { title: "Programs", items: [{ label: "Internships", href: "/internships" }, { label: "Insights", href: "/insights" }] },
    ],
  },
  {
    id: "hackathons",
    label: "Hackathons",
    home: "/hackathons",
    prefixes: ["/hackathons"],
    groups: [{ title: "HackOS", items: [{ label: "Overview", href: "/hackathons" }, { label: "Hackathons", href: "/hackathons/events" }, { label: "Member library", href: "/hackathons/library" }, { label: "Interests", href: "/hackathons/interests" }, { label: "Reports", href: "/hackathons/reports" }] }],
  },
  {
    id: "platform",
    label: "Platform",
    home: "/chapters",
    prefixes: ["/chapters", "/platform", "/site-settings", "/masters"],
    groups: [
      { title: "Chapters", items: [{ label: "Chapters", href: "/chapters" }] },
      { title: "Certificates", items: [{ label: "Issue certificates", href: "/platform/certificates" }] },
      { title: "Email", items: [{ label: "Blocked addresses", href: "/platform/email-suppressions" }] },
      { title: "Masters", items: [{ label: "Masters", href: "/masters" }] },
      { title: "Website", items: [{ label: "Site settings", href: "/site-settings" }, { label: "Domains", href: "/site-settings/domains" }] },
    ],
  },
];

/** The module a path belongs to (the first when none match). */
export const moduleFor = (path: string): Module => MODULES.find((m) => m.prefixes.some((p) => path === p || path.startsWith(`${p}/`))) ?? MODULES[0]!;

/** Every built menu entry (not the "soon" modules), for favourites and search. */
export const menuEntries = (): MenuItem[] => MODULES.filter((m) => !m.soon).flatMap((m) => m.groups.flatMap((g) => g.items));
