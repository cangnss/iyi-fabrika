// Asks for the state of the factory every two seconds and draws it: a line for
// each machine, all on one clock.
(() => {
  const { STATES, make, draw, icon, number, clock, lasting, told, status, page, demo } = window.fabrika;
  const LEFT = 34, TOP = 8, FLOOR = 60, BAND = 70, THICK = 20;
  const lines = new Map();
  let minutes = 60, seen = null, pointed = null, turn = 0;

  const find = (id) => document.getElementById(id);

  function line() {
    const it = {
      root: make("article"), plate: make("span"), name: make("h2"), state: make("p"), source: make("small", { textContent: "Simülasyon" }),
      svg: draw("svg", { role: "img" }), values: make("dl", { className: "values" }), live: make("a"),
    };
    it.live.append(make("i"), "Canlı veri");
    it.root.append(make("div", { className: "who" }, it.plate, make("div", {}, it.name, it.state, it.source)),
      make("div", { className: "lane" }, it.svg), it.values, it.live);
    it.svg.addEventListener("pointermove", (event) => {
      const box = it.svg.getBoundingClientRect(), x = event.clientX - box.left;
      pointed = x < LEFT || x > box.width ? null : (x - LEFT) / (box.width - LEFT);
      point();
    });
    it.svg.addEventListener("pointerleave", () => { pointed = null; point(); });
    find("machines").append(it.root);
    return it;
  }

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
        svg.append(draw("line", { class: "grid", x1: LEFT, x2: right, y1: it.y(value), y2: it.y(value) }));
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
      svg.append(draw("rect", { class: part.state, x: x(part.from), y: BAND, width: Math.max(1, x(part.to) - x(part.from) - 1), height: THICK }));
    }
    it.hover = draw("g", {});
    svg.append(it.hover);
    const first = machine.readings[0];
    svg.setAttribute("aria-label", `${machine.title}: ${clock(from)} ile ${clock(now)} arasında ${first ? `${first.title.toLocaleLowerCase("tr-TR")} ve ` : ""}durum`);
  }

  function hours() {
    const { now, from } = seen, place = find("hours"), width = place.clientWidth, right = width - 5;
    const step = (minutes === 60 ? (width < 420 ? 20 : 10) : width < 420 ? 120 : 60) * 60000;
    const x = (at) => LEFT + ((at - from) / (now - from)) * (right - LEFT);
    const marks = [];
    for (let at = Math.ceil(from / step) * step; at < now; at += step) {
      if (x(at) > LEFT + 12 && x(at) < right - 62) marks.push(make("span", { textContent: clock(at), style: `left:${x(at)}px` }));
    }
    marks.push(make("span", { textContent: "Şimdi", style: `left:${right - 18}px` }));
    place.replaceChildren(...marks);
  }

  // The moment the pointer is on, in every line at once.
  function point() {
    if (!seen) return;
    document.querySelector("#hours .at")?.remove();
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
      if (it === [...lines.values()][0]) find("hours").append(make("span", { className: "at", textContent: clock(at), style: `left:${Math.min(x, it.svg.clientWidth - 24)}px` }));
    }
  }

  function update(it, machine) {
    it.machine = machine;
    const away = machine.state === "silent" || machine.state === "unknown";
    it.root.className = `machine${away ? " old" : ""}`;
    it.plate.className = `plate ${machine.state}`;
    if (it.kind !== machine.kind) {
      it.plate.replaceChildren(icon(`kind-${machine.kind}`));
      it.kind = machine.kind;
    }
    it.name.textContent = machine.title;
    it.state.textContent = told(machine, seen.now);
    it.state.title = machine.error || "";
    it.source.hidden = !machine.simulated;
    const show = (title, value, unit) => make("div", {}, make("dt", { textContent: title }), make("dd", {}, value, make("small", { textContent: ` ${unit}` })));
    it.values.replaceChildren(...machine.readings.slice(0, 2).map((one) => show(one.title, one.value === null ? "–" : number(one.value, 1), one.unit)));
    if (machine.pieces !== null) it.values.append(show("Bugün", number(machine.pieces, 0), "parça"));
    it.live.className = `live${away ? "" : " flowing"}`;
    it.live.href = page(machine.id);
    it.live.setAttribute("aria-label", `${machine.title}: canlı veri`);
    plot(it);
  }

  function summary(machines) {
    const count = (state) => machines.filter((one) => one.state === state).length;
    const words = { running: "çalışıyor", stopped: "duruyor", silent: "cevap vermiyor" };
    const total = (key) => machines.reduce((sum, one) => sum + (one[key] || 0), 0);
    const all = Object.keys(words).find((state) => machines.length > 1 && count(state) === machines.length);
    const some = Object.keys(words).filter(count).map((state, i) => `${count(state)}${i ? "" : " makine"} ${words[state]}`);
    if (count("unknown")) some.push(`${count("unknown")} makineden veri yok`);
    find("headline").textContent = !machines.length ? "İzlenen makine yok" : all ? `Bütün makineler ${words[all]}` : some.join(", ");
    const watched = total("running") + total("stopped") + total("silent"), bold = (text) => make("b", { textContent: text });
    const rate = Math.round((total("running") / watched) * 100);
    find("today").replaceChildren(...(watched ? ["Bugün ", bold(`${number(total("pieces"), 0)} parça`), " üretildi. Çalışma oranı ",
      bold(`%${rate}`), ", toplam duruş ", bold(lasting(total("stopped") * 1000)), "."] : []));
  }

  function tell(words) {
    const notice = find("notice");
    notice.hidden = !words;
    if (notice.textContent !== (words || "")) notice.textContent = words || "";
  }

  function show() {
    const names = new Set(seen.machines.map((one) => one.name));
    for (const [name, it] of lines) if (!names.has(name)) { it.root.remove(); lines.delete(name); }
    find("machines").querySelector(".empty")?.remove();
    for (const machine of seen.machines) {
      if (!lines.has(machine.name)) lines.set(machine.name, line());
      update(lines.get(machine.name), machine);
    }
    if (!seen.machines.length) {
      const add = make("a", { textContent: "Makine ekle", href: demo ? "yeni.html" : "/makineler/yeni" });
      find("machines").append(make("p", { className: "empty" }, "Burada izlediğin makineler görünür. ", add));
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

  for (const button of document.querySelectorAll(".span button")) {
    button.addEventListener("click", () => {
      minutes = Number(button.dataset.minutes);
      for (const one of document.querySelectorAll(".span button")) one.setAttribute("aria-pressed", String(one === button));
      ask();
    });
  }
  addEventListener("resize", () => { if (seen) show(); });
  ask();
})();
