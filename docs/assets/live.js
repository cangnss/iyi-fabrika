// One machine, message by message: asks for the new ones every second.
(() => {
  const { STATES, make, draw, icon, badge, stat, number, clock, lasting, told, status, flow, edit, demo, tell, grid: table } = window.fabrika;
  const find = (id) => document.getElementById(id);
  const id = find("live").dataset.id || new URLSearchParams(location.search).get("id");
  const LONGEST = 300000, SHORTEST = 20000, LEFT = 40, TOP = 8;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const lanes = new Map();
  let messages = [], readings = [], last = 0, ahead = null, paused = false, failed = 0;
  // All lanes run on one clock: the time at their right edge when they were
  // drawn, how much of it they show, and where the pointer is.
  let base = 0, span = SHORTEST, width = 0, right = 0, scale = 0, pointed = null;
  // Messages are a second or two on their way; the edge waits for them, so that
  // the line runs on evenly.
  const LATE = 2500;
  const edge = () => Date.now() + ahead - LATE;

  const x = (at) => right + (at - base) * scale;

  function lane(name, height) {
    const it = { name, height, title: make("dt", { className: "text-sm opacity-70" }), value: make("dd", { className: "text-3xl font-semibold whitespace-nowrap" }), svg: draw("svg", { class: "chart", viewBox: `0 0 600 ${height}`, height }), rect: draw("rect", { x: LEFT, y: 0, height }), move: draw("g", {}), grid: draw("g", {}), over: draw("g", {}) };
    const mask = draw("clipPath", { id: `clip-${name}` }), inside = draw("g", { "clip-path": `url(#clip-${name})` });
    mask.append(it.rect);
    inside.append(it.move);
    it.svg.append(mask, it.grid, inside, it.over);
    it.root = make("div", { className: "grid gap-x-4 gap-y-1 sm:grid-cols-[9rem_minmax(0,1fr)]" }, make("dl", { className: "flex items-baseline justify-between sm:block" }, it.title, it.value), it.svg);
    it.svg.addEventListener("pointermove", (event) => { pointed = event.clientX - it.svg.getBoundingClientRect().left; point(); });
    it.svg.addEventListener("pointerleave", () => { pointed = null; point(); });
    return it;
  }

  // Draws every lane once for each message; `slide` moves them in between.
  function plot() {
    const any = lanes.values().next().value;
    if (!any || !messages.length) return;
    base = edge();
    // It grows with what there is, so that a new machine's is not empty.
    span = Math.min(LONGEST, Math.max(SHORTEST, base - messages[0].at));
    width = Math.max(240, any.svg.clientWidth);
    right = width - 6;
    scale = (right - LEFT) / span;
    for (const it of lanes.values()) {
      it.svg.setAttribute("viewBox", `0 0 ${width} ${it.height}`);
      it.rect.setAttribute("width", right - LEFT);
      it.grid.replaceChildren();
      it.move.replaceChildren();
      if (it.name === "state") states(it);
      else line(it);
    }
    slide();
    point();
  }

  function line(it) {
    const reading = readings.find((one) => one.name === it.name), points = messages.filter((one) => one.values[it.name] !== undefined && one.at >= base - span - 10000);
    it.title.textContent = reading.title;
    it.value.replaceChildren(reading.value === null ? "–" : number(reading.value, 1), make("span", { className: "text-base font-normal opacity-70", textContent: ` ${reading.unit}` }));
    it.svg.setAttribute("role", "img");
    it.svg.setAttribute("aria-label", `${reading.title}, son ${lasting(span)}`);
    if (!points.length) return;
    const all = points.map((one) => one.values[it.name]), most = Math.max(...all), least = Math.min(...all), middle = (most + least) / 2;
    const half = Math.max(1, Math.abs(most) * 0.05, (most - least) / 2) * 1.12, low = middle - half, high = middle + half, floor = it.height - 8;
    const step = [0.5, 1, 2, 5, 10, 20, 50, 100, 200].find((one) => (high - low) / one <= 4) || 500;
    it.y = (value) => floor - ((value - low) / (high - low)) * (floor - TOP);
    for (let value = Math.ceil(low / step) * step; value <= high; value += step) {
      it.grid.append(draw("line", { class: "grid-line", x1: LEFT, x2: right, y1: it.y(value), y2: it.y(value) }),
        draw("text", { x: LEFT - 7, y: it.y(value) + 4, "text-anchor": "end" }, number(Math.abs(value) < step / 10 ? 0 : value, step < 1 ? 1 : 0)));
    }
    let path = "", before = null;
    for (const one of points) {
      path += `${before !== null && one.at - before <= 5000 ? "L" : "M"}${x(one.at).toFixed(1)} ${it.y(one.values[it.name]).toFixed(1)}`;
      before = one.at;
    }
    it.move.append(draw("path", { class: "trace", d: path }));
  }

  function states(it) {
    it.title.textContent = "Durum";
    const bands = [];
    for (const one of messages) {
      const now = bands[bands.length - 1], near = now && one.at - now.to <= 15000;
      if (near) now.to = one.at;
      if (!near || now.state !== one.state) bands.push({ state: one.state, from: one.at, to: one.at });
    }
    it.move.append(...bands.map((one, i) => draw("rect", { class: `s-${one.state}`, x: x(one.from), y: 0, height: 20,
      width: Math.max(1, (one.to - one.from + (i === bands.length - 1 ? 15000 : 0)) * scale) })));
    const step = span > 150000 ? 60000 : width < 500 ? 30000 : span > 60000 ? 15000 : 5000;
    for (let at = Math.ceil((base - span) / step) * step; at < base + step; at += step) {
      it.move.append(draw("text", { x: x(at), y: it.height - 4, "text-anchor": "middle" }, clock(at, step < 60000)));
    }
  }

  function slide() {
    const by = `translate(${(-(edge() - base) * scale).toFixed(2)} 0)`;
    for (const it of lanes.values()) it.move.setAttribute("transform", by);
  }

  // The message nearest to the pointer, in every lane.
  function point() {
    for (const it of lanes.values()) it.over.replaceChildren();
    if (pointed === null || pointed < LEFT || pointed > right || !scale) return;
    const at = edge() - (right - pointed) / scale;
    const near = messages.reduce((best, one) => (!best || Math.abs(one.at - at) < Math.abs(best.at - at) ? one : best), null);
    if (!near || Math.abs(near.at - at) > 5000) return;
    const late = pointed > width - 150, words = { class: "halo", x: late ? pointed - 9 : pointed + 9, "text-anchor": late ? "end" : "start" };
    for (const it of lanes.values()) {
      it.over.append(draw("line", { class: "cross", x1: pointed, x2: pointed, y1: 0, y2: it.name === "state" ? 20 : it.height }));
      if (it.name === "state") { it.over.append(draw("text", { ...words, y: it.height - 4 }, clock(near.at, true))); continue; }
      const value = near.values[it.name], reading = readings.find((one) => one.name === it.name);
      if (value !== undefined && it.y) it.over.append(draw("circle", { class: "dot", cx: pointed, cy: it.y(value), r: 4 }));
      it.over.append(draw("text", { ...words, y: 16 }, value === undefined ? STATES[near.state] : `${number(value, 1)} ${reading.unit}`));
    }
  }

  // The messages as a table: its columns are what the machine measures.
  let list = null, shape = "", newest = Infinity;
  function rows() {
    const counts = messages.some((one) => one.counter !== null), now = JSON.stringify([readings.map((one) => [one.title, one.unit]), counts]);
    if (now !== shape) {
      const right = "text-right tabular-nums whitespace-nowrap", old = list;
      shape = now;
      find("messages").replaceChildren();
      list = table(find("messages"), {
        columns: [{ title: "Saat", className: "tabular-nums" }, { title: "Durum" }, ...readings.map((one) => ({ title: `${one.title} (${one.unit})`, className: right })),
          ...(counts ? [{ title: "Sayaç", className: `hidden sm:table-cell ${right}` }] : []), { title: "Mesaj no", className: `hidden sm:table-cell ${right}` }],
        empty: "Henüz mesaj gelmedi.", size: old ? old.size : 10,
        row: (one) => ({ className: one.id > newest ? "fresh" : "", cells: [clock(one.at, true), badge(one.state, "badge-sm"),
          ...readings.map((reading) => (one.values[reading.name] === undefined ? "–" : number(one.values[reading.name], 1))), ...(counts ? [one.counter === null ? "–" : number(one.counter, 0)] : []), String(one.number)] }),
        change: () => list.cut(messages.slice().reverse()),
      });
    }
    list.cut(messages.slice().reverse());
    newest = last || Infinity;
  }

  function take(said) {
    ahead = said.now - Date.now();
    readings = said.readings;
    messages = messages.concat(said.messages).filter((one) => one.at > said.now - LONGEST - 20000);
    if (said.messages.length) last = said.messages[said.messages.length - 1].id;
    const wanted = readings.length ? [...readings.map((one) => one.name), "state"] : [];
    if (wanted.join() !== [...lanes.keys()].join()) {
      lanes.clear();
      for (const name of wanted) lanes.set(name, lane(name, name === "state" ? 42 : 128));
      find("lanes").replaceChildren(...[...lanes.values()].map((it) => it.root));
    }
    plot();
    rows();
  }

  // The rest changes slowly.
  const stops = table(find("stops"), {
    columns: [{ title: "Zaman", className: "tabular-nums whitespace-nowrap" }, { title: "Durum" }, { title: "Süre", className: "text-right whitespace-nowrap" }],
    empty: "Hiç durmadı.",
    row: () => { const cells = [make("span"), make("span"), make("span")]; return { cells, fill: (one) => {
      cells[0].textContent = `${clock(one.from)} – ${one.present ? "şimdi" : clock(one.to)}`;
      if (!cells[1].firstChild) cells[1].append(badge(one.state, "badge-sm"));
      cells[2].textContent = lasting(one.to - one.from);
    } }; },
    change: () => stops.cut(stopped),
  });
  let stopped = [];

  function about(machine, now) {
    const away = machine.state === "silent" || machine.state === "unknown", seen = machine.running + machine.stopped + machine.silent;
    find("title").textContent = find("here").textContent = machine.title;
    document.title = `${machine.title}, canlı veri – iyi-fabrika`;
    find("sign").replaceChildren(icon(`kind-${machine.kind}`, "size-9"));
    find("badge").replaceWith(Object.assign(badge(machine.state), { id: "badge" }));
    find("state").textContent = told(machine, now) + (machine.simulated ? ", simülasyon" : "");
    find("facts").replaceChildren(...(machine.pieces === null ? [] : [stat("Üretilen", number(machine.pieces, 0), "parça, bugün")]), stat("Çalışma oranı", seen ? `%${Math.round((machine.running / seen) * 100)}` : "–", "bugün izlenen sürede"),
      stat("Toplam duruş", lasting(machine.stopped * 1000), "bugün"), stat("Cevap vermediği süre", lasting(machine.silent * 1000), "bugün"), stat("Kaybolan mesaj", number(machine.missing, 0), "başından beri"));
    stopped = machine.periods.filter((one) => one.state !== "running").reverse().map((one) => {
      const present = !away && machine.periods[machine.periods.length - 1] === one;
      return { ...one, id: one.from, present, to: present ? now : one.to };
    });
    stops.cut(stopped);
  }

  async function follow() {
    if (!paused) {
      try {
        const said = await flow(id, last);
        failed = 0;
        if (!paused) take(said);
        tell(null);
      } catch (error) {
        failed++;
        if (failed > 1) tell(error.message === "404" ? "Bu makine artık yok." : "Siteye ulaşılamıyor. Yeniden deneniyor.");
      }
    }
    setTimeout(follow, 1000);
  }
  async function watch() {
    try {
      const said = await status(480, id);
      if (said.machines[0]) about(said.machines[0], said.now);
    } catch { /* `follow` says so */ }
    setTimeout(watch, 3000);
  }
  function run() {
    if (!paused && !still.matches && ahead !== null) { slide(); if (pointed !== null) point(); }
    requestAnimationFrame(run);
  }

  find("pause").addEventListener("click", () => {
    paused = !paused;
    find("pause").textContent = paused ? "Sürdür" : "Duraklat";
    find("pause").classList.toggle("btn-warning", paused);
  });
  addEventListener("resize", () => { if (ahead !== null) plot(); });
  if (demo) { find("edit").href = edit(id); find("why").href = `duruslar.html?makine=${id}`; }
  follow();
  watch();
  run();
})();
