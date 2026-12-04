import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import type { Client, Invoice, InvoiceLine } from "@/lib/generated/prisma/client";

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 11, fontFamily: "Helvetica" },
  title: { fontSize: 18, marginBottom: 4 },
  muted: { color: "#555", marginBottom: 2 },
  row: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#ddd", paddingVertical: 6 },
  header: { flexDirection: "row", borderBottomWidth: 2, borderBottomColor: "#000", paddingBottom: 6, fontWeight: 700 },
  cellDesc: { flex: 3 },
  cell: { flex: 1, textAlign: "right" },
  total: { marginTop: 16, textAlign: "right", fontSize: 13, fontWeight: 700 },
});

export type InvoicePdfData = Invoice & { client: Client; lines: InvoiceLine[] };

export function InvoicePdf({ invoice }: { invoice: InvoicePdfData }) {
  const total = invoice.lines.reduce((sum, line) => sum + Number(line.lineTotal), 0);

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>Invoice #{invoice.invoiceNumber}</Text>
        <Text style={styles.muted}>Issued: {invoice.issueDate.toLocaleDateString()}</Text>
        <Text style={styles.muted}>Due: {invoice.dueDate.toLocaleDateString()}</Text>
        <Text style={{ marginTop: 12, marginBottom: 12 }}>{invoice.client.name}</Text>

        <View style={styles.header}>
          <Text style={styles.cellDesc}>Description</Text>
          <Text style={styles.cell}>Qty</Text>
          <Text style={styles.cell}>Unit price</Text>
          <Text style={styles.cell}>VAT</Text>
          <Text style={styles.cell}>Total</Text>
        </View>
        {invoice.lines.map((line) => (
          <View key={line.id} style={styles.row}>
            <Text style={styles.cellDesc}>{line.description}</Text>
            <Text style={styles.cell}>{Number(line.quantity)}</Text>
            <Text style={styles.cell}>{Number(line.unitPrice).toFixed(2)}</Text>
            <Text style={styles.cell}>{(Number(line.taxRate) * 100).toFixed(0)}%</Text>
            <Text style={styles.cell}>{Number(line.lineTotal).toFixed(2)}</Text>
          </View>
        ))}

        <Text style={styles.total}>
          Total: {invoice.currency} {total.toFixed(2)}
        </Text>

        {invoice.notes ? <Text style={{ marginTop: 16 }}>{invoice.notes}</Text> : null}
      </Page>
    </Document>
  );
}
