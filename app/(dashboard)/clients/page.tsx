import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { ClientForm } from "./ClientForm";

export default async function ClientsPage() {
  const session = await requireSession();
  const clients = await prisma.client.findMany({
    where: { orgId: session.user.orgId },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-semibold">Clients</h1>
      <ClientForm />
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-zinc-200 dark:border-zinc-800">
            <th className="py-2">Name</th>
            <th className="py-2">Email</th>
            <th className="py-2">KRA PIN</th>
            <th className="py-2">Phone</th>
          </tr>
        </thead>
        <tbody>
          {clients.map((client) => (
            <tr key={client.id} className="border-b border-zinc-100 dark:border-zinc-900">
              <td className="py-2">{client.name}</td>
              <td className="py-2">{client.email}</td>
              <td className="py-2">{client.kraPin}</td>
              <td className="py-2">{client.phone}</td>
            </tr>
          ))}
          {clients.length === 0 ? (
            <tr>
              <td colSpan={4} className="py-4 text-zinc-500">
                No clients yet.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}
