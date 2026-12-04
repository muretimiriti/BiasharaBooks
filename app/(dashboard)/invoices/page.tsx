import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";

export default async function InvoicesPage() {
  const session = await requireSession();
  const invoices = await prisma.invoice.findMany({
    where: { orgId: session.user.orgId },
    include: { client: true, lines: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Invoices</h1>
        <Link
          href="/invoices/new"
          className="rounded bg-black px-4 py-2 text-sm text-white dark:bg-white dark:text-black"
        >
          New invoice
        </Link>
      </div>
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-zinc-200 dark:border-zinc-800">
            <th className="py-2">#</th>
            <th className="py-2">Client</th>
            <th className="py-2">Due</th>
            <th className="py-2">Status</th>
            <th className="py-2">Total</th>
          </tr>
        </thead>
        <tbody>
          {invoices.map((invoice) => {
            const total = invoice.lines.reduce((sum, line) => sum + Number(line.lineTotal), 0);
            return (
              <tr key={invoice.id} className="border-b border-zinc-100 dark:border-zinc-900">
                <td className="py-2">
                  <Link href={`/invoices/${invoice.id}`} className="underline">
                    {invoice.invoiceNumber}
                  </Link>
                </td>
                <td className="py-2">{invoice.client.name}</td>
                <td className="py-2">{invoice.dueDate.toLocaleDateString()}</td>
                <td className="py-2 capitalize">{invoice.status}</td>
                <td className="py-2">
                  {invoice.currency} {total.toFixed(2)}
                </td>
              </tr>
            );
          })}
          {invoices.length === 0 ? (
            <tr>
              <td colSpan={5} className="py-4 text-zinc-500">
                No invoices yet.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}
