const settingsOf = ctx => ctx.settings ?? Object.fromEntries(Object.entries(widget.settings).map(([key, s]) => [key, s.default]));
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o) => Button({ action, args, hidden: o?.hidden }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o, hidden: undefined })),
    quiet: (label, action, args, o) => Button({ action, args, hidden: o?.hidden }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, background: well, ...o, hidden: undefined })),
    round: (icon, label, action, args, o) => Button({ action, args, hidden: o?.hidden }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o, hidden: undefined })),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, design: "rounded", ...FULL } }; };
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);
const count = (n, one, many = one + "s") => n + " " + (+n === 1 ? one : many);

const { ink, gray, t, second, hero, round, main, quiet, root } = system({ ground: { light: "#FFE1EC", dark: "#3B1428" }, well: { light: "#FFFFFF", dark: "#5E2442" }, ink: { light: "#5B1237", dark: "#FFE8F1" }, gray: { light: "#5B1237C7", dark: "#FFE8F1BF" }, accent: { light: "#D6246E", dark: "#FF8DB8" }, muted: { light: "#5B1237B3", dark: "#FFE8F199" } });
const LATE_INK = { light: "#B00F24", dark: "#FFC08A" }, UNI = { light: "#D6246E", dark: "#FF8DB8" }, WORK = { light: "#8A4FC4", dark: "#CDA6F5" };
const VIEW = "https://app.notion.com/p/444b587957b28198a5edfd4baa074260?v=444b587957b2812baf0f000cf1ee43b0";
const EVERY = 30, STALE = (EVERY * 2) * 60000, KEEP = 24, LEFT = { maxWidth: "infinity", frameAlign: "leading" }, P = { privacy: true };
const str = v => (typeof v === "string" ? v.trim() : ""), safe = u => (/^https:\/\/app\.notion\.com\/[^\\\s]*$/.test(u) ? String(u) : "");
// Another shape throws: an empty list would say "Todo al día".
const rowsOf = d => { if (!d || !Array.isArray(d.results)) throw new Error("Notion gave another shape");
  return d.results.filter(x => x && x.url && x.Estado !== "Hecha").map(x => ({ id: String(x.url), name: str(x.Tarea) || "Sin título", area: str(x["Área"]), about: str(x["Materia o proyecto"]), due: str(x["date:Fecha:start"]), timed: +x["date:Fecha:is_datetime"] === 1 })); };
const leftOf = (x, ctx) => dayOf(x.due, ctx.timeZone) - dayOf(ctx.now, ctx.timeZone);
// Late first, then by date, then with no date. What is over 3 weeks late goes last.
const rank = (x, ctx) => { const n = leftOf(x, ctx); return isNaN(n) ? 1e6 : n < -21 ? 2e6 + n : n; };
const picked = ctx => { const c = settingsOf(ctx).category, on = x => c === "Todas" || x.area === c, by = (x, y) => rank(x, ctx) - rank(y, ctx) || x.due.localeCompare(y.due);
  return { list: ctx.state.tasks.filter(on).sort(by), rest: ctx.state.rest.filter(on) }; };
const clock = (x, ctx) => formatOf("es", { hour: "numeric", minute: "2-digit", hour12: ctx.units?.hours === 12, timeZone: ctx.timeZone }).format(new Date(x.due));
const when = (x, ctx, short) => { const n = leftOf(x, ctx), hour = x.timed && !short && !isNaN(n) && n >= 0 && n < 7 ? " " + clock(x, ctx) : "";
  return isNaN(n) ? "Sin fecha" : n < 0 ? (short ? "Tarde" : count(-n, "día") + " tarde") : (!n ? "Hoy" : n === 1 ? "Mañana" : sayDay(dayOf(x.due, ctx.timeZone), "es", n < 7 ? { weekday: "short", day: "numeric" } : { month: "short", day: "numeric" })) + hour; };
const total = (p, s) => p.list.length + p.rest.length + (s.cut ? "+" : "");
// University is a heart, work is a flower: the shapes hold with no color.
const mark = (area, d = 13) => Icon(area === "Trabajo" ? "flower" : "heart", { font: d, style: "fill", color: area === "Trabajo" ? WORK : UNI, width: d + 1, height: d + 1, ...P });
// A bow: 2 loops and 2 tails in 1 shape, with a knot.
const bow = (w = 30) => ZStack({ width: w, height: w * 0.8, label: "Lazo" },
  Path({ width: w, height: w * 0.8, fill: UNI, d: [["M", 0.5, 0.36], ["C", 0.36, 0.1, 0.02, -0.04, 0.02, 0.18], ["L", 0.02, 0.56], ["C", 0.02, 0.76, 0.36, 0.62, 0.5, 0.42], ["C", 0.64, 0.62, 0.98, 0.76, 0.98, 0.56], ["L", 0.98, 0.18], ["C", 0.98, -0.04, 0.64, 0.1, 0.5, 0.36], ["Z"], ["M", 0.46, 0.44], ["L", 0.2, 0.92], ["L", 0.36, 0.88], ["L", 0.44, 1], ["L", 0.5, 0.56], ["L", 0.56, 1], ["L", 0.64, 0.88], ["L", 0.8, 0.92], ["L", 0.54, 0.44], ["Z"]] }),
  RoundedRectangle({ fill: { light: "#A3134F", dark: "#FFD0E2" }, radius: 3, width: w * 0.22, height: w * 0.24, offset: { x: 0, y: -w * 0.09 } }));
const strip = (all, ctx, high) => { const today = dayOf(ctx.now, ctx.timeZone), size = 13, fit = Math.floor((high - 44) / (size + 4));
  return HStack({ align: "bottom", spacing: 0, height: high, maxWidth: "infinity" }, daysFrom(today, 7).map((day, i) => { const own = all.filter(x => leftOf(x, ctx) === i).sort((x, y) => x.area.localeCompare(y.area)), more = own.length > fit;
    return VStack({ align: "center", spacing: 4, maxWidth: "infinity", height: high }, Spacer({ minLength: 0 }),
      VStack({ spacing: 3 }, more ? t(own.length, 13, "semibold", P) : own.map(x => mark(x.area, size))),
      VStack({ spacing: 6 }, t(sayDay(day, "es", { weekday: "narrow" }), 13, "regular", { color: gray }), t(partsOf(day).n, 13, i ? "regular" : "bold", { color: i ? gray : ink }))); })); };

widget = {
  layout: 2,
  settings: { category: { title: "Categoría", type: "list", choices: ["Todas", "Universidad", "Trabajo"], default: "Todas" } },
  initialState: { tasks: [], rest: [], cut: false, at: 0, armed: null }, refreshMinutes: EVERY,
  leftOut: { small: ["refresh"] },
  async load(ctx) {
    const { data } = await connector.call("notion-query-data-sources", { data: { mode: "view", view_url: VIEW, page_size: 100 } }), all = rowsOf(data).sort((x, y) => rank(x, ctx) - rank(y, ctx));
    ctx.state.tasks = all.slice(0, KEEP); ctx.state.rest = all.slice(KEEP).map(x => ({ due: x.due, area: x.area })); ctx.state.cut = !!data.has_more; ctx.state.at = ctx.now;
  },
  timeline(ctx) { const soon = ctx.state.tasks.filter(x => x.timed).map(x => Date.parse(x.due)).filter(x => x > ctx.now && x < ctx.now + DAY).slice(0, 3).flatMap(x => [x - 7200000, x + 1000]);
    return [ctx.state.armed?.until, ctx.loadError && ctx.state.at + STALE + 1000, new Date(ctx.now).setHours(24, 0, 1), ...soon].filter(x => x > ctx.now).sort((x, y) => x - y).map(at => ({ at, state: { armed: null } })); },
  relevantNow(ctx) { return picked(ctx).list.some(x => x.timed && Date.parse(x.due) > ctx.now && Date.parse(x.due) <= ctx.now + 7200000); },
  actions: {
    async refresh(ctx) { await widget.load(ctx); },
    // The first call can send nothing and throw with confirm: true.
    async done(ctx, a) { const s = ctx.state;
      if (!s.tasks.some(x => x.id === a.id)) return;
      try { await connector.call("notion-update-page", { page_id: a.id, command: "update_properties", properties: { Estado: "Hecha" } }); } catch (e) { if (!e.confirm) throw e; s.armed = { id: a.id, until: ctx.now + 20000 }; return; }
      if (s.rest.length || s.cut) await widget.load(ctx).catch(() => {});
      s.tasks = s.tasks.filter(x => x.id !== a.id); s.armed = null;
    },
  },
  lockScreen: {
    circular: ctx => VStack({ spacing: 0 }, Icon("list-checks", { font: 17, label: "Pendientes" }), t(ctx.state.at ? total(picked(ctx), ctx.state) : "–", 20, "bold", { minScale: 0.6 })),
    rectangular: ctx => { const p = picked(ctx), x = p.list[0];
      return VStack({ align: "leading", spacing: 0, ...LEFT }, x ? [Text(x.name, { font: 15, weight: "semibold", lineLimit: 1, ...P }), Text(when(x, ctx), { font: 15, lineLimit: 1, ...P }), Text(count(total(p, ctx.state), "pendiente"), { font: 15, color: "secondary", lineLimit: 1 })]
        : [Text("Agenda", { font: 15, weight: "semibold" }), Text(ctx.state.at ? "Todo al día" : "Sin datos aún", { font: 15, lineLimit: 1 })]); },
    inline: ctx => { const p = picked(ctx), n = p.list.filter(x => leftOf(x, ctx) === 0).length;
      return Text(!ctx.state.at ? "Agenda" : n ? n + " para hoy" : p.list.length ? count(total(p, ctx.state), "pendiente") : "Todo al día"); },
  },
  extraWide: ctx => widget.render(ctx),
  render(ctx) {
    const f = ctx.family, s = ctx.state, p = picked(ctx), list = p.list, small = f === "small", brief = list.every(x => x.name.length < 32), two = f === "medium" && brief, medium = f === "medium" && !two, xl = f === "extraLarge", wide = f === "extraWide";
    const again = o => round("arrow-clockwise", "Actualizar", "refresh", {}, o);
    if (!list.length) { const [big, note] = p.rest.length || s.cut || (ctx.loadError && ctx.now - s.at > STALE) ? ["Sin datos", "No cargó"] : !s.at ? ["Abriendo", "Tu agenda"] : ["Todo al día", "Sin pendientes"];
      const roomy = !small && f !== "medium";
      return VStack({ ...root, align: "leading", spacing: 12 }, HStack({ align: "top", maxWidth: "infinity" }, bow(ctx.height > 200 ? 56 : 40), Spacer(), again({ frameAlign: "topTrailing" })), Spacer(), hero(note, big, small ? 17 : 28), roomy ? strip([], ctx, 120) : null); }
    const size = medium ? 15 : 13;
    const due = (x, o) => { const late = leftOf(x, ctx) < 0; return second(when(x, ctx, small), size, { ...P, color: late ? LATE_INK : gray, weight: late ? "semibold" : "regular", ...o }); };
    const key = x => { const on = s.armed?.id === x.id && s.armed.until > ctx.now; return (on || medium ? main : quiet)(on ? "Otra vez" : "Hecha", "done", { id: x.id }, { width: small ? 126 : medium ? 92 : 82, height: medium ? 36 : 32, padding: 0, font: size }); };
    const title = (x, o) => t(x.name, size, "semibold", { ...P, lineLimit: 2, textAlign: "leading", ...LEFT, ...o });
    const link = (x, kid) => (safe(x.id) ? Link(x.id, kid) : kid);
    const words = (x, height) => link(x, VStack({ align: "leading", spacing: 6, height, ...LEFT }, title(x),
      HStack({ spacing: 5, ...LEFT }, x.area ? mark(x.area) : null, x.area ? second(x.area + " ·", size, { fixedSize: true, ...P }) : null, due(x, LEFT)),
      (xl || wide) && brief && x.about && x.about.length < 26 ? second(x.about, size, P) : null));
    const top = xl ? 168 : f === "large" ? 96 : 0, room = ctx.height - 72 - top + (small ? 8 : f === "medium" || wide ? 0 : 4);
    const rows = xl || wide ? 4 : f === "large" ? (brief ? 4 : 3) : two ? 2 : 1, h = Math.min(rows > 2 ? 80 : 96, Math.floor(room / Math.min(rows, list.length)));
    const row = x => small ? VStack({ align: "leading", spacing: 0, height: h, ...LEFT }, (VStack({ align: "leading", spacing: 6, height: 58, ...LEFT, frameAlign: "topLeading" }, title(x), HStack({ spacing: 5, ...LEFT }, x.area ? mark(x.area) : null, x.area ? second(x.area === "Universidad" ? "Uni ·" : x.area + " ·", 13, { fixedSize: true, ...P }) : null, due(x, LEFT)))), Spacer({ minLength: 0 }), key(x))
      : HStack({ spacing: 12, align: medium ? "bottom" : "center" }, words(x, h), key(x));
    const n = total(p, s), head = small ? n + " tareas" : count(n, "pendiente");
    const pages = List({ id: "tasks", spacing: 0, padding: { leading: 4 } }, Header({ height: 32, padding: { trailing: small ? 0 : 36 } }, HStack({ spacing: 8, ...LEFT }, t(head, small || f === "medium" ? 15 : 17, "semibold", { contentTransition: "numericText", accentable: true }), small ? null : bow())), list.map(row));
    const all = ZStack({ align: "topTrailing", ...FULL }, pages, small ? null : again({ width: 36, padding: { trailing: 4 }, frameAlign: "trailing" }));
    const every = [...list, ...p.rest], tally = (word, test, o) => VStack({ align: "leading", height: 60, ...LEFT }, hero(word, every.filter(test).length + (s.cut ? "+" : ""), 28, o));
    const split = () => HStack({ spacing: 8, padding: { leading: 4 } }, tally("Tarde", x => leftOf(x, ctx) < 0, { color: LATE_INK }), tally("Uni", x => x.area === "Universidad"), tally("Trabajo", x => x.area === "Trabajo"));
    if (wide) return HStack({ ...root, padding: 0, spacing: 32 }, VStack({ ...FULL, spacing: 16 }, HStack({ ...LEFT, padding: { leading: 4 } }, t("Próximos 7 días", 17, "semibold")), strip(every, ctx, ctx.height - 32 - 16 - 16 - 60 - 36), split()), all);
    return VStack({ ...root, padding: 0, spacing: 12 }, f === "large" || xl ? strip(every, ctx, 84) : null, xl ? split() : null, all);
  },
};
