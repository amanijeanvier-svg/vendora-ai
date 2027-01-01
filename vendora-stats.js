/* VENDORA AI — page « Statistiques » de la formule BUSINESS.
   Lecture seule : mêmes données que le reste de l'espace vendeur, filtrées par boutique et protégées par les règles Supabase. */
(function (global) {
  "use strict";
  const DAY = 864e5;
  const CONFIRMED = ["confirmed", "preparing", "shipping", "delivered", "completed"];
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = n => Math.round(Number(n) || 0).toLocaleString("fr-FR");
  const fcfa = n => num(n) + " FCFA";
  const pct = (a, b) => (b ? Math.round(a / b * 1000) / 10 : null);
  const isDone = o => o.status === "completed" || (o.status === "delivered" && o.payment_status === "paid");
  const isDead = o => o.status === "rejected" || o.status === "cancelled" || o.payment_status === "refunded";

  /* ---------- Calcul (sans affichage, donc vérifiable) ---------- */
  function indicators(x, from, to) {
    const inRange = d => { const t = Date.parse(d); return t >= from && t < to; };
    const orders = x.orders.filter(o => inRange(o.created_at));
    const everConfirmed = new Set((x.history || []).filter(h => h.to_status === "confirmed").map(h => h.order_id));
    const done = orders.filter(o => isDone(o) && !isDead(o));
    const confirmed = orders.filter(o => CONFIRMED.includes(o.status) || everConfirmed.has(o.id));
    const rejected = orders.filter(o => o.status === "rejected").length;
    const cancelled = orders.filter(o => o.status === "cancelled").length;
    const revenue = done.reduce((s, o) => s + Number(o.total_amount || 0), 0);

    const costs = {}; (x.products || []).forEach(p => { costs[p.id] = Number(p.costPrice) || 0; });
    const byId = {}; orders.forEach(o => { byId[o.id] = o; });
    const doneIds = new Set(done.map(o => o.id));
    let profit = 0, known = 0, total = 0;
    const top = {}, marketOrders = {};
    (x.items || []).forEach(i => {
      const o = byId[i.order_id];
      if (!o) return;
      const key = i.product_id || i.product_name;
      const q = Number(i.quantity || 0), value = q * Number(i.unit_price || 0);
      if (!isDead(o) && o.source === "marketplace" && i.product_id) (marketOrders[i.product_id] = marketOrders[i.product_id] || new Set()).add(o.id);
      if (!doneIds.has(o.id)) return;
      const t = top[key] || (top[key] = { id: key, name: i.product_name, quantity: 0, revenue: 0 });
      t.quantity += q; t.revenue += value; total += value;
      if (costs[i.product_id] > 0) { known += value; profit += value - q * costs[i.product_id]; }
    });

    const views = {}; let viewsTotal = 0;
    (x.views || []).forEach(v => { if (inRange(v.created_at)) { views[v.product_id] = (views[v.product_id] || 0) + 1; viewsTotal += 1; } });
    const names = {}; (x.products || []).forEach(p => { names[p.id] = p.name; });
    const watched = Object.keys(views).filter(id => names[id]).map(id => ({ id, name: names[id], views: views[id], orders: marketOrders[id] ? marketOrders[id].size : 0 }));
    const viewedOrders = watched.reduce((s, w) => s + w.orders, 0);

    const who = o => o.store_customer_id || String(o.customer_phone || "").replace(/\D/g, "");
    const firstEver = {};
    x.orders.forEach(o => { const k = who(o), t = Date.parse(o.created_at); if (k && (!firstEver[k] || t < firstEver[k])) firstEver[k] = t; });
    const perClient = {};
    orders.filter(o => !isDead(o)).forEach(o => { const k = who(o); if (k) perClient[k] = (perClient[k] || 0) + 1; });
    const clients = Object.keys(perClient);
    const returning = clients.filter(k => firstEver[k] < from || perClient[k] > 1).length;

    const cities = {};
    orders.filter(o => !isDead(o)).forEach(o => {
      const name = String(o.customer_city || "").trim() || "Ville non indiquée", k = name.toLowerCase();
      const c = cities[k] || (cities[k] = { name, orders: 0, revenue: 0 });
      c.orders += 1; if (isDone(o)) c.revenue += Number(o.total_amount || 0);
    });

    return {
      received: orders.length, done: done.length, confirmed: confirmed.length, rejected, cancelled,
      running: orders.filter(o => !isDone(o) && !isDead(o)).length,
      doneRate: pct(done.length, orders.length), confirmRate: pct(confirmed.length, orders.length), cancelRate: pct(rejected + cancelled, orders.length),
      views: viewsTotal, viewedOrders,
      /* Le bouton « + » ajoute au panier sans ouvrir la fiche : au-delà de 100 %, le taux n'a pas de sens. */
      conversion: viewsTotal >= 20 && viewedOrders <= viewsTotal ? pct(viewedOrders, viewsTotal) : null,
      revenue, basket: done.length ? Math.round(revenue / done.length) : null,
      profit: known > 0 ? Math.round(profit) : null, reliability: total ? Math.round(known / total * 100) : null,
      top: Object.values(top).sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue).slice(0, 5),
      watched: watched.filter(w => w.views >= 5).sort((a, b) => a.orders / a.views - b.orders / b.views || b.views - a.views).slice(0, 5),
      clients: clients.length, returning, newClients: clients.length - returning,
      cities: Object.values(cities).sort((a, b) => b.orders - a.orders).slice(0, 6),
      doneList: done
    };
  }

  function series(done, from, to) {
    const days = Math.round((to - from) / DAY), step = days > 45 ? 7 : 1, out = [];
    for (let a = from; a < to; a += step * DAY) {
      const b = Math.min(a + step * DAY, to);
      out.push({ from: a, value: done.filter(o => { const t = Date.parse(o.created_at); return t >= a && t < b; }).reduce((s, o) => s + Number(o.total_amount || 0), 0) });
    }
    return { step, points: out };
  }

  /* ---------- Base de données complète de la boutique (calculs seuls) ---------- */
  const OPEN = ["pending", "on_hold", "confirmed", "preparing", "shipping"];
  const who = o => o.store_customer_id || String(o.customer_phone || "").replace(/\D/g, "");
  const midnight = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const sum = (list, f) => list.reduce((s, v) => s + (Number(f(v)) || 0), 0);
  const SOURCES = { marketplace: "Marché VENDORA", manual: "Ajoutées par vous", seller: "Ajoutées par vous", boutique: "Votre boutique", store: "Votre boutique" };

  function deep(x, from, to, now, lowStock) {
    const days = Math.max(1, Math.round((to - from) / DAY));
    const inRange = o => { const t = Date.parse(o.created_at); return t >= from && t < to; };
    const orders = x.orders.filter(inRange);
    const live = orders.filter(o => !isDead(o));
    const done = live.filter(isDone);
    const byId = {}; x.orders.forEach(o => { byId[o.id] = o; });
    const paidPart = {};
    (x.payments || []).forEach(p => { if (p.status === "paid") paidPart[p.order_id] = (paidPart[p.order_id] || 0) + Number(p.amount || 0); });
    const received = o => (o.payment_status === "paid" ? Number(o.total_amount || 0) : Math.min(paidPart[o.id] || 0, Number(o.total_amount || 0)));

    const money = {
      collected: sum(live, received),
      due: sum(live.filter(o => o.status === "delivered" || o.status === "completed"), o => Math.max(0, Number(o.total_amount || 0) - received(o))),
      pipeline: sum(live.filter(o => OPEN.includes(o.status)), o => o.total_amount),
      lost: sum(orders.filter(o => o.status === "rejected" || o.status === "cancelled"), o => o.total_amount),
      refunded: sum(orders.filter(o => o.payment_status === "refunded"), o => o.total_amount),
      delivery: sum(done, o => o.delivery_fee),
      biggest: done.reduce((m, o) => Math.max(m, Number(o.total_amount || 0)), 0)
    };
    money.goods = sum(done, o => o.total_amount) - money.delivery;

    const statuses = {}; orders.forEach(o => { const s = o.payment_status === "refunded" ? "refunded" : o.status; statuses[s] = (statuses[s] || 0) + 1; });

    /* Jours et heures (heure du téléphone). Lundi = 0. */
    const week = [0, 1, 2, 3, 4, 5, 6].map(i => ({ day: i, orders: 0, revenue: 0, slots: [0, 0, 0, 0] }));
    live.forEach(o => { const d = new Date(o.created_at), w = week[(d.getDay() + 6) % 7]; w.orders += 1; w.slots[Math.floor(d.getHours() / 6)] += 1; if (isDone(o)) w.revenue += Number(o.total_amount || 0); });

    const sources = {};
    live.forEach(o => { const name = SOURCES[o.source] || (o.source ? String(o.source) : "Origine non indiquée"); const s = sources[name] || (sources[name] = { name, orders: 0, revenue: 0 }); s.orders += 1; if (isDone(o)) s.revenue += Number(o.total_amount || 0); });

    const limits = [[5000, "Moins de 5 000"], [10000, "5 000 à 10 000"], [25000, "10 000 à 25 000"], [50000, "25 000 à 50 000"], [Infinity, "50 000 et plus"]];
    const brackets = limits.map(l => ({ name: l[1], orders: 0 }));
    live.forEach(o => { brackets[limits.findIndex(l => Number(o.total_amount || 0) < l[0])].orders += 1; });

    const daily = {};
    orders.forEach(o => { const k = midnight(Date.parse(o.created_at)); const d = daily[k] || (daily[k] = { date: k, received: 0, done: 0, revenue: 0 }); d.received += 1; if (isDone(o) && !isDead(o)) { d.done += 1; d.revenue += Number(o.total_amount || 0); } });
    const dayList = Object.values(daily).sort((a, b) => b.date - a.date);

    /* Produits : tout le catalogue, plus les articles vendus puis supprimés. */
    const map = {};
    const make = (id, name, p) => map[id] || (map[id] = {
      id, name, category: (p && p.category) || "Autres", price: p ? Number(p.price) || 0 : null, cost: p ? Number(p.costPrice) || 0 : 0,
      stock: p ? Number(p.stock) || 0 : null, published: p ? p.published !== false : false, photo: p ? !!(p.image || (p.images && p.images.length)) : true,
      removed: !p, qty: 0, revenue: 0, profit: null, views: 0, marketOrders: new Set(), variants: {}, lastSale: null
    });
    (x.products || []).forEach(p => make(p.id, p.name, p));
    const doneIds = new Set(done.map(o => o.id));
    (x.items || []).forEach(i => {
      const o = byId[i.order_id]; if (!o) return;
      const id = i.product_id || i.product_name;
      if (doneIds.has(o.id)) {
        const p = make(id, i.product_name, null), q = Number(i.quantity || 0), value = q * Number(i.unit_price || 0), t = Date.parse(o.created_at);
        p.qty += q; p.revenue += value; p.lastSale = Math.max(p.lastSale || 0, t);
        if (p.cost > 0) p.profit = (p.profit || 0) + value - q * p.cost;
        if (i.variant_label) p.variants[i.variant_label] = (p.variants[i.variant_label] || 0) + q;
      }
      if (inRange(o) && !isDead(o) && o.source === "marketplace" && i.product_id && map[i.product_id]) map[i.product_id].marketOrders.add(o.id);
    });
    (x.views || []).forEach(v => { if (inRange(v) && map[v.product_id]) map[v.product_id].views += 1; });
    (x.viewers || []).forEach(v => { const p = map[v.product_id]; if (p) { p.people = Number(v.people) || 0; p.peopleWeek = Number(v.week) || 0; } });
    const low = Number(lowStock) >= 0 ? Number(lowStock) : 5;
    const products = Object.values(map).map(p => {
      const perDay = p.qty / days, daysLeft = p.stock != null && perDay > 0 ? Math.floor(p.stock / perDay) : null;
      return Object.assign(p, {
        marketOrders: p.marketOrders.size, daysLeft,
        margin: p.cost > 0 && p.price > 0 ? Math.round((p.price - p.cost) / p.price * 100) : null,
        conversion: p.views >= 20 && p.marketOrders.size <= p.views ? pct(p.marketOrders.size, p.views) : null,
        out: !p.removed && p.stock <= 0, low: !p.removed && p.stock > 0 && p.stock <= low,
        dormant: !p.removed && p.published && p.stock > 0 && !p.qty,
        variants: Object.entries(p.variants).sort((a, b) => b[1] - a[1])
      });
    });
    const owned = products.filter(p => !p.removed);
    const stock = {
      products: owned.length, published: owned.filter(p => p.published).length,
      units: sum(owned, p => p.stock), value: sum(owned, p => p.stock * p.price),
      costValue: sum(owned.filter(p => p.cost > 0), p => p.stock * p.cost),
      potential: sum(owned.filter(p => p.cost > 0), p => p.stock * (p.price - p.cost)),
      out: owned.filter(p => p.out), low: owned.filter(p => p.low), dormant: owned.filter(p => p.dormant),
      soon: owned.filter(p => p.daysLeft != null && p.stock > 0 && p.daysLeft <= 14).sort((a, b) => a.daysLeft - b.daysLeft),
      noCost: owned.filter(p => !(p.cost > 0)), noPhoto: owned.filter(p => !p.photo)
    };
    const cats = {};
    products.forEach(p => { const c = cats[p.category] || (cats[p.category] = { name: p.category, products: 0, qty: 0, revenue: 0, stockValue: 0 }); if (!p.removed) { c.products += 1; c.stockValue += p.stock * p.price; } c.qty += p.qty; c.revenue += p.revenue; });

    /* Clients : tout l'historique chargé. */
    const people = {};
    x.orders.filter(o => !isDead(o)).forEach(o => {
      const k = who(o); if (!k) return;
      const t = Date.parse(o.created_at);
      const c = people[k] || (people[k] = { key: k, name: "", phone: "", city: "", orders: 0, done: 0, spent: 0, last: 0, first: Infinity, inPeriod: 0 });
      c.orders += 1; if (isDone(o)) { c.done += 1; c.spent += Number(o.total_amount || 0); }
      if (t >= c.last) { c.last = t; c.name = o.customer_name || c.name; c.phone = o.customer_phone || c.phone; c.city = o.customer_city || c.city; }
      c.first = Math.min(c.first, t); if (inRange(o)) c.inPeriod += 1;
    });
    const all = Object.values(people);
    const clients = {
      total: all.length, repeat: all.filter(c => c.orders > 1).length,
      spend: all.filter(c => c.done).length ? Math.round(sum(all, c => c.spent) / all.filter(c => c.done).length) : null,
      top: all.slice().sort((a, b) => b.spent - a.spent || b.orders - a.orders),
      sleeping: all.filter(c => c.done && now - c.last > 30 * DAY).sort((a, b) => b.spent - a.spent),
      all
    };

    /* Historique : 12 derniers mois et totaux depuis le début. */
    const months = [];
    const base = new Date(now); base.setDate(1); base.setHours(0, 0, 0, 0);
    for (let i = 11; i >= 0; i--) { const a = new Date(base); a.setMonth(a.getMonth() - i); months.push({ date: a.getTime(), received: 0, done: 0, revenue: 0 }); }
    x.orders.forEach(o => {
      const t = Date.parse(o.created_at);
      for (let i = 11; i >= 0; i--) if (t >= months[i].date) { months[i].received += 1; if (isDone(o) && !isDead(o)) { months[i].done += 1; months[i].revenue += Number(o.total_amount || 0); } break; }
    });
    const ever = x.orders.filter(o => isDone(o) && !isDead(o));
    const lifetime = { received: x.orders.length, done: ever.length, revenue: sum(ever, o => o.total_amount), clients: all.length, since: x.orders.length ? Math.min(...x.orders.map(o => Date.parse(o.created_at))) : null };
    const today = new Date(now), elapsed = today.getDate(), length = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
    const last = months[10], lastSame = sum(ever.filter(o => { const t = Date.parse(o.created_at); return t >= last.date && t < months[11].date && new Date(t).getDate() <= elapsed; }), o => o.total_amount);
    const month = { revenue: months[11].revenue, lastSame, last: last.revenue, projection: months[11].revenue && elapsed >= 7 ? Math.round(months[11].revenue / elapsed * length) : null };

    /* Délai de confirmation (médiane), si l'heure est enregistrée. */
    const firstOk = {};
    (x.history || []).forEach(h => { const t = Date.parse(h.created_at); if (h.to_status === "confirmed" && t && (!firstOk[h.order_id] || t < firstOk[h.order_id])) firstOk[h.order_id] = t; });
    const delays = orders.filter(o => firstOk[o.id]).map(o => (firstOk[o.id] - Date.parse(o.created_at)) / 36e5).filter(v => v >= 0).sort((a, b) => a - b);
    const confirmHours = delays.length ? (delays[(delays.length - 1) >> 1] + delays[delays.length >> 1]) / 2 : null;

    const waiting = x.orders.filter(o => o.status === "pending" || o.status === "on_hold").sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
    const unpaid = x.orders.filter(o => !isDead(o) && (o.status === "delivered" || o.status === "completed") && o.payment_status !== "paid" && Number(o.total_amount || 0) > received(o));

    let reviews = null;
    if (Array.isArray(x.reviews)) {
      const dist = [0, 0, 0, 0, 0];
      x.reviews.forEach(v => { const n = Math.round(Number(v.rating)); if (n >= 1 && n <= 5) dist[n - 1] += 1; });
      const count = sum(dist, v => v);
      reviews = { count, average: count ? Math.round(dist.reduce((s, v, i) => s + v * (i + 1), 0) / count * 10) / 10 : null, dist, unanswered: x.reviews.filter(v => !v.seller_reply && v.status !== "hidden").length };
    }

    return {
      viewers: Array.isArray(x.viewers), days, orders, money, statuses, week, sources: Object.values(sources).sort((a, b) => b.orders - a.orders), brackets, daily: dayList,
      units: sum(products, p => p.qty), products, stock, categories: Object.values(cats).sort((a, b) => b.revenue - a.revenue || b.stockValue - a.stockValue),
      clients, months, lifetime, month, confirmHours, waiting, unpaid, unpaidTotal: sum(unpaid, o => Number(o.total_amount || 0) - received(o)), reviews, commission: x.commission || null,
      best: {
        day: dayList.filter(d => d.revenue).sort((a, b) => b.revenue - a.revenue)[0] || null,
        weekday: week.filter(w => w.revenue).sort((a, b) => b.revenue - a.revenue)[0] || null
      }
    };
  }

  function compute(x, from, to) {
    const length = to - from;
    const current = indicators(x, from, to), previous = indicators(x, from - length, from);
    const chart = series(current.doneList, from, to);
    const before = series(previous.doneList, from - length, from);
    return { from, to, days: Math.round(length / DAY), current, previous, chart, before, deep: deep(x, from, to, Date.now(), st.getLowStock ? st.getLowStock() : 5), truncated: !!x.truncated };
  }

  /* ---------- Lecture des données ---------- */
  const st = { client: null, getStore: null, getProducts: null, sub: null, period: "30", custom: null, data: null, at: 0, tab: "home", sort: "revenue", query: "", shown: 15, filter: "all", storeId: null, result: null, busy: false };

  function allowed() {
    const s = st.sub;
    return !!(s && s.status === "active" && /business/i.test(s.plan_name || "") && (!s.ends_at || Date.parse(s.ends_at) > Date.now()));
  }

  async function pages(make, max) {
    const all = [];
    for (let at = 0; at < max; at += 1000) {
      const r = await make().range(at, at + 999);
      if (r.error) throw r.error;
      all.push(...(r.data || []));
      if (!r.data || r.data.length < 1000) return all;
    }
    all.truncated = true;
    return all;
  }
  async function chunks(ids, make) {
    const all = [];
    for (let i = 0; i < ids.length; i += 150) all.push(...await pages(() => make(ids.slice(i, i + 150)), 10000));
    return all;
  }

  /* Demande les colonnes détaillées ; si l'une n'existe pas, revient aux colonnes de base. */
  async function either(rich, basic) { try { return await rich(); } catch (error) { return basic(); } }
  async function optional(call) { try { const r = await call(); return r && !r.error ? r.data : null; } catch (error) { return null; } }

  async function load(oldest) {
    const store = st.getStore(), products = st.getProducts() || [];
    const readOrders = cols => () => pages(() => st.client.from("orders").select(cols).eq("store_id", store.id).order("created_at", { ascending: false }), 5000);
    const base = "id,created_at,status,payment_status,total_amount,customer_phone,store_customer_id,customer_city,source";
    const orders = await either(readOrders(base + ",customer_name,delivery_fee"), readOrders(base));
    const ids = orders.filter(o => Date.parse(o.created_at) >= oldest).map(o => o.id);
    const readItems = cols => () => chunks(ids, part => st.client.from("order_items").select(cols).in("order_id", part).order("order_id"));
    const itemCols = "order_id,product_id,product_name,quantity,unit_price";
    const items = await either(readItems(itemCols + ",variant_label"), readItems(itemCols));
    const readHistory = cols => () => chunks(ids, part => st.client.from("order_status_history").select(cols).in("order_id", part).eq("to_status", "confirmed").order("order_id"));
    let history = [], payments = [];
    try { history = await either(readHistory("order_id,to_status,created_at"), readHistory("order_id,to_status")); } catch (e) { history = []; }
    try { payments = await chunks(ids, part => st.client.from("payments").select("order_id,amount,status").in("order_id", part).order("order_id")); } catch (e) { payments = []; }
    const pids = products.map(p => p.id).filter(id => /^[0-9a-f-]{36}$/i.test(id));
    const since = new Date(oldest).toISOString();
    let views = [], viewsCut = false;
    for (let i = 0; i < pids.length; i += 150) {
      const v = await pages(() => st.client.from("product_views").select("product_id,created_at").in("product_id", pids.slice(i, i + 150)).gte("created_at", since).order("created_at", { ascending: false }), 10000);
      viewsCut = viewsCut || !!v.truncated; views = views.concat(v);
    }
    const reviews = await optional(() => st.client.rpc("seller_list_reviews", { p_store_id: store.id }));
    const commission = await optional(() => st.client.rpc("seller_commission_summary", { p_store_id: store.id }));
    const viewers = await optional(() => st.client.rpc("seller_view_counts", { p_store: store.id }));
    return { orders, items, history, payments, views, viewers, products, reviews, commission, truncated: !!orders.truncated || viewsCut, oldest };
  }

  /* ---------- Affichage ---------- */
  const startOfDay = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  function range() {
    const tomorrow = startOfDay(Date.now()) + DAY;
    if (st.period === "custom" && st.custom) return st.custom;
    return [tomorrow - (Number(st.period) || 30) * DAY, tomorrow];
  }
  const day = t => new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  const iso = t => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };

  function delta(now, before, unit, lowerIsBetter) {
    if (now == null || before == null) return '<small class="vs-delta">Pas de comparaison possible</small>';
    let value, text;
    if (unit === "pts") { value = Math.round((now - before) * 10) / 10; text = Math.abs(value).toLocaleString("fr-FR") + " pts"; }
    else { if (!before) return '<small class="vs-delta">Période précédente : 0</small>'; value = Math.round((now - before) / Math.abs(before) * 100); text = Math.abs(value) + " %"; }
    if (!value) return '<small class="vs-delta">Stable</small>';
    const good = lowerIsBetter ? value < 0 : value > 0;
    return '<small class="vs-delta ' + (good ? "up" : "down") + '">' + (value > 0 ? "▲ " : "▼ ") + text + " par rapport à avant</small>";
  }
  const help = key => '<button type="button" class="vs-help" data-vs-explain="' + key + '" aria-label="Comprendre cet indicateur">Comprendre</button><button type="button" class="vs-help" data-vs-improve="' + key + '" aria-label="Comment améliorer ce résultat ?">Améliorer</button>';
  const rate = v => (v == null ? "—" : v.toLocaleString("fr-FR") + " %");

  const TABS = [["home", "Résumé"], ["sales", "Ventes"], ["money", "Argent"], ["orders", "Commandes"], ["products", "Produits"], ["stock", "Stock"], ["clients", "Clients"], ["history", "Historique"]];
  const ICONS = {
    home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z", sales: "M3 17l6-6 4 4 8-8M15 7h6v6", money: "M3 6h18v12H3zM12 9a3 3 0 100 6 3 3 0 000-6z",
    orders: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6", products: "M5 8h14l-1 12H6zM9 8a3 3 0 016 0", stock: "M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8",
    clients: "M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-8 14-8 14 0M16 4a4 4 0 010 7M18 15c3 1 4 3 4 6", history: "M4 5h16v16H4zM4 10h16M9 3v4M15 3v4"
  };
  const WEEK = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
  const STATUS = { pending: "Nouvelles", on_hold: "En attente", confirmed: "Confirmées", preparing: "En préparation", shipping: "En livraison", delivered: "Livrées", completed: "Terminées", rejected: "Refusées", cancelled: "Annulées", refunded: "Remboursées" };
  const dec = v => v.toLocaleString("fr-FR");
  const unit = n => num(n) + ' <small class="vs-unit">FCFA</small>';
  const amount = n => '<b class="vs-money">' + num(n) + "<small>FCFA</small></b>";
  const card = (key, label, value, note, cmp) => '<article class="vs-kpi" data-kpi="' + key + '"><h3>' + label + "</h3><strong>" + value + "</strong><small>" + note + "</small>" + cmp + '<div class="vs-helps">' + help(key) + "</div></article>";
  const panel = (title, body, note, extra) => '<section class="vs-card"><div class="vs-head"><h2>' + title + "</h2>" + (extra || "") + "</div>" + (note ? '<p class="vs-empty">' + note + "</p>" : "") + body + "</section>";
  const why = key => '<button type="button" class="vs-help" data-vs-explain="' + key + '">Comprendre</button>';
  const none = text => '<p class="vs-empty">' + text + "</p>";
  const row = (a, b, sub, extra) => '<div class="vs-row"><span><strong>' + a + "</strong>" + (sub ? "<small>" + sub + "</small>" : "") + "</span><span class=\"vs-end\"><b>" + b + "</b>" + (extra || "") + "</span></div>";
  const facts = list => '<div class="vs-facts">' + list.map(f => '<div' + (f[2] ? ' class="' + f[2] + '"' : "") + "><small>" + f[0] + "</small><strong>" + f[1] + "</strong></div>").join("") + "</div>";
  const meter = (name, value, total, right, cls) => '<div class="vs-line"><span>' + name + "</span><b>" + (right == null ? num(value) : right) + '</b><i><u class="' + (cls || "ok") + '" style="width:' + (total ? Math.max(value ? 2 : 0, Math.round(value / total * 100)) : 0) + '%"></u></i></div>';
  const exporter = (key, label) => '<button type="button" class="vs-export" data-vs-export="' + key + '">' + label + "</button>";
  const table = (head, rows) => '<div class="vs-table"><table><thead><tr>' + head.map(h => "<th>" + h + "</th>").join("") + "</tr></thead><tbody>" + rows.map(r => "<tr>" + r.map(c => "<td>" + c + "</td>").join("") + "</tr>").join("") + "</tbody></table></div>";

  /* Courbe de la période, comparée à celle d'avant (pointillés). Un toucher donne la valeur du jour. */
  function curve(r) {
    const now = r.chart.points.map(p => p.value), old = r.before.points.map(p => p.value);
    const max = Math.max(1, ...now, ...old), W = 320, H = 120;
    const xy = (list, v, i) => [list.length > 1 ? i / (list.length - 1) * W : W / 2, H - 6 - v / max * (H - 14)];
    const line = list => {
      const pts = list.map((v, i) => xy(list, v, i));
      if (pts.length < 2) return "M0 " + (pts[0] || [0, H - 6])[1] + "L" + W + " " + (pts[0] || [0, H - 6])[1];
      return pts.map((p, i) => { if (!i) return "M" + p[0].toFixed(1) + " " + p[1].toFixed(1); const q = pts[i - 1], m = ((q[0] + p[0]) / 2).toFixed(1); return "C" + m + " " + q[1].toFixed(1) + " " + m + " " + p[1].toFixed(1) + " " + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join("");
    };
    const unit = r.chart.step > 1 ? "Semaine du " : "";
    return '<div class="vs-curve"><svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img" aria-label="Ventes de la période comparées à la période d\'avant">'
      + '<path class="area" d="' + line(now) + "L" + W + " " + H + "L0 " + H + 'Z"/><path class="old" d="' + line(old) + '"/><path class="now" d="' + line(now) + '"/></svg>'
      + '<div class="vs-points">' + r.chart.points.map(p => '<button type="button" data-vs-point="' + esc(unit + day(p.from) + " : " + fcfa(p.value)) + '" aria-label="' + esc(unit + day(p.from) + " : " + fcfa(p.value)) + '"></button>').join("") + "</div></div>"
      + '<div class="vs-legend"><span><i class="now"></i>Cette période</span><span><i class="old"></i>Période d\'avant</span></div>'
      + '<p class="vs-pick" id="statsPick">Touchez la courbe pour lire un jour.</p>';
  }
  function pick(button) {
    button.parentNode.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === button));
    const out = document.getElementById("statsPick"); if (out) out.textContent = button.dataset.vsPoint;
  }

  /* ----- Onglets ----- */
  function home(r) {
    const c = r.current, p = r.previous, d = r.deep;
    const todo = [];
    const add = (n, text, tab, focus) => { if (n) todo.push('<button type="button" class="vs-todo" data-vs-tab="' + tab + '"' + (focus ? ' data-vs-focus="' + focus + '"' : "") + "><b>" + num(n) + "</b><span>" + text + "</span></button>"); };
    add(d.waiting.length, "commande(s) à confirmer", "orders");
    add(d.unpaid.length, "livrée(s) pas encore payée(s)", "money");
    add(d.stock.out.length, "produit(s) en rupture", "stock");
    add(d.stock.soon.length, "bientôt en rupture", "stock");
    add(d.stock.noCost.length, "sans prix d'achat", "products", "nocost");
    add(d.reviews && d.reviews.unanswered, "avis sans réponse", "clients");
    return '<section class="vs-hero"><p>Ventes abouties ' + (r.days > 1 ? "sur " + r.days + " jours" : "du " + day(r.from)) + "</p><div class=\"vs-big\">" + amount(c.revenue) + "</div>" + delta(c.revenue, p.revenue) + (r.days > 1 ? curve(r) : "") + "</section>"
      + (todo.length ? panel("À traiter", '<div class="vs-todos">' + todo.join("") + "</div>") : "")
      + '<div class="vs-kpis">'
      + card("revenue", "Chiffre d'affaires", unit(c.revenue), c.done + " commande(s) aboutie(s), livraison comprise", delta(c.revenue, p.revenue))
      + card("profit", "Bénéfice estimé", c.profit == null ? "—" : unit(c.profit), c.profit == null ? "Indiquez vos prix d'achat" : "Fiabilité : " + c.reliability + " % des ventes ont un prix d'achat", delta(c.profit, p.profit))
      + card("basket", "Panier moyen", c.basket == null ? "—" : unit(c.basket), "par commande aboutie", delta(c.basket, p.basket))
      + card("doneRate", "Commandes abouties", rate(c.doneRate), c.done + " sur " + c.received + " reçues (" + c.running + " en cours)", delta(c.doneRate, p.doneRate, "pts"))
      + card("confirmRate", "Taux de confirmation", rate(c.confirmRate), c.confirmed + " sur " + c.received + " reçues", delta(c.confirmRate, p.confirmRate, "pts"))
      + card("cancelRate", "Annulées ou refusées", rate(c.cancelRate), c.cancelled + " annulée(s), " + c.rejected + " refusée(s)", delta(c.cancelRate, p.cancelRate, "pts", true))
      + card("conversion", "Consultations → commandes", rate(c.conversion), c.conversion == null ? "Il faut au moins 20 consultations exploitables" : c.viewedOrders + " commande(s) pour " + c.views + " consultations", delta(c.conversion, p.conversion, "pts"))
      + "</div>";
  }

  function sales(r) {
    const c = r.current, p = r.previous, d = r.deep;
    const best = [];
    const top = d.products.filter(x => x.qty).sort((a, b) => b.revenue - a.revenue)[0];
    if (d.best.day) best.push(row("Meilleur jour", amount(d.best.day.revenue), day(d.best.day.date)));
    if (d.best.weekday) best.push(row("Jour de la semaine le plus fort", WEEK[d.best.weekday.day], fcfa(d.best.weekday.revenue)));
    if (d.money.biggest) best.push(row("Plus grosse commande", amount(d.money.biggest)));
    if (top) best.push(row("Produit numéro 1", esc(top.name), fcfa(top.revenue)));
    const compare = [["Commandes reçues", c.received, p.received], ["Commandes abouties", c.done, p.done], ["Ventes (FCFA)", c.revenue, p.revenue], ["Panier moyen (FCFA)", c.basket, p.basket], ["Bénéfice estimé (FCFA)", c.profit, p.profit], ["Consultations", c.views, p.views], ["Clients", c.clients, p.clients], ["Nouveaux clients", c.newClients, p.newClients]];
    const change = (a, b) => (a == null || b == null || !b ? "—" : (a >= b ? '<em class="up">+' : '<em class="down">') + Math.round((a - b) / Math.abs(b) * 100) + " %</em>");
    const hot = Math.max(1, ...d.week.map(w => Math.max(...w.slots)));
    const heat = '<div class="vs-heat"><span></span>' + ["0 h", "6 h", "12 h", "18 h"].map(h => "<small>" + h + "</small>").join("")
      + d.week.map(w => "<small>" + WEEK[w.day].slice(0, 3) + "</small>" + w.slots.map((n, i) => '<i style="--a:' + (n / hot).toFixed(2) + '"' + (n / hot > .55 ? ' class="hi"' : "") + ' title="' + WEEK[w.day] + ", à partir de " + i * 6 + " h : " + n + ' commande(s)">' + (n || "") + "</i>").join("")).join("") + "</div>";
    const wmax = Math.max(1, ...d.week.map(w => w.revenue));
    const total = c.received - c.cancelled - c.rejected;
    return facts([["Articles vendus", num(d.units)], ["Articles par commande", c.done ? dec(Math.round(d.units / c.done * 10) / 10) : "—"], ["Ventes par jour", num(c.revenue / r.days) + " F"], ["Plus grosse commande", num(d.money.biggest) + " F"]])
      + panel("Vos records sur la période", best.join("") || none("Pas encore de vente aboutie sur cette période."))
      + panel("Comparaison détaillée", table(["", "Période", "Avant", "Écart"], compare.map(l => [l[0], l[1] == null ? "—" : num(l[1]), l[2] == null ? "—" : num(l[2]), change(l[1], l[2])])))
      + panel("Quand commande-t-on ?", total > 0 ? heat : none("Aucune commande sur cette période."), total > 0 ? "Nombre de commandes par jour et par tranche de 6 heures." : "")
      + panel("Ventes par jour de la semaine", d.week.map(w => meter(WEEK[w.day], w.revenue, wmax, fcfa(w.revenue))).join(""))
      + panel("D'où viennent les commandes", d.sources.length ? d.sources.map(s => meter(esc(s.name), s.orders, total, s.orders + " · " + fcfa(s.revenue))).join("") : none("Aucune commande."))
      + panel("Montant des commandes (FCFA)", d.brackets.map(b => meter(b.name, b.orders, total)).join(""))
      + panel("Jour par jour", d.daily.length ? table(["Date", "Reçues", "Abouties", "Ventes"], d.daily.slice(0, 31).map(x => [day(x.date), x.received, x.done, num(x.revenue)])) : none("Aucune commande."), d.daily.length > 31 ? "31 derniers jours actifs ici ; le fichier contient tout." : "", d.daily.length ? exporter("days", "Télécharger") : "");
  }

  function moneyTab(r) {
    const c = r.current, d = r.deep, m = d.money;
    const margin = d.products.filter(p => p.profit != null).sort((a, b) => b.profit - a.profit);
    const known = margin.reduce((s, p) => s + p.revenue, 0);
    const com = d.commission, cs = (com && com.settings) || {};
    return facts([["Encaissé", num(m.collected) + " F", "good"], ["Reste à encaisser", num(m.due) + " F", m.due ? "warn" : ""], ["Commandes en cours", num(m.pipeline) + " F"], ["Perdu (annulé, refusé)", num(m.lost) + " F", m.lost ? "bad" : ""]])
      + panel("De quoi est fait votre chiffre d'affaires", row("Articles vendus", amount(m.goods)) + row("Livraisons facturées", amount(m.delivery)) + row("Total des ventes abouties", amount(c.revenue)) + (m.refunded ? row("Remboursé (non compté)", amount(m.refunded)) : ""))
      + panel("Bénéfice estimé", c.profit == null ? none("Indiquez le prix d'achat de vos produits pour voir votre bénéfice.") :
        row("Bénéfice sur les articles", amount(c.profit)) + row("Marge sur les ventes connues", known ? Math.round(c.profit / known * 100) + " %" : "—") + row("Prix d'achat des articles vendus", amount(known - c.profit)) + none("Calculé sur " + c.reliability + " % des ventes. Commission, livraison et autres frais non retirés."), "", why("profit"))
      + panel("Produits qui rapportent le plus", margin.length ? margin.slice(0, 8).map(p => row(esc(p.name), amount(p.profit), p.qty + " vendu(s)" + (p.margin == null ? "" : " · marge " + p.margin + " %"))).join("") : none("Aucun bénéfice calculable sur cette période."))
      + panel("Argent à réclamer", d.unpaid.length ? d.unpaid.slice(0, 10).map(o => row(esc(o.customer_name || o.customer_phone || "Client"), amount(o.total_amount), "Commande du " + day(Date.parse(o.created_at)), o.customer_phone ? '<button type="button" class="vs-wa" data-vs-wa="' + esc(o.customer_phone) + '">WhatsApp</button>' : "")).join("") : none("Toutes les commandes livrées sont payées."), d.unpaid.length ? d.unpaid.length + " commande(s), " + fcfa(d.unpaidTotal) + " au total, toutes périodes." : "")
      + (com && (cs.enabled || Number(com.accrued)) ? panel("Commission VENDORA", row("Due depuis le début", amount(com.accrued)) + row("Déjà reversée", amount(com.paid)) + row("Reste à reverser", amount(com.balance)) + '<button type="button" class="vs-export" data-page="subscription" data-vs-go="subscription">Ouvrir le paiement</button>') : "");
  }

  function ordersTab(r) {
    const c = r.current, d = r.deep;
    const steps = [["Reçues", c.received], ["Confirmées", c.confirmed], ["Abouties", c.done]];
    const funnel = '<div class="vs-funnel">' + steps.map(s => '<div style="width:' + Math.max(34, c.received ? Math.round(s[1] / c.received * 100) : 0) + '%"><b>' + num(s[1]) + "</b><span>" + s[0] + "</span></div>").join("") + "</div>";
    const wait = d.confirmHours == null ? "—" : d.confirmHours < 1 ? Math.round(d.confirmHours * 60) + " min" : d.confirmHours < 48 ? Math.round(d.confirmHours) + " h" : Math.round(d.confirmHours / 24) + " j";
    const statuses = Object.keys(STATUS).filter(k => d.statuses[k]).map(k => meter(STATUS[k], d.statuses[k], c.received, null, k === "rejected" || k === "cancelled" || k === "refunded" ? "bad" : k === "completed" || k === "delivered" ? "ok" : "run")).join("");
    return facts([["En cours", num(c.running)], ["Délai de confirmation habituel", wait], ["Confirmées", rate(c.confirmRate)], ["Perdues", rate(c.cancelRate), c.cancelled + c.rejected ? "bad" : ""]])
      + panel("Le parcours de vos commandes", c.received ? funnel : none("Aucune commande sur cette période."), "", why("doneRate"))
      + panel("Par étape", statuses || none("Aucune commande."), "", d.orders.length ? exporter("orders", "Télécharger") : "")
      + panel("En attente de votre réponse", d.waiting.length ? d.waiting.slice(0, 10).map(o => row(esc(o.customer_name || o.customer_phone || "Client"), amount(o.total_amount), "Depuis le " + day(Date.parse(o.created_at)) + (o.customer_city ? " · " + esc(o.customer_city) : ""))).join("") + '<button type="button" class="vs-main" data-page="orders" data-vs-go="orders">Traiter mes commandes</button>' : none("Aucune commande n'attend."));
  }

  const FILTERS = [["all", "Tous", () => true], ["sold", "Vendus", p => p.qty], ["unsold", "Sans vente", p => !p.qty && !p.removed], ["out", "Rupture", p => p.out], ["nocost", "Sans prix d'achat", p => !p.removed && !(p.cost > 0)]];
  const SORTS = [["revenue", "Argent"], ["qty", "Quantité"], ["profit", "Bénéfice"], ["views", "Vues"], ["stock", "Stock"]];
  function productList(r) {
    const test = (FILTERS.find(f => f[0] === st.filter) || FILTERS[0])[2];
    const q = st.query.trim().toLowerCase();
    const list = r.deep.products.filter(p => test(p) && (!q || (p.name + " " + p.category).toLowerCase().includes(q))).sort((a, b) => (Number(b[st.sort]) || 0) - (Number(a[st.sort]) || 0) || String(a.name).localeCompare(String(b.name), "fr"));
    if (!list.length) return none("Aucun produit ne correspond.");
    const value = p => (st.sort === "qty" ? p.qty + " vendu(s)" : st.sort === "views" ? p.views + " vue(s)" : st.sort === "stock" ? (p.stock == null ? "—" : p.stock + " en stock") : st.sort === "profit" ? (p.profit == null ? "—" : amount(p.profit)) : amount(p.revenue));
    return list.slice(0, st.shown).map((p, i) => '<details class="vs-item"><summary><em>' + (i + 1) + "</em><span><strong>" + esc(p.name) + "</strong><small>" + esc(p.category) + (p.removed ? " · supprimé" : p.out ? ' · <u class="bad">rupture</u>' : p.low ? ' · <u class="warn">stock bas</u>' : !p.published ? " · masqué" : "") + "</small></span><b>" + value(p) + "</b></summary>"
      + facts([["Vendus", num(p.qty)], ["Ventes", num(p.revenue) + " F"], ["Bénéfice", p.profit == null ? "—" : num(p.profit) + " F"], ["Marge", p.margin == null ? "—" : p.margin + " %"], ["Prix", p.price == null ? "—" : num(p.price) + " F"], ["Prix d'achat", p.cost > 0 ? num(p.cost) + " F" : "—"], ["Stock", p.stock == null ? "—" : num(p.stock)], ["Stock suffisant pour", p.daysLeft == null ? "—" : p.daysLeft > 365 ? "+ 1 an" : p.daysLeft + " j"], ["Consultations", num(p.views)], ...(r.deep.viewers ? [["Personnes (depuis le début)", num(p.people || 0)], ["Personnes (7 jours)", num(p.peopleWeek || 0)]] : []), ["Commandes du marché", num(p.marketOrders)], ["Consultation → commande", rate(p.conversion)], ["Dernière vente (période)", p.lastSale ? day(p.lastSale) : "—"]])
      + ((p.people || 0) >= 30 && !p.qty ? '<p class="vs-empty">Beaucoup de personnes regardent sans acheter : essayez une photo plus nette, revoyez le prix ou les tailles.</p>' : "")
      + (p.variants.length ? '<p class="vs-empty">Tailles et couleurs vendues : ' + p.variants.slice(0, 6).map(v => esc(v[0]) + " (" + v[1] + ")").join(", ") + "</p>" : "") + "</details>").join("")
      + (list.length > st.shown ? '<button type="button" class="vs-export" data-vs-more>Voir plus (' + (list.length - st.shown) + ")</button>" : "");
  }
  function productsTab(r) {
    const d = r.deep, max = Math.max(1, ...d.categories.map(c => c.revenue));
    const chips = (list, attr, active) => '<div class="vs-chips">' + list.map(f => '<button type="button" ' + attr + '="' + f[0] + '"' + (active === f[0] ? ' class="active" aria-pressed="true"' : "") + ">" + f[1] + "</button>").join("") + "</div>";
    const seen = d.products.filter(p => p.people).sort((a, b) => b.people - a.people), top = seen.length ? seen[0].people : 0;
    const views = !d.viewers ? "" : panel("Vues de vos produits", seen.length ? facts([["Personnes (7 jours)", num(seen.reduce((s, p) => s + p.peopleWeek, 0))], ["Personnes (depuis le début)", num(seen.reduce((s, p) => s + p.people, 0))]]) + seen.slice(0, 8).map(p => meter(esc(p.name), p.people, top, num(p.people) + (p.peopleWeek ? " · +" + num(p.peopleWeek) + " en 7 j" : ""), "run")).join("") : none("Personne n'a encore ouvert vos produits."), "Une personne compte une seule fois par produit. Les totaux additionnent les produits.");
    return views + panel("Tous vos produits", '<input type="search" id="statsSearch" placeholder="Chercher un produit" aria-label="Chercher un produit" value="' + esc(st.query) + '"><div id="statsFilters">' + chips(FILTERS, "data-vs-filter", st.filter) + '<p class="vs-empty">Classer par</p>' + chips(SORTS, "data-vs-sort", st.sort) + '</div><div id="statsProducts"></div>', "Touchez un produit pour ouvrir sa fiche de chiffres.", exporter("products", "Télécharger"))
      + panel("Par catégorie", d.categories.length ? d.categories.map(c => meter(esc(c.name), c.revenue, max, fcfa(c.revenue)) + '<p class="vs-empty">' + c.products + " produit(s) · " + c.qty + " vendu(s) · stock " + fcfa(c.stockValue) + "</p>").join("") : none("Aucun produit."))
      + panel("Consultés mais peu achetés", r.current.watched.length ? r.current.watched.map(w => row(esc(w.name), w.orders + " commande(s)", w.views + " consultation(s)")).join("") : none("Il faut au moins 5 consultations par produit."), "", why("watched"));
  }

  function stockTab(r) {
    const s = r.deep.stock;
    const names = (list, f, empty) => (list.length ? list.slice(0, 12).map(f).join("") + (list.length > 12 ? none("Et " + (list.length - 12) + " autre(s).") : "") : none(empty));
    return facts([["Valeur du stock (prix de vente)", num(s.value) + " F"], ["Argent immobilisé (prix d'achat)", s.costValue ? num(s.costValue) + " F" : "—"], ["Bénéfice possible", s.costValue ? num(s.potential) + " F" : "—", "good"], ["Articles en stock", num(s.units)], ["Produits publiés", s.published + " / " + s.products], ["En rupture", num(s.out.length), s.out.length ? "bad" : ""]])
      + panel("À racheter bientôt", names(s.soon, p => row(esc(p.name), p.daysLeft + " j", p.stock + " en stock · " + p.qty + " vendu(s) sur " + r.days + " j"), "Aucun produit ne risque la rupture sous 14 jours."), "Estimation : au rythme de vente de la période.")
      + panel("En rupture", names(s.out, p => row(esc(p.name), "0", p.qty + " vendu(s) sur la période"), "Aucune rupture."))
      + panel("Stock bas", names(s.low, p => row(esc(p.name), String(p.stock)), "Aucun stock bas."))
      + panel("Stock qui dort", names(s.dormant.slice().sort((a, b) => b.stock * b.price - a.stock * a.price), p => row(esc(p.name), amount(p.stock * p.price), p.stock + " en stock · " + p.views + " consultation(s)"), "Tous vos produits publiés se sont vendus."), "Publiés, en stock, sans vente aboutie sur la période.")
      + (s.noPhoto.length ? panel("Sans photo", names(s.noPhoto, p => row(esc(p.name), "Ajouter"), "")) : "")
      + '<button type="button" class="vs-main" data-page="products" data-vs-go="products">Gérer mes produits</button>';
  }

  function clientsTab(r) {
    const c = r.current, d = r.deep, k = d.clients, v = d.reviews;
    const person = x => row(esc(x.name || x.phone || "Client"), amount(x.spent), x.orders + " commande(s) · dernière le " + day(x.last) + (x.city ? " · " + esc(x.city) : ""), x.phone ? '<button type="button" class="vs-wa" data-vs-wa="' + esc(x.phone) + '">WhatsApp</button>' : "");
    const max = Math.max(1, ...c.cities.map(x => x.orders));
    return facts([["Clients depuis le début", num(k.total)], ["Clients sur la période", num(c.clients)], ["Nouveaux", num(c.newClients)], ["Anciens clients", num(c.returning)], ["Fidélité (2 commandes et +)", k.total ? Math.round(k.repeat / k.total * 100) + " %" : "—"], ["Dépense moyenne par client", k.spend == null ? "—" : num(k.spend) + " F"]])
      + panel("Vos meilleurs clients", k.top.length ? k.top.slice(0, 10).map(person).join("") : none("Aucun client pour le moment."), "", k.top.length ? exporter("clients", "Télécharger") : "")
      + panel("À relancer", k.sleeping.length ? k.sleeping.slice(0, 8).map(person).join("") : none("Aucun acheteur silencieux depuis plus de 30 jours."), "Ont acheté, puis rien depuis plus de 30 jours. Écrivez seulement s'ils sont d'accord.")
      + panel("Villes", c.cities.length ? c.cities.map(x => meter(esc(x.name), x.orders, max, x.orders + " · " + fcfa(x.revenue))).join("") : none("Aucune commande sur cette période."), "", why("cities"))
      + (v ? panel("Avis clients", v.count ? '<div class="vs-score"><b>' + dec(v.average) + "</b><span>sur 5 · " + v.count + " avis</span></div>" + [5, 4, 3, 2, 1].map(n => meter(n + " étoile(s)", v.dist[n - 1], v.count, null, "run")).join("") + '<button type="button" class="vs-export" data-page="reputation" data-vs-go="reputation">Répondre aux avis</button>' : none("Aucun avis pour le moment.")) : "");
  }

  function historyTab(r) {
    const d = r.deep, l = d.lifetime, m = d.month, max = Math.max(1, ...d.months.map(x => x.revenue));
    const monthName = t => new Date(t).toLocaleDateString("fr-FR", { month: "short", year: "2-digit" });
    const bars = '<div class="vs-chart" role="img" aria-label="Ventes des 12 derniers mois">' + d.months.map(x => '<div title="' + monthName(x.date) + " : " + fcfa(x.revenue) + '"><i style="height:' + Math.round(x.revenue / max * 100) + '%"></i><small>' + new Date(x.date).toLocaleDateString("fr-FR", { month: "narrow" }) + "</small></div>").join("") + "</div>";
    return facts([["Ventes depuis le début", num(l.revenue) + " F", "good"], ["Commandes reçues", num(l.received)], ["Commandes abouties", num(l.done)], ["Clients", num(l.clients)]])
      + panel("Ce mois-ci", row("Ventes du mois", amount(m.revenue)) + row("Mois dernier, à la même date", amount(m.lastSame)) + row("Mois dernier en entier", amount(m.last)) + (m.projection == null ? "" : row("Fin de mois possible", amount(m.projection), "Estimation au rythme actuel, pas une promesse")))
      + panel("12 derniers mois", bars + table(["Mois", "Reçues", "Abouties", "Ventes"], d.months.slice().reverse().filter(x => x.received).map(x => [monthName(x.date), x.received, x.done, num(x.revenue)])), l.since ? "Première commande enregistrée : " + new Date(l.since).toLocaleDateString("fr-FR") + "." : "", l.received ? exporter("months", "Télécharger") : "");
  }

  const VIEWS = { home, sales, money: moneyTab, orders: ordersTab, products: productsTab, stock: stockTab, clients: clientsTab, history: historyTab };

  function html(r) {
    return '<nav class="vs-tabs" aria-label="Parties des statistiques">' + TABS.map(t => '<button type="button" data-vs-tab="' + t[0] + '"' + (st.tab === t[0] ? ' class="active" aria-current="page"' : "") + '><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICONS[t[0]] + '"/></svg>' + t[1] + "</button>").join("") + "</nav>"
      + '<p class="vs-period">' + (r.days > 1 ? "Du " + day(r.from) + " au " + day(r.to - 1) + " (" + r.days + " j), comparé aux " + r.days + " jours d'avant." : "Le " + day(r.from) + ", comparé à la veille.") + (r.truncated ? " <b>Volume très élevé : les données les plus anciennes ne sont pas toutes comptées.</b>" : "") + "</p>"
      + '<div class="vs-view" data-view="' + st.tab + '">' + VIEWS[st.tab](r) + "</div>"
      + '<button type="button" class="vs-main" data-vs-analyze>Analyser mes performances</button>';
  }

  /* Liste des produits : redessinée seule, pour garder le clavier ouvert pendant la recherche. */
  function paint() {
    const box = document.getElementById("statsProducts");
    if (!box || !st.result) return;
    box.innerHTML = productList(st.result);
    document.querySelectorAll("#statsFilters [data-vs-filter]").forEach(b => b.classList.toggle("active", b.dataset.vsFilter === st.filter));
    document.querySelectorAll("#statsFilters [data-vs-sort]").forEach(b => b.classList.toggle("active", b.dataset.vsSort === st.sort));
  }

  function showTab(tab, focus) {
    if (!VIEWS[tab] || !st.result || !allowed()) return;
    st.tab = tab; st.shown = 15; st.query = ""; st.filter = focus || "all";
    root().innerHTML = html(st.result);
    paint();
    const nav = root().querySelector(".vs-tabs");
    if (nav && nav.getBoundingClientRect().top < 0) nav.scrollIntoView({ block: "start" });
  }

  /* ----- Fichiers à télécharger (ouvrables dans Excel) ----- */
  const cell = v => { let s = String(v == null ? "" : v); if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+([.,]\d+)?$/.test(s)) s = "'" + s; return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  function csv(kind, r) {
    const d = r.deep, date = t => new Date(t).toLocaleDateString("fr-FR");
    const sets = {
      orders: () => [["Date", "Client", "Téléphone", "Ville", "Statut", "Paiement", "Total FCFA"]].concat(d.orders.map(o => [date(o.created_at), o.customer_name, o.customer_phone, o.customer_city, STATUS[o.status] || o.status, o.payment_status, Number(o.total_amount || 0)])),
      products: () => [["Produit", "Catégorie", "Prix", "Prix d'achat", "Stock", "Vendus", "Ventes FCFA", "Bénéfice FCFA", "Consultations"]].concat(d.products.map(p => [p.name, p.category, p.price, p.cost || "", p.stock, p.qty, p.revenue, p.profit, p.views])),
      clients: () => [["Client", "Téléphone", "Ville", "Commandes", "Total dépensé FCFA", "Dernière commande"]].concat(d.clients.top.map(c => [c.name, c.phone, c.city, c.orders, c.spent, date(c.last)])),
      days: () => [["Date", "Commandes reçues", "Abouties", "Ventes FCFA"]].concat(d.daily.map(x => [date(x.date), x.received, x.done, x.revenue])),
      months: () => [["Mois", "Commandes reçues", "Abouties", "Ventes FCFA"]].concat(d.months.map(x => [new Date(x.date).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }), x.received, x.done, x.revenue]))
    };
    return sets[kind] ? sets[kind]().map(l => l.map(cell).join(";")).join("\r\n") : "";
  }
  function exportCsv(kind) {
    const names = { orders: "commandes", products: "produits", clients: "clients", days: "jours", months: "mois" };
    const url = URL.createObjectURL(new Blob(["\ufeff" + csv(kind, st.result)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = "vendora-" + names[kind] + "-" + iso(Date.now()) + ".csv";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    global.showToast?.("Fichier « " + a.download + " » téléchargé.");
  }

  function root() { return document.getElementById("statsRoot"); }

  function locked() {
    const keys = global.VBotCoach ? global.VBotCoach.keys() : [];
    return '<section class="vs-card"><h2>Réservé à la formule BUSINESS</h2><p>Les statistiques détaillées de votre boutique sont disponibles avec un abonnement BUSINESS actif.</p><button type="button" class="vs-main" data-page="subscription" data-vs-go="subscription">Voir les formules</button></section>'
      + '<section class="vs-card"><h2>Comprendre les indicateurs</h2><p class="vs-empty">Explications gratuites avec V-BOT.</p><div class="vs-helps">' + keys.map(k => '<button type="button" class="vs-help" data-vs-explain="' + k + '">' + esc(global.VBotCoach.title(k)) + "</button>").join("") + "</div></section>";
  }

  async function open(force) {
    const box = root(); if (!box) return;
    st.result = null;
    const tools = document.getElementById("statsTools");
    if (tools) tools.hidden = !allowed();
    document.getElementById("page-stats")?.classList.toggle("vs-pro", allowed());
    if (!allowed()) { st.data = null; box.innerHTML = locked(); return; }
    const store = st.getStore && st.getStore(); if (!store || !store.id || !st.client) { box.innerHTML = '<p class="vs-empty">Connexion à votre boutique en cours…</p>'; return; }
    const [from, to] = range(), oldest = from - (to - from);
    const fresh = st.data && st.storeId === store.id && st.data.oldest <= oldest && Date.now() - st.at < 60000 && !force;
    if (!fresh) {
      if (st.busy) return;
      st.busy = true; box.innerHTML = '<p class="vs-empty">Calcul de vos statistiques…</p>';
      try { st.data = await load(oldest); st.at = Date.now(); st.storeId = store.id; }
      catch (error) { console.error("Statistiques indisponibles :", error); st.data = null; box.innerHTML = '<p class="vs-empty">Statistiques momentanément indisponibles. Vérifiez votre connexion puis réessayez.</p><button type="button" class="vs-main" data-vs-retry>Réessayer</button>'; global.VBotEvents?.technicalError(); return; }
      finally { st.busy = false; }
      /* L'abonnement ou la boutique ont pu changer pendant la lecture. */
      if (!allowed() || st.getStore()?.id !== store.id) return open(true);
    }
    const now = range();
    st.result = compute(st.data, now[0], now[1]);
    box.innerHTML = html(st.result);
    paint();
  }

  function setPeriod(value) {
    const shown = range();
    st.period = value;
    document.querySelectorAll("[data-vs-period]").forEach(b => b.classList.toggle("active", b.dataset.vsPeriod === value));
    const custom = document.getElementById("statsCustom");
    if (custom) custom.hidden = value !== "custom";
    if (value === "custom") {
      const [a, b] = shown;
      const from = document.getElementById("statsFrom"), to = document.getElementById("statsTo");
      if (!from.value) { from.value = iso(a); to.value = iso(b - DAY); }
      return;
    }
    open();
  }

  global.document?.addEventListener("click", event => {
    const t = event.target.closest("[data-vs-tab],[data-vs-sort],[data-vs-filter],[data-vs-more],[data-vs-point],[data-vs-export],[data-vs-wa],[data-vs-period],[data-vs-apply],[data-vs-explain],[data-vs-improve],[data-vs-analyze],[data-vs-retry],[data-vs-go]");
    if (!t) return;
    if (t.dataset.vsTab) showTab(t.dataset.vsTab, t.dataset.vsFocus);
    else if (t.dataset.vsSort) { st.sort = t.dataset.vsSort; st.shown = 15; paint(); }
    else if (t.dataset.vsFilter) { st.filter = t.dataset.vsFilter; st.shown = 15; paint(); }
    else if (t.hasAttribute("data-vs-more")) { st.shown += 30; paint(); }
    else if (t.dataset.vsPoint) pick(t);
    else if (t.dataset.vsExport) { if (allowed() && st.result) exportCsv(t.dataset.vsExport); }
    else if (t.dataset.vsWa) { if (global.openWhatsApp) global.openWhatsApp(global.normalizePhone ? global.normalizePhone(t.dataset.vsWa) : t.dataset.vsWa, ""); }
    else if (t.dataset.vsPeriod) setPeriod(t.dataset.vsPeriod);
    else if (t.dataset.vsGo) global.navigate(t.dataset.vsGo);
    else if (t.hasAttribute("data-vs-retry")) open(true);
    else if (t.hasAttribute("data-vs-apply")) {
      const a = Date.parse(document.getElementById("statsFrom").value + "T00:00:00"), b = Date.parse(document.getElementById("statsTo").value + "T00:00:00");
      if (!(a <= b) || b - a > 366 * DAY) { global.showToast?.("Choisissez des dates valides (1 an au maximum).", "error"); return; }
      st.custom = [a, startOfDay(b + DAY + DAY / 2)]; open();
    }
    else if (t.dataset.vsExplain) global.VBotCoach?.explain(t.dataset.vsExplain);
    else if (t.dataset.vsImprove) global.VBotCoach?.improve(t.dataset.vsImprove, allowed() ? st.result : null);
    else if (t.hasAttribute("data-vs-analyze") && allowed() && st.result) global.VBotCoach?.analyze(st.result);
  });

  global.document?.addEventListener("input", event => {
    if (event.target.id !== "statsSearch") return;
    st.query = event.target.value; st.shown = 15; paint();
  });

  global.VendoraStats = {
    init(o) { Object.assign(st, o); },
    setSubscription(sub) {
      const before = allowed();
      st.sub = sub || null;
      if (allowed() !== before && document.querySelector("#page-stats.active")) open(true);
    },
    reset() { st.sub = null; st.data = null; st.result = null; st.tab = "home"; st.query = ""; st.filter = "all"; st.shown = 15; const box = root(); if (box) box.innerHTML = ""; },
    open, compute, allowed, csv
  };
})(typeof window === "undefined" ? globalThis : window);
