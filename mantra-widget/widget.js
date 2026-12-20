// The mantras. Change the texts here. Each keeps its id, a new one gets a new id.
const MANTRAS = [
  { id: "calm", text: "אני מתחיל את היום ברוגע" },
  { id: "one", text: "אני עושה דבר אחד בכל פעם" },
  { id: "listen", text: "אני מקשיב לפני שאני עונה" },
  { id: "body", text: "אני מזיז את הגוף היום" },
];
const TURN = 4;       // a new day starts at 4:00: the first look after it shows the first card
const EVENING = 18;   // from 18:00 the cards ask: kept or not kept
const N = MANTRAS.length, DAY = 86400000;

const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o) => Button({ action, args, hidden: o?.hidden }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o, hidden: undefined })),
    quiet: (label, action, args, o) => Button({ action, args, hidden: o?.hidden }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o, hidden: undefined })),
    round: (icon, label, action, args, o) => Button({ action, args, hidden: o?.hidden }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o, hidden: undefined })),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const { t, second, main, quiet, round, ink, gray, muted, accent, root } = system({ ground: { light: "#6B2AA0", dark: "#451B69" }, well: { light: "#571F84", dark: "#331150" }, ink: { light: "#FFFFFF", dark: "#FFFFFF" }, gray: { light: "#FFFFFFC7", dark: "#FFFFFFB8" }, accent: { light: "#FFC9E1", dark: "#FFC9E1" }, muted: { light: "#FFFFFFBF", dark: "#FFFFFF9E" } });
const FAINT = { color: ink, opacity: 0.25 };

// dates, from start.js as they are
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
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);

const key = (ms, tz) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(ms).setHours(new Date(ms).getHours() < TURN ? -12 : 12));   // before TURN it is still yesterday
const hourOf = ctx => { const d = new Date(ctx.now), h = d.getHours() + d.getMinutes() / 60; return h < TURN ? h + 24 : h; };
const todayOf = ctx => { const s = ctx.state, on = s.day === key(ctx.now, ctx.timeZone); return { read: on ? s.read.filter(id => MANTRAS.some(m => m.id === id)) : [], kept: on ? s.kept : {} }; };
const view = ctx => {
  const { read, kept } = todayOf(ctx), evening = hourOf(ctx) >= EVENING;
  const done = m => (evening ? kept[m.id] != null : read.includes(m.id)), cur = MANTRAS.find(m => !done(m));
  return { read, kept, evening, done, cur, index: cur ? MANTRAS.indexOf(cur) : -1, ok: MANTRAS.filter(m => kept[m.id] === true).length, count: MANTRAS.filter(done).length };
};
const save = (ctx, read, kept) => {
  const s = ctx.state, k = key(ctx.now, ctx.timeZone);
  Object.assign(s, { day: k, read, kept });
  s.log = Object.fromEntries([...Object.entries(s.log).filter(([d]) => d !== k).slice(-34), [k, [read.length / N, MANTRAS.filter(m => kept[m.id] === true).length / N]]]);
};

widget = {
  layout: 2,
  initialState: { day: "", read: [], kept: {}, log: {} },
  refreshMinutes: 720,
  actions: {
    read(ctx, a) { const v = todayOf(ctx); if (!v.read.includes(a.id)) save(ctx, [...v.read, a.id], v.kept); },
    judge(ctx, a) { const v = todayOf(ctx); save(ctx, v.read, { ...v.kept, [a.id]: !!a.ok }); },
    again(ctx) { const v = todayOf(ctx); if (hourOf(ctx) >= EVENING) save(ctx, v.read, {}); else save(ctx, [], v.kept); },
  },
  timeline(ctx) { const d = new Date(ctx.now), at = (i, h) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + i, h).getTime() + 1000; return [0, 1, 2].flatMap(i => [at(i, TURN), at(i, EVENING)]).filter(x => x > ctx.now).map(x => ({ at: x, state: {} })); },
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.family, small = f === "small", v = view(ctx);
    const marks = (w, h) => HStack({ spacing: small ? 3 : 4 }, MANTRAS.map(m => Capsule({ fill: v.done(m) ? accent : FAINT, width: w, height: h })));
    const medium = f === "medium", sky = v.evening ? "moon-stars" : "sun-horizon";
    const label = v.cur ? (small ? "" : v.evening ? "ערב · " : "בוקר · ") + (v.index + 1) + " מתוך " + N : v.evening ? "היום" : small ? "עד הערב" : "הסיכום בערב";
    const head = HStack({ spacing: 8, height: 20 }, small || medium ? null : Icon(sky, { font: 17, color: accent }), second(label, small ? 13 : 15), medium ? null : small ? marks(6, 6) : marks(14, 6));
    const ring = d => ZStack({ width: d, height: d }, MANTRAS.map((m, i) => Circle({ trim: [(i + 0.12) / N, (i + 0.88) / N], stroke: v.done(m) ? accent : FAINT, lineWidth: 9, lineCap: "round", rotation: -90, width: d - 9, height: d - 9 })),
      Icon(sky, { font: 34, style: "fill", color: accent, label: v.count + " מתוך " + N }));
    const words = v.cur ? v.cur.text : v.evening ? "קיימתי " + v.ok + " מתוך " + N : "כל המנטרות נקראו";
    const title = (font, lines, h) => t(words, font, "bold", { lineLimit: lines, minScale: 0.8, textAlign: "center", maxWidth: "infinity", height: h, accentable: true, privacy: true, contentTransition: "interpolate" });
    const buttons = bh => {
      const o = { height: bh, maxWidth: "infinity", padding: { horizontal: small || medium ? 6 : 16 } };
      if (!v.cur) return quiet(v.evening ? "תיקון" : "קריאה חוזרת", "again", {}, o);
      if (!v.evening) return main("אישרתי", "read", { id: v.cur.id }, { ...o, icon: small ? undefined : "check" });
      const yes = main("קיימתי", "judge", { id: v.cur.id, ok: true }, o);
      return HStack({ spacing: 8 }, yes, small
        ? round("x", "לא קיימתי", "judge", { id: v.cur.id, ok: false }, { width: bh, height: bh, color: ink, border: { color: { color: ink, opacity: 0.3 }, width: 1 }, clip: "circle" })
        : quiet("לא קיימתי", "judge", { id: v.cur.id, ok: false }, o));
    };
    const hero = (font, lines, th, bh, o = {}) => VStack({ spacing: 0, maxWidth: "infinity", ...o }, head, Spacer({ minLength: 0 }), title(font, lines, th), Spacer({ minLength: 0 }), VStack({ margin: { horizontal: -4 } }, buttons(bh)));
    const base = { ...root, spacing: 0 };
    if (small) return VStack(base, hero(15, 3, 62, 36, FULL));
    if (medium) return HStack({ ...base, spacing: 12 }, ring(80), hero(20, 2, 52, 36, { ...FULL, padding: { trailing: 4 } }));

    // the cards of today, each with its state
    const row = rh => (m, i) => {
      const k = v.kept[m.id], now = i === v.index;
      const icon = v.evening && k === true ? ["check-circle", "קיימתי", accent, "fill"] : v.evening && k === false ? ["x-circle", "לא קיימתי", gray] : v.read.includes(m.id) ? ["check", "נקרא", v.evening ? muted : accent] : null;
      return HStack({ height: rh, spacing: 8, maxWidth: "infinity" },
        t(m.text, 15, now ? "semibold" : "regular", { color: now ? ink : gray, maxWidth: "infinity", frameAlign: "leading", textAlign: "leading", privacy: true }),
        Icon(icon?.[0] ?? "check", { font: 20, color: icon?.[2] ?? gray, style: icon?.[3], label: icon?.[1] ?? "", hidden: !icon }));
    };
    const cards = room => { let per = Math.min(N, Math.floor(room / 36)); if (per < N) per = Math.max(1, Math.floor((room - 24) / 36)); const rh = Math.min(56, Math.floor((per < N ? room - 24 : room) / per)); return List({ id: "cards", spacing: 0 }, MANTRAS.map(row(rh))); };
    // the last 7 days: the share that was kept. A day with none is a dot
    const week = w => {
      const today = dayOf(ctx.now - TURN * 3600000, ctx.timeZone), log = new Map(Object.entries(ctx.state.log).map(([d, x]) => [dayOf(d), x[1]])), cw = Math.floor(w / 7);
      return VStack({ spacing: 0, height: 120, maxWidth: "infinity" }, second("קיימתי · 7 הימים האחרונים", 15, { height: 20 }), Spacer({ minLength: 0 }),
        HStack({ spacing: 0 }, daysFrom(today - 6, 7).map(d => { const x = d === today ? v.ok / N : log.get(d) ?? 0; return VStack({ spacing: 6, width: cw },
          ZStack({ align: "bottom", width: cw, height: 64 }, Capsule({ fill: x > 0 ? accent : d === today ? ink : FAINT, width: 12, height: Math.max(12, x * 64), privacy: true })),
          t(sayDay(d, "he", { weekday: "narrow" }), 13, d === today ? "semibold" : "regular", { color: d === today ? ink : muted })); })));
    };
    if (f === "large") return VStack(base, hero(28, 2, 72, 40, { height: 166, padding: { bottom: 16 } }), cards(H - 40 - 166));
    if (f === "extraWide") { const cw = (W - 40 - 32) / 2;
      return HStack({ ...base, spacing: 32 }, hero(28, 3, 108, 44, { width: cw, maxHeight: "infinity" }), VStack({ spacing: 0, width: cw, maxHeight: "infinity" }, VStack({ height: 136, padding: { bottom: 16 } }, week(cw)), cards(H - 40 - 136))); }
    return VStack(base, hero(28, 3, 108, 44, { height: 214, padding: { bottom: 16 } }), VStack({ height: 136, padding: { bottom: 16 } }, week(W - 40)), cards(H - 40 - 214 - 136));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const v = view(ctx); return Gauge({ value: v.count, max: N, valueLabel: String(v.count), label: "מנטרה", style: "circularCapacity" }); },
    rectangular: ctx => { const v = view(ctx); return VStack({ align: "leading", spacing: 3, maxWidth: "infinity", frameAlign: "leading" },
      Text((v.evening ? "ערב · " : "בוקר · ") + v.count + " מתוך " + N, { font: 15, weight: "semibold", lineLimit: 1 }),
      Text(v.cur ? v.cur.text : v.evening ? "קיימתי " + v.ok + " מתוך " + N : "כל המנטרות נקראו", { font: 15, lineLimit: 2, minScale: 0.7, privacy: true })); },
    inline: ctx => { const v = view(ctx); return Text("מנטרות · " + v.count + " מתוך " + N); },
  },
};
