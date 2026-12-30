// What every page has: the menu, and the words and drawings the pages share.
window.fabrika = (() => {
  const STATES = { running: "Çalışıyor", stopped: "Duruyor", silent: "Cevap yok", unknown: "Veri yok", off: "İzlenmiyor" };
  // The theme's colours for them: a badge, and a dot.
  const BADGE = { running: "badge-success", stopped: "badge-warning", silent: "badge-error", unknown: "badge-soft", off: "badge-ghost" };

  const kept = (key) => { try { return localStorage.getItem(`iyi-fabrika-${key}`); } catch { return null; } };
  const keep = (key, value) => { try { localStorage.setItem(`iyi-fabrika-${key}`, value); } catch { /* until the page is left */ } };
  if (kept("theme")) document.documentElement.dataset.theme = kept("theme");

  const make = (name, props = {}, ...inside) => {
    const node = Object.assign(document.createElement(name), props);
    node.append(...inside);
    return node;
  };
  const draw = (name, props, text) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const key in props) node.setAttribute(key, props[key]);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const icon = (id, size = "size-5") => {
    const node = draw("svg", { class: `sign ${size}`, "aria-hidden": "true" });
    node.append(draw("use", { href: `#${id}` }));
    return node;
  };
  const badge = (state, size = "") => make("span", { className: `badge ${BADGE[state]} ${size} whitespace-nowrap`, textContent: STATES[state] });
  // A number of the day, as daisyUI's stats have it.
  const stat = (title, value, note = "") => make("div", { className: "stat" }, make("div", { className: "stat-title", textContent: title }),
    make("div", { className: "stat-value whitespace-normal text-xl sm:text-2xl 2xl:text-3xl", textContent: value }), make("div", { className: "stat-desc text-sm" }, note));
  // The sign of a machine beside its name, with a line under it.
  const who = (id, title, kind, note) => make("div", { className: "flex items-center gap-3" }, make("span", { className: "grid size-10 flex-none place-items-center rounded-field border border-base-300" }, icon(`kind-${kind}`, "size-7")),
    make("div", { className: "min-w-0" }, make("a", { className: "link-hover block font-semibold wrap-anywhere", href: page(id), textContent: title }), make("div", { className: "text-sm opacity-70" }, note)));
  const number = (value, digits) => value.toLocaleString("tr-TR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const clock = (at, seconds) => new Date(at).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", ...(seconds ? { second: "2-digit" } : {}) });
  const lasting = (ms) => {
    const s = Math.max(0, Math.round(ms / 1000));
    if (s < 60) return `${s} saniye`;
    if (s < 3600) return `${Math.floor(s / 60)} dakika`;
    const rest = Math.floor((s % 3600) / 60);
    return `${Math.floor(s / 3600)} saat${rest ? ` ${rest} dakika` : ""}`;
  };
  // A machine's state in words: "5 dakikadır duruyor".
  const told = (machine, now) => {
    if (machine.read_at === null) return "İlk verisi bekleniyor";
    if (machine.state === "unknown") return `Veri gelmiyor, son veri ${clock(machine.read_at)}`;
    const long = lasting(now - machine.since).replace(/(saniye|dakika|saat)$/, (word) => ({ saniye: "saniyedir", dakika: "dakikadır", saat: "saattir" })[word]);
    return `${long} ${{ running: "çalışıyor", stopped: "duruyor", silent: "cevap vermiyor" }[machine.state]}`;
  };

  // The demo without a server brings its own answers.
  const demo = window.demo;
  const ask = async (path) => {
    const got = await fetch(path, { cache: "no-store", headers: { Accept: "application/json" }, signal: AbortSignal.timeout(5000) });
    // Signed out meanwhile: the page itself leads to the sign-in page, and back.
    if (got.status === 401) location.reload();
    if (!got.ok) throw new Error(got.status);
    return got.json();
  };
  // What the one who signed in may do. The server asks again.
  const may = (what) => ({ reasons: ["operator", "manager"], manage: ["manager"] })[what].includes(document.body.dataset.role);
  const people = (wish) => ask(`/kullanicilar/liste?${new URLSearchParams(wish)}`);
  const status = async (back, id) => (demo ? demo.status(back, id) : ask(`/durum?dakika=${back}${id ? `&makine=${id}` : ""}`));
  const flow = async (id, after) => (demo ? demo.flow(id, after) : ask(`/makineler/${id}/akis${after ? `?sonra=${after}` : ""}`));
  const stops = async ({ days, machine, why, page, size, sort, down }) => (demo ? demo.stops({ days, machine, why, page, size, sort, down })
    : ask(`/duruslar/liste?${new URLSearchParams({ gun: days, makine: machine, neden: why, sayfa: page, adet: size, sirala: sort, yon: down ? "azalan" : "artan" })}`));
  const machines = async ({ words, kind, state, page, size, sort, down }) => (demo ? demo.machines({ words, kind, state, page, size, sort, down })
    : ask(`/makineler/liste?${new URLSearchParams({ ara: words, tur: kind, durum: state, sayfa: page, adet: size, sirala: sort, yon: down ? "azalan" : "artan" })}`));
  const reason = async (id, kind, token) => {
    if (demo) return demo.reason(id, kind);
    const got = await fetch(`/duruslar/${id}`, { method: "PATCH", headers: { "X-CSRF-Token": token, Accept: "application/json" }, body: new URLSearchParams({ neden: kind }), signal: AbortSignal.timeout(5000) });
    if (!got.ok) throw new Error(got.status);
    return got.json();
  };
  const edit = (id) => (demo ? `duzenle.html?id=${id}` : `/makineler/${id}`);
  const page = (id) => (demo ? `canli.html?id=${id}` : `/makineler/${id}/canli`);

  // Wide, the menu is open or shrunk to its signs, and stays so; narrow, it
  // lies over the page and begins closed. Called where the checkbox is, before
  // the page is drawn.
  const menu = () => {
    const box = document.getElementById("menu"), wide = matchMedia("(min-width: 64rem)");
    const set = () => { box.checked = wide.matches && kept("menu") !== "folded"; };
    set();
    wide.addEventListener("change", set);
    box.addEventListener("change", () => {
      if (wide.matches) keep("menu", box.checked ? "open" : "folded");
      setTimeout(() => dispatchEvent(new Event("resize")), 350);
    });
    addEventListener("keydown", (event) => { if (event.key === "Escape" && !wide.matches) box.checked = false; });
  };
  addEventListener("DOMContentLoaded", () => {
    document.getElementById("theme")?.addEventListener("click", () => {
      const root = document.documentElement, dark = root.dataset.theme ? root.dataset.theme === "business" : matchMedia("(prefers-color-scheme: dark)").matches;
      root.dataset.theme = dark ? "corporate" : "business";
      keep("theme", root.dataset.theme);
    });
  });
  const tell = (words) => {
    const notice = document.getElementById("notice");
    notice.hidden = !words;
    if (notice.textContent !== (words || "")) notice.textContent = words || "";
  };

  return { STATES, make, draw, icon, badge, stat, who, number, clock, lasting, told, status, flow, stops, reason, machines, people, may, page, edit, demo, menu, tell };
})();
