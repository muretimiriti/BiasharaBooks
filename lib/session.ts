import "server-only";
import { redirect } from "next/navigation";
import { auth } from "@/auth";

/**
 * Pages render concurrently with their layout in the App Router, so a page
 * cannot assume its layout's `redirect()` has already run by the time the
 * page's own Server Component body executes. Every data-fetching page calls
 * this itself rather than asserting the layout already checked.
 */
export async function requireSession() {
  const session = await auth();
  if (!session?.user?.orgId) {
    redirect("/login");
  }
  return session;
}
