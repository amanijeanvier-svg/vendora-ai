/* VENDORA CONTROL — private owner interface, Phase 2.2
 * Requires the existing Supabase client and the Phase 2.1 Edge Function.
 * This module never trusts a hidden menu as security: all data requests go
 * through the server function, which verifies the user's JWT and admin_users.
 */
(function (global) {
  "use strict";

  const state = { client: null, supabaseUrl: "", publishableKey: "", admin: false, loading: false };
  const endpoint = () => state.supabaseUrl.replace(/\/$/, "") + "/functions/v1/vendora-control";

  async function api(view, params = {}) {
    const { data, error } = await state.client.auth.getSession();
    if (error) throw error;
    const token = data?.session?.access_token;
    if (!token) throw new Error("Session expirée. Reconnectez-vous.");
    const url = new URL(endpoint());
    url.searchParams.set("view", view);
    Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, String(value)));
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: "Bearer " + token,
        apikey: state.publishableKey,
        Accept: "application/json"
      },
      cache: "no-store",
      credentials: "omit"
    });
    const payload = await response.json().catch(() => ({}));
    if (response.status === 401 || response.status === 403) {
      state.admin = false;
      remove();
      throw new Error("Accès propriétaire non autorisé.");
    }
    if (!response.ok) throw new Error(payload.error || "Le centre de contrôle est momentanément indisponible.");
    return payload;
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = String(text);
    return node;
  }

  function ensureStyles() {
    if (document.getElementById("vendoraControlStyles")) return;
    const link = document.createElement("link");
    link.id = "vendoraControlStyles";
    link.rel = "stylesheet";
    link.href = "./styles/vendora-control.css";
    document.head.appendChild(link);
  }

  function ensurePage() {
    let page = document.getElementById("page-vendoraControl");
    if (page) return page;
    const content = document.querySelector(".content");
    if (!content) throw new Error("Zone principale introuvable.");
    page = el("section", "page vc-page");
    page.id = "page-vendoraControl";
    page.dataset.ownerOnly = "true";
    page.innerHTML = `
      <div class="vc-heading">
        <div><span class="vc-eyebrow">ESPACE PROPRIÉTAIRE</span><h1>VENDORA CONTROL</h1><p>Supervision privée de la plateforme.</p></div>
        <button type="button" class="vc-refresh" id="vcRefresh">Actualiser les données</button>
      </div>
      <div class="vc-notice" id="vcNotice" role="status">Les données affichées proviennent de Supabase. Les revenus de VENDORA restent indisponibles tant que les abonnements ne sont pas activés.</div>
      <div class="vc-kpis" id="vcKpis"><div class="vc-loading">Chargement des indicateurs…</div></div>
      <div class="vc-columns">
        <section class="vc-panel"><div class="vc-panel-head"><div><h2>Boutiques</h2><p>Commerçants enregistrés</p></div><span id="vcStoreCount" class="vc-count">—</span></div><div class="vc-table-wrap"><table><thead><tr><th>Boutique</th><th>Ville</th><th>Statut</th><th>Création</th></tr></thead><tbody id="vcStores"><tr><td colspan="4">Chargement…</td></tr></tbody></table></div></section>
        <section class="vc-panel"><div class="vc-panel-head"><div><h2>Commandes récentes</h2><p>Suivi global des commandes</p></div><span id="vcOrderCount" class="vc-count">—</span></div><div class="vc-table-wrap"><table><thead><tr><th>Référence</th><th>Client</th><th>Montant</th><th>Paiement</th></tr></thead><tbody id="vcOrders"><tr><td colspan="4">Chargement…</td></tr></tbody></table></div></section>
      </div>
      <section class="vc-panel" id="vcSubs">
        <div class="vc-panel-head"><div><h2>Abonnements et essais gratuits</h2><p>Chaque vendeur a 15 jours d'essai. Les paiements sont vérifiés par vous (Mobile Money hors application), puis vous activez la formule.</p></div><span id="vcSubMsg" role="status"></span></div>
        <div class="vc-kpis" id="vcSubKpis"><div class="vc-loading">Chargement des abonnements…</div></div>
        <h3 class="vc-sub-title">Paiements déclarés à vérifier</h3>
        <div class="vc-table-wrap"><table><thead><tr><th>Boutique</th><th>Formule</th><th>Montant</th><th>Mode</th><th>Téléphone payeur</th><th>Référence</th><th>Date</th><th>Statut</th><th></th></tr></thead><tbody id="vcSubReqs"><tr><td colspan="9">Chargement…</td></tr></tbody></table></div>
        <h3 class="vc-sub-title">Boutiques et formules</h3>
        <div class="vc-table-wrap"><table><thead><tr><th>Boutique</th><th>Vendeur</th><th>Formule</th><th>Statut</th><th>Fin</th><th>Jours</th><th>Produits</th><th></th></tr></thead><tbody id="vcSubStores"><tr><td colspan="8">Chargement…</td></tr></tbody></table></div>
        <form id="vcSubForm" class="vc-form" style="display:none;flex-wrap:wrap;gap:10px;align-items:end;margin:12px 18px">
          <strong id="vcSubStoreName"></strong>
          <label>Formule <select id="vcSubPlan"></select></label>
          <label>Durée en jours (vide = durée de la formule) <input type="number" id="vcSubDays" min="1" max="3660" style="width:90px"></label>
          <label>Note <input id="vcSubNote" maxlength="200" placeholder="ex. Wave reçu le 03/12"></label>
          <button type="submit" class="vc-refresh">Activer / prolonger</button>
          <button type="button" class="vc-refresh vc-danger" id="vcSubSuspend">Suspendre</button>
        </form>
        <h3 class="vc-sub-title">Formules et prix (vous les fixez ici)</h3>
        <div class="vc-table-wrap"><table><thead><tr><th>Code</th><th>Nom</th><th>Prix (FCFA)</th><th>Durée (jours)</th><th>Produits max (vide = illimité)</th><th>Visible</th><th></th></tr></thead><tbody id="vcSubPlans"></tbody></table></div>
        <h3 class="vc-sub-title">Numéros de paiement affichés aux vendeurs</h3>
        <form id="vcPayForm" style="display:flex;flex-wrap:wrap;gap:10px;align-items:end;margin:6px 18px 12px">
          <label>Wave <input id="vcPayWave" maxlength="30" inputmode="tel"></label>
          <label>Orange Money <input id="vcPayOrange" maxlength="30" inputmode="tel"></label>
          <label>MTN MoMo <input id="vcPayMtn" maxlength="30" inputmode="tel"></label>
          <label>Moov Money <input id="vcPayMoov" maxlength="30" inputmode="tel"></label>
          <label>Message <input id="vcPayNote" maxlength="300" placeholder="ex. Mettez le nom de votre boutique"></label>
          <button type="submit" class="vc-refresh">Enregistrer les numéros</button>
        </form>
        <form id="vcEnforceForm" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:12px 18px 18px">
          <label><input type="checkbox" id="vcEnforce"> Appliquer les limites de produits et bloquer les nouvelles publications après la fin de l'essai</label>
          <button type="submit" class="vc-refresh">Enregistrer</button>
          <small>Éteint par défaut : tant que c'est éteint, aucun vendeur n'est bloqué. Les produits existants ne sont jamais supprimés.</small>
        </form>
      </section>
      <section class="vc-panel" id="vcCommission">
        <div class="vc-panel-head"><div><h2>Commissions</h2><p>Vous fixez le taux. Aucun versement n'est automatique : vous enregistrez ce que chaque vendeur vous remet.</p></div></div>
        <form id="vcCommForm" class="vc-form" style="display:flex;flex-wrap:wrap;gap:10px;align-items:end;margin:10px 0">
          <label><input type="checkbox" id="vcCommEnabled"> Commission active</label>
          <label>Taux (%) <input type="number" id="vcCommRate" min="0" max="100" step="0.1" style="width:90px"></label>
          <label>Base <select id="vcCommBase"><option value="items">Articles (hors livraison)</option><option value="total">Total avec livraison</option></select></label>
          <button type="submit" class="vc-refresh">Enregistrer le réglage</button>
          <span id="vcCommMsg" role="status"></span>
        </form>
        <table class="vc-table"><thead><tr><th>Boutique</th><th>Dû</th><th>Reçu</th><th>Solde</th><th></th></tr></thead><tbody id="vcCommRows"></tbody></table>
        <form id="vcPayForm" style="display:none;flex-wrap:wrap;gap:10px;align-items:end;margin:10px 0">
          <strong id="vcPayStore"></strong>
          <label>Montant (FCFA) <input type="number" id="vcPayAmount" min="1" step="1" style="width:120px" required></label>
          <label>Mode <select id="vcPayMethod"><option value="cash">Espèces</option><option value="orange_money">Orange Money</option><option value="mtn_momo">MTN MoMo</option><option value="wave">Wave</option><option value="moov_money">Moov Money</option><option value="other">Autre</option></select></label>
          <label>Référence <input id="vcPayRef" maxlength="120"></label>
          <button type="submit" class="vc-refresh">Enregistrer le versement reçu</button>
        </form>
      </section>
      <section class="vc-panel" id="vcFinance">
        <div class="vc-panel-head"><div><h2>Finances de la plateforme</h2><p>Chiffres réels uniquement : commandes livrées, versements enregistrés et dépenses que vous saisissez. Rien n'est estimé à votre place.</p></div></div>
        <form id="vcFinPeriod" style="display:flex;flex-wrap:wrap;gap:10px;align-items:end;margin:10px 0">
          <label>Du <input type="date" id="vcFinFrom"></label><label>Au <input type="date" id="vcFinTo"></label>
          <button type="submit" class="vc-refresh">Afficher</button>
          <button type="button" class="vc-refresh" id="vcExport">Télécharger une sauvegarde (JSON)</button>
          <span id="vcFinMsg" role="status"></span>
        </form>
        <div class="vc-kpis" id="vcFinKpis"></div>
        <form id="vcReinvForm" style="display:flex;gap:10px;align-items:end;margin:10px 0">
          <label>Part du bénéfice à réinvestir (%) <input type="number" id="vcReinvPct" min="0" max="100" step="1" style="width:80px"></label>
          <button type="submit" class="vc-refresh">Enregistrer</button>
        </form>
        <form id="vcExpForm" style="display:flex;flex-wrap:wrap;gap:10px;align-items:end;margin:10px 0">
          <label>Dépense <input id="vcExpLabel" maxlength="120" required></label>
          <label>Montant (FCFA) <input type="number" id="vcExpAmount" min="1" step="1" required style="width:110px"></label>
          <label>Catégorie <select id="vcExpCat"><option value="hosting">Hébergement / domaine</option><option value="marketing">Marketing</option><option value="tools">Outils</option><option value="legal">Juridique</option><option value="transport">Transport</option><option value="other">Autre</option></select></label>
          <label>Date <input type="date" id="vcExpDate"></label>
          <button type="submit" class="vc-refresh">Ajouter la dépense</button>
        </form>
        <table class="vc-table"><thead><tr><th>Date</th><th>Dépense</th><th>Montant</th><th></th></tr></thead><tbody id="vcExpRows"></tbody></table>
      </section>
      <p class="vc-footnote">Confidentialité : cette page est créée uniquement après confirmation de votre accès propriétaire. La sécurité réelle est appliquée côté serveur et dans Supabase.</p>`;
    content.appendChild(page);
    document.getElementById("vcRefresh").addEventListener("click", loadDashboard);
    wireSubscriptions();
    wireCommission();
    wireFinance();
    return page;
  }

  function addNavigation() {
    const sidebar = document.getElementById("sidebar");
    if (!sidebar || document.getElementById("vendoraControlNav")) return;
    const label = el("div", "nav-label", "PROPRIÉTAIRE");
    label.id = "vendoraControlSection";
    const button = el("button", "nav-item", "VENDORA CONTROL");
    button.type = "button";
    button.id = "vendoraControlNav";
    button.dataset.page = "vendoraControl";
    const icon = el("span", "nav-icon", "◆");
    button.prepend(icon);
    button.addEventListener("click", open);
    const config = Array.from(sidebar.querySelectorAll(".nav-label")).find(n => n.textContent.trim() === "CONFIGURATION");
    if (config) { sidebar.insertBefore(label, config); sidebar.insertBefore(button, config); }
    else sidebar.append(label, button);
  }

  function remove() {
    state.admin = false;
    document.getElementById("vendoraControlNav")?.remove();
    document.getElementById("vendoraControlSection")?.remove();
    document.getElementById("page-vendoraControl")?.remove();
    document.getElementById("vendoraControlStyles")?.remove();
  }

  function showPage() {
    if (!state.admin) return;
    document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
    document.getElementById("page-vendoraControl")?.classList.add("active");
    document.querySelectorAll("[data-page]").forEach(n => n.classList.toggle("active", n.dataset.page === "vendoraControl"));
    const title = document.getElementById("topTitle");
    if (title) title.textContent = "VENDORA CONTROL";
    document.querySelector(".sidebar")?.classList.remove("open");
    document.querySelector(".overlay")?.classList.remove("show");
    global.scrollTo(0, 0);
    loadDashboard();
  }

  function open() {
    if (!state.admin) return;
    showPage();
  }

  function fmtDate(value) {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("fr-FR");
  }
  function fmtMoney(value, currency = "XOF") {
    const amount = Number(value);
    if (!Number.isFinite(amount)) return "—";
    return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(amount) + " " + (currency === "XOF" ? "FCFA" : currency);
  }
  function setRows(id, rows, columns, empty) {
    const tbody = document.getElementById(id);
    if (!tbody) return;
    tbody.replaceChildren();
    if (!rows.length) {
      const tr = el("tr"); const td = el("td", "vc-empty", empty); td.colSpan = columns; tr.appendChild(td); tbody.appendChild(tr); return;
    }
    rows.forEach(row => {
      const tr = el("tr");
      row.forEach(value => tr.appendChild(el("td", "", value ?? "—")));
      tbody.appendChild(tr);
    });
  }

  let payStoreId = null;
  function commMsg(t, bad) { const m = document.getElementById("vcCommMsg"); if (m) { m.textContent = t; m.style.color = bad ? "#c0392b" : "inherit"; } }
  async function loadCommission() {
    try {
      const { data, error } = await state.client.rpc("admin_commission_overview");
      if (error) throw error;
      const st = data.settings || {};
      document.getElementById("vcCommEnabled").checked = !!st.enabled;
      document.getElementById("vcCommRate").value = st.rate_percent ?? 0;
      document.getElementById("vcCommBase").value = st.base || "items";
      const body = document.getElementById("vcCommRows"); body.replaceChildren();
      const rows = data.stores || [];
      if (!rows.length) setRows("vcCommRows", [], 5, "Aucune commission enregistrée.");
      rows.forEach(r => {
        const tr = el("tr");
        [r.name, fmtMoney(r.accrued), fmtMoney(r.paid), fmtMoney(r.balance)].forEach(v => tr.appendChild(el("td", "", v)));
        const td = el("td"); const b = el("button", "vc-refresh", "Enregistrer un versement"); b.type = "button";
        b.addEventListener("click", () => { payStoreId = r.store_id; document.getElementById("vcPayStore").textContent = r.name; document.getElementById("vcPayForm").style.display = "flex"; });
        td.appendChild(b); tr.appendChild(td); body.appendChild(tr);
      });
    } catch (e) { commMsg(/admin_commission_overview|function/i.test(e.message || "") ? "Migration 005 (commissions) pas encore installée." : (e.message || "Erreur"), true); }
  }
  function wireCommission() {
    document.getElementById("vcCommForm").addEventListener("submit", async ev => {
      ev.preventDefault();
      const { error } = await state.client.rpc("admin_set_commission_settings", { p_enabled: document.getElementById("vcCommEnabled").checked, p_rate_percent: Number(document.getElementById("vcCommRate").value), p_base: document.getElementById("vcCommBase").value });
      commMsg(error ? error.message : "Réglage enregistré.", !!error);
    });
    document.getElementById("vcPayForm").addEventListener("submit", async ev => {
      ev.preventDefault();
      const { error } = await state.client.rpc("admin_record_commission_payment", { p_store_id: payStoreId, p_amount: Number(document.getElementById("vcPayAmount").value), p_method: document.getElementById("vcPayMethod").value, p_reference: document.getElementById("vcPayRef").value || null, p_note: null });
      commMsg(error ? error.message : "Versement enregistré.", !!error);
      if (!error) { document.getElementById("vcPayForm").style.display = "none"; document.getElementById("vcPayAmount").value = ""; document.getElementById("vcPayRef").value = ""; loadCommission(); }
    });
  }

  function finMsg(t, bad) { const m = document.getElementById("vcFinMsg"); if (m) { m.textContent = t; m.style.color = bad ? "#c0392b" : "inherit"; } }
  function isoDay(d) { return d.toISOString().slice(0, 10); }
  async function loadFinance() {
    const fromEl = document.getElementById("vcFinFrom"), toEl = document.getElementById("vcFinTo");
    if (!fromEl.value) { const d = new Date(); toEl.value = isoDay(d); d.setDate(d.getDate() - 29); fromEl.value = isoDay(d); }
    try {
      const { data, error } = await state.client.rpc("admin_finance_overview", { p_from: fromEl.value, p_to: toEl.value });
      if (error) throw error;
      const k = [
        ["Ventes marketplace livrées", fmtMoney(data.marketplace_sales), data.delivered_orders + " commande(s)"],
        ["Commissions dues (période)", fmtMoney(data.commissions_accrued), "calculées à la livraison"],
        ["Commissions reçues (période)", fmtMoney(data.commissions_received), "versements enregistrés"],
        ["Reste à recevoir (total)", fmtMoney(data.commissions_outstanding), "tous vendeurs, toutes périodes"],
        ["Dépenses (période)", fmtMoney(data.expenses), "saisies par vous"],
        ["Bénéfice estimé", fmtMoney(data.estimated_profit), "reçu − dépenses"],
        ["À réinvestir", fmtMoney(data.reinvest_amount), data.reinvest_percent + " % du bénéfice"]
      ];
      const root = document.getElementById("vcFinKpis"); root.replaceChildren();
      k.forEach(([l, v, h]) => { const c = el("article", "vc-kpi"); c.append(el("span", "vc-kpi-label", l), el("strong", "vc-kpi-value", v), el("small", "vc-kpi-hint", h)); root.appendChild(c); });
      document.getElementById("vcReinvPct").value = data.reinvest_percent;
      const body = document.getElementById("vcExpRows"); body.replaceChildren();
      if (!(data.recent_expenses || []).length) setRows("vcExpRows", [], 4, "Aucune dépense sur la période.");
      (data.recent_expenses || []).forEach(x => {
        const tr = el("tr"); [fmtDate(x.spent_at), x.label, fmtMoney(x.amount)].forEach(v => tr.appendChild(el("td", "", v)));
        const td = el("td"); const b = el("button", "vc-refresh", "Supprimer"); b.type = "button";
        b.addEventListener("click", async () => { if (!global.confirm("Supprimer cette dépense ?")) return; const r = await state.client.rpc("admin_delete_expense", { p_id: x.id }); if (r.error) finMsg(r.error.message, true); else loadFinance(); });
        td.appendChild(b); tr.appendChild(td); body.appendChild(tr);
      });
      finMsg("");
    } catch (e) { finMsg(/admin_finance_overview|function/i.test(e.message || "") ? "Migration 007 (finances) pas encore installée." : (e.message || "Erreur"), true); }
  }
  function wireFinance() {
    document.getElementById("vcFinPeriod").addEventListener("submit", ev => { ev.preventDefault(); loadFinance(); });
    document.getElementById("vcReinvForm").addEventListener("submit", async ev => {
      ev.preventDefault();
      const { error } = await state.client.rpc("admin_set_reinvest_percent", { p_percent: Number(document.getElementById("vcReinvPct").value) });
      if (error) finMsg(error.message, true); else loadFinance();
    });
    document.getElementById("vcExpForm").addEventListener("submit", async ev => {
      ev.preventDefault();
      const { error } = await state.client.rpc("admin_add_expense", { p_label: document.getElementById("vcExpLabel").value, p_category: document.getElementById("vcExpCat").value, p_amount: Number(document.getElementById("vcExpAmount").value), p_spent_at: document.getElementById("vcExpDate").value || null, p_note: null });
      if (error) { finMsg(error.message, true); return; }
      document.getElementById("vcExpLabel").value = ""; document.getElementById("vcExpAmount").value = ""; loadFinance();
    });
    document.getElementById("vcExport").addEventListener("click", async () => {
      const { data, error } = await state.client.rpc("admin_export_backup");
      if (error) { finMsg(error.message, true); return; }
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "vendora-sauvegarde-" + isoDay(new Date()) + ".json";
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      finMsg("Sauvegarde téléchargée. Gardez-la hors de l'application (clé USB, e-mail à vous-même).");
    });
  }

  /* ---------- Abonnements et essais ---------- */
  const SUB_LABEL = { trialing: "Essai", active: "Actif", expired: "Expiré", cancelled: "Suspendu", past_due: "En retard" };
  const METHOD_LABEL = { orange_money: "Orange Money", mtn_momo: "MTN MoMo", wave: "Wave", moov_money: "Moov Money" };
  const REQ_LABEL = { pending: "À vérifier", approved: "Approuvée", rejected: "Refusée" };
  let subPlans = [], subStoreId = null;
  function subMsg(t, bad) { const m = document.getElementById("vcSubMsg"); if (m) { m.textContent = t || ""; m.style.color = bad ? "#c0392b" : "inherit"; } }
  function btn(label, handler, extra) { const b = el("button", "vc-refresh" + (extra ? " " + extra : ""), label); b.type = "button"; b.addEventListener("click", handler); return b; }
  async function subCall(name, args, okText) {
    const { error } = await state.client.rpc(name, args);
    if (error) { subMsg(error.message || "Erreur", true); return false; }
    subMsg(okText || "Enregistré."); await loadSubscriptions(); return true;
  }
  async function loadPayInfo() {
    const { data } = await state.client.rpc("get_payment_info");
    if (!data) return;
    [["vcPayWave", "wave"], ["vcPayOrange", "orange_money"], ["vcPayMtn", "mtn_momo"], ["vcPayMoov", "moov_money"], ["vcPayNote", "note"]].forEach(([id, k]) => { const i = document.getElementById(id); if (i && document.activeElement !== i) i.value = data[k] || ""; });
  }
  async function loadSubscriptions() {
    loadPayInfo();
    try {
      const { data, error } = await state.client.rpc("admin_subscription_overview");
      if (error) throw error;
      const k = data.kpis || {};
      const cards = [
        ["Boutiques", k.stores ?? 0, "Total"], ["Essais en cours", k.trials_active ?? 0, "15 jours offerts"],
        ["Essais qui finissent", k.trials_ending_3d ?? 0, "dans 3 jours ou moins"], ["Abonnés payants", k.paid_active ?? 0, "formules actives"],
        ["Expirés", k.expired ?? 0, "à relancer"], ["Paiements à vérifier", k.pending_requests ?? 0, "demandes en attente"]
      ];
      const root = document.getElementById("vcSubKpis"); root.replaceChildren();
      cards.forEach(([l, v, h]) => { const c = el("article", "vc-kpi"); c.append(el("span", "vc-kpi-label", l), el("strong", "vc-kpi-value", v), el("small", "vc-kpi-hint", h)); root.appendChild(c); });
      subPlans = data.plans || [];
      // demandes
      const rb = document.getElementById("vcSubReqs"); rb.replaceChildren();
      if (!(data.requests || []).length) setRows("vcSubReqs", [], 9, "Aucun paiement déclaré pour le moment.");
      (data.requests || []).forEach(r => {
        const tr = el("tr");
        [r.store_name, r.plan_name, fmtMoney(r.amount_xof), METHOD_LABEL[r.method] || r.method, r.phone, r.reference, fmtDate(r.created_at), REQ_LABEL[r.status] || r.status].forEach(v => tr.appendChild(el("td", "", v)));
        const td = el("td");
        if (r.status === "pending") {
          td.appendChild(btn("Approuver", () => { if (global.confirm("Confirmez-vous avoir REÇU " + fmtMoney(r.amount_xof) + " (" + (METHOD_LABEL[r.method] || r.method) + ", réf. " + r.reference + ") ?")) subCall("admin_review_subscription_request", { p_request: r.id, p_approve: true, p_note: null }, "Abonnement activé."); }));
          td.appendChild(btn("Refuser", () => { const n = global.prompt("Motif du refus (visible dans votre historique) :", "Paiement introuvable"); if (n !== null) subCall("admin_review_subscription_request", { p_request: r.id, p_approve: false, p_note: n }, "Demande refusée."); }, "vc-danger"));
        }
        tr.appendChild(td); rb.appendChild(tr);
      });
      // boutiques
      const sb = document.getElementById("vcSubStores"); sb.replaceChildren();
      if (!(data.stores || []).length) setRows("vcSubStores", [], 8, "Aucune boutique.");
      (data.stores || []).forEach(s => {
        const tr = el("tr");
        [s.name, s.owner_email || "—", s.plan_name || "—", SUB_LABEL[s.eff] || "Aucune", s.ends_at ? fmtDate(s.ends_at) : "—", s.days_left ?? "—", s.product_count ?? 0].forEach(v => tr.appendChild(el("td", "", v)));
        const td = el("td");
        td.appendChild(btn("Activer / prolonger", () => {
          subStoreId = s.id; document.getElementById("vcSubStoreName").textContent = s.name;
          const sel = document.getElementById("vcSubPlan"); sel.replaceChildren();
          subPlans.forEach(p => { const o = el("option", "", p.name + (Number(p.price_xof) ? " — " + fmtMoney(p.price_xof) : "")); o.value = p.code; sel.appendChild(o); });
          document.getElementById("vcSubForm").style.display = "flex"; document.getElementById("vcSubForm").scrollIntoView({ behavior: "smooth", block: "center" });
        }));
        tr.appendChild(td); sb.appendChild(tr);
      });
      // formules
      const pb = document.getElementById("vcSubPlans"); pb.replaceChildren();
      subPlans.forEach(p => {
        const tr = el("tr"); tr.appendChild(el("td", "", p.code)); 
        const name = el("input"); name.value = p.name; name.maxLength = 80; name.style.width = "130px";
        const price = el("input"); price.type = "number"; price.min = "0"; price.step = "1"; price.value = Number(p.price_xof); price.style.width = "100px";
        const dur = el("input"); dur.type = "number"; dur.min = "1"; dur.value = p.duration_days || 30; dur.style.width = "70px";
        const max = el("input"); max.type = "number"; max.min = "0"; max.value = p.limits && p.limits.max_products != null ? p.limits.max_products : ""; max.style.width = "90px";
        const act = el("input"); act.type = "checkbox"; act.checked = !!p.is_active;
        [name, price, dur, max, act].forEach(i => { const td = el("td"); td.appendChild(i); tr.appendChild(td); });
        const td = el("td"); td.appendChild(btn("Enregistrer", () => subCall("admin_upsert_plan", { p_code: p.code, p_name: name.value, p_price: Number(price.value), p_duration: Number(dur.value), p_max_products: max.value === "" ? null : Number(max.value), p_active: act.checked }, "Formule enregistrée.")));
        tr.appendChild(td); pb.appendChild(tr);
      });
      document.getElementById("vcEnforce").checked = !!data.enforce_limits;
      subMsg("");
    } catch (e) { subMsg(/admin_subscription_overview|function/i.test(e.message || "") ? "Migration 008 (abonnements) pas encore installée." : (e.message || "Erreur"), true); }
  }
  function wireSubscriptions() {
    document.getElementById("vcSubForm").addEventListener("submit", async ev => {
      ev.preventDefault();
      const d = document.getElementById("vcSubDays").value;
      const ok = await subCall("admin_set_subscription", { p_store: subStoreId, p_plan_code: document.getElementById("vcSubPlan").value, p_days: d === "" ? null : Number(d), p_note: document.getElementById("vcSubNote").value || null }, "Formule activée.");
      if (ok) { document.getElementById("vcSubForm").style.display = "none"; document.getElementById("vcSubDays").value = ""; document.getElementById("vcSubNote").value = ""; }
    });
    document.getElementById("vcSubSuspend").addEventListener("click", async () => {
      if (!global.confirm("Suspendre la formule de cette boutique ? Ses produits et ses données sont conservés.")) return;
      const ok = await subCall("admin_suspend_subscription", { p_store: subStoreId, p_note: document.getElementById("vcSubNote").value || null }, "Formule suspendue.");
      if (ok) document.getElementById("vcSubForm").style.display = "none";
    });
    document.getElementById("vcPayForm").addEventListener("submit", ev => {
      ev.preventDefault();
      const v = id => document.getElementById(id).value;
      subCall("admin_set_payment_info", { p_wave: v("vcPayWave"), p_orange: v("vcPayOrange"), p_mtn: v("vcPayMtn"), p_moov: v("vcPayMoov"), p_note: v("vcPayNote") }, "Numéros enregistrés.");
    });
    document.getElementById("vcEnforceForm").addEventListener("submit", ev => {
      ev.preventDefault();
      const on = document.getElementById("vcEnforce").checked;
      if (on && !global.confirm("Activer les limites ? Les vendeurs dont l'essai est terminé ne pourront plus publier de nouveaux produits.")) { document.getElementById("vcEnforce").checked = false; return; }
      subCall("admin_set_plan_enforcement", { p_enabled: on }, on ? "Limites activées." : "Limites désactivées.");
    });
  }

  async function loadDashboard() {
    if (!state.admin || state.loading) return;
    loadSubscriptions();
    loadCommission();
    loadFinance();
    state.loading = true;
    const notice = document.getElementById("vcNotice");
    if (notice) notice.textContent = "Actualisation des données…";
    try {
      const [overview, stores, orders] = await Promise.all([
        api("overview"), api("stores", { limit: 8, offset: 0 }), api("orders", { limit: 8, offset: 0 })
      ]);
      const c = overview.counts || {};
      const kpis = [
        ["Comptes utilisateurs", c.profiles ?? 0, "Profils enregistrés"],
        ["Boutiques", c.stores ?? 0, "Espaces commerçants"],
        ["Commandes", c.orders ?? 0, "Toutes commandes"],
        ["Commandes en attente de paiement", c.pendingOrderPayments ?? 0, "À confirmer côté vendeur"]
      ];
      const kpiRoot = document.getElementById("vcKpis");
      kpiRoot.replaceChildren();
      kpis.forEach(([label, value, hint]) => {
        const card = el("article", "vc-kpi"); card.append(el("span", "vc-kpi-label", label), el("strong", "vc-kpi-value", value), el("small", "vc-kpi-hint", hint)); kpiRoot.appendChild(card);
      });
      const revenueNote = overview.accountingNote || "Les revenus de la plateforme ne sont pas encore configurés.";
      notice.textContent = revenueNote;
      document.getElementById("vcStoreCount").textContent = stores.count ?? 0;
      document.getElementById("vcOrderCount").textContent = orders.count ?? 0;
      setRows("vcStores", (stores.data || []).map(x => [x.name, x.city || "—", x.status || "—", fmtDate(x.created_at)]), 4, "Aucune boutique enregistrée.");
      setRows("vcOrders", (orders.data || []).map(x => [x.order_number || x.id?.slice(0, 8) || "—", x.customer_name || "Client", fmtMoney(x.total_amount, x.currency), x.payment_status || "—"]), 4, "Aucune commande enregistrée.");
    } catch (error) {
      if (notice) notice.textContent = error.message || "Impossible de charger les données.";
      console.error("VENDORA CONTROL:", error);
    } finally { state.loading = false; }
  }

  async function initialize(options) {
    state.client = options?.client || null;
    state.supabaseUrl = options?.supabaseUrl || "";
    state.publishableKey = options?.publishableKey || "";
    if (!state.client || !state.supabaseUrl || !state.publishableKey) { remove(); return { isAdmin: false, reason: "configuration" }; }
    try {
      const result = await api("access");
      state.admin = result.isAdmin === true;
      if (!state.admin) { remove(); return { isAdmin: false }; }
      ensureStyles(); ensurePage(); addNavigation();
      return { isAdmin: true };
    } catch (error) { remove(); console.warn("VENDORA CONTROL masqué :", error.message); return { isAdmin: false, reason: "verification-failed" }; }
  }

  global.VendoraControl = Object.freeze({ initialize, remove, open, isAdmin: () => state.admin });
})(window);
