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
  window.demo = { status, flow };

  // The other pages: the list, and the form for a new machine or an old one.
  const say = (words) => { try { sessionStorage.setItem(KEY, words); } catch { /* said to nobody */ } };
  addEventListener("DOMContentLoaded", () => {
    let words = null;
    try { words = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); } catch { /* nothing to say */ }
    if (words) {
      const notice = document.createElement("p");
      notice.className = "notice good";
      notice.setAttribute("role", "status");
      notice.textContent = words;
      document.querySelector(".demo").after(notice);
    }

    const park = document.getElementById("park");
    if (park) {
      const seen = new Map(status(60).machines.map((one) => [one.name, one.state]));
      const STATES = { running: "Çalışıyor", stopped: "Duruyor", silent: "Cevap yok", unknown: "Veri yok" };
      park.replaceChildren(...machines().map((machine) => {
        const row = document.createElement("li"), state = seen.get(`makine-${machine.id}`);
        row.dataset.id = machine.id;
        row.innerHTML = `<span class="plate ${state || "unknown"}"><svg aria-hidden="true"><use href="#kind-${machine.kind}"/></svg></span>
          <span class="who"><b></b><span>${KINDS[machine.kind].title}, simülasyon</span></span>
          <span class="how">${state ? STATES[state] : "İzlenmiyor"}</span>
          <a class="live" href="canli.html?id=${machine.id}"><i></i>Canlı veri</a><a href="duzenle.html?id=${machine.id}">Düzenle</a>`;
        row.querySelector("b").textContent = machine.title;
        row.querySelector(".live").setAttribute("aria-label", `${machine.title}: canlı veri`);
        row.querySelector("a:last-child").setAttribute("aria-label", `${machine.title}: düzenle`);
        return row;
      }));
    }

    const form = document.querySelector("form.form");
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
        const wrong = !name ? "Ad boş olamaz" : list.some((one) => one !== old && one.title === name) ? "Ad başka bir makinede kullanılıyor" : null;
        form.querySelector(".wrong")?.remove();
        title.toggleAttribute("aria-invalid", false);
        if (wrong) {
          const line = document.createElement("p");
          line.className = "wrong";
          line.textContent = wrong;
          title.after(line);
          title.setAttribute("aria-invalid", "true");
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
