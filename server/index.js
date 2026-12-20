import {products,hours,days,available,variant,cash} from "../shared/menu.js";
import images from "./images.js"
import postcss from "postcss"
import tailwind from "tailwindcss"
async function start() {
  const { buildSync } = await import("esbuild");
  const { readFileSync } = await import("node:fs");

  const storeCSS=readFileSync("styles/store.css","utf8")
  const adminCSS=(await postcss([tailwind({content:["./src/*.jsx"]})]).process(readFileSync("styles/admin.css","utf8"),{from:undefined})).css
  const js=buildSync({entryPoints:["src/main.jsx"],
    bundle: true,
    minify: true,
    write: false,
    jsx: "automatic",
  }).outputFiles[0].text;
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync("coffee.sqlite");
  const DB = {
    prepare(q) {
      let s = db.prepare(q);
      const go = (...v) => ({
        run: () => s.run(...v),
        first: () => s.get(...v),
        all: () => ({ results: s.all(...v) }),
      });
      return { ...go(), bind: go };
    },
  };
  const env = {
    DB,
    OWNER_EMAIL: process.env.OWNER_EMAIL || "owner@local.invalid",
    SUPABASE_URL: process.env.SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_PUBLISHABLE_KEY,
  };
  async function handler(req, env, ctx) {
    const path = new URL(req.url).pathname;
    if (path === "/admin/config") return json(supaConfig(env));

    if (path.startsWith("/api/")) return manage(req, env, path);
    if (path === "/catalog") {
      const { list, settings } = await catalog(env);
      return json({ list, times: settings.times });
    }
    if (/^\/photo[a-f0-9-]+[.]webp$/.test(path)) {
      const photo = await sql(
        env,
        "SELECT data FROM photos WHERE id=?",
        path.slice(1, -5),
      ).first();
      if (!photo) return new Response(null, { status: 404 });
      return new Response(
        Uint8Array.from(atob(photo.data), (c) => c.charCodeAt(0)),
        { headers: { "content-type": "image/webp" } },
      );
    }
    if (path === "/telegram") return new Response(null, { status: 410 });
    if (["/", "/admin", "/admin/"].includes(path))
      return new Response(
        `<!doctype html><html lang="uz"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Uncle Steve Coffee</title><style>${path === "/" ? storeCSS : adminCSS}</style><div id="root"></div><script src="/bundle.js"></script></html>`,
        {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "X-Frame-Options": "DENY",
          },
        },
      );
    if (path === "/bundle.js")
      return new Response(js, {
        headers: { "Content-Type": "application/javascript" },
      });
    if (images[path])
      return new Response(
        Uint8Array.from(atob(images[path]), (c) => c.charCodeAt(0)),
        {
          headers: {
            "Content-Type": path.endsWith(".svg")
              ? "image/svg+xml"
              : "image/webp",
            "Cache-Control": "public,max-age=3600",
          },
        },
      );
    const bad = () => new Response("Invalid", { status: 400 });
    if (
      path != "/order" ||
      req.method != "POST" ||
      !req.headers.get("content-type")?.startsWith("application/json")
    )
      return bad();
    let { customer, phone, address, cart, slot, requestId, promo, expected } =
      (await req.json().catch(() => null)) || {};
    if (
      typeof customer != "string" ||
      !customer.trim() ||
      customer.length > 70 ||
      typeof address != "string" ||
      address.trim().length < 5 ||
      address.length > 250 ||
      !/^\+998\d{9}$/.test(phone) ||
      !cart ||
      !Object.keys(cart).length
    )
      return bad();
    if (!available(slot))
      return new Response("Slot unavailable", { status: 409 });
    const { list, settings } = await catalog(env);
    if (settings.times && !settings.times.includes(slot.slice(11)))
      return new Response(null, { status: 409 });
    let items = [],
      sum = 0,
      qty = {};
    for (const [key, n] of Object.entries(cart)) {
      const v = variant(key, list),
        pid = key.split("-")[0];
      if (!v || !Number.isInteger(n) || n < 1 || n > 999) return bad();
      qty[pid] = (qty[pid] || 0) + n;
      items.push([v[0], n]);
      sum += v[1] * 1000 * n;
    }
    if (expected != null && expected !== sum)
      return fail("Narx o‘zgardi. Menyuni yangilang.", 422);
    if (promo) {
      if (promo !== settings.promo) return fail("Promokod noto‘g‘ri", 422);
      sum = Math.round((sum * (100 - settings.discount)) / 100);
    }
    const id = crypto.randomUUID().slice(0, 8);
    if (
      requestId !== undefined &&
      (typeof requestId !== "string" || !/^[a-f0-9-]{36}$/.test(requestId))
    )
      return bad();
    const packed = JSON.stringify({
      delivery: slot + "+05:00",
      items,
      qty,
      requestId,
      promo,
    });
    const created = await sql(
      env,
      `INSERT INTO orders(id,customer,phone,address,items,total)
 SELECT ?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM orders WHERE json_extract(items,'$.requestId')=?)
 AND NOT EXISTS(SELECT 1 FROM json_each(?) x LEFT JOIN goods g ON g.id=cast(x.key AS INTEGER)
 WHERE g.id IS NULL OR g.hidden=1 OR g.stock-(${used})<x.value OR g.price!=json_extract(?,'$['||g.id||'][1]')) RETURNING id`,
      id,
      customer,
      phone,
      address,
      packed,
      sum,
      requestId || null,
      JSON.stringify(qty),
      JSON.stringify(list),
    ).first();
    if (!created) {
      const previous =
        requestId &&
        (await sql(
          env,
          "SELECT id,total FROM orders WHERE items=? AND customer=? AND phone=? AND address=?",
          packed,
          customer,
          phone,
          address,
        ).first());
      return previous
        ? json(previous)
        : fail(
            "Mahsulot tugagan yoki qoldiq yetmaydi. Savatni tekshiring.",
            422,
          );
    }
    return Response.json({ id, total: sum });
  }

  async function init(env) {
    await env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY, customer TEXT, phone TEXT, address TEXT, items TEXT, total INTEGER, created TEXT DEFAULT CURRENT_TIMESTAMP)",
    ).run();
    await env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS tracking(id TEXT PRIMARY KEY,status TEXT DEFAULT 'new',sent INTEGER DEFAULT 0)",
    ).run();
  }
  const states = {
    new: "Yangi",
    accepted: "Tasdiqlandi",
    rejected: "Rad qilindi",
    road: "Yo‘lda",
    done: "Yetkazildi",
    cancel: "Bekor qilindi",
  };
  const next = {
    new: ["accepted", "rejected"],
    rejected: [],
    accepted: ["road", "cancel"],
    road: ["done", "cancel"],
    done: [],
    cancel: [],
  };
  const money = (n) => Number(n || 0).toLocaleString("ru-RU") + " so‘m";
  const source = " FROM orders o LEFT JOIN tracking t ON o.id=t.id ";
  const select = "SELECT o.*,COALESCE(t.status,'new') AS state" + source;

  const json = (value, status = 200, headers = {}) =>
    Response.json(value, {
      status,
      headers: { "Cache-Control": "no-store", ...headers },
    });
  const fail = (message, status = 400) => json({ error: message }, status);
  const sql = (e, q, ...v) =>
    v.length ? e.DB.prepare(q).bind(...v) : e.DB.prepare(q);
  const all = async (e, q, ...v) => (await sql(e, q, ...v).all()).results;
  const schema = [
    "CREATE TABLE IF NOT EXISTS goods(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT,price INTEGER,kind INTEGER,image TEXT,unit TEXT,stock INTEGER,hidden INTEGER DEFAULT 0)",
    "CREATE TABLE IF NOT EXISTS web_team(uid TEXT PRIMARY KEY,name TEXT,role TEXT)",
    "CREATE TABLE IF NOT EXISTS costs(id INTEGER PRIMARY KEY,day TEXT,title TEXT,amount INTEGER)",
    "CREATE TABLE IF NOT EXISTS prefs(k TEXT PRIMARY KEY,v TEXT)",
    "CREATE TABLE IF NOT EXISTS photos(id TEXT PRIMARY KEY,data TEXT)",
  ];
  async function setup(e) {
    await init(e);
    for (const q of schema) await sql(e, q).run();
    await sql(
      e,
      "INSERT OR IGNORE INTO goods(id,name,price,kind,image,unit) SELECT key,value->>0,value->>1,value->>2,value->>3,coalesce(value->>4,'') FROM json_each(?) WHERE key>0",
      JSON.stringify(products),
    ).run();
  }
  const used =
    "SELECT coalesce(sum(j.value),0) FROM orders o LEFT JOIN tracking t ON o.id=t.id JOIN json_each(o.items,'$.qty') j WHERE cast(j.key as integer)=g.id AND coalesce(t.status,'new') NOT IN ('rejected','cancel')";
  const catalogSQL =
    "SELECT g.*,stock-(" + used + ") AS remaining FROM goods g";
  async function catalog(e) {
    let rows;
    try {
      rows = await all(e, catalogSQL);
    } catch {
      await setup(e);
      rows = await all(e, catalogSQL);
    }
    const list = [null];
    for (const g of rows)
      list[g.id] = [
        g.name,
        g.price,
        g.kind,
        g.image,
        g.unit,
        g.hidden ? 0 : g.remaining,
        g.hidden,
      ];
    const settings = JSON.parse(
      (await sql(e, "SELECT v FROM prefs WHERE k='settings'").first())?.v ||
        "{}",
    );
    return { list, settings };
  }
  async function member(req, e) {
    const uid = req.headers
      .get("oai-authenticated-user-email")
      ?.trim()
      .toLowerCase();
    if (!uid || !req.headers.get("oai-authenticated-user-id")) return null;
    if (uid === e.OWNER_EMAIL)
      return { uid, role: "superadmin", name: "Superadmin" };
    return sql(e, "SELECT * FROM web_team WHERE uid=?", uid).first();
  }
  async function report(e, day) {
    const r = await sql(
      e,
      "SELECT count(*) n,coalesce(sum(t.status='done'),0) done,coalesce(sum(t.status IN ('cancel','rejected')),0) cancelled,coalesce(sum(CASE WHEN t.status='done' THEN o.total ELSE 0 END),0) revenue" +
        source +
        "WHERE date(o.created,'+5 hours')=?",
      day,
    ).first();
    const cost = (
      await sql(
        e,
        "SELECT coalesce(sum(amount),0) amount FROM costs WHERE day=?",
        day,
      ).first()
    ).amount;
    const low = (await all(e, catalogSQL + " WHERE hidden=0")).filter(
      (g) => g.remaining !== null && g.remaining <= 3,
    );
    return [
      "📊 Uncle Steve · " + day,
      "Buyurtmalar · " + r.n,
      "Yetkazildi · " + r.done,
      "Bekor yoki rad · " + r.cancelled,
      "Tushum · " + money(r.revenue),
      "Xarajatlar · " + money(cost),
      "Farq · " + money(r.revenue - cost),
      "Hozir kam qolgan · " +
        (low
          .slice(0, 30)
          .map((g) => g.name + " (" + g.remaining + ")")
          .join(", ") || "yo‘q"),
    ].join("\n");
  }
  async function manage(req, e, path) {
    if (
      req.method !== "POST" ||
      req.headers.get("content-type") !== "application/json" ||
      (req.headers.get("origin") &&
        req.headers.get("origin") !== new URL(req.url).origin)
    )
      return fail("Ruxsat yo‘q", 403);
    const b = await req.json().catch(() => null);
    if (!b || typeof b !== "object") return fail("Xato");
    if (
      !req.headers.get("X-Admin-Token") &&
      !req.headers.get("oai-authenticated-user-id")
    )
      return fail("Kirish kerak", 401);
    await sql(e, schema[1]).run();
    let me;
    try {
      me = req.headers.has("X-Admin-Token")
        ? await supaMember(req, e)
        : await member(req, e);
    } catch {
      return fail("Supabase bilan ulanish uzildi", 503);
    }
    if (!me) return fail("Bu hisob uchun ruxsat berilmagan", 403);
    const owner = me.role === "superadmin",
      admin = me.role !== "staff";

    if (path === "/api/data") {
      const orders = await all(
        e,
        select +
          (admin
            ? ""
            : "WHERE coalesce(t.status,'new') NOT IN ('cancel','done','rejected') ") +
          "ORDER BY o.created DESC,o.rowid DESC LIMIT 1000",
      );
      return json({
        me,
        orders,
        ...(await catalog(e)),
        team: owner ? await all(e, "SELECT * FROM web_team") : [],
        costs: admin
          ? await all(e, "SELECT * FROM costs ORDER BY day DESC")
          : [],
      });
    }
    if (path === "/api/status") {
      const o = await sql(e, select + "WHERE o.id=?", b.id).first();
      if (!o || !next[o.state].includes(b.state) || o.state !== b.from)
        return fail("Holat o‘zgargan. Yangilang.", 409);
      await sql(e, "INSERT OR IGNORE INTO tracking(id) VALUES(?)", b.id).run();
      const changed = await sql(
        e,
        "UPDATE tracking SET status=? WHERE id=? AND status=? RETURNING id",
        b.state,
        b.id,
        b.from,
      ).first();
      return changed ? json({ ok: true }) : fail("Holat o‘zgargan", 409);
    }
    if (!admin) return fail("Ruxsat yo‘q", 403);
    if (path === "/api/team" && owner) {
      const uid = String(b.uid).trim().toLowerCase();
      if (
        !/^[^@\s]+@[^@\s]+[.][^@\s]+$/.test(uid) ||
        uid === e.OWNER_EMAIL ||
        uid.length > 254
      )
        return fail("Email xato");
      if (b.remove) await sql(e, "DELETE FROM web_team WHERE uid=?", uid).run();
      else if (["staff", "admin"].includes(b.role) && b.name?.trim())
        await sql(
          e,
          "INSERT OR REPLACE INTO web_team VALUES(?,?,?)",
          uid,
          b.name.trim().slice(0, 64),
          b.role,
        ).run();
      else return fail("Ism yoki rol xato");
    } else if (path === "/api/product") {
      if (
        typeof b.name !== "string" ||
        !/^[^<>"&\x00-\x1f]{1,60}$/u.test(b.name) ||
        !b.name.trim() ||
        ![1, 2].includes(b.kind) ||
        !Number.isInteger(b.price) ||
        b.price < 1 ||
        b.price > 10000 ||
        !(
          b.stock === null ||
          (Number.isInteger(b.stock) && b.stock >= 0 && b.stock <= 999999)
        )
      )
        return fail("Mahsulot ma’lumotlarini tekshiring");
      const old = b.id
        ? await sql(e, catalogSQL + " WHERE g.id=?", b.id).first()
        : null;
      if (b.id && (!old || old.kind !== b.kind)) return fail("Toifa xato");
      let image = old?.image || (b.kind === 1 ? "hot0" : "cake0");
      if (b.photo) {
        if (
          !/^data:image\/webp;base64,[a-zA-Z0-9+/=]+$/.test(b.photo) ||
          b.photo.length > 500000
        )
          return fail("Rasm juda katta");
        image = "photo" + crypto.randomUUID();
        await sql(
          e,
          "INSERT INTO photos VALUES(?,?)",
          image,
          b.photo.split(",")[1],
        ).run();
      }
      const unit = b.kind === 1 ? "" : old?.unit || "1 dona";
      if (old)
        await sql(
          e,
          "UPDATE goods AS g SET name=?,price=?,image=?,hidden=?,stock=CASE WHEN ? IS NULL THEN NULL ELSE ?+(" +
            used +
            ") END WHERE id=?",
          b.name,
          b.price,
          image,
          +!!b.hidden,
          b.stock,
          b.stock,
          b.id,
        ).run();
      else
        await sql(
          e,
          "INSERT INTO goods(name,price,kind,image,unit,stock,hidden) VALUES(?,?,?,?,?,?,?)",
          b.name,
          b.price,
          b.kind,
          image,
          unit,
          b.stock,
          +!!b.hidden,
        ).run();
    } else if (
      path === "/api/cost" &&
      b.title?.trim() &&
      Number.isSafeInteger(b.amount) &&
      b.amount > 0 &&
      /^\d{4}-\d\d-\d\d$/.test(b.day)
    ) {
      await sql(
        e,
        "INSERT INTO costs(day,title,amount) VALUES(?,?,?)",
        b.day,
        b.title.slice(0, 80),
        b.amount,
      ).run();
    } else if (path === "/api/report" && /^\d{4}-\d\d-\d\d$/.test(b.day)) {
      return json({ text: await report(e, b.day) });
    } else if (
      path === "/api/settings" &&
      Array.isArray(b.times) &&
      b.times.length &&
      b.times.every((h) => hours.includes(h)) &&
      /^[A-Z0-9]{0,20}$/.test(b.promo) &&
      Number.isInteger(b.discount) &&
      b.discount >= 0 &&
      b.discount <= 100
    ) {
      await sql(
        e,
        "INSERT OR REPLACE INTO prefs VALUES('settings',?)",
        JSON.stringify({
          times: b.times,
          promo: b.promo,
          discount: b.discount,
        }),
      ).run();
    } else return fail("Amal bajarilmadi", 403);
    return json({ ok: true });
  }
  // Only a publishable key is allowed to cross the browser boundary.
  function supaConfig(e) {
    const url = (e.SUPABASE_URL || "").replace(/\/$/, "");
    const key = e.SUPABASE_PUBLISHABLE_KEY || "";
    return /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) &&
      /^sb_publishable_[A-Za-z0-9_-]+$/.test(key)
      ? { url, key }
      : {};
  }
  async function supaMember(req, e) {
    const token = req.headers.get("X-Admin-Token");
    const { url, key } = supaConfig(e);
    if (!url || !key || !token || token.length > 8192) return null;
    const headers = { apikey: key, Authorization: "Bearer " + token };
    const read = async (path) => {
      const result = await fetch(url + path, {
        headers,
        redirect: "error",
        signal: AbortSignal.timeout(6000),
      });
      return result.ok ? result.json() : null;
    };
    const user = await read("/auth/v1/user");
    if (
      !user?.id ||
      !user.email_confirmed_at ||
      !user.email ||
      user.is_anonymous
    )
      return null;
    const profile = await read(
      "/rest/v1/coffee_profiles?select=user_id,display_name&user_id=eq." +
        encodeURIComponent(user.id),
    );
    if (!Array.isArray(profile))
      throw Error("Supabase profile service unavailable");
    const uid = user.email.trim().toLowerCase();
    const member =
      uid === e.OWNER_EMAIL
        ? { uid, name: "Superadmin", role: "superadmin" }
        : await sql(e, "SELECT * FROM web_team WHERE uid=?", uid).first();
    if (!member) return null;
    return {
      ...member,
      supabase: true,
      name: profile[0]?.display_name || member.name,
    };
  }

  await setup(env);
  const { createServer } = await import("node:http");
  const port = Number(process.env.PORT || 3000),
    host = "127.0.0.1:" + port,
    base = "http://" + host;
  const key = crypto.randomUUID();
  let session = "";
  createServer(async (req, res) => {
    try {
      if (
        req.headers.host !== host ||
        (req.headers.origin && req.headers.origin !== base) ||
        !req.url.startsWith("/") ||
        req.url.startsWith("//")
      )
        return res.writeHead(403).end();
      const headers = new Headers();
      for (const k of ["content-type", "x-admin-token", "origin"])
        if (req.headers[k]) headers.set(k, req.headers[k]);
      const signed =
        session &&
        req.headers.cookie?.split("; ").includes("coffee=" + session);
      if (signed) {
        headers.set("oai-authenticated-user-id", "local");
        headers.set("oai-authenticated-user-email", env.OWNER_EMAIL);
      }
      let chunks = [],
        n = 0;
      for await (const chunk of req) {
        n += chunk.length;
        if (n > 3000000) return res.writeHead(413).end();
        chunks.push(chunk);
      }
      const body = chunks.length ? Buffer.concat(chunks) : undefined;
      if (
        req.method === "POST" &&
        req.url === "/local-login" &&
        headers.get("content-type") === "application/json"
      ) {
        if (JSON.parse(body).key !== key) return res.writeHead(403).end();
        session = crypto.randomUUID();
        return res
          .writeHead(204, {
            "Set-Cookie":
              "coffee=" + session + "; HttpOnly; SameSite=Strict; Path=/",
          })
          .end();
      }
      if (req.url === "/local-logout" && req.method === "POST") {
        if (signed) session = "";
        return res
          .writeHead(204, {
            "Set-Cookie":
              "coffee=; Max-Age=0; Path=/; HttpOnly; SameSite=Strict",
          })
          .end();
      }
      const r = await handler(
        new Request(base + req.url, { method: req.method, headers, body }),
        env,
        {},
      );
      res.writeHead(r.status, Object.fromEntries(r.headers));
      res.end(Buffer.from(await r.arrayBuffer()));
    } catch (e) {
      console.error(e.message);
      res.writeHead(500).end();
    }
  }).listen(port, "127.0.0.1", () => console.log(base, base + "/admin", key));

}
await start()
