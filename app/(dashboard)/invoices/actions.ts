"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { invoiceSchema } from "@/lib/validation";

export async function createInvoiceAction(formData: FormData) {
  const session = await auth();
  if (!session?.user?.orgId) {
    throw new Error("Not authenticated");
  }

  const rawLines = JSON.parse(String(formData.get("lines") ?? "[]"));

  const parsed = invoiceSchema.safeParse({
    clientId: formData.get("clientId"),
    issueDate: formData.get("issueDate"),
    dueDate: formData.get("dueDate"),
    notes: formData.get("notes"),
    lines: rawLines,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const { clientId, issueDate, dueDate, notes, lines } = parsed.data;

  const client = await prisma.client.findFirst({
    where: { id: clientId, orgId: session.user.orgId },
  });
  if (!client) {
    return { error: "Client not found" };
  }

  // Line totals and the invoice number are computed server-side, never
  // trusted from the client, so the amount on the PDF always matches the
  // database and can't be tampered with via the form.
  const linesWithTotals = lines.map((line) => ({
    description: line.description,
    quantity: line.quantity,
    unitPrice: line.unitPrice,
    taxRate: line.taxRate,
    lineTotal: Math.round(line.quantity * line.unitPrice * (1 + line.taxRate) * 100) / 100,
  }));

  const invoice = await prisma.$transaction(async (tx) => {
    const last = await tx.invoice.findFirst({
      where: { orgId: session.user.orgId },
      orderBy: { invoiceNumber: "desc" },
      select: { invoiceNumber: true },
    });
    const invoiceNumber = (last?.invoiceNumber ?? 0) + 1;

    return tx.invoice.create({
      data: {
        orgId: session.user.orgId,
        clientId,
        invoiceNumber,
        issueDate: new Date(issueDate),
        dueDate: new Date(dueDate),
        notes: notes || null,
        lines: { create: linesWithTotals },
      },
    });
  });

  revalidatePath("/invoices");
  redirect(`/invoices/${invoice.id}`);
}

export async function markInvoicePaidAction(invoiceId: string) {
  const session = await auth();
  if (!session?.user?.orgId) {
    throw new Error("Not authenticated");
  }

  await prisma.invoice.updateMany({
    where: { id: invoiceId, orgId: session.user.orgId },
    data: { status: "paid" },
  });

  revalidatePath(`/invoices/${invoiceId}`);
  revalidatePath("/invoices");
}
