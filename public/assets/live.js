// One machine, message by message: asks for the new ones every second.
(() => {
  const { STATES, make, draw, icon, number, clock, lasting, told, status, flow } = window.fabrika;
  const find = (id) => document.getElementById(id);
  const id = find("live").dataset.id || new URLSearchParams(location.search).get("id");
  const LONGEST = 300000, SHORTEST = 20000, ROWS = 60, LEFT = 40, TOP = 8;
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
    const it = { name, height, title: make("dt"), value: make("dd"), svg: draw("svg", { viewBox: `0 0 600 ${height}`, height }), rect: draw("rect", { x: LEFT, y: 0, height }), move: draw("g", {}), grid: draw("g", {}), over: draw("g", {}) };
    const mask = draw("clipPath", { id: `clip-${name}` }), inside = draw("g", { "clip-path": `url(#clip-${name})` });
    mask.append(it.rect);
    inside.append(it.move);
    it.svg.append(mask, it.grid, inside, it.over);
    it.root = make("div", { className: "one" }, make("dl", {}, it.title, it.value), it.svg);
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
    it.value.replaceChildren(reading.value === null ? "–" : number(reading.value, 1), make("small", { textContent: ` ${reading.unit}` }));
    it.svg.setAttribute("role", "img");
    it.svg.setAttribute("aria-label", `${reading.title}, son ${lasting(span)}`);
    if (!points.length) return;
    const all = points.map((one) => one.values[it.name]), most = Math.max(...all), least = Math.min(...all), middle = (most + least) / 2;
    const half = Math.max(1, Math.abs(most) * 0.05, (most - least) / 2) * 1.12, low = middle - half, high = middle + half, floor = it.height - 8;
    const step = [0.5, 1, 2, 5, 10, 20, 50, 100, 200].find((one) => (high - low) / one <= 4) || 500;
    it.y = (value) => floor - ((value - low) / (high - low)) * (floor - TOP);
    for (let value = Math.ceil(low / step) * step; value <= high; value += step) {
      it.grid.append(draw("line", { class: "grid", x1: LEFT, x2: right, y1: it.y(value), y2: it.y(value) }),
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
    it.move.append(...bands.map((one, i) => draw("rect", { class: one.state, x: x(one.from), y: 0, height: 20,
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

  function row(message, fresh) {
    return make("tr", { className: fresh ? "fresh" : "" }, make("td", { textContent: clock(message.at, true) }),
      make("td", {}, make("i", { className: `key ${message.state}` }), STATES[message.state]),
      ...readings.map((one) => make("td", { textContent: message.values[one.name] === undefined ? "–" : number(message.values[one.name], 1) })),
      ...(messages.some((one) => one.counter !== null) ? [make("td", { textContent: message.counter === null ? "–" : number(message.counter, 0) })] : []),
      make("td", { textContent: message.number }));
  }

  function columns() {
    const names = ["Saat", "Durum", ...readings.map((one) => `${one.title} (${one.unit})`), ...(messages.some((one) => one.counter !== null) ? ["Sayaç"] : []), "Mesaj no"];
    if (find("columns").dataset.shown === names.join()) return false;
    find("columns").dataset.shown = names.join();
    find("columns").replaceChildren(make("tr", {}, ...names.map((name) => make("th", { scope: "col", textContent: name }))));
    return true;
  }

  function take(said) {
    const first = ahead === null;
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
    const body = find("messages");
    if (columns()) body.replaceChildren(...messages.slice(-ROWS).reverse().map((one) => row(one, false)));
    else for (const one of said.messages) body.prepend(row(one, !first));
    while (body.children.length > ROWS) body.lastElementChild.remove();
  }

  // The rest changes slowly.
  function about(machine, now) {
    const away = machine.state === "silent" || machine.state === "unknown";
    find("title").textContent = machine.title;
    document.title = `${machine.title}, canlı veri – iyi-fabrika`;
    find("lamp").className = `lamp ${machine.state}`;
    find("sign").replaceChildren(icon(`kind-${machine.kind}`));
    find("state").textContent = told(machine, now) + (machine.simulated ? ", simülasyon" : "");
    find("live").classList.toggle("old", away);
    const seen = machine.running + machine.stopped + machine.silent, fact = (title, value) => [make("dt", { textContent: title }), make("dd", { textContent: value })];
    find("facts").replaceChildren(...(machine.pieces === null ? [] : fact("Üretilen", `${number(machine.pieces, 0)} parça`)),
      ...fact("Çalışma oranı", seen ? `%${Math.round((machine.running / seen) * 100)}` : "–"), ...fact("Toplam duruş", lasting(machine.stopped * 1000)),
      ...fact("Cevap vermediği süre", lasting(machine.silent * 1000)), ...fact("Kaybolan mesaj", number(machine.missing, 0)));
    const stops = machine.periods.filter((one) => one.state !== "running").reverse();
    find("stops").replaceChildren(...(stops.length ? stops.slice(0, 8).map((one) => {
      const present = one === stops[0] && machine.periods[machine.periods.length - 1] === one && !away;
      return make("li", {}, make("i", { className: `key ${one.state}` }), make("span", { textContent: `${clock(one.from)} – ${present ? "şimdi" : clock(one.to)}` }), make("b", { textContent: lasting((present ? now : one.to) - one.from) }));
    }) : [make("li", { textContent: "Hiç durmadı." })]));
  }

  const tell = (words) => {
    find("notice").hidden = !words;
    if (find("notice").textContent !== (words || "")) find("notice").textContent = words || "";
  };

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
    find("live").classList.toggle("paused", paused);
  });
  addEventListener("resize", () => { if (ahead !== null) plot(); });
  if (window.demo) find("edit").href = `duzenle.html?id=${id}`;
  follow();
  watch();
  run();
})();
