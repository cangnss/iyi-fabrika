// The stops and their reasons, a page at a time. A reason is saved as soon as
// it is chosen.
(() => {
  const { make, who, stat, number, clock, lasting, stops, reason: save, may, tell, grid: table } = window.fabrika;
  const find = (id) => document.getElementById(id), asked = new URLSearchParams(location.search);
  const REASONS = [...find("reason").options].slice(1).map((one) => [one.value, one.textContent.trim()]), NAME = Object.fromEntries(REASONS);
  let days = asked.get("gun") === "7" ? 7 : 1, machine = asked.get("makine") || "", seen = null, turn = 0, undo = null, ended = null;
  find("reason").value = asked.get("neden") || "";

  const day = (at) => new Date(at).toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "short" });
  const when = (stop) => `${clock(stop.from)} – ${stop.present ? "şimdi" : clock(stop.to)}`;

  const grid = table(find("halts"), {
    columns: [{ key: "makine", title: "Makine", sort: true }, { key: "zaman", title: "Zaman", sort: true, down: true, className: "hidden md:table-cell" }, { key: "sure", title: "Süre", sort: true, down: true, className: "hidden md:table-cell" }, { title: "Neden", className: "w-40 md:w-52" }],
    sort: asked.get("sirala") || "zaman", down: asked.get("yon") !== "artan", size: Number(asked.get("adet")) || 10,
    empty: "Burada gösterilecek duruş yok.",
    row: (stop) => {
      const time = make("div", { className: "whitespace-nowrap tabular-nums" }), long = make("span", { className: "whitespace-nowrap font-semibold tabular-nums" });
      const small = make("span", { className: "tabular-nums md:hidden *:block *:whitespace-nowrap" }), going = make("span", { className: "badge badge-warning badge-sm" , textContent: "Hâlâ duruyor" });
      const of = seen.machines.find((one) => one.id === stop.machine) || { id: stop.machine, title: "", kind: "" };
      const pick = make("select", { className: "select w-full min-w-36 md:min-w-44", ariaLabel: `${of.title}, ${clock(stop.from)}: duruş nedeni` }, make("option", { value: "", textContent: "Neden seç" }),
        ...REASONS.slice(1).map(([value, text]) => make("option", { value, textContent: text })));
      let now = stop;
      pick.addEventListener("change", () => choose(now, pick.value));
      // Who only looks on reads the reason.
      const read = make("span"), by = make("div", { className: "mt-1 text-sm opacity-70 wrap-anywhere" });
      return { cells: [who(of.id, of.title, of.kind, make("span", {}, small, " ", going)), time, long, make("div", {}, may("reasons") ? pick : read, by)], fill: (one) => {
        now = one;
        going.hidden = !one.present;
        small.replaceChildren(...[days > 1 ? day(one.from) : null, when(one), lasting(one.to - one.from)].filter(Boolean).map((words) => make("span", { textContent: words })));
        time.replaceChildren(when(one), make("div", { className: "text-sm opacity-70", textContent: day(one.from) }));
        long.textContent = lasting(one.to - one.from);
        pick.classList.toggle("select-primary", !one.reason);
        read.textContent = one.reason ? NAME[one.reason] : "Nedeni girilmedi";
        by.textContent = one.by || "";
        // Not under the hands of who is choosing.
        if (document.activeElement !== pick) pick.value = one.reason || "";
      } };
    },
    change: () => ask(),
  });
  grid.page = Number(asked.get("sayfa")) || 1;

  function sums() {
    const list = seen.totals.map((one) => ({ ...one, key: one.reason || "yok" })).sort((a, b) => (a.key === "yok") - (b.key === "yok") || b.seconds - a.seconds);
    const most = Math.max(1, ...list.map((one) => one.seconds)), chosen = find("reason").value, held = document.activeElement?.dataset?.why;
    find("sums").replaceChildren(...list.map((one) => {
      const button = make("button", { type: "button", className: `w-full cursor-pointer rounded-field p-2 text-left hover:bg-base-200 ${chosen === one.key ? "bg-base-200" : ""}` },
        make("span", { className: "flex items-baseline gap-2" }, make("span", { textContent: NAME[one.key] }), make("span", { className: "text-sm opacity-70", textContent: `${number(one.count, 0)} duruş` }), make("b", { className: "ml-auto whitespace-nowrap", textContent: lasting(one.seconds * 1000) })),
        make("progress", { className: `progress ${one.key === "yok" ? "" : "progress-warning"}`, max: most, value: one.seconds, ariaHidden: "true" }));
      button.dataset.why = one.key;
      button.setAttribute("aria-pressed", String(chosen === one.key));
      button.addEventListener("click", () => { find("reason").value = chosen === one.key ? "" : one.key; anew(); });
      return make("li", {}, button);
    }), ...(list.length ? [] : [make("li", { className: "opacity-70", textContent: "Hiç duruş yok." })]));
    if (held) find("sums").querySelector(`[data-why="${held}"]`)?.focus();
  }

  function show() {
    const sum = (key) => seen.totals.reduce((total, one) => total + one[key], 0), missing = seen.totals.find((one) => !one.reason);
    const worst = seen.totals.filter((one) => one.reason).sort((a, b) => b.seconds - a.seconds)[0], span = days > 1 ? "son 7 günde" : "bugün";
    find("figures").replaceChildren(stat("Duruş", number(sum("count"), 0), span), stat("Toplam süre", lasting(sum("seconds") * 1000), span),
      stat("Nedeni girilmedi", number(missing ? missing.count : 0, 0), missing ? "neden bekliyor" : "hepsi girildi"), stat("En çok süren neden", worst ? NAME[worst.reason] : "–", worst ? lasting(worst.seconds * 1000) : "henüz neden girilmedi"));
    if (find("machine").options.length !== seen.machines.length + 1) {
      find("machine").replaceChildren(find("machine").options[0], ...seen.machines.map((one) => make("option", { value: one.id, textContent: one.title })));
    }
    find("machine").value = machine;
    for (const button of document.querySelectorAll("[data-days]")) {
      const on = Number(button.dataset.days) === days;
      button.classList.toggle("btn-primary", on);
      button.setAttribute("aria-pressed", String(on));
    }
    sums();
    grid.show(seen);
  }

  async function choose(stop, kind) {
    const of = seen.machines.find((one) => one.id === stop.machine);
    if (document.activeElement?.matches("#halts tbody select")) document.activeElement.blur();
    try {
      await save(stop.id, kind, find("stops").dataset.token);
      tell(null);
      const back = make("button", { type: "button", className: "btn btn-sm", textContent: "Geri al" });
      back.addEventListener("click", () => choose({ ...stop, reason: kind || null }, stop.reason || ""));
      find("said").replaceChildren(make("div", { className: "alert alert-success" }, make("span", { textContent: `${of ? of.title : ""}, ${clock(stop.from)}: ${kind ? NAME[kind] : "neden silindi"}` }), back));
      clearTimeout(undo);
      undo = setTimeout(() => find("said").replaceChildren(), 8000);
      ask();
    } catch (error) {
      await ask();
      tell(error.message === "403" ? "Sayfa çok uzun süre açık kalmış ya da yetkin değişmiş. Yenileyip yeniden dene." : "Neden kaydedilemedi. Yeniden dene.");
    }
  }

  async function ask() {
    const mine = ++turn, why = find("reason").value;
    clearTimeout(ended);
    try {
      const said = await stops({ days, machine, why, page: grid.page, size: grid.size, sort: grid.sort, down: grid.down });
      if (mine !== turn) return;
      seen = said;
      show();
      if (find("notice").textContent.startsWith("Siteye")) tell(null);
      const left = Object.entries({ gun: days > 1 ? days : "", makine: machine, neden: why, sirala: grid.sort !== "zaman" ? grid.sort : "", yon: grid.down ? "" : "artan", sayfa: said.page > 1 ? said.page : "", adet: grid.size !== 10 ? grid.size : "" }).filter(([, value]) => value);
      history.replaceState(null, "", left.length ? `?${new URLSearchParams(left)}` : location.pathname);
    } catch {
      if (mine !== turn) return;
      tell("Siteye ulaşılamıyor. Yeniden deneniyor.");
    }
    ended = setTimeout(ask, 4000);
  }

  const anew = () => { grid.page = 1; ask(); };
  for (const button of document.querySelectorAll("[data-days]")) button.addEventListener("click", () => { days = Number(button.dataset.days); anew(); });
  find("machine").addEventListener("change", () => { machine = find("machine").value; anew(); });
  find("reason").addEventListener("change", anew);
  ask();
})();
