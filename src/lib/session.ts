import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
const key = () => new TextEncoder().encode(process.env.AUTH_SECRET!);

export async function createSession(uid: string) {
  const t = await new SignJWT({ uid }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("30d").sign(key());
  (await cookies()).set("sys", t, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 2_592_000 });
}
export async function getUserId(): Promise<string | null> {
  const t = (await cookies()).get("sys")?.value;
  if (!t) return null;
  try { return (await jwtVerify(t, key())).payload.uid as string; } catch { return null; }
}
export async function destroySession() { (await cookies()).delete("sys"); }
