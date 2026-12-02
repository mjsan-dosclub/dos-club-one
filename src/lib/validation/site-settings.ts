import { z } from "zod";

// Site settings (OSF SiteSettingsPage, DomainsAdminPage): same limits and wording as OSF.
export const clubStatsSchema = z
  .array(
    z.object({
      label: z.string().trim().min(1, "Every club number needs a label.").max(40, "A label can be 40 characters at most."),
      value: z.string().trim().min(1, "Every club number needs a value.").max(20, "A value can be 20 characters at most."),
    }),
    { message: "Club stats must be up to 8 label/value pairs." },
  )
  .max(8, "Club stats must be up to 8 label/value pairs.");

export const domainLabelSchema = z.string({ error: "Domain name is required" }).trim().min(1, "Domain name is required").max(40, "Domain name can be 40 characters at most.");
export const domainUpdateSchema = z.object({ label: domainLabelSchema, is_active: z.boolean() });
