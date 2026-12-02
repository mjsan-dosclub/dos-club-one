/** The stable key of a domain, from its name (OSF v2-data.js domainKey). A key never changes after it is created. */
export const domainKey = (label: string) =>
  String(label).toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
