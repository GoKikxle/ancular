"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { WORKSPACE_COOKIE } from "@/lib/workspace";

/** Switch the account the user is working in, then show its events. */
export async function switchWorkspace(id: string, next = "/dashboard") {
  const jar = await cookies();
  jar.set(WORKSPACE_COOKIE, id, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: false });
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
}
