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
      anchor.after(panel);
    }
    return { banner, panel };
  }

  async function refresh() {
    const store = st.getStore && st.getStore();
    if (!st.client || !store || !store.id) return;
    const nodes = ensure(); if (!nodes) return;
    try {
      const [subR, plansR, infoR] = await Promise.all([
        st.client.rpc("get_my_subscription", { p_store: store.id }),
        st.client.from("subscription_plans").select("id,code,name,description,price_xof,duration_days,limits").eq("is_active", true).neq("code", "essai").order("display_order"),
        st.client.rpc("get_payment_info")
      ]);
      if (subR.error) throw subR.error;
      render(nodes, store, subR.data || {}, plansR.data || [], infoR.data || {});
    } catch (e) { nodes.panel.replaceChildren(el("h2", null, "Mon abonnement"), el("p", "helper-text", "Information momentanément indisponible. L'abonnement sera disponible après l'installation de la mise à jour.")); nodes.banner.style.display = "none"; }
  }

  function render(nodes, store, sub, plans, info) {
    const { banner, panel } = nodes;
    const ok = sub.status === "trialing" || sub.status === "active";
    banner.replaceChildren();
    if (!sub.has_subscription) banner.style.display = "none";
    else {
      banner.style.display = "";
      const label = sub.status === "trialing" ? `Essai gratuit : ${sub.days_left} jour(s) restant(s) (jusqu'au ${fdate(sub.ends_at)}).`
        : sub.status === "active" ? `Formule ${sub.plan_name} active jusqu'au ${fdate(sub.ends_at)} (${sub.days_left} jour(s)).`
        : "Votre essai ou votre formule est terminé(e). Vos produits et vos données sont conservés.";
      const p = el("p", null, label); p.style.margin = "0"; p.style.fontWeight = "600";
      banner.style.borderLeft = "4px solid " + (ok ? (sub.days_left <= 3 ? "#e67e22" : "#27ae60") : "#c0392b");
      banner.append(p);
    }
    panel.replaceChildren(el("h2", null, "Mon abonnement"));
    if (sub.has_subscription) {
      const use = sub.max_products == null ? `${sub.product_count} produit(s)` : `${sub.product_count} / ${sub.max_products} produits`;
      panel.append(el("p", "helper-text", `${sub.is_trial ? "Essai gratuit" : "Formule " + sub.plan_name} · ${use}` + (sub.pending_requests ? ` · ${sub.pending_requests} paiement(s) en cours de vérification` : "")));
    } else panel.append(el("p", "helper-text", "Aucune formule en cours."));

    if (!plans.length) { panel.append(el("p", "helper-text", "Les formules payantes seront bientôt disponibles. Votre essai gratuit continue normalement.")); return; }
    const list = el("div"); list.style.cssText = "display:grid;gap:8px;margin:10px 0";
    plans.forEach(p => {
      const row = el("div"); row.style.cssText = "display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px;border:1px solid rgba(128,128,128,.3);border-radius:10px";
      const lim = p.limits && p.limits.max_products != null ? `${p.limits.max_products} produits max` : "Produits illimités";
      const left = el("div"); left.append(el("strong", null, p.name), el("div", "helper-text", `${fmt(p.price_xof)} / ${p.duration_days || 30} jours · ${lim}`));
      const b = el("button", "btn btn-primary", "Choisir"); b.type = "button"; b.addEventListener("click", () => form(panel, store, p, info));
      row.append(left, b); list.append(row);
    });
    panel.append(list);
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
