// The machines, a page at a time. What is looked for is in the address too.
(() => {
  const { make, badge, who, clock, machines, may, page, edit, tell, grid: table } = window.fabrika;
  const find = (id) => document.getElementById(id), asked = new URLSearchParams(location.search);
  let turn = 0, typing = null, ended = null;
  find("search").value = asked.get("ara") || "";
  find("kind").value = asked.get("tur") || "";
  find("state").value = asked.get("durum") || "";

  const grid = table(find("park"), {
    columns: [{ key: "ad", title: "Makine", sort: true }, { key: "tur", title: "Tür", sort: true, className: "hidden md:table-cell" }, { key: "durum", title: "Durum", sort: true },
      { title: "Son veri", className: "hidden lg:table-cell" }, { title: "", className: "text-right" }],
    sort: asked.get("sirala") || "", down: asked.get("yon") === "azalan", size: Number(asked.get("adet")) || 10,
    empty: "Aramana uyan makine yok.",
    row: () => {
      const cells = [make("div"), make("span"), make("div"), make("span", { className: "tabular-nums" }), make("div", { className: "flex justify-end gap-2" })];
      let before = "";
      return { cells, fill: (one) => {
        const now = JSON.stringify([one.title, one.kind, one.state, one.simulated]);
        cells[3].textContent = one.read_at ? clock(one.read_at, true) : "–";
        if (now === before) return;
        before = now;
        cells[0].replaceChildren(who(one.id, one.title, one.kind, one.simulated ? "Simülasyon" : "Gerçek makine"));
        cells[1].textContent = one.kind_title;
        cells[2].replaceChildren(badge(one.state));
        cells[4].replaceChildren(make("a", { className: "btn btn-sm btn-primary btn-soft", href: page(one.id), textContent: "Canlı veri", ariaLabel: `${one.title}: canlı veri` }),
          ...(may("manage") ? [make("a", { className: "btn btn-sm btn-ghost", href: edit(one.id), textContent: "Düzenle", ariaLabel: `${one.title}: düzenle` })] : []));
      } };
    },
    change: () => ask(),
  });
  grid.page = Number(asked.get("sayfa")) || 1;

  async function ask() {
    const mine = ++turn, wish = { words: find("search").value.trim(), kind: find("kind").value, state: find("state").value, page: grid.page, size: grid.size, sort: grid.sort, down: grid.down };
    clearTimeout(ended);
    try {
      const said = await machines(wish);
      if (mine !== turn) return;
      grid.show(said);
      tell(null);
      const left = Object.entries({ ara: wish.words, tur: wish.kind, durum: wish.state, sirala: wish.sort, yon: wish.sort && wish.down ? "azalan" : "", sayfa: said.page > 1 ? said.page : "", adet: wish.size !== 10 ? wish.size : "" }).filter(([, value]) => value);
      history.replaceState(null, "", left.length ? `?${new URLSearchParams(left)}` : location.pathname);
    } catch {
      if (mine !== turn) return;
      tell("Siteye ulaşılamıyor. Yeniden deneniyor.");
    }
    ended = setTimeout(ask, 4000);
  }
  const anew = () => { grid.page = 1; ask(); };
  find("search").addEventListener("input", () => { clearTimeout(typing); typing = setTimeout(anew, 250); });
  find("kind").addEventListener("change", anew);
  find("state").addEventListener("change", anew);
  ask();
})();
