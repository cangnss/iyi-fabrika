// The users, a page at a time.
(() => {
  const { make, people, tell, grid: table } = window.fabrika;
  const find = (id) => document.getElementById(id), asked = new URLSearchParams(location.search);
  let turn = 0, typing = null;
  find("search").value = asked.get("ara") || "";
  find("role").value = asked.get("rol") || "";

  const grid = table(find("people"), {
    columns: [{ key: "ad", title: "Ad", sort: true }, { key: "rol", title: "Rol", sort: true }, { title: "Giriş", className: "hidden md:table-cell" }, { title: "", className: "text-right" }],
    sort: asked.get("sirala") || "", down: asked.get("yon") === "azalan", size: Number(asked.get("adet")) || 10,
    empty: "Aramana uyan kullanıcı yok.",
    row: (one) => ({ cells: [
      make("div", {}, make("div", { className: "font-semibold wrap-anywhere", textContent: one.name + (one.me ? " (sen)" : "") }), make("div", { className: "text-sm opacity-70 wrap-anywhere", textContent: one.email })),
      one.role_title,
      make("div", { className: "flex flex-wrap gap-2" }, make("span", { className: `badge whitespace-nowrap ${!one.active ? "badge-ghost" : one.locked ? "badge-warning" : "badge-success"}`, textContent: !one.active ? "Kapalı" : one.locked ? "Kilitli" : "Açık" }), ...(one.google ? [make("span", { className: "badge badge-ghost", textContent: "Google" })] : [])),
      make("a", { className: "btn btn-sm btn-ghost", href: `/kullanicilar/${one.id}`, textContent: "Düzenle", ariaLabel: `${one.name}: düzenle` }),
    ] }),
    change: () => ask(),
  });
  grid.page = Number(asked.get("sayfa")) || 1;

  async function ask() {
    const mine = ++turn, wish = { ara: find("search").value.trim(), rol: find("role").value, sirala: grid.sort, yon: grid.sort && grid.down ? "azalan" : "", sayfa: grid.page, adet: grid.size };
    try {
      const said = await people(wish);
      if (mine !== turn) return;
      grid.show(said);
      tell(null);
      const left = Object.entries({ ...wish, sayfa: said.page > 1 ? said.page : "", adet: wish.adet !== 10 ? wish.adet : "" }).filter(([, value]) => value);
      history.replaceState(null, "", left.length ? `?${new URLSearchParams(left)}` : location.pathname);
    } catch {
      if (mine === turn) tell("Siteye ulaşılamıyor. Sayfayı yenile.");
    }
  }
  const anew = () => { grid.page = 1; ask(); };
  find("search").addEventListener("input", () => { clearTimeout(typing); typing = setTimeout(anew, 250); });
  find("role").addEventListener("change", anew);
  ask();
})();
