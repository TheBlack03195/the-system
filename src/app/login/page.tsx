"use client";
import { useState } from "react";
import { api } from "@/lib/client";
export default function Login() {
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [err, setErr] = useState("");
  const go = async () => { try { await api("/api/auth/login", f); location.href = "/dashboard"; } catch (e) { setErr((e as Error).message); } };
  const inp = "w-full bg-slate-900 border border-slate-700 rounded p-2 text-sm";
  return (
    <main className="min-h-screen grid place-items-center p-4">
      <div className="sys-panel p-6 w-full max-w-sm space-y-3">
        <h1 className="font-mono text-sys-cyan tracking-widest">[ THE SYSTEM ]</h1>
        <p className="text-xs opacity-60">New here? Fill the name too. An account is created automatically.</p>
        <input className={inp} placeholder="Player name (first time)" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <input className={inp} placeholder="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <input className={inp} type="password" placeholder="Password (6+)" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} onKeyDown={(e) => e.key === "Enter" && go()} />
        {err && <p className="text-sys-red text-xs font-mono">{err}</p>}
        <button onClick={go} className="w-full bg-sys-cyan text-black rounded p-2 text-sm">ENTER</button>
      </div>
    </main>
  );
}
