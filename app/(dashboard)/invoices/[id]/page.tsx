import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { markInvoicePaidAction } from "../actions";

export default async function InvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await requireSession();

  const invoice = await prisma.invoice.findFirst({
    where: { id, orgId: session.user.orgId },
    include: { client: true, lines: true },
  });

  if (!invoice) {
    notFound();
  }

  const total = invoice.lines.reduce((sum, line) => sum + Number(line.lineTotal), 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Invoice #{invoice.invoiceNumber}</h1>
        <div className="flex gap-3">
          <a
            href={`/api/invoices/${invoice.id}/pdf`}
            className="rounded border border-zinc-300 px-4 py-2 text-sm dark:border-zinc-700"
          >
            Download PDF
          </a>
          {invoice.status !== "paid" ? (
            <form action={markInvoicePaidAction.bind(null, invoice.id)}>
              <button type="submit" className="rounded bg-black px-4 py-2 text-sm text-white dark:bg-white dark:text-black">
                Mark as paid
              </button>
            </form>
          ) : null}
        </div>
      </div>

      <div className="text-sm text-zinc-600 dark:text-zinc-400">
        <p>{invoice.client.name}</p>
        <p>Status: <span className="capitalize">{invoice.status}</span></p>
        <p>Due: {invoice.dueDate.toLocaleDateString()}</p>
      </div>

      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-zinc-200 dark:border-zinc-800">
            <th className="py-2">Description</th>
            <th className="py-2">Qty</th>
            <th className="py-2">Unit price</th>
            <th className="py-2">VAT</th>
            <th className="py-2">Total</th>
          </tr>
        </thead>
        <tbody>
          {invoice.lines.map((line) => (
            <tr key={line.id} className="border-b border-zinc-100 dark:border-zinc-900">
              <td className="py-2">{line.description}</td>
              <td className="py-2">{Number(line.quantity)}</td>
              <td className="py-2">{Number(line.unitPrice).toFixed(2)}</td>
              <td className="py-2">{(Number(line.taxRate) * 100).toFixed(0)}%</td>
              <td className="py-2">{Number(line.lineTotal).toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="text-right text-lg font-semibold">
        Total: {invoice.currency} {total.toFixed(2)}
      </p>

      {invoice.notes ? <p className="text-sm text-zinc-600 dark:text-zinc-400">{invoice.notes}</p> : null}
    </div>
  );
}
