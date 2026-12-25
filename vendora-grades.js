/* VENDORA AI — grades vendeur (1 à 100) et badge BUSINESS. Le calcul est fait CÔTÉ SERVEUR (fonctions Supabase) : ici on affiche seulement. */
(function (global) {
  "use strict";
  /* Écusson dessiné (pas d'emoji) : le nombre de barres monte avec le niveau. */
  const RANK = { "Débutant": 1, "Actif": 2, "Confirmé": 3, "Expert": 4, "Élite": 5, "Excellence": 6 };
  const SHIELD = "M12 2 4 5v6.2c0 5 3.4 8.9 8 10.8 4.6-1.9 8-5.8 8-10.8V5z";
  function crest(cat) {
    const n = RANK[cat] || 1;
    const mark = n >= 6 ? '<path d="M12 7.2l1.35 2.75 3.03.44-2.19 2.14.52 3.02L12 14.12l-2.71 1.43.52-3.02-2.19-2.14 3.03-.44z" fill="currentColor" stroke="none"/>'
      : Array.from({ length: Math.min(3, Math.max(1, n - 1)) }, (_, i, a) => '<path d="M8.6 ' + (13.6 - (Math.min(3, Math.max(1, n - 1)) - 1) * 1.6 + i * 3.2) + 'L12 ' + (11.2 - (Math.min(3, Math.max(1, n - 1)) - 1) * 1.6 + i * 3.2) + 'l3.4 2.4"/>').join("");
    return '<svg class="vg-crest" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + SHIELD + '"/>' + mark + "</svg>";
  }
  const level = c => "vg-l" + (RANK[c] || 1);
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
  function bizBadge(g) { return g && g.is_business ? '<span class="vg-biz" title="' + esc(BIZ_TIP) + '" aria-label="Vendeur BUSINESS"><svg class="vg-crest" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + SHIELD + '"/><path d="M8.6 12l2.4 2.4 4.4-4.6"/></svg>Business</span>' : ""; }
  /* Côté acheteur : le niveau n'apparaît que sur la boutique, à partir de « Confirmé ». Le numéro de grade reste chez le vendeur. */
  function chip(g) { return g && (RANK[g.category] || 0) >= 3 ? '<span class="vg-chip ' + level(g.category) + '">' + crest(g.category) + "Vendeur " + esc(String(g.category).toLowerCase()) + "</span>" : ""; }
  function meta(g) { const h = chip(g) + bizBadge(g); return h ? '<div class="vg-meta">' + h + "</div>" : ""; }
  async function fetchTop(client, limit) {
    try { const r = await client.rpc("get_top_sellers", { p_limit: limit || 50, p_business_only: false }); return r.error ? [] : (r.data || []); } catch (e) { return []; }
  }
  function topHTML(list, onlyBiz) {
    const rows = (list || []).filter(x => !onlyBiz || x.is_business).slice(0, 10);
    return '<section class="vg-top"><h2>Meilleurs vendeurs</h2><p class="vg-note">Classés selon leur grade et leur fiabilité, calculés sur des ventes réelles livrées et payées. Ce classement ne tient pas compte de l\'abonnement.</p>' +
      '<label class="bz-check"><input type="checkbox" data-bz-input="bizOnly"' + (onlyBiz ? " checked" : "") + '> Vendeurs BUSINESS uniquement</label>' +
      (rows.length ? rows.map((x, i) => '<button type="button" class="vg-row" data-bz="store" data-v="' + esc(x.slug) + '"><span class="vg-rank">' + (i + 1) + '</span><span><strong>' + esc(x.name) + "</strong>" + meta(x) +
        '</span><span class="vg-score">' + fmtN(x.validated_sales) + "<small>" + (Number(x.validated_sales) > 1 ? "ventes" : "vente") + "</small></span></button>").join("") : '<p class="bz-empty">Aucun vendeur à afficher pour le moment.</p>') + "</section>";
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
    p.innerHTML = '<h3>Mon grade vendeur</h3><div class="vg-panel"><div class="vg-head"><div class="vg-icon ' + level(g.category) + '" aria-hidden="true">' + crest(g.category) + '</div><div><div class="vg-big">' + esc(g.grade) + '<small>/100</small></div><div>' + esc(g.category) + " " + bizBadge(g) +
      '</div></div></div><div class="vg-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><i style="width:' + pct + '%"></i></div>' +
      '<p class="vg-help">' + (nxt ? "Prochaine catégorie : " + esc(nxt) + " à partir du grade " + esc(g.next_at) + "." : "Vous êtes dans la catégorie la plus haute.") + "</p>" +
      '<p class="vg-help">Ventes validées (livrées et payées) : <b>' + fmtN(g.validated_sales) + "</b> · Fiabilité : <b>" + esc(g.reliability) + "</b> (1 = parfait)" + (g.reviews_count ? " · Avis : <b>" + esc(g.reviews_avg) + "/5</b> (" + fmtN(g.reviews_count) + ")" : "") + "</p>" +
      '<p class="vg-help">' + (g.is_business ? "Votre badge BUSINESS est actif tant que votre abonnement BUSINESS l'est. Il ne prouve ni l'identité ni l'honnêteté." : "Le badge BUSINESS s'obtient avec un abonnement BUSINESS actif. Votre grade, lui, ne dépend que de vos ventes.") + "</p></div>";
  }
  function remove() { const p = document.getElementById("gradePanel"); if (p) p.remove(); }
  global.VendoraGrades = { init(o) { st.client = o.client; st.getStore = o.getStore; refresh(); }, refresh, remove, fetchTop, topHTML, chip, bizBadge, meta, progress, crest };
})(window);
