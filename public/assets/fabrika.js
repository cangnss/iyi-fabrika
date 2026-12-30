// What every page has: the menu, and the words and drawings the pages share.
window.fabrika = (() => {
  const STATES = { running: "Çalışıyor", stopped: "Duruyor", silent: "Cevap yok", unknown: "Veri yok" };
  const KEY = "iyi-fabrika-menu", root = document.documentElement, narrow = matchMedia("(max-width: 60rem)");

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
  const icon = (id) => {
    const node = draw("svg", { "aria-hidden": "true" });
    node.append(draw("use", { href: `#${id}` }));
    return node;
  };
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
    const got = await fetch(path, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!got.ok) throw new Error(got.status);
    return got.json();
  };
  const status = async (back, id) => (demo ? demo.status(back, id) : ask(`/durum?dakika=${back}${id ? `&makine=${id}` : ""}`));
  const flow = async (id, after) => (demo ? demo.flow(id, after) : ask(`/makineler/${id}/akis${after ? `?sonra=${after}` : ""}`));
  const page = (id) => (demo ? `canli.html?id=${id}` : `/makineler/${id}/canli`);

  // Wide, the menu shrinks to its signs and stays so; narrow, it lies over the
  // page until it is closed.
  let folded = false;
  try { folded = localStorage.getItem(KEY) === "folded"; } catch { /* open */ }
  const set = (open) => {
    root.dataset.menu = narrow.matches ? (open ? "over" : "away") : open ? "open" : "folded";
    for (const button of document.querySelectorAll("[data-menu-toggle]")) {
      button.setAttribute("aria-expanded", String(open));
      button.setAttribute("aria-label", open ? (narrow.matches ? "Menüyü kapat" : "Menüyü daralt") : "Menüyü aç");
    }
  };
  const isOpen = () => root.dataset.menu === "open" || root.dataset.menu === "over";
  set(narrow.matches ? false : !folded);
  narrow.addEventListener("change", () => set(narrow.matches ? false : !folded));
  addEventListener("DOMContentLoaded", () => {
    set(isOpen());
    const strip = document.querySelector(".strip [data-menu-toggle]"), inside = document.querySelector(".menu [data-menu-toggle]");
    const toggle = () => {
      const open = !isOpen();
      set(open);
      if (narrow.matches) (open ? inside : strip).focus();
      else {
        folded = !open;
        try { localStorage.setItem(KEY, folded ? "folded" : "open"); } catch { /* until the page is left */ }
      }
      dispatchEvent(new Event("resize"));
    };
    strip.addEventListener("click", toggle);
    inside.addEventListener("click", toggle);
    document.querySelector("[data-menu-shade]").addEventListener("click", toggle);
    addEventListener("keydown", (event) => { if (event.key === "Escape" && root.dataset.menu === "over") toggle(); });
  });

  // The list goes on by itself.
  addEventListener("DOMContentLoaded", () => {
    if (!document.getElementById("park")) return;
    const look = async () => {
      try {
        for (const one of (await status(60)).machines) {
          const row = document.querySelector(`#park [data-id="${one.id}"]`);
          if (!row) continue;
          row.querySelector(".plate").className = `plate ${one.state}`;
          row.querySelector(".how").textContent = STATES[one.state];
        }
      } catch { /* what is there stays */ }
      setTimeout(look, 3000);
    };
    look();
  });

  return { STATES, make, draw, icon, number, clock, lasting, told, status, flow, page, demo };
})();
