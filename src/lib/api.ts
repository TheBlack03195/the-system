import { NextResponse } from "next/server";
import { destroySession, getUserId } from "./session";
export async function withUser(fn: (uid: string) => Promise<unknown>) {
  const uid = await getUserId();
  if (!uid) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try { return NextResponse.json(await fn(uid)); }
  catch (e) {
    const code = (e as { code?: string })?.code;
    if (code === "P2025") {
      await destroySession();
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: e instanceof Error ? e.message : "error" }, { status: 400 });
  }
}
