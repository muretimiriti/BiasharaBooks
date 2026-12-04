import { z } from "zod";

export const clientSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(200),
  email: z.email().optional().or(z.literal("")),
  kraPin: z.string().trim().max(20).optional().or(z.literal("")),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  address: z.string().trim().max(500).optional().or(z.literal("")),
});

export const invoiceLineSchema = z.object({
  description: z.string().trim().min(1, "Description is required").max(300),
  quantity: z.coerce.number().positive(),
  unitPrice: z.coerce.number().nonnegative(),
  taxRate: z.coerce.number().min(0).max(1).default(0),
});

export const invoiceSchema = z.object({
  clientId: z.string().min(1, "Client is required"),
  issueDate: z.string().min(1),
  dueDate: z.string().min(1),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
  lines: z.array(invoiceLineSchema).min(1, "At least one line item is required"),
});
