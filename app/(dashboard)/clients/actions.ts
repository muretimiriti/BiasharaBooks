"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { clientSchema } from "@/lib/validation";

export async function createClientAction(formData: FormData) {
  const session = await auth();
  if (!session?.user?.orgId) {
    throw new Error("Not authenticated");
  }

  const parsed = clientSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    kraPin: formData.get("kraPin"),
    phone: formData.get("phone"),
    address: formData.get("address"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const { name, email, kraPin, phone, address } = parsed.data;

  await prisma.client.create({
    data: {
      orgId: session.user.orgId,
      name,
      email: email || null,
      kraPin: kraPin || null,
      phone: phone || null,
      address: address || null,
    },
  });

  revalidatePath("/clients");
  return {};
}
