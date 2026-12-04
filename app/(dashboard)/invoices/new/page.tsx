import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { InvoiceForm } from "./InvoiceForm";

export default async function NewInvoicePage() {
  const session = await auth();
  const clients = await prisma.client.findMany({
    where: { orgId: session!.user.orgId },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-semibold">New invoice</h1>
      {clients.length === 0 ? (
        <p className="text-zinc-500">Add a client first before creating an invoice.</p>
      ) : (
        <InvoiceForm clients={clients} />
      )}
    </div>
  );
}
