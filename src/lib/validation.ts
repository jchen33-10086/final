import { z } from "zod";

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD");

export const taskCreateSchema = z.object({
  title: z.string().trim().min(1, "task title is required").max(120, "task title too long (max 120)"),
  targetDate: isoDateSchema,
  done: z.boolean().optional().default(false),
});

export const assignmentCreateSchema = z.object({
  courseId: z.string().min(1, "course is required"),
  title: z.string().trim().min(1, "assignment title is required").max(120, "assignment title too long (max 120)"),
  dueDate: isoDateSchema,
  tasks: z.array(taskCreateSchema).max(50, "too many tasks (max 50)").optional().default([]),
});

export const assignmentUpdateSchema = z
  .object({
    title: z.string().trim().min(1, "assignment title is required").max(120, "assignment title too long (max 120)").optional(),
    dueDate: isoDateSchema.optional(),
  })
  .refine((data) => data.title !== undefined || data.dueDate !== undefined, {
    message: "provide a title and/or dueDate to update",
  });

export const taskUpdateSchema = z.object({
  done: z.boolean({
    required_error: "done must be a boolean",
    invalid_type_error: "done must be a boolean",
  }),
});
