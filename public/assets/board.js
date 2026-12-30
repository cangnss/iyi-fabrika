// Asks for the state of the factory every two seconds and draws it: a table with
// a line for each machine, all on one clock.
(() => {
  const { STATES, make, draw, badge, stat, who, number, clock, lasting, told, status, page, tell, grid: table } = window.fabrika;
  const LEFT = 34, TOP = 8, FLOOR = 60, BAND = 70, THICK = 20;
  const lines = new Map();
  let minutes = 60, seen = null, pointed = null, turn = 0;

  const find = (id) => document.getElementById(id);

  const hoursHead = make("div", { id: "hours", className: "relative h-5 font-normal tabular-nums" });
  const RIGHT = "text-right whitespace-nowrap tabular-nums";
  const grid = table(find("machines"), {
    columns: [{ title: "Makine", className: "md:min-w-56" }, { title: "Durum" }, { title: "Zaman", head: hoursHead, className: "hidden w-full min-w-80 md:table-cell" },
      { title: "Sıcaklık", className: `hidden sm:table-cell ${RIGHT}` }, { title: "Güç / basınç", className: `hidden 2xl:table-cell ${RIGHT}` }, { title: "Bugün", className: `hidden sm:table-cell ${RIGHT}` }, { title: "", className: "hidden sm:table-cell" }],
    empty: "İzlenen makine yok. Makineler sayfasından ekleyebilirsin.",
    row: (machine) => {
      const it = { note: make("span"), who: make("div"), state: make("div"), svg: draw("svg", { class: "chart", role: "img", height: 92 }), values: [make("span"), make("span"), make("span")],
        live: make("a", { className: "btn btn-sm btn-primary btn-soft whitespace-nowrap" }, make("span", { className: "status status-info animate-pulse" }), "Canlı veri") };
      it.svg.addEventListener("pointermove", (event) => {
        const box = it.svg.getBoundingClientRect(), x = event.clientX - box.left;
        pointed = x < LEFT || x > box.width ? null : (x - LEFT) / (box.width - LEFT);
        point();
      });
      it.svg.addEventListener("pointerleave", () => { pointed = null; point(); });
      it.cells = [it.who, it.state, it.svg, ...it.values, it.live];
      it.fill = (one) => update(it, one);
      lines.set(machine.id, it);
      return it;
    },
    change: () => { if (seen) show(); },
  });

  // What the machine did from *from* on, with what nobody saw in between.
  function parts(machine, from, now) {
    const list = [];
    let reached = from;
    for (const period of machine.periods) {
      const start = Math.max(period.from, from);
      if (start - reached > 1000) list.push({ state: "unknown", from: reached, to: start });
      list.push({ state: period.state, from: start, to: period.to });
      reached = period.to;
    }
    // The last reading is always a moment old.
    if (machine.state === "unknown" || !list.length) list.push({ state: "unknown", from: reached, to: now });
    else list[list.length - 1].to = now;
    return list;
  }

  function plot(it) {
    const { machine, svg } = it, { now, from } = seen;
    // Not shown on a narrow screen.
    it.hover = null;
    if (!svg.clientWidth) return;
    const width = Math.max(200, svg.clientWidth), right = width - 5;
    const x = (at) => LEFT + ((at - from) / (now - from)) * (right - LEFT);
    svg.setAttribute("viewBox", `0 0 ${width} 92`);
    svg.replaceChildren();
    it.x = x;
    it.points = machine.minutes.filter((one) => one.at + 60000 >= from).map((one) => ({ ...one, mid: Math.max(from, Math.min(one.at + 30000, now)) }));
    if (it.points.length) {
      let low = Math.min(...it.points.map((one) => one.mean)), high = Math.max(...it.points.map((one) => one.mean));
      // At least ten apart, or a tenth of a degree looks like a mountain.
      const middle = (low + high) / 2, half = Math.max(5, (high - low) / 2);
      low = Math.floor((middle - half) / 5) * 5;
      high = Math.ceil((middle + half) / 5) * 5;
      it.y = (value) => FLOOR - ((value - low) / (high - low)) * (FLOOR - TOP);
      for (const value of [low, high]) {
        svg.append(draw("line", { class: "grid-line", x1: LEFT, x2: right, y1: it.y(value), y2: it.y(value) }));
        svg.append(draw("text", { x: LEFT - 6, y: it.y(value) + 4, "text-anchor": "end" }, number(value, 0)));
      }
      let path = "", before = null;
      for (const one of it.points) {
        path += `${before !== null && one.at - before <= 60000 ? "L" : "M"}${x(one.mid).toFixed(1)} ${it.y(one.mean).toFixed(1)}`;
        before = one.at;
      }
      const end = it.points[it.points.length - 1];
      svg.append(draw("path", { class: "trace", d: path }), draw("circle", { class: "dot", cx: x(end.mid), cy: it.y(end.mean), r: 4 }));
    } else {
      svg.append(draw("text", { x: LEFT, y: 38 }, "İlk veri bekleniyor"));
    }
    it.parts = parts(machine, from, now);
    for (const part of it.parts) {
      svg.append(draw("rect", { class: `s-${part.state}`, x: x(part.from), y: BAND, width: Math.max(1, x(part.to) - x(part.from) - 1), height: THICK }));
    }
    it.hover = draw("g", {});
    svg.append(it.hover);
    const first = machine.readings[0];
    svg.setAttribute("aria-label", `${machine.title}: ${clock(from)} ile ${clock(now)} arasında ${first ? `${first.title.toLocaleLowerCase("tr-TR")} ve ` : ""}durum`);
  }

  function hours() {
    const { now, from } = seen, place = hoursHead, width = place.clientWidth, right = width - 5;
    if (!width) return;
    const step = (minutes === 60 ? (width < 420 ? 20 : 10) : width < 420 ? 120 : 60) * 60000;
    const x = (at) => LEFT + ((at - from) / (now - from)) * (right - LEFT);
    const marks = [];
    for (let at = Math.ceil(from / step) * step; at < now; at += step) {
      if (x(at) > LEFT + 12 && x(at) < right - 62) marks.push(make("span", { className: "absolute -translate-x-1/2", textContent: clock(at), style: `left:${x(at)}px` }));
    }
    marks.push(make("span", { className: "absolute -translate-x-1/2", textContent: "Şimdi", style: `left:${right - 18}px` }));
    place.replaceChildren(...marks);
  }

  // The moment the pointer is on, in every line at once.
  function point() {
    if (!seen) return;
    hoursHead.querySelector("[data-at]")?.remove();
    const at = pointed === null ? null : seen.from + pointed * (seen.now - seen.from);
    for (const it of lines.values()) {
      if (!it.hover) continue;
      it.hover.replaceChildren();
      if (at === null) continue;
      const x = it.x(at), part = it.parts.find((one) => at >= one.from && at <= one.to);
      const near = it.points.find((one) => at >= one.at && at < one.at + 60000), first = it.machine.readings[0];
      it.hover.append(draw("line", { class: "cross", x1: x, x2: x, y1: 0, y2: BAND + THICK }));
      if (near) it.hover.append(draw("circle", { class: "dot", cx: it.x(near.mid), cy: it.y(near.mean), r: 4 }));
      const words = STATES[part ? part.state : "unknown"] + (near && first ? `, ${number(near.mean, 1)} ${first.unit}` : "");
      const late = x > it.svg.clientWidth - 170;
      it.hover.append(draw("text", { class: "halo", x: late ? x - 8 : x + 8, y: 15, "text-anchor": late ? "end" : "start" }, words));
      if (!hoursHead.querySelector("[data-at]")) {
        const mark = make("span", { className: "badge badge-primary absolute -top-0.5 -translate-x-1/2", textContent: clock(at), style: `left:${Math.min(x, it.svg.clientWidth - 28)}px` });
        mark.dataset.at = "";
        hoursHead.append(mark);
      }
    }
  }

  function update(it, machine) {
    it.machine = machine;
    const words = `${machine.title} ${machine.kind} ${machine.simulated}`;
    if (it.words !== words) {
      it.words = words;
      it.who.replaceChildren(who(machine.id, machine.title, machine.kind, make("span", {}, it.note, machine.simulated ? make("span", { className: "block text-xs", textContent: "Simülasyon" }) : "")));
      it.live.href = page(machine.id);
      it.live.setAttribute("aria-label", `${machine.title}: canlı veri`);
    }
    it.note.textContent = told(machine, seen.now);
    it.note.title = machine.error || "";
    it.state.replaceChildren(badge(machine.state));
    const [first, second] = machine.readings, value = (one) => (!one || one.value === null ? "–" : [make("b", { className: "text-lg", textContent: number(one.value, 1) }), ` ${one.unit}`]);
    it.values[0].replaceChildren(...[value(first)].flat());
    it.values[1].replaceChildren(...[value(second)].flat());
    it.values[2].replaceChildren(...(machine.pieces === null ? ["–"] : [make("b", { className: "text-lg", textContent: number(machine.pieces, 0) }), " parça"]));
  }

  function summary(machines) {
    const count = (state) => machines.filter((one) => one.state === state).length, total = (key) => machines.reduce((sum, one) => sum + (one[key] || 0), 0);
    const watched = total("running") + total("stopped") + total("silent");
    const others = [["stopped", "duruyor"], ["silent", "cevap vermiyor"], ["unknown", "veri göndermiyor"]].filter(([state]) => count(state)).map(([state, words]) => `${count(state)} ${words}`);
    find("figures").replaceChildren(stat("Çalışan makine", `${count("running")} / ${machines.length}`, others.join(", ") || "hepsi çalışıyor"), stat("Üretilen parça", number(total("pieces"), 0), "bugün"),
      stat("Çalışma oranı", watched ? `%${Math.round((total("running") / watched) * 100)}` : "–", "bugün izlenen sürede"), stat("Toplam duruş", lasting(total("stopped") * 1000), "bugün, bütün makineler"));
  }

  function show() {
    grid.cut(seen.machines);
    for (const [id, it] of lines) if (!it.root.isConnected) lines.delete(id);
    // Once they are in the page, and have their width.
    for (const it of lines.values()) plot(it);
    for (const button of document.querySelectorAll("[data-minutes]")) {
      const on = Number(button.dataset.minutes) === minutes;
      button.classList.toggle("btn-primary", on);
      button.setAttribute("aria-pressed", String(on));
    }
    hours();
    summary(seen.machines);
    point();
  }

  async function ask() {
    const mine = ++turn;
    try {
      const said = await status(minutes);
      if (mine !== turn) return;
      seen = { now: said.now, from: said.now - said.back * 60000, machines: said.machines };
      show();
      const away = said.machines.length > 0 && said.machines.every((one) => one.state === "unknown" && one.read_at !== null);
      tell(away ? "Hiçbir makineden veri gelmiyor. Toplayıcı, broker ve kaydedici çalışıyor mu?" : null);
    } catch (error) {
      if (mine !== turn) return;
      tell(seen ? `Siteye ulaşılamıyor. Görünen bilgiler ${clock(seen.now)} saatinden.` : "Siteye ulaşılamıyor.");
    }
    setTimeout(() => { if (mine === turn) ask(); }, 2000);
  }

  for (const button of document.querySelectorAll("[data-minutes]")) {
    button.addEventListener("click", () => {
      minutes = Number(button.dataset.minutes);
      ask();
    });
  }
  addEventListener("resize", () => { if (seen) show(); });
  ask();
})();
