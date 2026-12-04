"use client";

import { useActionState, useState } from "react";
import { createInvoiceAction } from "../actions";

type Client = { id: string; name: string };
type Line = { description: string; quantity: string; unitPrice: string; taxRate: string };

const emptyLine: Line = { description: "", quantity: "1", unitPrice: "0", taxRate: "0.16" };

export function InvoiceForm({ clients }: { clients: Client[] }) {
  const [lines, setLines] = useState<Line[]>([{ ...emptyLine }]);
  const [state, formAction, pending] = useActionState(
    async (_prev: { error?: string } | undefined, formData: FormData) => {
      formData.set(
        "lines",
        JSON.stringify(
          lines.map((line) => ({
            description: line.description,
            quantity: Number(line.quantity),
            unitPrice: Number(line.unitPrice),
            taxRate: Number(line.taxRate),
          })),
        ),
      );
      return (await createInvoiceAction(formData)) ?? {};
    },
    undefined,
  );

  function updateLine(index: number, patch: Partial<Line>) {
    setLines((prev) => prev.map((line, i) => (i === index ? { ...line, ...patch } : line)));
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-3">
        <select name="clientId" required className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900">
          <option value="">Select client</option>
          {clients.map((client) => (
            <option key={client.id} value={client.id}>
              {client.name}
            </option>
          ))}
        </select>
        <input
          name="issueDate"
          type="date"
          required
          defaultValue={new Date().toISOString().slice(0, 10)}
          className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
        />
        <input
          name="dueDate"
          type="date"
          required
          className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
        />
      </div>

      <div className="flex flex-col gap-2">
        <h2 className="font-medium">Line items</h2>
        {lines.map((line, index) => (
          <div key={index} className="grid grid-cols-5 gap-2">
            <input
              placeholder="Description"
              value={line.description}
              onChange={(e) => updateLine(index, { description: e.target.value })}
              required
              className="col-span-2 rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
            />
            <input
              type="number"
              step="0.01"
              placeholder="Qty"
              value={line.quantity}
              onChange={(e) => updateLine(index, { quantity: e.target.value })}
              className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
            />
            <input
              type="number"
              step="0.01"
              placeholder="Unit price (KES)"
              value={line.unitPrice}
              onChange={(e) => updateLine(index, { unitPrice: e.target.value })}
              className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
            />
            <input
              type="number"
              step="0.01"
              placeholder="VAT rate (0.16)"
              value={line.taxRate}
              onChange={(e) => updateLine(index, { taxRate: e.target.value })}
              className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
            />
          </div>
        ))}
        <button
          type="button"
          onClick={() => setLines((prev) => [...prev, { ...emptyLine }])}
          className="w-fit text-sm underline"
        >
          + Add line
        </button>
      </div>

      <textarea
        name="notes"
        placeholder="Notes (e.g. M-Pesa paybill / till for payment)"
        className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
      />

      {state?.error ? (
        <p className="text-sm text-red-600" role="alert">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="w-fit rounded bg-black px-4 py-2 text-sm text-white disabled:opacity-50 dark:bg-white dark:text-black"
      >
        {pending ? "Saving..." : "Create invoice"}
      </button>
    </form>
  );
}
