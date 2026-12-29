/* VENDORA AI — espace vendeur : essai gratuit, « Mon abonnement », déclaration d'un paiement Mobile Money.
   Aucune clé secrète. Le prix vient du serveur ; l'activation est faite par l'administrateur (VENDORA CONTROL). */
(function (global) {
  "use strict";
  const METHODS = { orange_money: "Orange Money", mtn_momo: "MTN MoMo", wave: "Wave", moov_money: "Moov Money" };
  const st = { client: null, getStore: null, busy: false };
  const fmt = n => Number(n || 0).toLocaleString("fr-FR") + " FCFA";
  const fdate = d => d ? new Date(d).toLocaleDateString("fr-FR") : "";
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function ensure() {
    let banner = document.getElementById("aboBanner");
    if (!banner) {
      banner = el("div", "panel"); banner.id = "aboBanner"; banner.style.display = "none";
      const h = document.querySelector("#page-dashboard .page-heading");
      if (h) h.after(banner);
    }
    let panel = document.getElementById("aboPanel");
    if (!panel) {
      panel = el("div", "panel"); panel.id = "aboPanel";
      const anchor = document.getElementById("cloudCommissionPanel");
      if (!anchor) return null;
      anchor.before(panel); /* les formules d'abord, la commission ensuite */
    }
    return { banner, panel };
  }

  async function refresh() {
    const store = st.getStore && st.getStore();
    if (!st.client || !store || !store.id) return;
    const nodes = ensure(); if (!nodes) return;
    try {
      const [subR, plansR, infoR, linksR] = await Promise.all([
        st.client.rpc("get_my_subscription", { p_store: store.id }),
        st.client.from("subscription_plans").select("id,code,name,description,price_xof,duration_days,limits").eq("is_active", true).neq("code", "essai").order("display_order"),
        st.client.rpc("get_payment_info"),
        st.client.rpc("get_my_payment_links", { p_store: store.id })
      ]);
      if (subR.error) throw subR.error;
      render(nodes, store, subR.data || {}, plansR.data || [], infoR.data || {}, (linksR.error || !Array.isArray(linksR.data)) ? null : linksR.data);
      global.renderBusinessStats?.(subR.data || {});
      await warnExpiry(nodes, store, subR.data || {});
    } catch (e) { nodes.panel.replaceChildren(el("h2", null, "Mon abonnement"), el("p", "helper-text", "Information momentanément indisponible. L'abonnement sera disponible après l'installation de la mise à jour.")); nodes.banner.style.display = "none"; }
  }

  /* Prévient le vendeur avant et après la fin : ses produits sont masqués 7 jours après l'échéance. */
  async function warnExpiry(nodes, store, sub) {
    if (!sub.enforce_limits) return;
    let listed = true;
    try { const r = await st.client.rpc("store_is_listed", { p_store: store.id }); if (r.error) return; listed = r.data !== false; } catch (e) { return; }
    const ok = sub.status === "trialing" || sub.status === "active";
    let text = "";
    if (!listed) text = "⚠️ Vos produits sont masqués aux acheteurs. Rien n'est supprimé : ils réapparaissent dès que votre formule est activée.";
    else if (sub.has_subscription && !ok) {
      const limit = new Date(new Date(sub.ends_at).getTime() + 7 * 864e5);
      text = "⚠️ Renouvelez avant le " + fdate(limit) + " : après cette date, vos produits seront masqués aux acheteurs.";
    } else if (ok && sub.days_left <= 7) text = "Pensez à renouveler. 7 jours après la fin, vos produits seront masqués aux acheteurs.";
    if (!text) return;
    const p = el("p", null, text); p.style.margin = "8px 0 0"; p.style.fontWeight = "600";
    nodes.banner.style.display = "";
    if (!listed) nodes.banner.style.borderLeft = "4px solid #c0392b";
    nodes.banner.append(p);
  }

  function render(nodes, store, sub, plans, info, links) {
    const { banner, panel } = nodes;
    const ok = sub.status === "trialing" || sub.status === "active";
    banner.replaceChildren(); banner.style.borderLeft = "";
    if (!sub.has_subscription) banner.style.display = "none";
    else {
      banner.style.display = "";
      const label = sub.status === "trialing" ? `Essai gratuit : ${sub.days_left} jour(s) restant(s) (jusqu'au ${fdate(sub.ends_at)}).`
        : sub.status === "active" ? `Formule ${sub.plan_name} active jusqu'au ${fdate(sub.ends_at)} (${sub.days_left} jour(s)).`
        : "Votre essai ou votre formule est terminé(e). Vos produits et vos données sont conservés.";
      const p = el("p", null, label); p.style.margin = "0"; p.style.fontWeight = "600";
      banner.className = "panel abo-banner " + (ok ? (sub.days_left <= 3 ? "soon" : "ok") : "ended");
      const see = el("button", "abo-see", "Voir les formules"); see.type = "button"; see.addEventListener("click", () => global.navigate?.("subscription"));
      banner.append(p, see);
    }
    panel.replaceChildren(el("h2", null, "Mon abonnement"));
    if (sub.has_subscription && ok && sub.days_left != null) {
      const hero = el("div", "abo-hero" + (sub.days_left <= 3 ? " soon" : ""));
      hero.append(el("b", null, String(sub.days_left)), el("span", null, (sub.days_left > 1 ? "jours restants" : "jour restant") + " · jusqu'au " + fdate(sub.ends_at)));
      panel.append(hero);
    }
    if (sub.has_subscription) {
      const use = sub.max_products == null ? `${sub.product_count} produit(s)` : `${sub.product_count} / ${sub.max_products} produits`;
      panel.append(el("p", "helper-text", `${sub.is_trial ? "Essai gratuit" : "Formule " + sub.plan_name} · ${use}` + (sub.pending_requests ? ` · ${sub.pending_requests} paiement(s) en cours de vérification` : "")));
      if (sub.max_products) {
        const bar = el("div", "abo-use"), fill = el("i"); fill.style.width = Math.min(100, Math.round(sub.product_count / sub.max_products * 100)) + "%";
        bar.append(fill); panel.append(bar);
      }
    } else panel.append(el("p", "helper-text", "Aucune formule en cours."));

    if (!plans.length) { panel.append(el("p", "helper-text", "Les formules payantes seront bientôt disponibles. Votre essai gratuit continue normalement.")); return; }
    const openReq = (links || []).find(x => ["requested", "link_sent", "paid_declared"].includes(x.status));
    if (openReq) panel.append(linkBlock(openReq));
    const list = el("div", "abo-plans");
    plans.forEach(p => {
      const row = el("div", "abo-plan" + (!sub.is_trial && sub.plan_name === p.name ? " current" : ""));
      const lim = p.limits && p.limits.max_products != null ? `${p.limits.max_products} produits max` : "Produits illimités";
      const left = el("div", "abo-info"), price = el("div", "abo-price");
      price.append(el("b", null, fmt(p.price_xof)), el("span", null, ` / ${p.duration_days || 30} jours`));
      left.append(el("strong", null, p.name), price, el("div", "abo-limit", lim));
      const b = el("button", "btn btn-primary", "Choisir"); b.type = "button"; b.addEventListener("click", () => form(panel, store, p, info));
      const acts = el("div", "abo-acts");
      if (payBase()) { const o = el("button", "btn btn-primary", "Payer en ligne"); o.type = "button"; o.addEventListener("click", () => payOnline(panel, store, p, o)); acts.append(o); b.className = "btn"; b.textContent = "Payer par Mobile Money (manuel)"; }
      if (links && !payBase()) {
        const lb = el("button", "btn btn-primary", "Demander mon lien de paiement"); lb.type = "button"; lb.disabled = !!openReq;
        lb.addEventListener("click", () => askLink(store, p, lb)); acts.append(lb);
        b.className = "btn"; b.textContent = "J'ai déjà payé (déclarer)";
      }
      acts.append(b); row.append(left, acts); list.append(row);
    });
    panel.append(list);
    if (links && !payBase()) panel.append(help("Comment activer une formule ?", [
      "Touchez « Demander mon lien de paiement » sur la formule choisie.",
      "Votre lien Wave s'affiche sur cette page.",
      "Payez, puis touchez « J'ai payé ».",
      "VENDORA vérifie votre paiement."
    ]));
    if (sub.enforce_limits) panel.append(help("Que se passe-t-il à la fin ?", [
      "Vos produits et vos données sont conservés.",
      "7 jours après la fin, vos produits sont masqués aux acheteurs.",
      "Ils réapparaissent dès que votre formule est activée."
    ]));
  }

  function help(title, lines) {
    const box = el("details", "abo-help"), list = el("ol");
    lines.forEach(line => list.append(el("li", null, line)));
    box.append(el("summary", null, title), list);
    return box;
  }

  // Paiement par lien : le vendeur demande, VENDORA envoie un lien Wave, le vendeur paie puis touche « J'ai payé ».
  async function askLink(store, plan, btn) {
    if (st.busy) return; st.busy = true; btn.disabled = true;
    const { error } = await st.client.rpc("request_payment_link", { p_store: store.id, p_plan: plan.id });
    st.busy = false;
    if (error) { btn.disabled = false; if (typeof global.showToast === "function") global.showToast(error.message || "Erreur"); return; }
    if (typeof global.showToast === "function") global.showToast("Votre demande est enregistrée.");
    refresh();
  }
  function isWave(u) { try { const x = new URL(u); return x.protocol === "https:" && (x.hostname === "wave.com" || x.hostname.endsWith(".wave.com")); } catch (e) { return false; } }
  function linkBlock(r) {
    const box = el("div"); box.id = "aboLinkBox"; box.style.cssText = "margin:10px 0;padding:12px;border:2px solid #27ae60;border-radius:12px;display:grid;gap:8px";
    box.append(el("strong", null, `Ma demande : ${r.plan_name} · ${fmt(r.amount_xof)} · Réf. ${r.reference}`));
    const msg = el("p", "helper-text");
    const cancel = el("button", "btn", "Annuler la demande"); cancel.type = "button";
    cancel.addEventListener("click", async () => { if (st.busy || !global.confirm("Annuler cette demande ?")) return; st.busy = true; const { error } = await st.client.rpc("cancel_payment_link", { p_id: r.id }); st.busy = false; if (error) { msg.textContent = error.message; return; } refresh(); });
    if (r.status === "requested") {
      msg.textContent = "Votre demande est enregistrée. Vous recevrez votre lien de paiement dans quelques heures. Cette page l'affichera ici.";
      box.append(msg, cancel);
    } else if (r.status === "link_sent" && !isWave(r.payment_url)) {
      msg.textContent = "Le lien de paiement est en cours de vérification par VENDORA. Revenez dans quelques instants.";
      box.append(msg, cancel);
    } else if (r.status === "link_sent") {
      msg.textContent = `1) Touchez « Payer avec Wave » et payez exactement ${fmt(r.amount_xof)}. Indiquez la référence ${r.reference} si Wave le permet. 2) Revenez ici et touchez « J'ai payé ».`;
      const a = el("a", "btn btn-primary", "Payer avec Wave"); a.href = r.payment_url; a.target = "_blank"; a.rel = "noopener noreferrer"; a.style.textAlign = "center";
      const paid = el("button", "btn btn-primary", "J'ai payé"); paid.type = "button";
      paid.addEventListener("click", async () => { if (st.busy) return; st.busy = true; paid.disabled = true; const { error } = await st.client.rpc("declare_link_paid", { p_id: r.id, p_note: null }); st.busy = false; if (!error) global.document.dispatchEvent(new CustomEvent("vendora:payment-pending")); if (error) { paid.disabled = false; msg.textContent = error.message; return; } if (typeof global.showToast === "function") global.showToast("Merci ! VENDORA vérifie votre paiement."); refresh(); });
      box.append(msg, a, paid, cancel);
    } else {
      msg.textContent = "Paiement annoncé. VENDORA vérifie la réception de l'argent puis active votre formule (en général en quelques heures).";
      box.append(msg);
    }
    return box;
  }

  // Paiement en ligne : actif seulement si l'adresse de la page de paiement est configurée (window.VENDORA_PAY_URL).
  const payBase = () => String(global.VENDORA_PAY_URL || "");
  async function payOnline(panel, store, plan, btn) {
    if (st.busy) return; st.busy = true; btn.disabled = true;
    const note = panel.querySelector("#aboPayMsg") || (() => { const n = el("p", "helper-text"); n.id = "aboPayMsg"; panel.append(n); return n; })();
    try {
      const { data, error } = await st.client.rpc("create_subscription_payment", { p_store: store.id, p_plan: plan.id });
      if (error) throw error;
      note.textContent = "Paiement ouvert dans un nouvel onglet. Cette page se met à jour toute seule dès que le paiement est confirmé."; note.style.color = "";
      global.open(payBase() + encodeURIComponent(data.reference), "_blank", "noopener");
      for (let i = 0; i < 60; i++) {
        await new Promise(r => setTimeout(r, 4000));
        const r = await st.client.rpc("get_my_payment", { p_reference: data.reference });
        const s = r.data && r.data.status;
        if (s === "paid") { if (typeof global.showToast === "function") global.showToast("Paiement confirmé : votre formule est activée."); return refresh(); }
        if (s === "failed" || s === "expired" || s === "cancelled") { note.textContent = s === "failed" ? "Le paiement a été refusé. Vous pouvez réessayer." : "Ce paiement a expiré. Vous pouvez réessayer."; note.style.color = "#c0392b"; return; }
      }
      note.textContent = "Paiement non encore confirmé. S'il est fait, actualisez la page dans quelques minutes.";
    } catch (e) { note.textContent = (e && e.message) || "Erreur"; note.style.color = "#c0392b"; }
    finally { st.busy = false; btn.disabled = false; }
  }

  function form(panel, store, plan, info) {
    panel.querySelector("#aboForm")?.remove();
    const f = el("form"); f.id = "aboForm"; f.style.cssText = "display:grid;gap:8px;margin-top:10px";
    f.append(el("strong", null, `Payer la formule ${plan.name} : ${fmt(plan.price_xof)}`));
    const nums = Object.entries(METHODS).filter(([k]) => info[k]).map(([k, v]) => `${v} : ${info[k]}`);
    f.append(el("p", "helper-text", nums.length ? "Envoyez le montant à : " + nums.join(" · ") + (info.note ? " — " + info.note : "") : "Contactez VENDORA pour connaître le numéro de paiement, puis déclarez votre paiement ci-dessous."));
    const sel = el("select"); sel.required = true;
    Object.entries(METHODS).forEach(([k, v]) => { const o = el("option", null, v); o.value = k; sel.append(o); });
    const phone = el("input"); phone.placeholder = "Numéro avec lequel vous avez payé"; phone.required = true; phone.maxLength = 30; phone.inputMode = "tel";
    const ref = el("input"); ref.placeholder = "Référence de la transaction (reçue par SMS)"; ref.required = true; ref.maxLength = 120;
    const go = el("button", "btn btn-primary", "J'ai payé : envoyer pour vérification"); go.type = "submit";
    const msg = el("p", "helper-text");
    f.append(sel, phone, ref, go, msg);
    f.addEventListener("submit", async ev => {
      ev.preventDefault(); if (st.busy) return; st.busy = true; go.disabled = true;
      const { error } = await st.client.rpc("submit_subscription_request", { p_store: store.id, p_plan: plan.id, p_method: sel.value, p_phone: phone.value, p_reference: ref.value });
      st.busy = false; go.disabled = false;
      if (error) { msg.textContent = error.message || "Erreur"; msg.style.color = "#c0392b"; return; }
      if (typeof global.showToast === "function") global.showToast("Demande envoyée. VENDORA vérifie votre paiement puis active votre formule.");
      global.document.dispatchEvent(new CustomEvent("vendora:payment-pending"));
      refresh();
    });
    panel.append(f);
  }

  global.VendoraAbo = {
    init(o) { st.client = o.client; st.getStore = o.getStore; },
    refresh() { return refresh(); },
    remove() { document.getElementById("aboBanner")?.remove(); document.getElementById("aboPanel")?.remove(); }
  };
})(window);
