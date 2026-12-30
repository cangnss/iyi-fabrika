// The demo on GitHub Pages has no server behind it. This stands in for one:
// the machines are kept in the visitor's browser, and what they do is worked
// out from the clock, so that a reload shows the same day.
(() => {
  const KINDS = {
    cnc: { title: "CNC", start: 40, low: 20, high: 75, name: "guc", second: "Güç", unit: "kW", base: 12, sway: 6, pieces: true },
    press: { title: "Pres", start: 38, low: 25, high: 65, name: "basinc", second: "Basınç", unit: "bar", base: 150, sway: 25, pieces: true },
    oven: { title: "Fırın", start: 180, low: 150, high: 230, name: "guc", second: "Güç", unit: "kW", base: 30, sway: 10, pieces: false },
    compressor: { title: "Kompresör", start: 60, low: 40, high: 95, name: "basinc", second: "Basınç", unit: "bar", base: 7, sway: 1, pieces: false },
  };
  const FIRST = [["CNC 1", "cnc"], ["CNC 2", "cnc"], ["Fırın", "oven"], ["Pres 1", "press"]].map(([title, kind], i) => ({ id: i + 1, title, kind, active: true, since: 0 }));
  const KEY = "iyi-fabrika-demo", MINUTE = 60000;
  let kept = null; // where the browser keeps nothing

  const machines = () => {
    try {
      const list = JSON.parse(localStorage.getItem(KEY));
      if (Array.isArray(list) && list.every((one) => KINDS[one.kind] && Number.isInteger(one.id))) return list;
    } catch { /* nothing is kept */ }
    return kept || FIRST;
  };
  const keep = (list) => {
    kept = list;
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* until the page is left */ }
  };

  // Numbers that look random and are the same each time.
  const dice = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // The day begins at midnight in Istanbul, which has been UTC+3 since 2016.
  const midnight = (at) => Math.floor((at + 180 * MINUTE) / (1440 * MINUTE)) * 1440 * MINUTE - 180 * MINUTE;

  // What a machine did on the day that began at *day*, all of it.
  const days = new Map();
  function dayOf(machine, day) {
    const key = `${machine.id} ${machine.kind} ${machine.since} ${day}`;
    if (days.has(key)) return days.get(key);
    const kind = KINDS[machine.kind], roll = dice(machine.id * 7919 + day / MINUTE), end = day + 1440 * MINUTE;
    const periods = [], minutes = [];
    let at = Math.max(day, machine.since), state = "running";
    while (at < end) {
      const long = state === "running" ? 400 + roll() * 3000 : state === "stopped" ? 60 + roll() * 540 : 10 + roll() * 50;
      const to = Math.min(end, at + Math.round(long) * 1000);
      periods.push({ state, from: at, to });
      state = state !== "running" ? "running" : roll() < 0.75 ? "stopped" : "silent";
      at = to;
    }
    let warmth = kind.start, part = 0;
    for (let at = Math.floor(Math.max(day, machine.since) / MINUTE) * MINUTE; at < end; at += MINUTE) {
      while (part < periods.length - 1 && periods[part].to <= at) part++;
      const on = periods[part].state !== "stopped", middle = (kind.low + kind.high) / 2 - (on ? 0 : 12);
      warmth = Math.min(kind.high, Math.max(kind.low, warmth + (middle - warmth) * 0.02 + (roll() - 0.5) * 2.2));
      const mean = Math.round(warmth * 100) / 100;
      minutes.push({ at, mean, low: mean - 0.3 - roll() * 0.6, high: mean + 0.3 + roll() * 0.6 });
    }
    const made = { periods, minutes };
    days.set(key, made);
    return made;
  }

  // The message a machine sent at *at*, a whole second.
  function message(machine, at) {
    const kind = KINDS[machine.kind], day = midnight(at), { periods, minutes } = dayOf(machine, day), wave = dice(machine.id * 31 + at / 1000);
    const state = (periods.find((one) => at >= one.from && at < one.to) || { state: "running" }).state;
    const i = Math.max(0, Math.floor((at - minutes[0].at) / MINUTE)), here = minutes[Math.min(i, minutes.length - 1)], next = minutes[Math.min(i + 1, minutes.length - 1)];
    const warmth = here.mean + (next.mean - here.mean) * ((at - here.at) / MINUTE) + wave() * 0.5 - 0.25;
    const ran = periods.filter((one) => one.state !== "stopped" && one.from < at).reduce((sum, one) => sum + (Math.min(one.to, at) - one.from) / 1000, 0);
    const values = { sicaklik: Math.round(warmth * 10) / 10, [kind.name]: state === "stopped" ? 0.5 : kind.base + wave() * kind.sway };
    return { id: at / 1000, number: Math.floor((at - Math.max(day, machine.since)) / 1000), at, state,
      counter: kind.pieces && state !== "silent" ? Math.floor(ran / 5) : null, values, silent: state === "silent" };
  }

  function look(machine, now, from) {
    const kind = KINDS[machine.kind], day = midnight(now), days = [dayOf(machine, day - 1440 * MINUTE), dayOf(machine, day)];
    const cut = (list, since) => list.filter((one) => one.from < now && one.to > since).map((one) => ({ ...one, to: Math.min(one.to, now) }));
    const today = cut(days[1].periods, day), present = today[today.length - 1];
    const seconds = (state) => today.filter((one) => one.state === state).reduce((sum, one) => sum + (one.to - one.from) / 1000, 0);
    const minutes = days.flatMap((one) => one.minutes).filter((one) => one.at >= from - MINUTE && one.at <= now);
    const said = message(machine, Math.floor(now / 1000) * 1000);
    const waiting = !present || now - machine.since < 2500;
    return {
      id: machine.id, name: `makine-${machine.id}`, title: machine.title, kind: machine.kind, simulated: true, state: waiting ? "unknown" : present.state,
      since: waiting ? null : present.from, read_at: waiting ? null : now, error: null, missing: 0,
      readings: waiting ? [] : [{ name: "sicaklik", title: "Sıcaklık", unit: "°C", value: said.values.sicaklik },
        { name: kind.name, title: kind.second, unit: kind.unit, value: said.values[kind.name] }],
      pieces: waiting || !kind.pieces ? null : Math.floor((seconds("running") + seconds("silent")) / 5),
      running: seconds("running"), stopped: seconds("stopped"), silent: seconds("silent"),
      periods: waiting ? [] : cut(days.flatMap((one) => one.periods), from), minutes: waiting ? [] : minutes,
    };
  }

  const status = (back, id) => {
    const now = Date.now(), chosen = machines().filter((one) => (id ? one.id === Number(id) : one.active));
    return { now, back, machines: chosen.map((one) => look(one, now, now - back * MINUTE)) };
  };
  // The messages after the one with the number *after*, or of five minutes.
  const flow = (id, after) => {
    const now = Date.now(), machine = machines().find((one) => one.id === Number(id));
    if (!machine) throw new Error("404");
    const messages = [], first = Math.max(after ? (after + 1) * 1000 : now - 5 * MINUTE, machine.since + 2500);
    for (let at = Math.ceil(first / 1000) * 1000; machine.active && at <= now - 300; at += 1000) {
      const one = message(machine, at);
      messages.push(one.silent ? { ...one, values: {} } : one);
    }
    return { now, readings: look(machine, now, now).readings, messages };
  };
  // The stops of the last days. What the visitor has not said is made up for
  // those that are a while ago, so that there is something to compare.
  const REASONS = ["material", "material", "material", "setup", "setup", "tool", "tool", "fault", "break", "break", "service", "other"], GIVEN = `${KEY}-reasons`;
  let given = null;
  const reasons = () => {
    try { return JSON.parse(localStorage.getItem(GIVEN)) || given || {}; } catch { return given || {}; }
  };
  const reason = (id, kind) => {
    given = { ...reasons(), [id]: kind };
    try { localStorage.setItem(GIVEN, JSON.stringify(given)); } catch { /* until the page is left */ }
    return { id, reason: kind || null };
  };
  // A page of *all*, as the server cuts it.
  const cut = (all, page, size) => {
    const pages = Math.max(1, Math.ceil(all.length / size)), at = Math.min(Math.max(1, page), pages);
    return { items: all.slice((at - 1) * size, at * size), total: all.length, page: at, size, pages };
  };
  const plain = (text) => text.replace(/[İIı]/g, "i").replace(/[Şş]/g, "s").replace(/[Ğğ]/g, "g").replace(/[Üü]/g, "u").replace(/[Öö]/g, "o").replace(/[Çç]/g, "c").toLowerCase();
  const by = (list, key, down) => list.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0) * (down ? -1 : 1));
  const park = ({ words, kind, state, page, size, sort, down }) => {
    const now = Date.now(), all = machines().map((one) => {
      const said = look(one, now, now);
      return { id: one.id, title: one.title, kind: one.kind, kind_title: KINDS[one.kind].title, simulated: true, active: one.active, state: one.active ? said.state : "off", read_at: one.active ? said.read_at : null };
    }).filter((one) => plain(one.title).includes(plain(words)) && (!kind || one.kind === kind) && (!state || one.state === state));
    const keys = { ad: (one) => plain(one.title), tur: (one) => `${plain(one.kind_title)} ${plain(one.title)}`, durum: (one) => `${["stopped", "silent", "unknown", "running", "off"].indexOf(one.state)} ${plain(one.title)}` };
    return { now, ...cut(keys[sort] ? by(all, keys[sort], down) : all, page, size) };
  };
  const stops = ({ days, machine, why, page, size, sort, down }) => {
    const now = Date.now(), from = midnight(now) - (days - 1) * 1440 * MINUTE, said = reasons(), totals = new Map(), found = [];
    for (const one of machines()) {
      if (machine && one.id !== Number(machine)) continue;
      for (let day = from; day < now; day += 1440 * MINUTE) {
        if (day + 1440 * MINUTE <= one.since) continue;
        for (const period of dayOf(one, day).periods) {
          if (period.state !== "stopped" || period.from >= now) continue;
          const id = `${one.id}-${period.from}`, roll = dice(period.from / 1000 + one.id), present = one.active && period.to > now, to = Math.min(period.to, now);
          const old = now - period.from > 90 * MINUTE && roll() < 0.9 ? REASONS[Math.floor(roll() * REASONS.length)] : null;
          const kind = id in said ? said[id] || null : old, sum = totals.get(kind) || { reason: kind, count: 0, seconds: 0 };
          sum.count++;
          sum.seconds += (to - period.from) / 1000;
          totals.set(kind, sum);
          if (!why || why === (kind || "yok")) found.push({ id, machine: one.id, from: period.from, to, present, reason: kind });
        }
      }
    }
    const title = (one) => plain(machines().find((other) => other.id === one.machine).title);
    by(by(found, (one) => one.from, true), sort === "makine" ? title : sort === "sure" ? (one) => one.to - one.from : (one) => one.from, down);
    return { now, from, machines: machines().map(({ id, title, kind }) => ({ id, title, kind })), totals: [...totals.values()], ...cut(found, page, size) };
  };
  window.demo = { status, flow, stops, reason, machines: park };

  // The other pages: the list, and the form for a new machine or an old one.
  const say = (words) => { try { sessionStorage.setItem(KEY, words); } catch { /* said to nobody */ } };
  addEventListener("DOMContentLoaded", () => {
    let words = null;
    try { words = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); } catch { /* nothing to say */ }
    if (words) {
      const notice = document.createElement("div");
      notice.className = "alert alert-success alert-soft";
      notice.setAttribute("role", "status");
      notice.textContent = words;
      document.getElementById("demo").after(notice);
    }

    const form = document.getElementById("machine-form");
    if (form) {
      const list = machines(), id = Number(new URLSearchParams(location.search).get("id")), old = list.find((one) => one.id === id);
      const title = form.querySelector("[name='machine[title]']"), active = form.querySelector("input[type=checkbox]");
      if (old) {
        title.value = old.title;
        active.checked = old.active;
        form.querySelector(`[value=${old.kind}]`).checked = true;
      }
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const name = title.value.trim(), kind = form.querySelector("[name='machine[kind]']:checked").value;
        const wrong = !name ? "Ad boş olamaz" : list.some((one) => one !== old && one.title === name) ? "Ad zaten kullanılıyor" : null;
        form.querySelector("[data-wrong]")?.remove();
        title.classList.remove("input-error");
        if (wrong) {
          const line = document.createElement("p");
          line.className = "text-base text-error";
          line.dataset.wrong = "";
          line.textContent = wrong;
          title.after(line);
          title.classList.add("input-error");
          title.focus();
          return;
        }
        if (old) {
          // Another kind is another machine: it begins now.
          const since = old.kind === kind ? old.since : Date.now();
          keep(list.map((one) => (one === old ? { ...one, title: name, kind, active: active.checked, since } : one)));
          say(`${name} kaydedildi.`);
          location.href = "makineler.html";
        } else {
          keep([...list, { id: Math.max(0, ...list.map((one) => one.id)) + 1, title: name, kind, active: active.checked, since: Date.now() }]);
          say(`${name} eklendi. İlk verisi birkaç saniye içinde gelir.`);
          location.href = "index.html";
        }
      });
    }
  });
})();
