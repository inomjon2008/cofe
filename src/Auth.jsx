import {useState} from "react";
import { createClient } from "@supabase/supabase-js";

let client;
export async function connect() {
  const response = await fetch("/admin/config", { cache: "no-store" });
  if (!response.ok) throw Error("Kirish sozlamalari yuklanmadi");
  const { url, key } = await response.json();
  if (url && key)
    client = createClient(url, key, {
      auth: {
        detectSessionInUrl: false,
        persistSession: true,
        autoRefreshToken: true,
      },
    });
}
export async function tokenHeader() {
  const session = client && (await client.auth.getSession()).data.session;
  return session ? { "X-Admin-Token": session.access_token } : {};
}
export async function logout() {
  if (client && (await client.auth.getSession()).data.session) {
    await client.auth.signOut({ scope: "local" });
    location.replace("/admin");
  } else {
    await fetch("/local-logout", { method: "POST" });
    location.replace("/admin");
  }
}
export function SupabaseLogin({ blocked }) {
  const [pending, setPending] = useState(false),
    [error, setError] = useState("");
  if (!client) return null;
  if (blocked)
    return (
      <button className="light w-full mb-3" onClick={logout}>
        Boshqa email bilan kirish
      </button>
    );
  async function login(e) {
    e.preventDefault();
    if (pending) return;
    const f = new FormData(e.currentTarget);
    setPending(true);
    try {
      const { error } = await client.auth.signInWithPassword({
        email: f.get("email").trim(),
        password: f.get("password"),
      });
      if (error) throw error;
      location.replace("/admin");
    } catch {
      setError("Email yoki parolni tekshiring va qayta urinib ko‘ring.");
      setPending(false);
    }
  }
  return (
    <form onSubmit={login} className="space-y-4 mb-4">
      <label>
        Email
        <input name="email" type="email" autoComplete="username" required />
      </label>
      <label>
        Parol
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </label>
      {error && (
        <p className="text-red-700" role="alert">
          {error}
        </p>
      )}
      <button className="btn w-full" disabled={pending}>
        {pending ? "Tekshirilmoqda…" : "Kirish"}
      </button>
    </form>
  );
}
export function Profile({ me, refresh, toast }) {
  if (!client || !me.supabase) return null;
  async function save(e) {
    e.preventDefault();
    const name = new FormData(e.target).get("name").trim();
    const {
      data: { user },
    } = await client.auth.getUser();
    if (!name || !user) return toast("Ism yoki sessiyani tekshiring");
    const { error } = await client
      .from("coffee_profiles")
      .upsert({ user_id: user.id, display_name: name });
    if (error) return toast("Ism saqlanmadi");
    toast("Profil saqlandi");
    await refresh();
  }
  return (
    <form className="card space-y-3 max-w-xl" onSubmit={save}>
      <h2>Profil</h2>
      <label>
        Ko‘rinadigan ism
        <input required name="name" maxLength={60} defaultValue={me.name} />
      </label>
      <button className="light">Ismni saqlash</button>
    </form>
  );
}

