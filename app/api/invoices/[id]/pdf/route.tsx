import { renderToBuffer } from "@react-pdf/renderer";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { InvoicePdf } from "@/lib/pdf/invoice-pdf";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.orgId) {
    return new Response("Unauthorized", { status: 401 });
  }

  // Scoped to the signed-in org, not just the invoice id, so a guessed id
  // from another org's sequence can never be downloaded (no direct object
  // access across orgs).
  const invoice = await prisma.invoice.findFirst({
    where: { id, orgId: session.user.orgId },
    include: { client: true, lines: true },
  });

  if (!invoice) {
    return new Response("Not found", { status: 404 });
  }

  const buffer = await renderToBuffer(<InvoicePdf invoice={invoice} />);

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="invoice-${invoice.invoiceNumber}.pdf"`,
    },
  });
}
