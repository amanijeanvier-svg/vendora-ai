/* VENDORA AI — grades vendeur (1 à 100) et badge BUSINESS. Le calcul est fait CÔTÉ SERVEUR (fonctions Supabase) : ici on affiche seulement. */
(function (global) {
  "use strict";
  const ICONS = { "Débutant": "🌱", "Actif": "⚡", "Confirmé": "🔷", "Expert": "🏅", "Élite": "💎", "Excellence": "👑" };
  const FLOORS = { "Débutant": 1, "Actif": 20, "Confirmé": 40, "Expert": 60, "Élite": 80, "Excellence": 95 };
  const CEIL = { "Débutant": 19, "Actif": 39, "Confirmé": 59, "Expert": 79, "Élite": 94, "Excellence": 100 };
  const BIZ_TIP = "Abonnement BUSINESS actif. Ce badge ne prouve ni l'identité ni l'honnêteté du vendeur.";
  const st = { client: null, getStore: null };
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtN = n => Number(n || 0).toLocaleString("fr-FR");
  function progress(g) {
    const c = g.category || "Débutant", lo = FLOORS[c] || 1, hi = CEIL[c] || 19;
    return Math.max(0, Math.min(100, Math.round(((Number(g.grade) - lo + 1) / (hi - lo + 1)) * 100)));
  }
  function bizBadge(g) { return g && g.is_business ? '<span class="vg-biz" title="' + esc(BIZ_TIP) + '" aria-label="Vendeur BUSINESS">✔<span class="vg-t"> BUSINESS</span></span>' : ""; }
  function chip(g) { return g && g.grade ? '<span class="vg-chip" title="Grade ' + esc(g.grade) + '/100">' + (ICONS[g.category] || "") + " " + esc(g.category) + " · " + esc(g.grade) + "</span>" : ""; }
  function meta(g) { const h = chip(g) + bizBadge(g); return h ? '<div class="vg-meta">' + h + "</div>" : ""; }
  async function fetchTop(client, limit) {
    try { const r = await client.rpc("get_top_sellers", { p_limit: limit || 50, p_business_only: false }); return r.error ? [] : (r.data || []); } catch (e) { return []; }
  }
  function topHTML(list, onlyBiz) {
    const rows = (list || []).filter(x => !onlyBiz || x.is_business).slice(0, 10);
    return '<section class="vg-top"><h2>🏆 Meilleurs vendeurs</h2><p class="vg-note">Classés selon leur grade et leur fiabilité, calculés sur des ventes réelles livrées et payées. Le badge BUSINESS n\'achète jamais une meilleure place.</p>' +
      '<label class="bz-check"><input type="checkbox" data-bz-input="bizOnly"' + (onlyBiz ? " checked" : "") + '> Vendeurs BUSINESS uniquement</label>' +
      (rows.length ? rows.map((x, i) => '<button type="button" class="vg-row" data-bz="store" data-v="' + esc(x.slug) + '"><span class="vg-rank">' + (i + 1) + '</span><span><strong>' + esc(x.name) + "</strong>" + meta(x) +
        '</span><span class="vg-score">' + esc(x.grade) + "</span></button>").join("") : '<p class="bz-empty">Aucun vendeur à afficher pour le moment.</p>') + "</section>";
  }
  function panel() {
    let p = document.getElementById("gradePanel");
    if (!p) { const r = document.getElementById("cloudReviewsPanel"), a = r || document.getElementById("aboPanel") || document.getElementById("cloudCommissionPanel"); if (!a) return null; p = document.createElement("div"); p.className = "panel"; p.id = "gradePanel"; if (r) r.before(p); else a.after(p); }
    return p;
  }
  async function refresh() {
    const store = st.getStore && st.getStore(); if (!st.client || !store || !store.id) return;
    const p = panel(); if (!p) return;
    let g = null; try { const r = await st.client.rpc("get_my_seller_grade", { p_store_id: store.id }); g = r.error ? null : r.data; } catch (e) { g = null; }
    if (!g || !g.grade) { p.innerHTML = '<h3>Mon grade vendeur</h3><p class="vg-help">Le grade n\'est pas disponible pour le moment.</p>'; return; }
    const pct = progress(g), nxt = g.next_category;
    p.innerHTML = '<h3>Mon grade vendeur</h3><div class="vg-panel"><div class="vg-head"><div class="vg-icon" aria-hidden="true">' + (ICONS[g.category] || "") + '</div><div><div class="vg-big">' + esc(g.grade) + '<small>/100</small></div><div>' + esc(g.category) + " " + bizBadge(g) +
      '</div></div></div><div class="vg-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><i style="width:' + pct + '%"></i></div>' +
      '<p class="vg-help">' + (nxt ? "Prochaine catégorie : " + esc(nxt) + " à partir du grade " + esc(g.next_at) + "." : "Vous êtes dans la catégorie la plus haute.") + "</p>" +
      '<p class="vg-help">Ventes validées (livrées et payées) : <b>' + fmtN(g.validated_sales) + "</b> · Fiabilité : <b>" + esc(g.reliability) + "</b> (1 = parfait)" + (g.reviews_count ? " · Avis : <b>" + esc(g.reviews_avg) + "/5</b> (" + fmtN(g.reviews_count) + ")" : "") + "</p>" +
      '<p class="vg-help">' + (g.is_business ? "Votre badge BUSINESS est actif tant que votre abonnement BUSINESS l'est. Il ne prouve ni l'identité ni l'honnêteté." : "Le badge BUSINESS s'obtient avec un abonnement BUSINESS actif. Votre grade, lui, ne dépend que de vos ventes.") + "</p></div>";
  }
  function remove() { const p = document.getElementById("gradePanel"); if (p) p.remove(); }
  global.VendoraGrades = { init(o) { st.client = o.client; st.getStore = o.getStore; refresh(); }, refresh, remove, fetchTop, topHTML, chip, bizBadge, meta, progress, _icons: ICONS };
})(window);
