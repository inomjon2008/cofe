import {products,hours,days,available,variant,cash} from "../shared/menu.js";
import {connect,tokenHeader,logout,Profile,SupabaseLogin} from "./Auth.jsx";
import { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  ShoppingBag,
  Coffee,
  Users,
  BarChart3,
  Settings2,
  UserPlus,
  LogOut,
  Plus,
  ChevronRight,
  Bell,
  ArrowUpRight,
  Send,
  RefreshCw,
  Package,
  Wallet,
  CheckCircle2,
  ClipboardList,
} from "lucide-react";
const pages = [
  "Umumiy",
  "Buyurtmalar",
  "Mahsulotlar",
  "Mijozlar",
  "Hisobotlar",
  "Sozlamalar",
  "Jamoa",
];
const icons = [
  LayoutDashboard,
  ShoppingBag,
  Coffee,
  Users,
  BarChart3,
  Settings2,
  UserPlus,
];
const labels = {
  new: "Yangi",
  accepted: "Tasdiqlangan",
  road: "Yo‘lda",
  done: "Yetkazilgan",
  cancel: "Bekor qilingan",
  rejected: "Rad etilgan",
};
const actions = {
  new: { accepted: "Tasdiqlash", rejected: "Rad qilish" },
  accepted: { road: "Yo‘lga chiqarish", cancel: "Bekor qilish" },
  road: { done: "Yetkazildi", cancel: "Bekor qilish" },
};
const roles = { admin: "Admin", staff: "Xodim", superadmin: "Superadmin" };
const stamp = (d = 0) =>
  new Date(Date.now() + 18000000 - d * 86400000).toISOString().slice(0, 10);
const date = (o) =>
  new Date(Date.parse(o.created.replace(" ", "T") + "Z") + 18000000)
    .toISOString()
    .slice(0, 10);

const sum = (a, k = "total") => a.reduce((n, v) => n + v[k], 0);
const bag = (o) => JSON.parse(o.items);

async function api(path, body = {}) {
  const r = await fetch("/api/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await tokenHeader()) },
    body: JSON.stringify(body),
  });
  const d = await r.json().catch(() => ({ error: "Server javob bermadi" }));
  if (!r.ok || d.error)
    throw Object.assign(Error(d.error || "Xato"), { status: r.status });
  return d;
}
async function photo(file) {
  if (!file?.size) return null;
  const bmp = await createImageBitmap(file),
    c = document.createElement("canvas");
  c.width = c.height = 600;
  const ctx = c.getContext("2d"),
    s = Math.min(600 / bmp.width, 600 / bmp.height);
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 600, 600);
  ctx.drawImage(
    bmp,
    (600 - bmp.width * s) / 2,
    (600 - bmp.height * s) / 2,
    bmp.width * s,
    bmp.height * s,
  );
  return c.toDataURL("image/webp", 0.82);
}
export default function App() {
  const [d, set] = useState(),
    [page, go] = useState(0),
    [msg, note] = useState(""),
    [q, search] = useState(""),
    [filter, choose] = useState(""),
    [edit, open] = useState(null),
    [busy, lock] = useState(false),
    [day, pick] = useState(stamp()),
    [period, span] = useState(1);
  const [summary, showReport] = useState(""),
    [sound, setSound] = useState(false),
    [blocked, deny] = useState(false);
  const audio = useRef(),
    last = useRef(),
    timer = useRef();
  function toast(t) {
    note(t);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => note(""), 4500);
  }
  async function load() {
    try {
      const data = await api("data");
      const fresh = data.orders
        .filter((o) => o.state === "new")
        .map((o) => o.id);
      if (last.current && fresh.some((id) => !last.current.includes(id))) {
        toast("Yangi buyurtma · #" + fresh[0]);
        if (
          audio.current &&
          "Notification" in window &&
          Notification.permission === "granted"
        )
          try {
            new Notification("Uncle Steve Coffee", {
              body: "Yangi buyurtma · #" + fresh[0],
              icon: "/logo.webp",
            });
          } catch {}
        const a = audio.current;
        if (a) {
          const tone = a.createOscillator();
          tone.connect(a.destination);
          tone.start();
          tone.stop(a.currentTime + 0.15);
        }
      }
      document.title =
        (fresh.length ? "(" + fresh.length + ") " : "") +
        "Uncle Steve · Boshqaruv";
      last.current = fresh;
      set(data);
    } catch (e) {
      if ([401, 403].includes(e.status)) {
        deny(e.status === 403);
        set(null);
      } else toast(e.message);
    }
  }
  useEffect(() => {
    sessionStorage.removeItem("admin-entry");
    connect()
      .catch((e) => toast(e.message))
      .finally(load);
  }, []);
  useEffect(() => {
    if (!d) return;
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [!!d]);
  async function save(path, body) {
    if (busy) return;
    lock(true);
    try {
      const result = await api(path, body);
      if (path === "report") {
        showReport(result.text);
        return;
      }
      open(null);
      toast("Saqlandi");
      await load();
    } catch (e) {
      toast(e.message);
    } finally {
      lock(false);
    }
  }
  const flash = msg && (
    <div
      role="status"
      className="fixed bottom-6 z-50 left-1/2 -translate-x-1/2 rounded-xl px-5 py-3 bg-stone-900 text-white"
    >
      {msg}
    </div>
  );
  if (!d)
    return (
      <main className="min-h-screen grid place-items-center p-5 bg-[#ede6d9]">
        <section className="bg-white rounded-3xl overflow-hidden max-w-4xl grid md:grid-cols-2 shadow-xl">
          <div
            className="hidden md:block bg-cover bg-[72%_center] min-h-[450px]"
            style={{ backgroundImage: "url(/plain.svg)" }}
          />
          <div className="p-9 md:p-14 my-auto">
            <img src="/logo.webp" width="76" alt="Uncle Steve" />
            <p className="mt-6 mb-2 uppercase tracking-[.2em] text-xs font-semibold">
              Uncle Steve Coffee
            </p>
            <h1>Boshqaruv paneli</h1>
            <p className="my-5 text-stone-600 leading-relaxed">
              {d === undefined
                ? "Kirish tekshirilmoqda…"
                : blocked
                  ? "Ushbu hisobga ruxsat berilmagan. Superadmin bilan bog‘laning."
                  : "Ruxsat berilgan hisobingiz bilan kiring."}
            </p>
            <SupabaseLogin blocked={blocked} />
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const r = await fetch("/local-login", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ key: e.target.elements.key.value }),
                });
                if (r.ok) location.reload();
                else toast("Kod xato");
              }}
            >
              <label>
                Terminaldagi kirish kodi
                <input name="key" type="password" required />
              </label>
              <button className="btn w-full">Kirish</button>
            </form>
            <a className="block mt-6 text-center" href="/">
              Do‘konga qaytish
            </a>
          </div>
        </section>
        {flash}
      </main>
    );
  const { me, orders, list, costs, team, settings } = d,
    admin = me.role !== "staff";
  const nav = (i) => {
    go(i);
    choose("");
    search("");
    window.scrollTo(0, 0);
  };
  const goods = list
    .map(
      (p, id) =>
        p && {
          id,
          name: p[0],
          price: p[1],
          kind: p[2],
          image: p[3],
          stock: p[5],
          hidden: p[6],
        },
    )
    .filter(Boolean);
  const low = goods.filter(
    (g) => !g.hidden && g.stock !== null && g.stock <= 3,
  );
  const matches = (t) => t.toLowerCase().includes(q.toLowerCase());
  const selected = orders.filter(
    (o) =>
      matches(
        [o.id, o.phone, o.customer, o.address, bag(o).delivery].join(" "),
      ) &&
      (!filter || filter === o.state),
  );
  const today = orders.filter((o) => date(o) === stamp()),
    waiting = orders.filter((o) => o.state === "new");
  const metrics = (rows, expenses) => {
    const done = rows.filter((o) => o.state === "done"),
      total = sum(done);
    return (
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        {[
          ["Buyurtmalar", rows.length, ShoppingBag],
          ["Yetkazilgan", done.length, CheckCircle2],
          ["Tushum", cash(total), Wallet],
          [
            "Xarajatlardan so‘ng",
            cash(total - sum(expenses, "amount")),
            BarChart3,
          ],
        ].map(([name, v, I], i) => (
          <div
            key={name}
            className={"card " + (!i ? "!bg-[#124936] text-white" : "")}
          >
            <I size={21} />
            <p className="mt-5 opacity-75 text-xs">{name}</p>
            <h2 className="mt-1 text-lg">{v}</h2>
          </div>
        ))}
      </div>
    );
  };
  const find = (
    <input
      placeholder="Qidirish…"
      value={q}
      onChange={(e) => search(e.target.value)}
    />
  );
  const rows = (items) =>
    items.length ? (
      items.map((o) => (
        <details key={o.id} className="border-b last:border-0 py-4">
          <summary className="cursor-pointer flex gap-3 items-center">
            <div className="flex-1">
              <b>{o.customer}</b>
              <br />
              <small>
                #{o.id} ·{" "}
                {(bag(o).delivery || "").slice(5, 16).replace("T", " ")}
              </small>
            </div>
            <div className="text-right">
              <b>{cash(o.total)}</b>
              <div
                className={
                  o.state === "new" ? "text-amber-700" : "text-stone-500"
                }
              >
                {labels[o.state]}
              </div>
            </div>
            <ChevronRight size={16} />
          </summary>
          <div className="mt-4 rounded-xl bg-stone-50 p-4 space-y-2">
            <a className="underline" href={"tel:" + o.phone}>
              {o.phone}
            </a>
            <p>{o.address}</p>
            <p>
              Yetkazish ·{" "}
              {(bag(o).delivery || "").slice(0, 16).replace("T", " ")}
            </p>
            {(bag(o).items || bag(o)).map(([n, c], i) => (
              <div className="line" key={i}>
                {n}
                <b>× {c}</b>
              </div>
            ))}
            {bag(o).promo && <p>Promokod · {bag(o).promo}</p>}
            <div className="flex gap-2 flex-wrap">
              {Object.entries(actions[o.state] || {}).map(
                ([state, name], i) => (
                  <button
                    className={i ? "light" : "btn"}
                    disabled={busy}
                    key={state}
                    onClick={() => {
                      if (!i || confirm(name + "?"))
                        save("status", { id: o.id, from: o.state, state });
                    }}
                  >
                    {name}
                  </button>
                ),
              )}
            </div>
          </div>
        </details>
      ))
    ) : (
      <p className="py-8 text-stone-500">Buyurtma topilmadi</p>
    );
  const within = (x) =>
    x <= day &&
    x >
      new Date(Date.parse(day) - period * 86400000).toISOString().slice(0, 10);
  const sales = orders.filter((o) => within(date(o))),
    expenses = costs.filter((c) => within(c.day));
  const people = new Map();
  for (const o of orders) {
    const a = people.get(o.phone) || { ...o, n: 0, spent: 0 };
    a.n++;
    if (o.state === "done") a.spent += o.total;
    people.set(o.phone, a);
  }
  const chart = Array.from({ length: 7 }, (_, i) => ({
    day: stamp(6 - i),
    v: sum(
      orders.filter((o) => date(o) === stamp(6 - i) && o.state === "done"),
    ),
  }));
  return (
    <div className="lg:flex">
      {flash}
      <aside className="bg-[#102f26] lg:w-60 lg:sticky lg:top-0 lg:h-screen shrink-0 p-4 lg:p-6 text-white">
        <a href="/" className="flex items-center gap-3 mb-5">
          <img width="46" className="rounded-full" src="/logo.webp" />
          <strong className="font-serif text-xl">Uncle Steve</strong>
          <ArrowUpRight size={16} />
        </a>
        <nav className="flex lg:flex-col overflow-x-auto gap-1">
          {pages.map((p, i) => {
            const I = icons[i];
            return (
              (admin ? i !== 6 || me.role === "superadmin" : i === 1) && (
                <button
                  key={i}
                  onClick={() => nav(i)}
                  className={
                    "flex gap-3 items-center whitespace-nowrap p-3 rounded-xl " +
                    ((admin ? page : 1) === i
                      ? "bg-[#30634d]"
                      : "text-white/75")
                  }
                >
                  <I size={18} />
                  {p}
                  {i === 1 && waiting.length > 0 && (
                    <b className="ml-auto rounded-full px-2 bg-[#f2ce90] text-black">
                      {waiting.length}
                    </b>
                  )}
                </button>
              )
            );
          })}
        </nav>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-9 max-w-[1440px] mx-auto space-y-6">
        <div className="line">
          <div>
            <small>{stamp()} · Toshkent</small>
            <h1>{pages[admin ? page : 1]}</h1>
          </div>
          <div className="flex items-center gap-4">
            <button title="Yangilash" onClick={load}>
              <RefreshCw size={17} />
            </button>
            <button
              title="Ovozli xabarlarni yoqish"
              onClick={() => {
                if (sound) {
                  audio.current?.close();
                  audio.current = null;
                  setSound(false);
                  toast("Ovoz o‘chirildi");
                  return;
                }
                audio.current = new AudioContext();
                audio.current.resume();
                setSound(true);
                toast("Ovoz yoqildi");
                if (
                  "Notification" in window &&
                  Notification.permission === "default"
                )
                  Notification.requestPermission();
              }}
            >
              <Bell size={18} fill={sound ? "currentColor" : "none"} />
              <small>{sound ? "Ovoz yoqilgan" : "Ovoz yoqish"}</small>
            </button>
            <div>
              {me.name}
              <br />
              <small>{roles[me.role]}</small>
            </div>
            <button title="Chiqish" onClick={() => logout()}>
              <LogOut size={18} />
            </button>
          </div>
        </div>
        {waiting.length > 0 && (admin ? page !== 1 : false) && (
          <button
            className="line w-full text-left bg-amber-100 text-amber-950 rounded-xl px-4 py-3"
            onClick={() => {
              nav(1);
              choose("new");
            }}
          >
            <strong>{waiting.length} ta buyurtma tasdiq kutmoqda</strong>
            <span>Ko‘rish →</span>
          </button>
        )}
        {admin && page === 0 && (
          <>
            {metrics(
              today,
              costs.filter((c) => c.day === stamp()),
            )}
            <div className="grid xl:grid-cols-[1.6fr_1fr] gap-5">
              <section className="card">
                <h2>7 kunlik tushum</h2>
                <div className="flex gap-2 h-52 items-end mt-4">
                  {chart.map((c) => (
                    <div
                      key={c.day}
                      className="flex-1 h-full flex flex-col justify-end items-center gap-2"
                    >
                      <small>{c.v / 1000}k</small>
                      <div
                        className="bg-[#37865e] rounded-t-lg w-full"
                        style={{
                          height: Math.max(
                            2,
                            (145 * c.v) / Math.max(1, ...chart.map((x) => x.v)),
                          ),
                        }}
                      />
                      <small>{c.day.slice(5)}</small>
                    </div>
                  ))}
                </div>
              </section>
              <section className="card">
                <h2>Kam qolgan mahsulotlar</h2>
                {!low.length && (
                  <p className="mt-5">
                    3 dona yoki undan kam qolgan mahsulot yo‘q.
                  </p>
                )}
                {low.map((g) => (
                  <button
                    key={g.id}
                    className="line w-full mt-4"
                    onClick={() => open(g)}
                  >
                    {g.name}
                    <b>{g.stock} dona</b>
                  </button>
                ))}
                <button className="light mt-5" onClick={() => nav(2)}>
                  Omborga o‘tish
                </button>
              </section>
            </div>
            <section className="card">
              <div className="line">
                <h2>Tasdiq kutilmoqda</h2>
                <button onClick={() => nav(1)}>Barchasi →</button>
              </div>
              {rows(waiting.slice(0, 8))}
            </section>
          </>
        )}
        {(!admin || page === 1) && (
          <section className="card">
            {find}
            <div className="flex flex-wrap gap-2 my-4">
              {Object.entries({ "": "Barchasi", ...labels }).map(([k, v]) => (
                <button
                  key={k}
                  className={filter === k ? "btn" : "light"}
                  onClick={() => choose(k)}
                >
                  {v}
                </button>
              ))}
            </div>
            {rows(selected)}
          </section>
        )}
        {admin && page === 2 && (
          <>
            <div className="line">
              <div>{find}</div>
              <button className="btn" onClick={() => open({ kind: 1 })}>
                <Plus size={18} />
                Mahsulot qo‘shish
              </button>
            </div>
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {goods
                .filter((g) => matches(g.name))
                .map((g) => (
                  <button
                    key={g.id}
                    className="card flex items-center gap-3 text-left"
                    onClick={() => open(g)}
                  >
                    <img
                      className="w-20 h-24 object-contain"
                      src={
                        "/" +
                        g.image +
                        (g.image.startsWith("hot") ? ".svg" : ".webp")
                      }
                    />
                    <div>
                      <b>{g.name}</b>
                      <p className="my-1">{cash(g.price * 1000)}</p>
                      <span
                        className={
                          g.hidden || g.stock === 0
                            ? "text-red-700"
                            : "text-green-700"
                        }
                      >
                        {g.hidden
                          ? "Yashirilgan"
                          : g.stock === 0
                            ? "Tugagan"
                            : g.stock == null
                              ? "Sotuvda"
                              : g.stock + " dona"}
                      </span>
                    </div>
                  </button>
                ))}
            </div>
          </>
        )}
        {edit && admin && (
          <div className="fixed inset-0 bg-black/50 z-40 grid place-items-center p-4">
            <form
              className="card w-full max-w-md space-y-3 max-h-[92vh] overflow-auto"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = Object.fromEntries(new FormData(e.target));
                try {
                  await save("product", {
                    id: edit.id,
                    name: f.name,
                    kind: +(f.kind || edit.kind),
                    price: +f.price / 1000,
                    stock: f.stock === "" ? null : +f.stock,
                    hidden: !!f.hidden,
                    photo: await photo(f.file),
                  });
                } catch {
                  toast("Rasmni ochib bo‘lmadi");
                }
              }}
            >
              <div className="line">
                <h2>{edit.id ? "Mahsulotni tahrirlash" : "Yangi mahsulot"}</h2>
                <button type="button" onClick={() => open(null)}>
                  ✕
                </button>
              </div>
              <label>
                Nomi
                <input
                  required
                  maxLength="60"
                  name="name"
                  defaultValue={edit.name}
                />
              </label>
              <label>
                Toifa
                <select
                  name="kind"
                  defaultValue={edit.kind}
                  disabled={!!edit.id}
                >
                  <option value="1">Qahva</option>
                  <option value="2">Pishiriq</option>
                </select>
              </label>
              <label>
                Narx, so‘m
                <input
                  required
                  type="number"
                  name="price"
                  min="1000"
                  step="1000"
                  defaultValue={edit.price ? edit.price * 1000 : ""}
                />
              </label>
              <small>
                Qahvada 400 ml asosiy narx. Har 200 ml uchun +5 000 so‘m.
              </small>
              <label>
                Qoldiq, dona
                <input
                  type="number"
                  min="0"
                  name="stock"
                  placeholder="Cheklanmagan"
                  value={edit.stock ?? ""}
                  onChange={(e) => open({ ...edit, stock: e.target.value })}
                />
              </label>
              <button
                type="button"
                className="light"
                onClick={() => open({ ...edit, stock: 0 })}
              >
                Tugagan deb belgilash
              </button>
              <label>
                Rasm
                <input type="file" name="file" accept="image/*" />
              </label>
              <label>
                <input
                  type="checkbox"
                  name="hidden"
                  defaultChecked={edit.hidden}
                />{" "}
                Menyudan yashirish
              </label>
              <button className="btn w-full" disabled={busy}>
                Saqlash
              </button>
            </form>
          </div>
        )}
        {admin && page === 3 && (
          <section className="card">
            {find}
            {[...people.values()]
              .filter((o) => matches(o.customer + o.phone))
              .map((o) => (
                <button
                  className="line w-full py-4 border-b text-left"
                  key={o.phone}
                  onClick={() => {
                    nav(1);
                    search(o.phone);
                  }}
                >
                  <div>
                    <b>{o.customer}</b>
                    <p>{o.phone}</p>
                  </div>
                  <div>
                    {o.n} ta buyurtma · {cash(o.spent)}
                  </div>
                </button>
              ))}
          </section>
        )}
        {admin && page === 4 && (
          <>
            <div className="line">
              <div>
                <input
                  type="date"
                  value={day}
                  onChange={(e) =>
                    e.target.value && (showReport(""), pick(e.target.value))
                  }
                />
              </div>
              <div>
                <select value={period} onChange={(e) => span(+e.target.value)}>
                  {[1, 7, 30].map((n) => (
                    <option key={n} value={n}>
                      {n} kun
                    </option>
                  ))}
                </select>
              </div>
              <button
                disabled={busy}
                className="btn"
                onClick={() => save("report", { day })}
              >
                <ClipboardList size={16} />
                Kunlik hisobot
              </button>
            </div>
            {summary && (
              <section className="card report">
                <pre className="whitespace-pre-wrap font-sans leading-7">
                  {summary}
                </pre>
                <button
                  className="light mt-3 print:hidden"
                  onClick={() => window.print()}
                >
                  Chop etish / PDF
                </button>
              </section>
            )}
            {metrics(sales, expenses)}
            <section className="card space-y-4">
              <h2>Xarajatlar · {cash(sum(expenses, "amount"))}</h2>
              <form
                className="flex gap-3 flex-wrap"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = e.target;
                  save("cost", {
                    title: f.titleText.value,
                    amount: +f.amount.value,
                    day,
                  });
                }}
              >
                <label>
                  Sabab
                  <input required name="titleText" placeholder="Masalan, sut" />
                </label>
                <label>
                  Summa, so‘m
                  <input name="amount" type="number" min="1" required />
                </label>
                <button disabled={busy} className="btn self-end">
                  Qo‘shish
                </button>
              </form>
              {expenses.map((x) => (
                <div key={x.id} className="line">
                  <p>
                    {x.day} · {x.title}
                  </p>
                  <b>{cash(x.amount)}</b>
                </div>
              ))}
            </section>
            <section className="card">
              <h2>Davrdagi buyurtmalar</h2>
              {rows(sales)}
            </section>
          </>
        )}
        {admin && page === 5 && (
          <Profile me={me} refresh={load} toast={toast} />
        )}
        {admin && page === 5 && (
          <form
            className="card max-w-xl space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.target);
              save("settings", {
                times: f.getAll("times"),
                promo: f.get("promo").trim().toUpperCase(),
                discount: +f.get("discount"),
              });
            }}
          >
            <h2>Yetkazish soatlari</h2>
            <div className="grid grid-cols-4 gap-3">
              {hours.map((t) => (
                <label key={t}>
                  <input
                    type="checkbox"
                    name="times"
                    value={t}
                    defaultChecked={(settings.times || hours).includes(t)}
                  />{" "}
                  {t}
                </label>
              ))}
            </div>
            <label>
              Promokod
              <input
                name="promo"
                pattern="[A-Za-z0-9]{0,20}"
                defaultValue={settings.promo}
              />
            </label>
            <label>
              Chegirma (%)
              <input
                type="number"
                name="discount"
                min="0"
                max="100"
                defaultValue={settings.discount || 0}
              />
            </label>
            <button disabled={busy} className="btn">
              Saqlash
            </button>
          </form>
        )}
        {me.role === "superadmin" && page === 6 && (
          <section className="card space-y-5">
            <h2>Jamoaga qo‘shish</h2>
            <p>
              Xodimning tasdiqlangan emailini kiriting. Xodim saytning /admin
              sahifasidan kiradi.
            </p>
            <form
              className="flex gap-3 flex-wrap"
              onSubmit={(e) => {
                e.preventDefault();
                save("team", Object.fromEntries(new FormData(e.target)));
              }}
            >
              <label>
                Ism
                <input name="name" required />
              </label>
              <label>
                Email
                <input name="uid" type="email" required />
              </label>
              <label>
                Rol
                <select name="role">
                  <option value="staff">Xodim</option>
                  <option value="admin">Admin</option>
                </select>
              </label>
              <button className="btn self-end" disabled={busy}>
                Ruxsat berish
              </button>
            </form>
            <small>
              Xodim faol buyurtmalarni boshqaradi. Admin menyu, hisobot,
              mijozlar va sozlamalarga ham kira oladi.
            </small>
            {[me, ...team].map((m) => (
              <div className="line border-t pt-3" key={m.uid}>
                <div>
                  <b>{m.name}</b>
                  <p>{m.uid}</p>
                </div>
                {m.uid === me.uid ? (
                  "Superadmin"
                ) : (
                  <>
                    <div>
                      <select
                        value={m.role}
                        onChange={(e) =>
                          save("team", { ...m, role: e.target.value })
                        }
                      >
                        <option value="staff">Xodim</option>
                        <option value="admin">Admin</option>
                      </select>
                    </div>
                    <button
                      className="text-red-700"
                      onClick={() =>
                        confirm("Kirish huquqi olib tashlansinmi?") &&
                        save("team", { uid: m.uid, remove: true })
                      }
                    >
                      Ruxsatni bekor qilish
                    </button>
                  </>
                )}
              </div>
            ))}
          </section>
        )}
        {admin && orders.length >= 1000 && (
          <small>Panelda oxirgi 1 000 ta buyurtma hisobga olingan.</small>
        )}
      </main>
    </div>
  );
}
