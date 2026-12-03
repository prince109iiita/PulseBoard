import { z } from "zod";

export const ALLOWED_INTERVALS = [30, 60, 300, 600] as const;

export const createMonitorSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  url: z
    .string()
    .trim()
    .url("Enter a valid URL")
    .refine((url) => /^https?:\/\//i.test(url), "URL must start with http:// or https://"),
  intervalSeconds: z
    .number()
    .int()
    .refine((value) => (ALLOWED_INTERVALS as readonly number[]).includes(value), {
      message: `Interval must be one of: ${ALLOWED_INTERVALS.join(", ")} seconds`,
    })
    .default(60),
  isPublic: z.boolean().default(false),
});

export const updateMonitorSchema = createMonitorSchema.partial().extend({
  isPaused: z.boolean().optional(),
});

export type CreateMonitorInput = z.infer<typeof createMonitorSchema>;
export type UpdateMonitorInput = z.infer<typeof updateMonitorSchema>;
