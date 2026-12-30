// Asks /durum every two seconds and draws what it says.
(() => {
  const STATES = { running: "Çalışıyor", stopped: "Duruyor", silent: "Cevap yok", unknown: "Veri yok" };
  const SIGNS = { running: "▶", stopped: "⏸", silent: "✕", unknown: "?" };
  const W = 400, LEFT = 34, RIGHT = 392, TOP = 8, FLOOR = 96, STRIP = 108, THICK = 14, H = 140;
  const cards = new Map();
  let ahead = 0; // how far the server's clock is ahead of this one's
  let last = null;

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
  const number = (value, digits) => value.toLocaleString("tr-TR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const clock = (at) => new Date(at).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  const lasting = (ms) => {
    const s = Math.max(0, Math.round(ms / 1000));
    if (s < 60) return `${s} sn`;
    if (s < 3600) return `${Math.floor(s / 60)} dk`;
    return `${Math.floor(s / 3600)} sa ${Math.floor((s % 3600) / 60)} dk`;
  };

  function card(machine) {
    const it = {
      root: make("article", { className: "machine" }),
      state: make("p", { className: "state" }),
      values: make("dl", { className: "values" }),
      caption: make("h3"),
      svg: draw("svg", { viewBox: `0 0 ${W} ${H}`, role: "img" }),
      tip: make("div", { className: "tip", hidden: true }),
      rows: make("tbody"),
      table: null, name: make("h2"), tag: make("span", { className: "tag", textContent: "Simülasyon" }), measure: make("th", { scope: "col" }), at: null,
    };
    it.table = make("details", {}, make("summary", { textContent: "Tablo olarak göster" }),
      make("div", { className: "rows" }, make("table", {}, make("thead", {}, make("tr", {},
        make("th", { scope: "col", textContent: "Dakika" }), it.measure,
        make("th", { scope: "col", textContent: "En düşük" }), make("th", { scope: "col", textContent: "En yüksek" }))), it.rows)));
    it.table.addEventListener("toggle", () => fill(it));
    it.root.append(it.tag, it.name, it.state, it.values, make("div", { className: "plot" }, it.caption, it.svg, it.tip), it.table);
    it.svg.addEventListener("pointermove", (event) => {
      const box = it.svg.getBoundingClientRect();
      it.at = ((event.clientX - box.left) / box.width) * W;
      point(it);
    });
    it.svg.addEventListener("pointerleave", () => { it.at = null; point(it); });
    document.getElementById("machines").append(it.root);
    return it;
  }

  // The times of the periods, with what nobody saw in between.
  function strip(it) {
    const { machine, from, now } = it;
    const parts = [];
    let reached = from;
    for (const period of machine.periods) {
      const start = Math.max(period.from, from);
      if (start - reached > 1000) parts.push({ state: "unknown", from: reached, to: start });
      parts.push({ state: period.state, from: start, to: period.to });
      reached = period.to;
    }
    // The last reading is always a moment old.
    if (machine.state === "unknown") parts.push({ state: "unknown", from: reached, to: now });
    else if (parts.length) parts[parts.length - 1].to = now;
    return parts;
  }

  function plot(it) {
    const { machine, from, now, svg } = it;
    const x = (at) => LEFT + ((at - from) / (now - from)) * (RIGHT - LEFT);
    svg.replaceChildren();
    const points = machine.minutes.filter((one) => one.at + 30000 >= from);
    let low = Math.min(...points.map((one) => one.mean)), high = Math.max(...points.map((one) => one.mean));
    if (points.length) {
      // At least ten apart, or a tenth of a degree looks like a mountain.
      const middle = (low + high) / 2, half = Math.max(5, (high - low) / 2);
      low = Math.floor((middle - half) / 5) * 5;
      high = Math.ceil((middle + half) / 5) * 5;
    }
    const y = (value) => FLOOR - ((value - low) / (high - low)) * (FLOOR - TOP);
    it.x = x; it.y = y; it.points = points;
    if (points.length) {
      for (const value of [low, (low + high) / 2, high]) {
        svg.append(draw("line", { class: "grid", x1: LEFT, x2: RIGHT, y1: y(value), y2: y(value) }));
        svg.append(draw("text", { x: LEFT - 6, y: y(value) + 4, "text-anchor": "end" }, number(value, Number.isInteger(value) ? 0 : 1)));
      }
      let path = "", before = null;
      for (const one of points) {
        const at = Math.min(one.at + 30000, now);
        path += `${before !== null && one.at - before <= 60000 ? "L" : "M"}${x(at).toFixed(1)} ${y(one.mean).toFixed(1)}`;
        before = one.at;
      }
      svg.append(draw("path", { class: "warmth", d: path }));
      const end = points[points.length - 1];
      svg.append(draw("circle", { class: "dot", cx: x(Math.min(end.at + 30000, now)), cy: y(end.mean), r: 4 }));
    } else {
      svg.append(draw("text", { x: (LEFT + RIGHT) / 2, y: 56, "text-anchor": "middle" }, "Henüz veri yok"));
    }
    it.parts = strip(it);
    for (const part of it.parts) {
      const start = x(part.from), end = x(part.to);
      svg.append(draw("rect", { class: part.state, x: start, y: STRIP, width: Math.max(1, end - start - 1), height: THICK }));
    }
    for (const [at, anchor] of [[from, "start"], [(from + now) / 2, "middle"], [now, "end"]]) {
      svg.append(draw("text", { x: x(at), y: H - 4, "text-anchor": anchor }, clock(at)));
    }
    it.hover = draw("g", {});
    svg.append(it.hover);
    const first = machine.readings[0];
    svg.setAttribute("aria-label", `${machine.title}: ${first ? first.title : ""} ve durum`);
    point(it);
  }

  // What was at the place the pointer is on.
  function point(it) {
    if (!it.hover) return;
    it.hover.replaceChildren();
    if (it.at === null || it.at < LEFT || it.at > RIGHT) { it.tip.hidden = true; return; }
    const at = it.from + ((it.at - LEFT) / (RIGHT - LEFT)) * (it.now - it.from);
    const part = it.parts.find((one) => at >= one.from && at <= one.to);
    const near = it.points.find((one) => at >= one.at && at < one.at + 60000);
    const first = it.machine.readings[0];
    it.hover.append(draw("line", { class: "cross", x1: it.at, x2: it.at, y1: TOP, y2: STRIP + THICK }));
    const words = [clock(at), STATES[part ? part.state : "unknown"]];
    if (near && first) {
      it.hover.append(draw("circle", { class: "dot", cx: it.x(Math.min(near.at + 30000, it.now)), cy: it.y(near.mean), r: 4 }));
      words.push(`${number(near.mean, 1)} ${first.unit}`);
    }
    it.tip.textContent = words.join(" · ");
    it.tip.hidden = false;
    const wide = it.svg.clientWidth, place = (it.at / W) * wide;
    it.tip.style.left = `${Math.max(0, Math.min(wide - it.tip.offsetWidth, place + 10))}px`;
  }

  function fill(it) {
    if (!it.table.open) return;
    it.rows.replaceChildren(...it.points.slice().reverse().map((one) => make("tr", {},
      make("td", { textContent: clock(one.at) }), ...[one.mean, one.low, one.high].map((value) => make("td", { textContent: number(value, 1) })))));
  }

  function update(it, machine, now, back) {
    // A machine that is new here is shown from its first reading on.
    const begun = machine.periods.length ? machine.periods[0].from : now;
    const minutes = Math.min(back, Math.max(5, Math.ceil((now - begun) / 60000)));
    Object.assign(it, { machine, now, from: now - minutes * 60000 });
    const span = minutes === 60 ? "son bir saat" : `son ${minutes} dakika`;
    const state = machine.state;
    it.root.className = `machine ${state}${state === "silent" || state === "unknown" ? " old" : ""}`;
    it.name.textContent = machine.title;
    it.tag.hidden = !machine.simulated;
    const since = state === "unknown" ? machine.read_at : machine.since;
    const words = since === null ? "ilk veri bekleniyor" : state === "unknown" ? `son veri ${clock(since)}` : lasting(now - since);
    it.state.replaceChildren(make("b", { textContent: `${SIGNS[state]} ${STATES[state]}` }), ` · ${words}`);
    it.state.title = machine.error || "";
    const show = (title, value, unit) => make("div", {}, make("dt", { textContent: title }), make("dd", {}, value, make("small", { textContent: ` ${unit}` })));
    it.values.replaceChildren(...machine.readings.slice(0, 2).map((one) => show(one.title, one.value === null ? "–" : number(one.value, 1), one.unit)));
    if (machine.pieces !== null) it.values.append(show("Bugün üretilen", number(machine.pieces, 0), "adet"));
    const first = machine.readings[0];
    it.caption.textContent = first ? `${first.title} (${first.unit}) ve durum, ${span}` : `Durum, ${span}`;
    it.measure.textContent = first ? first.title : "";
    plot(it);
    fill(it);
  }

  function figures(machines) {
    const total = (key) => machines.reduce((sum, one) => sum + (one[key] || 0), 0);
    const seen = total("running") + total("stopped") + total("silent");
    const list = [
      [`${machines.filter((one) => one.state === "running").length} / ${machines.length}`, "Çalışan makine", "şu anda"],
      [number(total("pieces"), 0), "Üretilen parça", "bugün"],
      [seen ? `%${number((total("running") / seen) * 100, 0)}` : "–", "Çalışma oranı", "bugün izlenen sürede"],
      [lasting(total("stopped") * 1000), "Toplam duruş", "bugün, bütün makineler"],
    ];
    document.getElementById("figures").replaceChildren(...list.map(([value, title, note]) =>
      make("div", { className: "figure" }, make("span", { textContent: title }), make("b", { textContent: value }), make("small", { textContent: note }))));
  }

  function tell(words) {
    const notice = document.getElementById("notice");
    notice.hidden = !words;
    if (notice.textContent !== (words || "")) notice.textContent = words || "";
  }

  async function ask() {
    try {
      const answer = await fetch("/durum", { cache: "no-store", signal: AbortSignal.timeout(5000) });
      if (!answer.ok) throw new Error(answer.status);
      const said = await answer.json();
      ahead = said.now - Date.now();
      last = said.now;
      const names = new Set(said.machines.map((one) => one.name));
      for (const [name, it] of cards) if (!names.has(name)) { it.root.remove(); cards.delete(name); }
      for (const machine of said.machines) {
        if (!cards.has(machine.name)) cards.set(machine.name, card(machine));
        update(cards.get(machine.name), machine, said.now, said.back);
      }
      figures(said.machines);
      const away = said.machines.length > 0 && said.machines.every((one) => one.state === "unknown" && one.read_at !== null);
      tell(!said.machines.length ? "İzlenen makine yok. Makineler sayfasından ekleyebilirsin." : away ? "Hiçbir makineden veri gelmiyor. Toplayıcı, broker ve kaydedici çalışıyor mu?" : null);
    } catch (error) {
      tell(last ? `Siteye ulaşılamıyor. Görünen bilgiler ${clock(last)} saatinden.` : "Siteye ulaşılamıyor.");
    }
    setTimeout(ask, 2000);
  }

  setInterval(() => { document.getElementById("clock").textContent = new Date(Date.now() + ahead).toLocaleTimeString("tr-TR"); }, 500);
  ask();
})();
