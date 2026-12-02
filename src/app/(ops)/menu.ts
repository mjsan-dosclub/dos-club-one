// One registry for the Super Admin navigation (SCOPE N03/N07: top bar of modules, the sidebar shows only the active module's menu).
// Only built items are listed, so there are no dead links. Skills (M5) and Hackathons (M6) are added here when they exist.
export type MenuItem = { label: string; href: string };
export type MenuGroup = { title: string; items: MenuItem[] };
export type Module = { id: string; label: string; home: string; prefixes: string[]; groups: MenuGroup[] };

export const MODULES: Module[] = [
  {
    id: "platform",
    label: "Platform",
    home: "/chapters",
    prefixes: ["/chapters", "/platform", "/site-settings"],
    groups: [
      { title: "Chapters", items: [{ label: "Chapters", href: "/chapters" }] },
      { title: "Certificates", items: [{ label: "Issue certificates", href: "/platform/certificates" }] },
      { title: "Website", items: [{ label: "Site settings", href: "/site-settings" }, { label: "Domains", href: "/site-settings/domains" }] },
    ],
  },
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
];

/** The module a path belongs to (the first when none match). */
export const moduleFor = (path: string): Module => MODULES.find((m) => m.prefixes.some((p) => path === p || path.startsWith(`${p}/`))) ?? MODULES[0]!;
