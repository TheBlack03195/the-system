import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/session";

// Login, or auto-register on first use.
export async function POST(req: Request) {
  const { email, password, name } = await req.json();
  if (!email || !password || String(password).length < 6) return NextResponse.json({ error: "Email + password (6+ chars) required" }, { status: 400 });
  const e = String(email).toLowerCase().trim();
  let user = await prisma.user.findUnique({ where: { email: e } });
  if (!user) user = await prisma.user.create({ data: { email: e, name: name || e.split("@")[0], passwordHash: await bcrypt.hash(password, 10) } });
  else if (!user.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  await createSession(user.id);
  return NextResponse.json({ ok: true });
}
