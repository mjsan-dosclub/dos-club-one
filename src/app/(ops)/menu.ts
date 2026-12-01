// One registry for the Super Admin navigation (SCOPE N03/N07: top bar of modules, the sidebar shows only the active module's menu).
// Only built items are listed, so there are no dead links. Events (M4), Skills (M5) and Hackathons (M6) are added here when they exist.
export type MenuItem = { label: string; href: string };
export type MenuGroup = { title: string; items: MenuItem[] };
export type Module = { id: string; label: string; home: string; groups: MenuGroup[] };

export const MODULES: Module[] = [
  {
    id: "platform",
    label: "Platform",
    home: "/chapters",
    groups: [{ title: "Chapters", items: [{ label: "Chapters", href: "/chapters" }] }],
  },
];
