/* V-BOT NEON 2.0 — orchestration contextuelle pour l'interface VENDORA actuelle.
   Pas de modèle distant : décisions explicites, actions autorisées et vérification DOM. */
(() => {
  "use strict";
  if (window.VBotBrain) return;
  const Core = window.VBotIntelligenceCore;
  if (!Core || !window.VBot) return;

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const state = {
    role: "visitor", page: "", tour: null,
    timers: new Set(), lastPrompt: {}, saveConfirmed: false, saveMessage: "", showPageWrapped: false,
    promptDismissed: new Set(), pendingEvents: [], initialized: false
  };
  const SESSION_KEY = "vbot-brain-session-v2";
  function persistSession() {
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify({ lastPrompt: state.lastPrompt, dismissed: [...state.promptDismissed] })); }
    catch (_) { /* le moteur reste utilisable sans stockage de session */ }
  }
  try {
    const saved = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
    if (saved && typeof saved === "object") {
      state.lastPrompt = saved.lastPrompt && typeof saved.lastPrompt === "object" ? saved.lastPrompt : {};
      state.promptDismissed = new Set(Array.isArray(saved.dismissed) ? saved.dismissed : []);
    }
  } catch (_) { /* stockage indisponible ou invalide */ }
  const PAGE_LABELS = {
    dashboard: "Tableau de bord", assistant: "Assistant commercial", studio: "Studio publicitaire",
    products: "Produits", orders: "Commandes", customers: "Clients", store: "Boutique",
    subscription: "Abonnement", stats: "Statistiques", reputation: "Réputation",
    account: "Compte", marketplace: "Marketplace", settings: "Paramètres"
  };
  const SELLER_TOUR = [
    { page: "dashboard", selector: "#page-dashboard", title: "Tableau de bord", message: "Ici, tu retrouves la vue d'ensemble de ton activité. Les chiffres affichés dépendent des données réellement enregistrées." },
    { page: "store", selector: "#storeName", title: "Ta boutique", message: "Renseigne le nom, la description, le téléphone et la ville. Ces informations aident les acheteurs à identifier ta boutique.", focus: true },
    { page: "products", selector: "#productsContainer", title: "Tes produits", message: "C'est ici que tu ajoutes et modifies tes articles. Le bouton Ajouter un produit ouvre le formulaire correspondant." },
    { page: "orders", selector: "#cloudOrdersPanel", title: "Tes commandes", message: "Les commandes de la marketplace apparaissent dans ce panneau. Vérifie chaque demande avant de la confirmer." },
    { page: "customers", selector: "#cloudCrmPanel", title: "Tes clients", message: "Tu peux consulter les clients issus de la marketplace et retrouver les prospects. Respecte toujours leurs choix de contact." },
    { page: "stats", selector: "#statsRoot", title: "Statistiques BUSINESS", requiresBusiness: true, message: "Les indicateurs avancés sont calculés à partir des données de ton activité. V-BOT doit distinguer les faits mesurés des hypothèses et des conseils." },
    { page: "studio", selector: "#page-studio", title: "Studio publicitaire", message: "Prépare ici un texte promotionnel à partir des informations que tu saisis. Vérifie le contenu avant de le partager." },
    { page: "assistant", selector: "#page-assistant", title: "Assistant commercial", message: "Cet espace propose des conseils commerciaux locaux. Il ne faut pas confondre ses réponses prédéfinies avec une IA connectée." },
    { page: "marketplace", selector: "#page-marketplace", title: "Marketplace vendeur", message: "Tu peux voir les liens publics de ta marketplace et de ta boutique, puis ouvrir la vue acheteur." },
    { page: "subscription", selector: "#page-subscription", title: "Abonnement", message: "Consulte ici ta formule et les informations de commission. V-BOT ne modifie jamais ton abonnement ni un paiement." },
    { page: "reputation", selector: "#page-reputation", title: "Réputation", message: "Tu peux consulter les avis et les éléments de réputation visibles pour ta boutique." },
    { page: "account", selector: "#page-account", title: "Mon compte", message: "Tu retrouves ici l'adresse du compte et l'état de synchronisation affiché par VENDORA." },
    { page: "settings", selector: "#page-settings", title: "Paramètres", message: "Cette rubrique rassemble les réglages disponibles de ton espace." }
  ];
  const BUYER_TOUR = [
    { hash: "#m", selector: "#buyerApp .bz-header", title: "Accueil du marché", message: "Tu es dans la marketplace. Tu peux parcourir les produits et les boutiques disponibles." },
    { hash: "#m", selector: "#bzSearch", title: "Recherche", message: "Saisis un nom de produit ou de boutique. La recherche filtre le catalogue affiché.", focus: true },
    { hash: "#m", selector: "#bzMain", title: "Catalogue", message: "Ouvre une fiche produit pour consulter ses détails avant de décider de l'ajouter au panier." },
    { hash: "#m/panier", selector: "#bzMain", title: "Panier", message: "Retrouve ici les articles sélectionnés. Vérifie les quantités et le total avant de continuer." },
    { hash: "#m/commande", selector: "#bzMain", title: "Finaliser la commande", message: "Vérifie les coordonnées et les détails demandés avant de confirmer ta commande." },
    { hash: "#m/suivi", selector: "#bzMain", title: "Suivi de commande", message: "Cette page permet de retrouver une commande avec les informations demandées par VENDORA." }
  ];

  function later(fn, ms) {
    const id = setTimeout(() => { state.timers.delete(id); fn(); }, ms);
    state.timers.add(id); return id;
  }
  function role() {
    if (document.body.classList.contains("buyer-mode") || (location.hash || "").startsWith("#m")) return "buyer";
    /* Écran d'accueil ou de connexion : la page « Tableau de bord » existe déjà, mais personne n'est connecté. */
    if (document.body.classList.contains("auth-locked")) return "visitor";
    if ($(".page.active")) return "seller";
    return "visitor";
  }
  function currentPage() {
    const active = $(".page.active");
    return active ? active.id.replace(/^page-/, "") : "";
  }
  function fieldValues() {
    const values = {};
    for (const [id] of Core.REQUIRED_STORE_FIELDS) values[id] = $("#" + id)?.value || "";
    return values;
  }
  function missingStore() { return Core.missingStoreFields(fieldValues()); }
  function productCount() { return $$("#productsContainer .product-card").length; }
  function modalOpen() { return !!$(".modal.show, #bzSheet:not([hidden]), #bzFSheet:not([hidden]), #bzMenu:not([hidden])"); }
  function typing() { return !!$("input:focus:not([type=button]):not([type=submit]), textarea:focus, select:focus"); }
  /* La bannière de synchronisation ne concerne que l'espace vendeur. */
  function syncing() { return !!$("#cloudBanner:not([hidden])"); }
  /* Tant que la synchronisation n'est pas terminée, aucun conseil ni vérification côté vendeur. */
  function waitForSync() {
    if (role() !== "seller" || !syncing()) return false;
    const banner = $("#cloudBanner");
    const failed = banner.classList.contains("error");
    state.waitingSync = !failed;
    show(failed ? "La synchronisation VENDORA affiche un problème : " + banner.textContent + " Je préfère attendre son rétablissement avant d'analyser tes informations." : "La synchronisation de ton compte est encore en cours. Attends qu'elle soit terminée avant de me demander de vérifier ta boutique ou tes produits.", [], "thinking");
    return true;
  }
  function home(message = "Je suis là. Dis-moi ce que tu veux faire, ou choisis une action.") {
    if (!waitForSync()) show(message, homeActions(role()));
  }
  function context() {
    const r = role();
    return {
      role: r, page: currentPage(), blocked: r === "visitor" || (r === "seller" && syncing()),
      modalOpen: modalOpen(), typing: typing(), guideActive: !!window.VBotGuide?.isActive?.(),
      missingStore: missingStore().map(x => x.label), productCount: productCount(),
      productFiltered: !!(( $("#productSearch")?.value || "").trim() || $("#productCategoryFilter")?.value)
    };
  }
  function clearActions() {
    $("#vbot-brain-actions")?.replaceChildren();
  }
  function button(label, action, variant = "secondary") {
    const b = document.createElement("button");
    b.type = "button"; b.className = variant === "primary" ? "vbot-primary" : "vbot-secondary";
    b.textContent = label; b.addEventListener("click", action); return b;
  }
  function show(message, actions = [], mood = "happy") {
    clearActions();
    state.seq = (state.seq || 0) + 1;
    /* Quitte l'affichage de lecture du coach ou de l'ancien guide. */
    $("#vbot-guide-controls")?.remove();
    $("#vbot-root")?.classList.remove("vbot-reading", "vbot-guiding");
    window.VBot.say(message, mood, { open: true });
    state.message = $("#vbot-message")?.textContent || "";
    const host = $("#vbot-brain-actions");
    if (host) actions.forEach(a => host.append(button(a.label, a.run, a.primary ? "primary" : "secondary")));
    $("#vbot-brain-form")?.setAttribute("hidden", "");
    /* Une simple phrase, sans choix à faire, s'efface seule. */
    if (!actions.length && !state.tour) {
      const seq = state.seq;
      later(() => { if (seq === state.seq && window.VBot.isOpen() && !typing() && $("#vbot-message")?.textContent === state.message) window.VBot.minimize(); }, 6000 + String(message).length * 40);
    }
  }
  function navigateSeller(page) {
    if (!PAGE_LABELS[page] || !$("#page-" + page)) return false;
    if (typeof window.showPage === "function") window.showPage(page);
    else {
      const nav = $(`[data-page="${page}"]`); if (nav) nav.click();
      else return false;
    }
    return true;
  }
  function navigateBuyer(hash) {
    if (!/^#m(?:\/|$)/.test(hash)) return false;
    if (location.hash !== hash) location.hash = hash;
    else window.dispatchEvent(new Event("hashchange"));
    return true;
  }
  function waitFor(selector, callback, maxMs = 5000) {
    const started = Date.now();
    const check = () => {
      const found = $(selector);
      if (found) return callback(found);
      if (Date.now() - started >= maxMs) return callback(null);
      later(check, 200);
    };
    check();
  }
  function focusTarget(selector) {
    const el = typeof selector === "string" ? $(selector) : selector; if (!el) return false;
    el.scrollIntoView?.({ behavior: "smooth", block: "start" });
    el.classList.add("vbot-highlight");
    /* Ne pas effacer le repère de la visite guidée, qui peut viser le même élément. */
    later(() => { if (!state.tour) el.classList.remove("vbot-highlight"); }, 5000);
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) el.focus({ preventScroll: true });
    return true;
  }
  /* Conduit d'abord, puis une phrase courte : la page reste visible. */
  function go(page, selector, message, actions = []) {
    navigateSeller(page);
    if (selector) later(() => focusTarget(selector), 180);
    show(message, actions);
  }
  function viewStore() {
    const slug = typeof cloudStore !== "undefined" && cloudStore && cloudStore.slug;
    if (!slug || typeof window.bzGo !== "function") return go("store", "#storeName", "Complète et enregistre ta boutique pour pouvoir la visiter.");
    window.VBot.close();
    window.bzGo("#m/boutique/" + encodeURIComponent(slug));
  }
  function openProductForm() {
    navigateSeller("products");
    if (typeof window.openProductModal !== "function") return show("Utilise le bouton « Ajouter un produit » de cette page.");
    window.VBot.close();
    window.openProductModal();
  }
  function runSellerAction(intent, message = "") {
    if (waitForSync()) return;
    const actions = {
      store: () => go("store", "#storeName", "Te voilà dans Ma boutique.", [{ label: "Vérifier les champs", run: inspectStore, primary: true }]),
      view_store: viewStore,
      products: () => go("products", "#productsContainer", "Voici tes produits.", [{ label: "Ajouter un produit", primary: true, run: () => runSellerAction("add_product") }]),
      stock: () => go("products", "#productsContainer", "Le stock se règle dans chaque fiche produit."),
      /* Un toucher sur le bouton ouvre le formulaire. Une phrase écrite propose seulement de l'ouvrir. */
      add_product: () => { if (!message) return openProductForm(); go("products", "#page-products .page-heading button", "Te voilà dans Produits.", [{ label: "Ouvrir le formulaire", primary: true, run: openProductForm }]); },
      orders: () => go("orders", "#cloudOrdersPanel", "Voici tes commandes."),
      customers: () => go("customers", "#cloudCrmPanel", "Voici tes clients."),
      assistant: () => go("assistant", "#chatInput", "Écris ta question ici."),
      advice: () => {
        navigateSeller("assistant");
        later(() => {
          if (typeof window.askAssistant !== "function") return show("L'assistant commercial local n'est pas disponible sur cette version. Tu peux ouvrir la rubrique Assistant commercial.");
          window.askAssistant(message || "Donne-moi un conseil pour développer ma boutique.");
          later(() => {
            const replies = $$("#chatMessages .chat-message.bot");
            const answer = replies.length ? replies[replies.length - 1].textContent.trim() : "";
            if (answer) show("Voici le conseil commercial disponible dans VENDORA :\n\n" + answer, [{ label: "Voir l'explication dans Assistant commercial", primary: true, run: () => { navigateSeller("assistant"); focusTarget("#chatMessages"); } }, { label: "Poser une autre question", run: () => { const input = $("#vbot-brain-input"); if (input) input.focus(); } }], "thinking");
            else show("Je n'ai pas reçu de réponse de l'assistant commercial. Réessaie depuis sa rubrique.");
          }, 80);
        }, 160);
      },
      subscription: () => go("subscription", "", "Voici ton abonnement. Je ne déclenche aucun paiement."),
      stats: () => {
        if (!window.VendoraStats?.allowed?.()) return show("Les statistiques avancées sont accessibles avec une formule BUSINESS active. Je ne peux pas contourner cette restriction.");
        navigateSeller("stats");
        show("J'ouvre tes statistiques BUSINESS. J'attends que VENDORA ait chargé ses indicateurs.", [], "thinking");
        const asked = state.seq;
        waitFor("#page-stats [data-vs-analyze]", ready => {
          /* L'utilisateur est passé à autre chose entre-temps : ne pas écraser ce qu'il regarde. */
          if (asked !== state.seq || !(window.VBot.isOpen() || window.VBot.isKept()) || $("#vbot-message")?.textContent !== state.message) return;
          if (!ready) return show("Les indicateurs ne sont pas encore disponibles. Vérifie la connexion et réessaie lorsque la page aura fini de charger.", [{ label: "Réessayer", primary: true, run: () => runSellerAction("stats") }, { label: "Retour au tableau de bord", run: () => navigateSeller("dashboard") }], "thinking");
          show("Tes statistiques BUSINESS sont chargées. Je peux déclencher l'analyse construite à partir des indicateurs calculés par VENDORA.", [
            { label: "Analyser mes résultats", primary: true, run: () => { const b = $("#page-stats [data-vs-analyze]"); if (b) b.click(); else show("Le bouton d'analyse n'est plus disponible. Réouvre les statistiques pour actualiser les résultats."); } },
            { label: "Voir les indicateurs", run: () => focusTarget("#statsRoot") }
          ]);
        }, 7000);
      },
      reputation: () => go("reputation", "", "Voici les avis de ta boutique."),
      account: () => go("account", "", "Voici ton compte."),
      settings: () => go("settings", "", "Voici tes paramètres."),
      marketplace: () => go("marketplace", "#page-marketplace", "Voici les liens de ta boutique.", [{ label: "Voir ma boutique", primary: true, run: viewStore }]),
      studio: () => go("studio", "#adProduct", "Choisis un produit, je t'aide à faire l'affiche."),
      guide: () => startTour("seller")
    };
    return actions[intent] ? actions[intent]() : false;
  }
  function runBuyerAction(intent) {
    if (intent === "search") { navigateBuyer("#m"); later(() => focusTarget("#bzSearch"), 350); show("Écris ce que tu cherches en haut."); }
    else if (intent === "cart") { navigateBuyer("#m/panier"); show("Voici ton panier."); }
    else if (intent === "checkout") { navigateBuyer("#m/commande"); show("Vérifie tes informations, puis confirme."); }
    else if (intent === "track") { navigateBuyer("#m/suivi"); show("Entre ici les informations de ta commande."); }
    else if (intent === "sell") { const menu = $('#buyerApp [data-bz="menu"]'); if (menu) menu.click(); later(() => { const link = $("#bzSellerLink"); if (link) link.click(); else show("Le lien Vendre sur VENDORA n'est pas disponible dans le menu."); }, 80); }
    else if (intent === "guide") startTour("buyer");
  }
  function inspectStore() {
    if (waitForSync()) return;
    const missing = missingStore();
    if (!missing.length) return show("Les quatre informations principales sont renseignées dans le formulaire. Vérifie les autres détails, puis utilise « Enregistrer ma boutique » pour sauvegarder.", [{ label: "Aller au bouton Enregistrer", primary: true, run: () => focusTarget('#page-store button[onclick="saveStore()"]') }]);
    const first = missing[0];
    navigateSeller("store");
    later(() => focusTarget("#" + first.id), 220);
    show("Il manque encore : " + missing.map(x => x.label).join(", ") + ". Commençons par « " + first.label + " ». Après tes modifications, appuie sur Enregistrer ma boutique.", [{ label: "J'ai terminé : vérifier", primary: true, run: verifyStore }, { label: "Voir le formulaire", run: () => focusTarget("#" + first.id) }], "thinking");
  }
  function verifyStore() {
    if (waitForSync()) return;
    const missing = missingStore();
    if (missing.length) return show("Je vérifie les champs visibles : il manque encore " + missing.map(x => x.label).join(", ") + ". Je ne marque pas cette étape comme terminée.", [{ label: "Reprendre au champ manquant", primary: true, run: inspectStore }], "thinking");
    const save = $('#page-store button[onclick="saveStore()"]');
    show("Les quatre champs principaux sont remplis. Il reste à enregistrer la boutique pour que VENDORA confirme la sauvegarde.", [{ label: "Enregistrer ma boutique", primary: true, run: () => {
      if (!save) return show("Je ne trouve pas le bouton d'enregistrement. Ouvre Ma boutique et vérifie le formulaire.");
      const toast = $("#toast"); state.saveConfirmed = false; state.saveMessage = ""; 
      let observer = null;
      if (toast && window.MutationObserver) {
        observer = new MutationObserver(() => {
          const msg = toast.textContent || ""; state.saveMessage = msg;
          if (/Informations de la boutique enregistrées/i.test(msg) && !/impossible|erreur|échec/i.test(msg)) state.saveConfirmed = true;
          if (/impossible|erreur|échec/i.test(msg)) state.saveConfirmed = false;
        });
        observer.observe(toast, { childList: true, subtree: true, characterData: true });
      }
      save.click();
      later(() => observer?.disconnect(), 20000);
      show("J'ai déclenché le bouton d'enregistrement. Attends le nouveau message de VENDORA avant de considérer la sauvegarde comme réussie.", [{ label: "Vérifier le résultat", run: verifySave }], "thinking");
    } }]);
  }
  function verifySave() {
    const toast = $("#toast")?.textContent || "";
    if (state.saveConfirmed && /Informations de la boutique enregistrées/i.test(state.saveMessage || toast)) { show("VENDORA a confirmé l'enregistrement de la boutique.", [{ label: "Continuer : ajouter un produit", primary: true, run: () => runSellerAction("add_product") }], "proud"); }
    else show("Je ne vois pas de confirmation de sauvegarde dans le message de VENDORA. Vérifie le résultat affiché avant de continuer.", [{ label: "Réessayer la vérification", primary: true, run: verifySave }, { label: "Revenir à la boutique", run: () => navigateSeller("store") }], "thinking");
  }
  const PAGE_BUTTON = { products: "Ouvrir Mes produits", store: "Ouvrir Ma boutique", orders: "Voir mes commandes", stats: "Voir mes statistiques" };
  function buyerActions(action) {
    const run = { track: ["Suivre ma commande", () => runBuyerAction("track")], cart: ["Ouvrir mon panier", () => runBuyerAction("cart")], search: ["Chercher un article", () => runBuyerAction("search")], help: ["Ouvrir l'aide", () => { navigateBuyer("#m/aide"); show("Voici l'aide et le support."); }] }[action];
    return run ? [{ label: run[0], primary: true, run: run[1] }] : [];
  }
  function findProduct(word) {
    if (typeof bz !== "undefined") bz.f.brand = "";
    navigateBuyer("#m");
    later(() => {
      const box = $("#bzSearch");
      if (!box) return show("Écrivez ce que vous cherchez en haut.");
      box.value = word; box.dispatchEvent(new Event("input", { bubbles: true })); box.blur();
      later(() => {
        const count = $$("#bzMain .bz-card").length;
        show(count ? "J'ai cherché « " + word + " » : voici ce que les boutiques proposent." : "Je ne trouve rien pour « " + word + " » pour le moment. Essayez un autre mot ou regardez les rayons.",
          count ? [] : [{ label: "Voir les rayons", primary: true, run: () => { box.value = ""; box.dispatchEvent(new Event("input", { bubbles: true })); box.blur(); later(() => $("#vmRayons")?.scrollIntoView({ block: "start" }), 120); show("Voici les rayons."); } }]);
      }, 150);
    }, 350);
  }
  /* Réponse tirée des questions préparées de l'Assistant commercial (les prix restent ceux du serveur, sur la page Abonnement). */
  function fromAssistant(question) {
    const reply = window.VendoraAssistant?.reply?.(question);
    if (!reply) return false;
    if (reply.entry) {
      const priced = /formules et leurs prix/.test(reply.entry.q);
      show(reply.answer, priced ? [{ label: "Voir les prix", primary: true, run: () => runSellerAction("subscription") }] : []);
      return true;
    }
    if (!reply.suggestions.length) return false;
    show("Je ne suis pas sûr. Voulez-vous dire :", reply.suggestions.slice(0, 3).map(q => ({ label: q, run: () => fromAssistant(q) })), "thinking");
    return true;
  }
  /* ---- Niveau 3 : les chiffres de la boutique connectée. Lecture seule, rien n'est modifié ni envoyé. ---- */
  const fcfa = v => Math.round(Number(v) || 0).toLocaleString("fr-FR") + " FCFA";
  const plural = (n, word) => n + " " + word + (n > 1 ? "s" : "");
  const names = list => list.slice(0, 4).join("\n• ") + (list.length > 4 ? "\n• et " + (list.length - 4) + " autre(s)" : "");
  const DAY = 864e5;
  function shopData() {
    const store = typeof cloudStore !== "undefined" ? cloudStore : null;
    const online = store && window.vendoraOrdersStore === store.id && typeof cloudOrders !== "undefined" ? cloudOrders : null;
    const local = typeof data !== "undefined" ? data : { products: [], orders: [] };
    return { store, online, local };
  }
  function figures() {
    const { store, online, local } = shopData();
    let all = typeof dashboardOrders === "function" ? dashboardOrders() : [];
    /* Commandes en ligne pas encore relues pour CETTE boutique : on ne compte que les ventes notées sur l'appareil. */
    if (store && !online) all = all.slice(0, (local.orders || []).length);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const since = from => all.filter(o => o.status === "completed" && o.createdAt >= from);
    const total = list => list.reduce((s, o) => s + Number(o.total || 0), 0);
    const waiting = (online || []).filter(o => ["pending", "on_hold"].includes(o.status)).map(o => (o.order_number || "Commande") + " — " + (o.customer_name || "client") + " — " + fcfa(o.total_amount))
      .concat((local.orders || []).filter(o => o.status === "pending").map(o => (o.customer || "client") + " — " + fcfa(o.total)));
    const due = (online || []).filter(o => o.status === "delivered" && !["paid", "refunded"].includes(o.payment_status)).map(o => (o.order_number || "") + " — " + (o.customer_name || "client") + " — " + fcfa(o.total_amount))
      .concat((local.orders || []).filter(o => o.status !== "cancelled" && Number(o.total || 0) > Number(o.amountPaid || 0)).map(o => (o.customer || "client") + " — " + fcfa(Number(o.total || 0) - Number(o.amountPaid || 0))));
    const running = (online || []).filter(o => ["confirmed", "preparing", "shipping"].includes(o.status) && o.payment_status !== "paid").length;
    const low = typeof lowStockItems === "function" ? lowStockItems() : [];
    const sold = {};
    since(Date.now() - 30 * DAY).forEach(o => (o.lines || []).forEach(l => { if (l.name) sold[l.name] = (sold[l.name] || 0) + Number(l.quantity || 0); }));
    return {
      partial: !!store && !online,
      day: since(today.getTime()), week: since(today.getTime() - 6 * DAY), month: since(today.getTime() - 29 * DAY), total,
      received: all.filter(o => o.status !== "cancelled" && o.createdAt >= today.getTime()).length,
      waiting, due, running, low,
      top: Object.entries(sold).sort((a, b) => b[1] - a[1]).slice(0, 3)
    };
  }
  function subscriptionText() {
    const { store } = shopData();
    const sub = store && window.vendoraSubStore === store.id ? window.vendoraSub : null;
    if (!sub) return "Je n'ai pas encore pu lire votre abonnement. Ouvrez « Mon abonnement ».";
    if (!sub.has_subscription) return "Je ne vois pas d'abonnement actif sur votre boutique.";
    const end = Date.parse(sub.ends_at);
    const label = sub.status === "trialing" ? "Votre essai gratuit" : "Votre formule " + (sub.plan_name || "");
    if (!end) return label.trim() + " : je ne connais pas la date de fin.";
    const date = new Date(end).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
    if (end <= Date.now()) return label.trim() + " est terminé(e) depuis le " + date + ".";
    return label.trim() + " finit le " + date + " : il reste " + plural(Math.ceil((end - Date.now()) / DAY), "jour") + ".";
  }
  function tell(topic) {
    if (waitForSync()) return;
    const button = (label, page) => ({ label, primary: true, run: () => runSellerAction(page) });
    if (topic === "subscription") return show(subscriptionText(), [button("Voir mon abonnement", "subscription")]);
    const f = figures();
    const note = f.partial ? "\n\nAttention : je n'ai pas encore pu lire vos commandes en ligne ; ce résultat est incomplet." : "";
    const orders = [button("Voir mes commandes", "orders")];
    const sales = list => fcfa(f.total(list)) + " (" + plural(list.length, "commande") + ")";
    if (topic === "sales") return show("Vos ventes abouties :\n• Aujourd'hui : " + sales(f.day) + "\n• 7 jours : " + sales(f.week) + "\n• 30 jours : " + sales(f.month) + "\n\nUne vente compte quand la commande est terminée, ou livrée et payée." + note, orders);
    if (topic === "to_confirm") return show((f.waiting.length ? plural(f.waiting.length, "commande") + " à confirmer :\n• " + names(f.waiting) : "Aucune commande à confirmer.") + note, orders);
    if (topic === "unpaid") return show((f.due.length ? "À encaisser :\n• " + names(f.due) : "Aucune commande livrée en attente de paiement.") + (f.running ? "\n\n" + plural(f.running, "commande") + " en cours : le client paiera à la réception." : "") + note, orders);
    if (topic === "low") return show(f.low.length ? "Stock bas ou fini :\n• " + names(f.low.map(i => i.product.name + (i.label ? " (" + i.label + ")" : "") + " : " + i.stock)) : "Aucun produit en stock bas.", [button("Ouvrir Mes produits", "products")]);
    if (topic === "top") return show((f.top.length ? "Vos meilleures ventes sur 30 jours :\n• " + f.top.map(t => t[0] + " : " + t[1]).join("\n• ") : "Pas encore de vente aboutie sur 30 jours.") + note, orders);
    show("Votre point du jour :\n• " + plural(f.received, "commande") + " reçue(s) aujourd'hui\n• " + plural(f.waiting.length, "commande") + " à confirmer\n• " + plural(f.due.length, "paiement") + " à encaisser\n• " + plural(f.low.length, "article") + " en stock bas\n• Vendu aujourd'hui : " + fcfa(f.total(f.day)) + note,
      f.waiting.length ? orders : f.low.length ? [button("Ouvrir Mes produits", "products")] : orders);
  }
  /* ---------- Niveau 4 : V-BOT agit, seulement après votre confirmation ---------- */
  const plain = text => String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’']/g, " ").replace(/[^a-z0-9= ]+/g, " ").replace(/\s+/g, " ").trim();
  const LINK = "(?:de la |de l |des |du |de |d |la |le |les |l )?";
  const toNumber = text => Number(String(text).replace(/\D/g, ""));
  function parseAction(message) {
    /* Les milliers s'écrivent « 25 000 », « 25.000 » ou « 25000 ». */
    const q = plain(String(message).replace(/(\d)[.\u00a0\u202f ](?=\d{3}\b)/g, "$1"));
    let m;
    if (/^(comment|pourquoi|quel|quelle|combien)\b/.test(q)) return null;
    if ((m = q.match(new RegExp("\\bprix " + LINK + "(.+?) (?:a|=) (\\d+)(?: (?:f|fr|fcfa|francs?))?$")))) return { kind: "price", name: m[1], value: toNumber(m[2]) };
    if ((m = q.match(new RegExp("^(?:ajoute|ajouter|rajoute|rajouter) (\\d+) (?:au |en |dans le )?stock " + LINK + "(.+)$")))) return { kind: "stock_add", name: m[2], value: toNumber(m[1]) };
    if ((m = q.match(new RegExp("^(?:ajoute|ajouter|rajoute|rajouter) (\\d+) " + LINK + "(.+?) (?:au|en|dans le) stock$")))) return { kind: "stock_add", name: m[2], value: toNumber(m[1]) };
    if ((m = q.match(new RegExp("\\bstock " + LINK + "(.+?) (?:a|=) (\\d+)$")))) return { kind: "stock_set", name: m[1], value: toNumber(m[2]) };
    if (/\b(changer?|modifier?|baisser?|augmenter?) (le |un |mon )?prix\b/.test(q) && !/\d/.test(q)) return { kind: "help_price" };
    if (/\b(changer?|modifier?|ajouter?|mettre a jour) (le |du |mon )?stock\b/.test(q)) return { kind: "help_stock" };
    if (/\b(relance|relancer|prevenir)\b|\b(message|ecrire|ecris)\b.*\bclient/.test(q)) return { kind: "messages" };
    if ((m = q.match(new RegExp("\\b(?:annonce|texte de vente|message de vente) (?:pour |sur )" + LINK + "(.+)$")))) return { kind: "promo", name: m[1] };
    if (/^(fais |ecris |creer? )?(moi )?(une )?annonce$/.test(q)) return { kind: "promo", name: "" };
    return null;
  }
  const myProducts = () => (shopData().local.products || []);
  function matchProducts(name) {
    const wanted = plain(name), all = myProducts();
    if (!wanted) return all;
    const exact = all.filter(p => plain(p.name) === wanted);
    if (exact.length) return exact;
    const inside = all.filter(p => plain(p.name).includes(wanted) || wanted.includes(plain(p.name)));
    if (inside.length) return inside;
    const words = wanted.split(" ").filter(w => w.length > 2);
    return words.length ? all.filter(p => words.every(w => plain(p.name).includes(w.replace(/s$/, "")))) : [];
  }
  function chooseProduct(name, question, run) {
    const found = matchProducts(name);
    if (found.length === 1 && name) return run(found[0]);
    if (!myProducts().length) return show("Vous n'avez pas encore d'article.", [{ label: "Ajouter un produit", primary: true, run: () => runSellerAction("add_product") }]);
    const list = (found.length ? found : myProducts()).slice(0, 5);
    show(found.length || !name ? question : "Je ne trouve pas « " + name + " ». " + question, list.map(p => ({ label: p.name, run: () => run(p) })), "thinking");
  }
  async function writeProduct(id, change) {
    if (typeof sb === "undefined" || !sb || typeof cloudStore === "undefined" || !cloudStore) throw new Error("Connexion requise");
    const { data: rows, error } = await sb.from("products").update({ ...change, updated_at: new Date().toISOString() }).eq("id", id).eq("store_id", cloudStore.id).select("id");
    if (error) throw error;
    if (!rows || rows.length !== 1) throw new Error("Article non modifié");
    await cloudRefreshProducts();
  }
  function propose(product, field, next, undoing) {
    const price = field === "price";
    const current = Number(price ? product.price : product.stock);
    const show2 = v => price ? fcfa(v) : String(v);
    const open = { label: "Ouvrir la fiche", run: () => { navigateSeller("products"); window.openProductModal?.(product.id); } };
    if (!price && (product.variants || []).length) return show("« " + product.name + " » a des tailles ou des couleurs : le stock se règle pour chacune dans la fiche.", [open]);
    if (!Number.isInteger(next) || next < 0 || next > 1e9 || (price && next < 1)) return show("Ce nombre ne convient pas. Écrivez par exemple : prix de " + product.name + " à 15000.");
    if (next === current) return show("« " + product.name + " » est déjà à " + show2(current) + ".");
    const warn = price && current > 0 && (next < current / 2 || next > current * 2) ? "\n\nAttention : c'est un gros changement. Vérifiez le nombre de zéros." : "";
    show((undoing ? "Revenir en arrière ?\n" : "Je change ?\n") + product.name + "\n" + (price ? "Prix : " : "Stock : ") + show2(current) + " → " + show2(next) + warn, [
      { label: "Oui, changer", primary: true, run: async () => {
        show("J'enregistre…", [], "thinking");
        try {
          await writeProduct(product.id, price ? { price: next } : { stock: next });
          const fresh = myProducts().find(p => p.id === product.id) || { ...product, [field]: next };
          show("C'est fait. " + fresh.name + " : " + (price ? "prix " : "stock ") + show2(next) + ".", undoing ? [] : [{ label: "Annuler ce changement", run: () => propose(fresh, field, current, true) }], "proud");
        } catch (error) {
          console.error("V-BOT : modification impossible", error);
          show("Je n'ai pas pu enregistrer : rien n'a été changé. Vérifiez la connexion, puis réessayez.", [open]);
        }
      } },
      { label: "Non, ne rien changer", run: () => show("D'accord, je n'ai rien changé.") }
    ], "thinking");
  }
  function clientsToContact() {
    const { online, local } = shopData();
    const shop = (local.store && local.store.name) || (typeof cloudStore !== "undefined" && cloudStore && cloudStore.name) || "la boutique";
    const hello = name => "Bonjour " + (name || "").trim() + ", ici " + shop + ". ";
    const list = [];
    (online || []).forEach(o => {
      if (["pending", "on_hold"].includes(o.status)) list.push({ who: o.customer_name, phone: o.customer_phone, why: "à confirmer", text: hello(o.customer_name) + "Nous avons bien reçu votre commande " + (o.order_number || "") + " (" + fcfa(o.total_amount) + "). Pouvez-vous la confirmer ?" });
      else if (o.status === "delivered" && !["paid", "refunded"].includes(o.payment_status)) list.push({ who: o.customer_name, phone: o.customer_phone, why: "à encaisser", text: hello(o.customer_name) + "Votre commande " + (o.order_number || "") + " a été livrée. Il reste le paiement de " + fcfa(o.total_amount) + " à régler. Merci !" });
    });
    (local.orders || []).forEach(o => {
      const rest = Number(o.total || 0) - Number(o.amountPaid || 0);
      if (o.status === "cancelled" || (o.status !== "pending" && rest <= 0)) return;
      const client = (local.customers || []).find(c => c.id === o.customerId || plain(c.name) === plain(o.customer));
      list.push({ who: o.customer, phone: client && client.phone, why: o.status === "pending" ? "à confirmer" : "à encaisser",
        text: hello(o.customer) + (o.status === "pending" ? "Pouvez-vous confirmer votre commande de " + (o.productName || "votre article") + " (" + fcfa(o.total) + ") ?" : "Il reste " + fcfa(rest) + " à régler pour " + (o.productName || "votre commande") + ". Merci !") });
    });
    return list;
  }
  function clientMessages() {
    const list = clientsToContact();
    if (!list.length) return show("Aucun client à relancer : rien à confirmer ni à encaisser.", [], "proud");
    show("Qui voulez-vous contacter ? Vous relirez le message avant de l'envoyer.", list.slice(0, 5).map(c => ({ label: (c.who || "Client") + " (" + c.why + ")", run: () =>
      show("Message pour " + (c.who || "ce client") + " :\n\n" + c.text, [
        { label: "Ouvrir dans WhatsApp", primary: true, run: () => openWhatsApp(normalizePhone(c.phone), c.text) },
        { label: "Choisir un autre client", run: clientMessages }
      ]) })), "thinking");
  }
  function promo(product) {
    const link = document.getElementById("publicStoreLink")?.value || "";
    const text = "🛍️ " + product.name + "\n💰 " + fcfa(product.price) + (product.description ? "\n" + product.description : "") + "\nPaiement à la livraison." + (link ? "\nCommandez ici : " + link : "\nÉcrivez-moi pour commander.");
    show("Votre annonce :\n\n" + text, [
      { label: "Envoyer sur WhatsApp", primary: true, run: () => openWhatsApp("", text) },
      { label: "Copier le texte", run: () => navigator.clipboard?.writeText(text).then(() => show("Texte copié. Collez-le où vous voulez."), () => show("La copie n'a pas marché. Appuyez longuement sur le texte pour le copier.")) }
    ]);
  }
  function act(order) {
    if (order.kind === "messages") return clientMessages();
    if (order.kind === "promo") return chooseProduct(order.name, "Pour quel article ?", promo);
    if (order.kind === "help_price" || order.kind === "help_stock") {
      const example = myProducts()[0]?.name || "Chaussure";
      return show(order.kind === "help_price" ? "Écrivez le nom et le nouveau prix. Exemple :\nprix de " + example + " à 15000" : "Écrivez le nom et le nombre. Exemples :\najoute 10 au stock de " + example + "\nstock de " + example + " à 5", []);
    }
    return chooseProduct(order.name, "De quel article parlez-vous ?", product =>
      propose(product, order.kind === "price" ? "price" : "stock", order.kind === "stock_add" ? Number(product.stock || 0) + order.value : order.value));
  }

  function ask(message) {
    const c = context();
    if (c.blocked) {
      if (c.role === "visitor") return show("Choisis d'abord ton espace acheteur ou vendeur. Je pourrai ensuite te conduire vers les bonnes fonctionnalités.", homeActions("visitor"));
      return waitForSync();
    }
    const order = c.role === "seller" ? parseAction(message) : null;
    if (order) { if (waitForSync()) return; return act(order); }
    const found = Core.understand(message, c.role);
    if (found.intent === "talk") return show(found.text, homeActions(c.role));
    if (c.role === "buyer") {
      if (found.intent === "answer") return show(found.text, buyerActions(found.action));
      if (found.intent === "find") return findProduct(found.query);
      if (["search", "cart", "checkout", "track", "sell", "guide"].includes(found.intent)) return runBuyerAction(found.intent);
      return show("Je n'ai pas bien compris. Que voulez-vous faire ?", homeActions("buyer"), "thinking");
    }
    if (found.intent === "answer") return show(found.text, [{ label: PAGE_BUTTON[found.action], primary: true, run: () => runSellerAction(found.action) }]);
    if (found.intent === "data") return tell(found.topic);
    if (found.intent === "ask_assistant" && fromAssistant(found.question)) return;
    if (found.intent === "advice") return runSellerAction("advice", message);
    if (!["unknown", "empty", "ask_assistant", "unsupported_context"].includes(found.intent)) return runSellerAction(found.intent, message);
    if (fromAssistant(message)) return;
    show("Je n'ai pas bien compris. Essayez avec des mots simples, ou choisissez :", homeActions("seller"), "thinking");
  }
  function homeActions(r) {
    if (r === "buyer") return [
      { label: "Rechercher un produit", primary: true, run: () => runBuyerAction("search") },
      { label: "Ouvrir mon panier", run: () => runBuyerAction("cart") },
      { label: "Suivre une commande", run: () => runBuyerAction("track") },
      { label: "Je veux vendre", run: () => runBuyerAction("sell") },
      { label: "Visite guidée", run: () => startTour("buyer") }
    ];
    if (r === "seller") return [
      { label: "Mon point du jour", run: () => tell("summary") },
      { label: "Faire le point sur ma boutique", primary: true, run: inspectStore },
      { label: "Relancer un client", run: () => act({ kind: "messages" }) },
      { label: "Faire une annonce", run: () => act({ kind: "promo", name: "" }) },
      { label: "Changer un prix", run: () => act({ kind: "help_price" }) },
      { label: "Ajouter un produit", run: () => runSellerAction("add_product") },
      { label: "Voir mes produits", run: () => runSellerAction("products") },
      { label: "Voir mes commandes", run: () => runSellerAction("orders") },
      { label: "Voir ma boutique", run: () => runSellerAction("view_store") },
      { label: "Visite guidée complète", run: () => startTour("seller") }
    ];
    return [{ label: "Découvrir l'espace acheteur", primary: true, run: () => { if (typeof window.entryChoose === "function") window.entryChoose("buy"); else location.hash = "#m"; } }, { label: "Découvrir l'espace vendeur", run: () => { if (typeof window.entryChoose === "function") window.entryChoose("sell"); else show("Choisis Vendre sur VENDORA sur l'écran d'accueil."); } }];
  }
  function mountUI() {
    const body = $("#vbot-panel .vbot-body"); if (!body || $("#vbot-brain-actions")) return;
    const legacy = $("#vbot-start-guide"); if (legacy) legacy.closest(".vbot-actions")?.setAttribute("hidden", "");
    const actions = document.createElement("div"); actions.id = "vbot-brain-actions"; actions.className = "vbot-actions vbot-brain-actions";
    const form = document.createElement("form"); form.id = "vbot-brain-form"; form.className = "vbot-brain-form";
    const input = document.createElement("input"); input.id = "vbot-brain-input"; input.type = "text"; input.maxLength = 180; input.autocomplete = "off"; input.placeholder = "Écrivez votre question"; input.setAttribute("aria-label", "Demander de l'aide à V-BOT");
    const send = document.createElement("button"); send.type = "submit"; send.textContent = "Envoyer"; send.className = "vbot-primary";
    form.append(input, send); form.hidden = true;
    const tools = document.createElement("div"); tools.id = "vbot-bubble-tools";
    tools.append(
      button("Menu", () => { if (state.tour) stopTour(); else home("Que veux-tu faire ?"); }),
      button("✎ Écrire", () => { form.hidden = false; input.focus(); }));
    body.append(actions, form, tools);
    form.addEventListener("submit", e => { e.preventDefault(); const q = input.value.trim(); if (!q) return; input.value = ""; input.blur(); ask(q); });
  }
  function startTour(kind) {
    const buyer = kind === "buyer";
    if (!buyer && waitForSync()) return;
    state.tour = { kind, steps: buyer ? BUYER_TOUR : SELLER_TOUR, index: 0, waiting: false };
    show("Je lance la visite " + (buyer ? "acheteur" : "vendeur") + ". Je vais te montrer les rubriques une par une. Si une cible n'est pas disponible, je te le dirai au lieu de sauter l'étape.", [{ label: "Commencer", primary: true, run: showTourStep }, { label: "Quitter", run: stopTour }]);
  }
  function stopTour() { state.tour = null; window.VBot.clearHighlight?.(); show("Visite arrêtée. Tu peux me demander de reprendre quand tu veux.", homeActions(role())); }
  function showTourStep() {
    const t = state.tour; if (!t) return;
    if (t.index >= t.steps.length) { state.tour = null; window.VBot.clearHighlight?.(); show("Visite terminée. Tu peux maintenant utiliser VENDORA ; je reste disponible pour t'orienter vers une action précise.", homeActions(role()), "proud"); return; }
    const step = t.steps[t.index];
    if (t.kind === "seller" && step.requiresBusiness && !window.VendoraStats?.allowed?.()) {
      show("Cette étape concerne les statistiques avancées, réservées à une formule BUSINESS active. Je ne peux pas ouvrir cette rubrique pour un compte qui n'y a pas accès.", [{ label: "Suivant", primary: true, run: () => { t.index++; showTourStep(); } }, { label: "Quitter", run: stopTour }], "thinking"); return;
    }
    if (t.kind === "seller") navigateSeller(step.page); else navigateBuyer(step.hash);
    t.waiting = true;
    let attempts = 0;
    const check = () => {
      const target = $(step.selector);
      const sellerPageActive = t.kind !== "seller" || !step.page || $("#page-" + step.page + ".active");
      /* La cible doit être réellement affichée, pas seulement présente dans la page. */
      if (target && target.getClientRects().length && sellerPageActive && (t.kind !== "buyer" || !$("#buyerApp")?.hidden)) {
        t.waiting = false;
        window.VBot.clearHighlight?.(); window.VBot.highlight?.(target); target.scrollIntoView?.({ block: "start" });
        if (step.focus && !window.matchMedia("(pointer: coarse)").matches && /^(INPUT|TEXTAREA)$/.test(target.tagName)) target.focus({ preventScroll: true });
        show("Étape " + (t.index + 1) + "/" + t.steps.length + " — " + step.title + "\n\n" + step.message, [
          { label: "Précédent", run: () => { t.index = Math.max(0, t.index - 1); showTourStep(); } },
          { label: t.index === t.steps.length - 1 ? "Terminer" : "Suivant", primary: true, run: () => { t.index++; showTourStep(); } },
          { label: "Quitter", run: stopTour }
        ]);
        return;
      }
      attempts++;
      if (attempts < 12) return later(check, 250);
      t.waiting = false;
      show("Je n'arrive pas à trouver l'élément « " + step.title + " » sur cet écran. Je ne vais pas faire semblant de l'avoir montré.", [
        { label: "Réessayer", primary: true, run: showTourStep },
        { label: "Ignorer cette étape", run: () => { t.index++; showTourStep(); } },
        { label: "Quitter", run: stopTour }
      ], "thinking");
    };
    later(check, 180);
  }
  function onNavigation() {
    state.role = role(); state.page = currentPage();
    if (state.tour) return;
    if (state.role === "seller" && state.page === "dashboard") maybeProactive();
  }
  function maybeProactive() {
    if (window.VBot.isOpen()) return;
    const c = context(); const prompt = Core.decidePrompt(c); if (!prompt) return;
    if (state.promptDismissed.has(prompt.key)) return;
    const last = state.lastPrompt[prompt.key] || 0;
    if (Date.now() - last < 30 * 60 * 1000) return;
    state.lastPrompt[prompt.key] = Date.now(); persistSession();
    const actions = prompt.action === "complete-store" ? [
      { label: "Compléter ma boutique", primary: true, run: inspectStore },
      { label: "Plus tard", run: () => { state.promptDismissed.add(prompt.key); persistSession(); window.VBot.close(); } }
    ] : prompt.action === "add-product" ? [
      { label: "Ajouter un produit", primary: true, run: () => runSellerAction("add_product") },
      { label: "Plus tard", run: () => { state.promptDismissed.add(prompt.key); persistSession(); window.VBot.close(); } }
    ] : homeActions(c.role);
    show(prompt.message, actions, "thinking");
  }
  function userBusy() {
    return !!(state.tour || modalOpen() || typing() || window.VBot?.isOpen?.());
  }
  function queueEvent(run, key) {
    const same = state.pendingEvents.find(item => item.key === key);
    if (same) { same.run = run; return; }
    if (state.pendingEvents.length >= 10) state.pendingEvents.shift();
    state.pendingEvents.push({ key, run });
  }
  function flushPendingEvents() {
    if (userBusy() || !state.pendingEvents.length) return;
    const item = state.pendingEvents.shift();
    later(() => {
      if (userBusy()) { state.pendingEvents.unshift(item); return; }
      item.run();
      later(flushPendingEvents, 220);
    }, 120);
  }

  function bindConfirmedEvents() {
    const events = window.VBotEvents;
    if (!events || events.__brainWrapped) return;
    const wrap = (name, after) => {
      if (typeof events[name] !== "function") return;
      const original = events[name];
      events[name] = function (...args) {
        const self = this;
        const execute = () => {
          const result = original.apply(self, args);
          later(() => { if (!state.tour && !modalOpen() && !typing()) after(...args); }, 60);
          return result;
        };
        if (userBusy()) { queueEvent(execute, "event:" + name); return true; }
        return execute();
      };
    };
    wrap("firstOrder", () => show("Une nouvelle commande vient d'être signalée par VENDORA. Ouvre-la pour vérifier les articles, le client et les détails avant de confirmer.", [{ label: "Ouvrir les commandes", primary: true, run: () => runSellerAction("orders") }, { label: "Plus tard", run: () => window.VBot.close() }], "thinking"));
    wrap("firstSale", () => show("VENDORA a signalé une vente aboutie. Tu peux consulter tes commandes pour vérifier le détail de cette vente.", [{ label: "Voir les commandes", primary: true, run: () => runSellerAction("orders") }, { label: "Voir le tableau de bord", run: () => navigateSeller("dashboard") }], "proud"));
    wrap("shopIncomplete", detail => show("Ta boutique n'est pas complète. " + (detail?.message || "Certaines informations sont manquantes."), [{ label: "Compléter ma boutique", primary: true, run: inspectStore }, { label: "Plus tard", run: () => window.VBot.close() }], "thinking"));
    wrap("subscriptionExpired", () => show("VENDORA signale que ton abonnement a expiré. Consulte les informations et les possibilités de renouvellement.", [{ label: "Voir mon abonnement", primary: true, run: () => runSellerAction("subscription") }] , "serious"));
    wrap("paymentPending", () => show("Le paiement est toujours en attente de confirmation. Ne le considère pas comme payé avant la confirmation de VENDORA.", role() === "seller" ? [{ label: "Voir mon abonnement", primary: true, run: () => runSellerAction("subscription") }] : [{ label: "Revenir à mon panier", primary: true, run: () => runBuyerAction("cart") }], "thinking"));
    wrap("technicalError", () => show("VENDORA a signalé un problème technique. Je ne peux pas confirmer que l'opération a abouti. Vérifie l'état affiché avant de recommencer.", [], "worried"));
    events.__brainWrapped = true;
    const vendor = window.vbotVendora;
    if (vendor && !vendor.__brainWrapped) {
      for (const name of ["orders", "newOrder", "subscription", "paymentPending", "productError", "technicalError", "store"]) {
        if (typeof vendor[name] !== "function") continue;
        const original = vendor[name];
        vendor[name] = function (...args) {
          const self = this;
          const execute = () => {
            const before = $("#vbot-message")?.textContent || "";
            const result = original.apply(self, args);
            if (name === "orders") {
              const message = $("#vbot-message")?.textContent || "";
              /* Seulement si VENDORA vient réellement d'annoncer l'étape : sinon l'ancien message rouvrirait le panneau. */
              if (message !== before && /première vente|première commande/i.test(message)) show(message, [{ label: "Ouvrir les commandes", primary: true, run: () => runSellerAction("orders") }], "proud");
            }
            if (name === "productError") {
              const message = String(args[0] && args[0].message || "");
              if (/Limite de \d+ produits|formule est terminée/i.test(message)) later(() => {
                if (!state.tour && !modalOpen() && !typing()) show("La limite de produits de ta formule actuelle est atteinte. Consulte ton abonnement pour voir les possibilités disponibles.", [{ label: "Voir mon abonnement", primary: true, run: () => runSellerAction("subscription") }], "thinking");
              }, 70);
            }
            return result;
          };
          if (userBusy()) { queueEvent(execute, "vendor:" + name); return; }
          return execute();
        };
      }
      vendor.__brainWrapped = true;
    }
    if (window.VBotGuide && typeof window.VBotGuide.isActive === "function" && !window.VBotGuide.__brainWrapped) {
      const originalActive = window.VBotGuide.isActive;
      window.VBotGuide.isActive = () => !!state.tour || originalActive();
      window.VBotGuide.__brainWrapped = true;
    }
  }

  function bindEvents() {
    document.addEventListener("click", e => {
      if (e.target.closest("#vbot-dock, #vbot-niche")) later(() => { if (window.VBot.isOpen() && !window.VBot.wasRestored() && !state.tour) home(); }, 40);
    });
    document.addEventListener("click", e => {
      const target = e.target.closest("[data-page]"); if (target) later(onNavigation, 80);
      if (e.target.closest("#bzSellerLink")) later(onNavigation, 140);
      later(flushPendingEvents, 180);
    }, true);
    document.addEventListener("focusout", () => later(flushPendingEvents, 180));
    document.addEventListener("keydown", e => { if (e.key === "Escape") later(flushPendingEvents, 220); });
    if (!state.showPageWrapped && typeof window.showPage === "function") {
      const originalShowPage = window.showPage;
      window.showPage = function (...args) { const result = originalShowPage.apply(this, args); later(onNavigation, 80); return result; };
      state.showPageWrapped = true;
    }
    window.addEventListener("hashchange", () => later(onNavigation, 80));
    /* Dès qu'on travaille dans la page, la bulle s'efface. */
    const work = e => { if (window.VBot.isOpen() && e.target.closest && !e.target.closest("#vbot-root")) window.VBot.minimize(); };
    document.addEventListener("pointerdown", work, true);
    document.addEventListener("input", work, true);
    const cloudBanner = $("#cloudBanner");
    if (cloudBanner && window.MutationObserver) new MutationObserver(() => {
      if (cloudBanner.hidden) later(() => {
        const waited = state.waitingSync; state.waitingSync = false;
        if (waited && window.VBot.isOpen()) {
          window.VBot.close(); onNavigation();
          if (!window.VBot.isOpen()) home("La synchronisation est terminée. Que veux-tu faire ?");
        } else onNavigation();
      }, 180);
    }).observe(cloudBanner, { attributes: true, attributeFilter: ["hidden", "class"], childList: true });
    /* Si un autre module (coach, événement) remplace le message, les anciens boutons ne restent pas dessous. */
    const text = $("#vbot-message");
    if (text && window.MutationObserver) new MutationObserver(() => {
      if (text.textContent !== state.message) clearActions();
    }).observe(text, { childList: true, characterData: true, subtree: true });
    if (window.MutationObserver) {
      const root = $("#vbot-panel");
      if (root) new MutationObserver(() => {
        if (window.VBot.isKept()) later(flushPendingEvents, 140);
        else if (!window.VBot.isOpen()) {
          clearActions();
          if (state.tour) { state.tour = null; window.VBot.clearHighlight?.(); }
          later(flushPendingEvents, 140);
        }
      }).observe(root, { attributes: true, attributeFilter: ["hidden"] });
    }
  }
  function init() {
    if (state.initialized || !$("#vbot-panel")) return;
    state.initialized = true; mountUI(); bindConfirmedEvents(); bindEvents();
    window.VBotBrain = Object.freeze({ ask, startTour, inspectStore, verifyStore, context, actions: () => homeActions(role()) });
    /* Pas d'ouverture automatique au chargement : V-BOT attend qu'on le touche. */
    onNavigation();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => later(init, 50), { once: true });
  else later(init, 50);
  window.addEventListener("load", () => later(init, 50), { once: true });
})();
