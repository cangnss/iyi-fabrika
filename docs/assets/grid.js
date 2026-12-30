// A table that comes in pages: heads to sort by, the rows, and under them how
// many there are, how many to show, and the pages.
//
//     const grid = fabrika.grid(place, {
//       columns: [{ key: "ad", title: "Ad", sort: true, className: "..." }],
//       row: (item) => ({ cells: [...], fill: (item) => {} }),
//       sort: "ad", down: false, size: 10, empty: "Kayıt yok.", change: () => {},
//     });
//     grid.show({ items, total, page, pages });
//
// `change` is called when another page, size or order is asked for; what is
// asked for is in `grid.page`, `grid.size`, `grid.sort` and `grid.down`. Rows
// are kept by the `id` of their item, so that one can be worked in meanwhile.
window.fabrika.grid = (place, { columns, row, sort = "", down = false, size = 10, sizes = [10, 25, 50, 100], empty = "Kayıt yok.", change }) => {
  const { make, number } = window.fabrika;
  const grid = { page: 1, size, sort, down }, rows = new Map();
  const heads = columns.map((column) => {
    const head = make("th", { scope: "col", className: column.className || "" });
    if (!column.sort) { head.append(column.head || column.title); return head; }
    const button = make("button", { type: "button", className: "flex cursor-pointer items-center gap-1 whitespace-nowrap font-semibold" }, column.title, make("span", { ariaHidden: "true" }));
    button.addEventListener("click", () => {
      grid.down = grid.sort === column.key ? !grid.down : Boolean(column.down);
      grid.sort = column.key;
      grid.page = 1;
      order();
      change();
    });
    head.append(button);
    return head;
  });
  const order = () => columns.forEach((column, i) => {
    if (!column.sort) return;
    const mine = grid.sort === column.key;
    heads[i].querySelector("span").textContent = mine ? (grid.down ? "▼" : "▲") : "";
    if (mine) heads[i].setAttribute("aria-sort", grid.down ? "descending" : "ascending");
    else heads[i].removeAttribute("aria-sort");
  });
  const body = make("tbody"), count = make("p", { className: "mr-auto text-sm opacity-70" }), pages = make("div", { className: "join" });
  const pick = make("select", { className: "select select-sm w-auto", ariaLabel: "Sayfadaki satır sayısı" }, ...sizes.map((one) => make("option", { value: one, textContent: `${one} satır` })));
  pick.addEventListener("change", () => { grid.size = Number(pick.value); grid.page = 1; change(); });
  const go = (page) => { grid.page = page; change(); };
  place.append(make("div", { className: "overflow-x-auto rounded-box border border-base-300" }, make("table", { className: "table" }, make("thead", {}, make("tr", {}, ...heads)), body)),
    make("nav", { className: "mt-4 flex flex-wrap items-center gap-3", ariaLabel: "Sayfalar" }, count, pick, pages));

  grid.show = ({ items, total, page, pages: last }) => {
    grid.page = page;
    pick.value = grid.size;
    order();
    const wanted = new Set(items.map((one) => one.id));
    for (const [id, it] of rows) if (!wanted.has(id)) { it.root.remove(); rows.delete(id); }
    body.querySelector("[data-empty]")?.remove();
    items.forEach((item, i) => {
      let it = rows.get(item.id);
      if (!it) {
        it = row(item);
        it.root = make("tr", { className: `hover:bg-base-200 ${it.className || ""}` }, ...it.cells.map((cell, n) => make("td", { className: columns[n].className || "" }, cell)));
        rows.set(item.id, it);
      }
      it.fill?.(item);
      // Moving a row would close a list that is open in it.
      if (body.children[i] !== it.root) body.insertBefore(it.root, body.children[i] || null);
    });
    if (!items.length) {
      const line = make("tr", {}, make("td", { colSpan: columns.length, className: "py-10 text-center opacity-70", textContent: empty }));
      line.dataset.empty = "";
      body.append(line);
    }
    count.textContent = total ? `${number((page - 1) * grid.size + 1, 0)}–${number((page - 1) * grid.size + items.length, 0)} / ${number(total, 0)} kayıt` : "0 kayıt";
    // The first, the last, and those around this one.
    const near = [...new Set([1, page - 1, page, page + 1, last])].filter((one) => one >= 1 && one <= last).sort((a, b) => a - b);
    const held = pages.contains(document.activeElement) ? document.activeElement.ariaLabel : null;
    const button = (text, label, to, off, on) => {
      const it = make("button", { type: "button", className: `btn btn-sm join-item ${on ? "btn-active btn-primary" : ""}`, textContent: text, ariaLabel: label, disabled: off });
      if (on) it.setAttribute("aria-current", "page");
      it.addEventListener("click", () => go(to));
      return it;
    };
    pages.replaceChildren(button("«", "Önceki sayfa", page - 1, page === 1), ...near.flatMap((one, i) => [
      ...(i && one - near[i - 1] > 1 ? [make("span", { className: "btn btn-sm join-item btn-disabled", textContent: "…" })] : []), button(one, `Sayfa ${one}`, one, false, one === page)]),
    button("»", "Sonraki sayfa", page + 1, page === last));
    if (held) [...pages.children].find((one) => one.ariaLabel === held)?.focus();
  };
  // For rows that are all here: the page of them that is asked for.
  grid.cut = (all) => {
    const last = Math.max(1, Math.ceil(all.length / grid.size)), page = Math.min(grid.page, last);
    grid.show({ items: all.slice((page - 1) * grid.size, page * grid.size), total: all.length, page, pages: last });
  };
  return grid;
};
