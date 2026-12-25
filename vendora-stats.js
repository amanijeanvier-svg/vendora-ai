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

  function compute(x, from, to) {
    const length = to - from;
    const current = indicators(x, from, to), previous = indicators(x, from - length, from);
    return { from, to, days: Math.round(length / DAY), current, previous, chart: series(current.doneList, from, to), truncated: !!x.truncated };
  }

  /* ---------- Lecture des données ---------- */
  const st = { client: null, getStore: null, getProducts: null, sub: null, period: "30", custom: null, data: null, at: 0, storeId: null, result: null, busy: false };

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

  async function load(oldest) {
    const store = st.getStore(), products = st.getProducts() || [];
    const orders = await pages(() => st.client.from("orders").select("id,created_at,status,payment_status,total_amount,customer_phone,store_customer_id,customer_city,source").eq("store_id", store.id).order("created_at", { ascending: false }), 5000);
    const ids = orders.filter(o => Date.parse(o.created_at) >= oldest).map(o => o.id);
    const items = await chunks(ids, part => st.client.from("order_items").select("order_id,product_id,product_name,quantity,unit_price").in("order_id", part).order("order_id"));
    let history = [];
    try { history = await chunks(ids, part => st.client.from("order_status_history").select("order_id,to_status").in("order_id", part).eq("to_status", "confirmed").order("order_id")); } catch (e) { history = []; }
    const pids = products.map(p => p.id).filter(id => /^[0-9a-f-]{36}$/i.test(id));
    const since = new Date(oldest).toISOString();
    let views = [], viewsCut = false;
    for (let i = 0; i < pids.length; i += 150) {
      const v = await pages(() => st.client.from("product_views").select("product_id,created_at").in("product_id", pids.slice(i, i + 150)).gte("created_at", since).order("created_at", { ascending: false }), 10000);
      viewsCut = viewsCut || !!v.truncated; views = views.concat(v);
    }
    return { orders, items, history, views, products, truncated: !!orders.truncated || viewsCut, oldest };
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
  const card = (key, label, value, note, cmp) => '<article class="vs-kpi" data-kpi="' + key + '"><h3>' + label + "</h3><strong>" + value + "</strong><small>" + note + "</small>" + cmp + '<div class="vs-helps">' + help(key) + "</div></article>";
  const rate = v => (v == null ? "—" : v.toLocaleString("fr-FR") + " %");

  function html(r) {
    const c = r.current, p = r.previous;
    const max = Math.max(1, ...r.chart.points.map(x => x.value));
    const every = Math.ceil(r.chart.points.length / 6);
    const bar = (label, n, total, cls) => '<div class="vs-line"><span>' + label + "</span><b>" + n + '</b><i><u class="' + cls + '" style="width:' + (total ? Math.round(n / total * 100) : 0) + '%"></u></i></div>';
    const list = (title, key, rows, empty) => '<section class="vs-card"><div class="vs-head"><h2>' + title + "</h2>" + '<button type="button" class="vs-help" data-vs-explain="' + key + '">Comprendre</button></div>' + (rows.length ? rows.join("") : '<p class="vs-empty">' + empty + "</p>") + "</section>";
    const row = (a, b, s) => '<div class="vs-row"><span><strong>' + a + "</strong>" + (s ? "<small>" + s + "</small>" : "") + "</span><b>" + b + "</b></div>";
    return '<p class="vs-period">Du ' + day(r.from) + " au " + day(r.to - 1) + " (" + r.days + " j), comparé aux " + r.days + " jours d'avant." + (r.truncated ? " <b>Volume très élevé : les données les plus anciennes ne sont pas toutes comptées.</b>" : "") + "</p>"
      + '<button type="button" class="vs-main" data-vs-analyze>Analyser mes performances</button>'
      + '<div class="vs-kpis">'
      + card("revenue", "Chiffre d'affaires", fcfa(c.revenue), c.done + " commande(s) aboutie(s), livraison comprise", delta(c.revenue, p.revenue))
      + card("profit", "Bénéfice estimé", c.profit == null ? "—" : fcfa(c.profit), c.profit == null ? "Indiquez vos prix d'achat" : "Fiabilité : " + c.reliability + " % des ventes ont un prix d'achat", delta(c.profit, p.profit))
      + card("basket", "Panier moyen", c.basket == null ? "—" : fcfa(c.basket), "par commande aboutie", delta(c.basket, p.basket))
      + card("doneRate", "Commandes abouties", rate(c.doneRate), c.done + " sur " + c.received + " reçues (" + c.running + " en cours)", delta(c.doneRate, p.doneRate, "pts"))
      + card("confirmRate", "Taux de confirmation", rate(c.confirmRate), c.confirmed + " sur " + c.received + " reçues", delta(c.confirmRate, p.confirmRate, "pts"))
      + card("cancelRate", "Annulées ou refusées", rate(c.cancelRate), c.cancelled + " annulée(s), " + c.rejected + " refusée(s)", delta(c.cancelRate, p.cancelRate, "pts", true))
      + card("conversion", "Consultations → commandes", rate(c.conversion), c.conversion == null ? "Il faut au moins 20 consultations exploitables" : c.viewedOrders + " commande(s) pour " + c.views + " consultations", delta(c.conversion, p.conversion, "pts"))
      + "</div>"
      + '<div class="vs-charts"><section class="vs-card"><div class="vs-head"><h2>Évolution des ventes</h2><button type="button" class="vs-help" data-vs-explain="chart">Comprendre</button></div>'
      + (c.revenue ? '<div class="vs-chart" role="img" aria-label="Chiffre d\'affaires par ' + (r.chart.step > 1 ? "semaine" : "jour") + '">' + r.chart.points.map((x, i) => '<div title="' + day(x.from) + " : " + fcfa(x.value) + '"><i style="height:' + Math.round(x.value / max * 100) + '%"></i><small>' + (i % every === 0 ? day(x.from) : "") + "</small></div>").join("") + '</div><p class="vs-empty">Par ' + (r.chart.step > 1 ? "semaine" : "jour") + ". Plus haute barre : " + fcfa(max) + ".</p>" : '<p class="vs-empty">Aucune vente aboutie sur cette période.</p>')
      + '</section><section class="vs-card"><div class="vs-head"><h2>Vos commandes reçues</h2></div>' + (c.received ? bar("Abouties", c.done, c.received, "ok") + bar("En cours", c.running, c.received, "run") + bar("Annulées ou refusées", c.received - c.done - c.running, c.received, "bad") : '<p class="vs-empty">Aucune commande sur cette période.</p>') + "</section></div>"
      + '<div class="vs-lists">'
      + list("Produits les plus performants", "top", c.top.map(t => row(esc(t.name), fcfa(t.revenue), t.quantity + " vendu(s)")), "Aucune vente aboutie sur cette période.")
      + list("Consultés mais peu achetés", "watched", c.watched.map(w => row(esc(w.name), w.orders + " commande(s)", w.views + " consultation(s)")), "Il faut au moins 5 consultations par produit.")
      + list("Vos clients", "clients", c.clients ? [row("Clients sur la période", c.clients), row("Nouveaux", c.newClients), row("Déjà venus ou revenus", c.returning)] : [], "Aucun client sur cette période.")
      + list("Répartition géographique", "cities", c.cities.map(v => row(esc(v.name), v.orders + " commande(s)", fcfa(v.revenue) + " encaissés")), "Aucune commande sur cette période.")
      + "</div>";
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
    const t = event.target.closest("[data-vs-period],[data-vs-apply],[data-vs-explain],[data-vs-improve],[data-vs-analyze],[data-vs-retry],[data-vs-go]");
    if (!t) return;
    if (t.dataset.vsPeriod) setPeriod(t.dataset.vsPeriod);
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

  global.VendoraStats = {
    init(o) { Object.assign(st, o); },
    setSubscription(sub) {
      const before = allowed();
      st.sub = sub || null;
      if (allowed() !== before && document.querySelector("#page-stats.active")) open(true);
    },
    reset() { st.sub = null; st.data = null; st.result = null; const box = root(); if (box) box.innerHTML = ""; },
    open, compute, allowed
  };
})(typeof window === "undefined" ? globalThis : window);
