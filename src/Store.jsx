import {products,hours,days,available,variant,cash} from "../shared/menu.js";
import {useEffect,useState,useRef} from "react";
import {Heart,ShoppingBag} from "lucide-react";
function steamEffect() {
  const vaporMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let vapors = [],
    frame,
    last = 0;
  function paintSteam(ms) {
    frame = requestAnimationFrame(paintSteam);
    if (ms - last < 33) return;
    last = ms;
    vapors.forEach((canvas, k) => {
      const box = canvas.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight) return;
      const ctx = canvas.getContext("2d"),
        hero = canvas.classList.contains("steam");
      ctx.clearRect(0, 0, 320, 240);
      ctx.lineCap = "round";
      const t = ms * 0.001 + k * 2;
      for (let j = 0; j < 15; j++) {
        const phase = j * 2.4;
        ctx.beginPath();
        for (let n = 0; n <= 60; n++) {
          const u = n / 60,
            a = u * 7 - t * 2.1 + phase * 0.08;
          const x =
            160 +
            Math.sin(phase) * 42 +
            (6 + u * 32) * Math.sin(a) +
            u * 23 * Math.sin(1.65 * a + phase);
          ctx.lineTo(x, 239 - u * 240);
        }
        const g = ctx.createLinearGradient(0, 240, 0, 0);
        const c = hero ? "255,249,237" : "131,100,75";
        const strength =
          (hero ? 0.145 : 0.085) * (0.8 + 0.2 * Math.sin(t * 1.9 + phase));
        for (const [p, v] of [
          [0, 0],
          [0.16, 1],
          [0.5, 0.76],
          [1, 0],
        ])
          g.addColorStop(p, "rgba(" + c + "," + strength * v + ")");
        ctx.strokeStyle = g;
        ctx.lineWidth = 4 + (j % 5) * 3;
        ctx.stroke();
      }
    });
  }
  function startSteam() {
    cancelAnimationFrame(frame);
    vapors = [...document.querySelectorAll("canvas[data-vapor]")];
    if (!vaporMotion.matches) frame = requestAnimationFrame(paintSteam);
  }
  vaporMotion.onchange = startSteam;
  startSteam();
  return () => {
    cancelAnimationFrame(frame);
    vaporMotion.onchange = null;
  };
}
export default function Store() {
  const [list, setList] = useState(products),
    [times, setTimes] = useState(hours);
  const [cart, setCart] = useState(() =>
      JSON.parse(localStorage.coffeeCart || "{}"),
    ),
    [likes, like] = useState(() =>
      JSON.parse(localStorage.coffeeLikes || "{}"),
    );
  const [cat, filter] = useState(0),
    [sizes, resize] = useState({}),
    [view, open] = useState(""),
    [day, select] = useState(""),
    [error, warn] = useState(""),
    [busy, lock] = useState(false),
    [done, receipt] = useState(null);
  const dialog = useRef(),
    request = useRef({}),
    badge = useRef();
  useEffect(() => {
    async function update() {
      try {
        const d = await (await fetch("/catalog")).json();
        setList(d.list);
        setTimes(d.times || hours);
      } catch {
        warn("Menyu yangilanmadi");
      }
    }
    update();
    const timer = setInterval(update, 20000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    localStorage.coffeeCart = JSON.stringify(cart);
    localStorage.coffeeLikes = JSON.stringify(likes);
  }, [cart, likes]);
  useEffect(() => {
    if (view) {
      dialog.current.showModal();
      dialog.current.scrollTop = 0;
    } else dialog.current.close();
    warn("");
  }, [view]);
  useEffect(() => steamEffect(), [cat, list, likes]);
  useEffect(() => {
    const ob = new IntersectionObserver((rows) =>
      rows.forEach(({ target, isIntersecting }) => {
        if (isIntersecting) {
          ob.unobserve(target);
          if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
            target.animate(
              [
                { opacity: 0, translate: "0 18px" },
                { opacity: 1, translate: "0 0" },
              ],
              { duration: 460 },
            );
        }
      }),
    );
    document.querySelectorAll("article").forEach((node) => ob.observe(node));
    return () => ob.disconnect();
  }, [cat]);
  const keys = Object.keys(cart).filter((k) => variant(k, list));
  const total = keys.reduce(
    (s, k) => s + variant(k, list)[1] * 1000 * cart[k],
    0,
  );
  const qty = (id) =>
    keys
      .filter((k) => k.split("-")[0] === String(id))
      .reduce((n, k) => n + cart[k], 0);
  const unavailable = keys.some((k) => {
    const id = k.split("-")[0],
      g = list[id];
    return g[6] || (g[5] != null && qty(id) > g[5]);
  });
  function change(key, n) {
    const c = { ...cart };
    c[key] = (c[key] || 0) + n;
    if (!c[key]) delete c[key];
    setCart(c);
  }
  function picture(v) {
    return "/" + v + (v.startsWith("hot") ? ".svg" : ".webp");
  }
  const dates = days(),
    delivery =
      day ||
      dates.find((d) => times.some((h) => available(d + "T" + h))) ||
      dates[1];
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const data = {
      ...Object.fromEntries(new FormData(e.currentTarget)),
      cart,
      expected: total,
    };
    data.promo = data.promo.trim().toUpperCase();
    const body = JSON.stringify(data);
    if (request.current.body !== body)
      request.current = { body, id: crypto.randomUUID() };
    lock(true);
    warn("");
    try {
      const r = await fetch("/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, requestId: request.current.id }),
        signal: AbortSignal.timeout(12000),
      });
      const result = await r.json().catch(() => ({}));
      if (!r.ok)
        throw Error(
          result.error ||
            (r.status === 409
              ? "Boshqa vaqt tanlang"
              : "Ma’lumotlarni tekshiring"),
        );
      receipt({ ...result, slot: data.slot });
      setCart({});
      request.current = {};
      open("Buyurtma saqlandi");
    } catch (err) {
      warn(err.message);
    } finally {
      lock(false);
    }
  }
  const pulse = (el) => {
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      el?.animate([{ scale: 1 }, { scale: 1.24 }, { scale: 1 }], {
        duration: 320,
      });
  };
  const reduce = matchMedia("(prefers-reduced-motion: reduce)"),
    count = badge.current,
    pop = (el, frames, duration) =>
      el.animate(frames, { duration, easing: "ease-out" });
  function fly(card) {
    if (reduce.matches) return;
    const img = card.querySelector("img"),
      a = img.getBoundingClientRect(),
      b = badge.current.getBoundingClientRect();
    const x = Math.max(0, b.left + b.width / 2 - a.left - a.width / 2),
      y = b.top + b.height / 2 - a.top - a.height / 2;
    const copy = img.cloneNode();
    copy.alt = "";
    copy.style.cssText =
      "position:fixed;pointer-events:none;z-index:100;object-fit:contain;background:white;border-radius:50%;width:68px;height:68px;left:" +
      (a.left + a.width / 2 - 34) +
      "px;top:" +
      (a.top + a.height / 2 - 34) +
      "px;box-shadow:0 6px 24px #143d2b33";
    document.body.append(copy);
    const flight = pop(
      copy,
      [
        { transform: "scale(.85)" },
        {
          transform:
            "translate(" + x * 0.46 + "px," + (y * 0.55 - 46) + "px) scale(1)",
          offset: 0.46,
        },
        { transform: "translate(" + x + "px," + y + "px) scale(.18)" },
      ],
      620,
    );
    if (!flight) return copy.remove();
    flight.oncancel = () => copy.remove();
    flight.onfinish = () => {
      copy.remove();
      pulse(count);
    };
  }

  return (
    <>
      <header>
        <a className="brand" href="#">
          <img src="/logo.webp" alt="" />
          Uncle Steve
        </a>
        <nav>
          <a href="#">Bosh sahifa</a>
          <a href="#menu">Menyu</a>
          <button onClick={() => open("Biz haqimizda")}>Biz haqimizda</button>
          <button onClick={() => open("Yetkazib berish")}>
            Yetkazib berish
          </button>
        </nav>
        <div className="row">
          <a href="#menu" onClick={() => filter(4)}>
            <Heart />
          </a>
          <button className="green" onClick={() => open("Savat")}>
            <ShoppingBag />
            Savat{" "}
            <span ref={badge} id="count">
              {keys.reduce((s, k) => s + cart[k], 0)}
            </span>
          </button>
        </div>
      </header>
      <section className="hero">
        <canvas data-vapor="" width="320" height="240" className="steam" />
        <div>
          <div className="label">UNCLE STEVE COFFEE</div>
          <h1>
            Har qultumda
            <br />
            <em>yaxshi kayfiyat.</em>
          </h1>
          <p>Issiq qahvangizni siz tanlagan vaqtda yetkazamiz.</p>
          <a className="green" href="#menu">
            Menyuni ko‘rish →
          </a>
        </div>
      </section>
      <main id="menu">
        <div className="row menu">
          <h2>{cat === 4 ? "Sevimlilar" : "Menyumiz"}</h2>
          <div className="filters">
            {["Barchasi", "Issiq ichimliklar", "Pishiriqlar"].map((v, i) => (
              <button
                key={v}
                className={cat === i ? "on" : ""}
                onClick={() => filter(i)}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
        <div className="grid">
          {list.map((p, i) => {
            if (!p || p[6] || (cat && !(cat === 4 ? likes[i] : p[2] === cat)))
              return null;
            const size = sizes[i] || 400,
              key = p[2] === 1 ? i + "-" + size : String(i),
              v = variant(key, list);
            const sold = p[5] != null && qty(i) >= p[5];
            return (
              <article
                key={i}
                onPointerMove={(e) => {
                  if (e.pointerType !== "mouse") return;
                  const a = e.currentTarget,
                    r = a.getBoundingClientRect();
                  a.style.setProperty(
                    "--ry",
                    ((e.clientX - r.left) / r.width - 0.5) * 16 + "deg",
                  );
                  a.style.setProperty(
                    "--rx",
                    (0.5 - (e.clientY - r.top) / r.height) * 12 + "deg",
                  );
                }}
              >
                <button
                  aria-label="Sevimli"
                  className={"heart " + (likes[i] ? "liked" : "")}
                  onClick={(e) => {
                    pulse(e.currentTarget);
                    like({ ...likes, [i]: !likes[i] });
                  }}
                >
                  <Heart />
                </button>
                <div className="productPhoto">
                  <img src={picture(p[3])} alt={p[0]} />
                  {p[2] === 1 && (
                    <canvas
                      data-vapor=""
                      className="mist"
                      width="320"
                      height="240"
                    />
                  )}
                </div>
                <h3>{p[0]}</h3>
                {p[2] === 1 ? (
                  <div className="sizes">
                    {[400, 600, 800].map((s) => (
                      <button
                        key={s}
                        aria-pressed={s === size}
                        onClick={(e) => {
                          resize({ ...sizes, [i]: s });
                          pulse(
                            e.currentTarget
                              .closest("article")
                              .querySelector("b"),
                          );
                        }}
                      >
                        {s} ml
                      </button>
                    ))}
                  </div>
                ) : (
                  <p>{p[4]}</p>
                )}
                <div className="row">
                  <b>{cash(v[1] * 1000)}</b>
                  {sold ? (
                    <small>{p[5] ? "Limit" : "Tugagan"}</small>
                  ) : (
                    <button
                      className="plus"
                      onClick={(e) => {
                        change(key, 1);
                        fly(e.currentTarget.closest("article"));
                      }}
                    >
                      +
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
        {cat === 4 && !Object.values(likes).some(Boolean) && (
          <p>Sevimlilar ro‘yxati bo‘sh.</p>
        )}
      </main>
      <footer>
        <a href="/admin">Boshqaruv paneli</a>© Uncle Steve Coffee
        <button onClick={() => open("Yetkazib berish")}>Yetkazib berish</button>
      </footer>
      <dialog
        ref={dialog}
        onCancel={(e) => {
          if (busy) e.preventDefault();
          else open("");
        }}
      >
        <div className="row">
          <h2>{view}</h2>
          <button disabled={busy} onClick={() => open("")}>
            ✕
          </button>
        </div>
        {view === "Biz haqimizda" && (
          <p>Uncle Steve Coffee — issiq qahva va yangi pishiriqlar.</p>
        )}
        {view === "Yetkazib berish" && (
          <p>
            Toshkent vaqti bilan {times.join(" · ")}. Yetkazib berish bepul.
            To‘lov naqd.
          </p>
        )}
        {view === "Savat" &&
          (keys.length ? (
            <>
              {keys.map((k) => {
                const [name, price, img] = variant(k, list),
                  id = k.split("-")[0];
                return (
                  <div key={k} className="row item">
                    <img src={picture(img)} />
                    <div>
                      {name}
                      <br />
                      {cash(price * cart[k] * 1000)}
                    </div>
                    <button onClick={() => change(k, -1)}>−</button>
                    {cart[k]}
                    <button
                      disabled={list[id][5] != null && qty(id) >= list[id][5]}
                      onClick={() => change(k, 1)}
                    >
                      +
                    </button>
                  </div>
                );
              })}
              <p>Jami {cash(total)}</p>
              {unavailable ? (
                <p>Qoldiq yetmaydi. Miqdorni kamaytiring.</p>
              ) : (
                <button className="green" onClick={() => open("Buyurtma")}>
                  Buyurtma berish
                </button>
              )}
            </>
          ) : (
            <p>Savatingiz bo‘sh.</p>
          ))}
        {view === "Buyurtma" && (
          <form onSubmit={submit}>
            <label>
              Yetkazish kuni
              <select value={delivery} onChange={(e) => select(e.target.value)}>
                {dates.map((d) => (
                  <option
                    key={d}
                    disabled={!times.some((t) => available(d + "T" + t))}
                  >
                    {d}
                  </option>
                ))}
              </select>
            </label>
            <div className="slots" key={delivery}>
              {times.map((t) => (
                <label key={t}>
                  <input
                    name="slot"
                    type="radio"
                    required
                    value={delivery + "T" + t}
                    disabled={!available(delivery + "T" + t)}
                  />
                  <span>{t}</span>
                </label>
              ))}
            </div>
            <label>
              Ismingiz
              <input name="customer" required maxLength={70} />
            </label>
            <label>
              Telefon
              <input
                name="phone"
                required
                placeholder="+998901234567"
                pattern="[+]998[0-9]{9}"
              />
            </label>
            <label>
              Manzil
              <input name="address" required minLength={5} maxLength={250} />
            </label>
            <label>
              Promokod
              <input name="promo" maxLength={20} />
            </label>
            <b>{cash(total)} · Naqd</b>
            <button className="green" disabled={busy}>
              {busy ? "Yuborilmoqda…" : "Tasdiqlash"}
            </button>
            <button type="button" disabled={busy} onClick={() => open("Savat")}>
              Savatga qaytish
            </button>
          </form>
        )}
        {done && view === "Buyurtma saqlandi" && (
          <p>
            #{done.id} · {cash(done.total)}
            <br />
            {done.slot.replace("T", " ")}
          </p>
        )}
        <output>{error}</output>
      </dialog>
    </>
  );
}

