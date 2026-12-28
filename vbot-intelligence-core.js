/* V-BOT Intelligence Core 2.0 — moteur déterministe, sans dépendance réseau. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.VBotIntelligenceCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const REQUIRED_STORE_FIELDS = [
    ["storeName", "nom de la boutique"],
    ["storeDescription", "description"],
    ["storePhone", "téléphone / WhatsApp"],
    ["storeCity", "ville"]
  ];
  const clean = value => String(value == null ? "" : value)
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, " ").replace(/\s+/g, " ").trim();

  function missingStoreFields(values) {
    return REQUIRED_STORE_FIELDS.filter(([id]) => !String(values && values[id] || "").trim())
      .map(([id, label]) => ({ id, label }));
  }

  function classifyIntent(message, role) {
    const q = clean(message);
    if (!q) return { intent: "empty", confidence: 1 };
    if (role === "buyer" && /valider.*commande|passer.*commande|finaliser.*commande|payer.*commande|paiement.*commande/.test(q)) return { intent: "checkout", confidence: .95 };
    if (role === "buyer" && /marketplace|marche|catalogue/.test(q)) return { intent: "search", confidence: .9 };
    if (role === "seller" && /vendre sur vendora|voir comme acheteur/.test(q)) return { intent: "marketplace", confidence: .9 };
    if (role === "seller" && /comment.*stock|gerer.*stock|organiser.*stock/.test(q)) return { intent: "advice", confidence: .9 };
    if (role === "buyer" && /mes commandes|ma commande|suivre.*commande|commande.*suivre/.test(q)) return { intent: "track", confidence: .92 };
    if (role === "seller" && /mes commandes|nouvelle commande|commande recue|commande arrivee/.test(q)) return { intent: "orders", confidence: .92 };
    const rules = [
      ["add_product", /(ajouter|creer|publier|nouveau).{0,30}(produit|article)|(produit|article).{0,30}(ajout|creer|publier)|photo.*produit/],
      ["view_store", /(voir|visiter|visite|ouvrir|regarder).{0,12}(ma|mon) (boutique|magasin)/],
      ["products", /mes produits|liste.*produit|gerer.*produit|catalogue.*vendeur|voir.*produit/],
      ["stock", /stock|rupture|quantite.*produit/],
      ["checkout", /valider.*commande|passer.*commande|finaliser.*commande/],
      ["track", /suivre|suivi|numero.*commande/],
      ["reputation", /reputation|avis|note.*boutique/],
      ["orders", /commande|commandes|reservation|reservations|livraison|confirmer.*client/],
      ["store", /boutique|magasin|telephone|whatsapp|ville|description|informations.*boutique/],
      ["advice", /attirer.*client|faire.*connaitre|fideliser|augmenter.*vente|augmenter.*panier|vendre.*plus|fixer.*prix|calculer.*(marge|benefice)|prix.*achat|cout.*achat|strategie|impaye|annulation|conseil|comment.*(client|prix|vente|present|paiement|panier)/],
      ["customers", /mes clients|liste.*client|coordonnees.*client|prospect/],
      ["subscription", /abonnement|formule|business|essentiel|commission|payer/],
      ["stats", /statistique|chiffre.*affaire|ventes|benefice|marge|panier moyen|performance/],
      ["account", /mon compte|adresse email|connexion|deconnexion/],
      ["settings", /parametre|reglage/],
      ["studio", /publicite|publicitaire|promotion|publier.*reseaux|instagram|tiktok/],
      ["assistant", /assistant commercial|conseiller commercial/],
      ["marketplace", /marketplace|voir.*comme.*acheteur|lien.*boutique/],
      ["guide", /guide|visite|decouvrir|comment.*fonctionne|aide|accompagne/],
      ["search", /recherche|chercher|rechercher|trouver.*(produit|boutique)|catalogue|acheter/],
      ["cart", /panier/],
      ["sell", /vendre|vendeur|commercant|ouvrir.*boutique/]
    ];
    for (const [intent, pattern] of rules) {
      if (pattern.test(q)) {
        const buyerOnly = ["search", "cart", "checkout", "track", "sell"].includes(intent);
        const sellerOnly = ["view_store", "add_product", "products", "stock", "orders", "store", "customers", "subscription", "stats", "reputation", "account", "settings", "studio", "assistant", "marketplace", "advice"].includes(intent);
        if (buyerOnly && role === "seller") return { intent: "unsupported_context", requested: intent, confidence: .75 };
        if (sellerOnly && role === "buyer") return { intent: "unsupported_context", requested: intent, confidence: .75 };
        return { intent, confidence: .88 };
      }
    }
    return { intent: "unknown", confidence: 0 };
  }

  function decidePrompt(context) {
    if (!context || context.blocked || context.modalOpen || context.typing || context.guideActive) return null;
    if (context.criticalError) return { key: "critical-error", priority: 100, message: "Une opération vient de rencontrer un problème. Je peux t'aider à identifier l'étape concernée.", action: "help-error" };
    if (context.newOrder) return { key: "new-order", priority: 90, message: "Une nouvelle commande est arrivée. Veux-tu l'ouvrir pour vérifier les détails et choisir la suite ?", action: "open-orders" };
    if (context.role === "seller" && context.page === "dashboard" && context.missingStore && context.missingStore.length) {
      return { key: "store-incomplete", priority: 70, message: "J'ai repéré des informations manquantes dans ta boutique : " + context.missingStore.join(", ") + ". Je peux t'emmener directement au premier champ à compléter.", action: "complete-store" };
    }
    if (context.role === "seller" && context.page === "products" && context.productCount === 0 && !context.productFiltered) {
      return { key: "no-products", priority: 50, message: "Ton catalogue ne contient encore aucun produit affiché. Je peux ouvrir l'espace Produits et te montrer où commencer.", action: "add-product" };
    }
    return null;
  }

  /* ---------- Niveau 2 : comprendre les phrases de tous les jours ---------- */
  const WORDS = ["commande", "commander", "produit", "article", "boutique", "abonnement", "livraison", "livrer", "panier", "client", "stock", "paiement", "payer", "ajouter", "modifier", "supprimer", "publicite", "statistiques", "parametres", "annuler", "retourner", "rechercher", "vendre", "acheter", "reputation", "marketplace", "compte", "formule", "message", "bonjour", "bonsoir", "combien"];
  const SLANG = { cmd: "commande", cmde: "commande", bjr: "bonjour", bsr: "bonsoir", slt: "salut", prodwi: "produit", pdt: "produit", abo: "abonnement", cbien: "combien", cb: "combien", pub: "publicite" };
  /* Vrais mots proches d'un mot connu : on n'y touche pas. */
  const KEEP = new Set(["ventes", "vente", "comment", "commence", "commencer", "montre", "montres", "compter", "comptes", "payez", "payes", "livre", "livres", "stocke", "panne", "papier", "clientele", "bonsoir", "commandes", "clients", "produits", "articles", "boutiques", "paiements", "messages", "formules"]);
  function oneEdit(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  }
  function correct(message) {
    return clean(message).split(" ").map(word => {
      if (SLANG[word]) return SLANG[word];
      if (word.length < 5 || KEEP.has(word) || WORDS.includes(word)) return word;
      const plural = word.endsWith("s") ? word.slice(0, -1) : "";
      if (plural && WORDS.includes(plural)) return word;
      return WORDS.find(known => oneEdit(word, known) || (plural.length > 4 && oneEdit(plural, known))) || word;
    }).join(" ");
  }

  const BUYER_ANSWERS = [
    [/(taille|pointure|couleur)/, "Ouvrez la fiche de l'article pour voir les tailles et les couleurs disponibles. Après la commande, contactez le vendeur depuis la page de suivi.", "track"],
    [/(annuler|annulation)/, "Vous pouvez annuler depuis la page de suivi tant que la commande est « reçue ». Ensuite, contactez le vendeur.", "track"],
    [/(retour|retourner|echang|rembours|defaut|abime|casse)/, "Chaque vendeur fixe sa règle de retour. Contactez-le par WhatsApp depuis la page de suivi de votre commande.", "track"],
    [/(ou est|pas recu|toujours pas|retard).*(colis|commande|article)|(colis|commande).*(pas arrive|ou est|en retard|pas recu)/, "La page de suivi montre où en est votre commande. Il vous faut son numéro et votre téléphone.", "track"],
    [/(combien|frais|prix|cout).*(livraison|livrer)|(livraison|livrer).*(combien|frais|gratuit|offerte)/, "Chaque boutique fixe ses frais de livraison. Vérifiez le total avant de confirmer votre commande.", "cart"],
    [/livr/, "La livraison dépend de chaque boutique. Indiquez votre ville et votre adresse à la commande ; le vendeur confirme ou refuse.", "cart"],
    [/(fiable|confiance|arnaque|securite|serieux|escro)/, "Vous payez à la réception, au vendeur ou à son livreur : ne payez rien avant d'avoir votre article. En cas de problème, contactez le support depuis « Aide ».", "help"],
    [/(comment|moyen|mode).*(pay|paie)|^(je )?(peux )?(pay|paie)|wave|orange money|mtn|moov|espece|paiement/, "Vous payez à la réception, au vendeur ou à son livreur, avec les moyens indiqués par la boutique (espèces, Mobile Money). VENDORA n'encaisse pas cet argent.", ""],
    [/(comment|je veux|peux).*(commander|passer (une )?commande|acheter)$/, "Touchez un article, ajoutez-le au panier, puis confirmez avec votre nom, votre téléphone et votre adresse. Pas besoin de compte.", "search"],
    [/(faut|dois|creer|sans).*(compte|inscri)/, "Non, vous commandez sans créer de compte.", ""],
    [/(contact|support|service client|aide|joindre|reclam|plainte)/, "Pour joindre le vendeur, passez par la page de suivi. Pour joindre VENDORA, ouvrez « Aide » : vous y trouvez l'e-mail et le WhatsApp du support.", "help"]
  ];
  const STOPWORDS = new Set("sont je j tu vous il elle nous on moi cherche chercher rechercher trouver veux voudrais veut voulais avoir acheter besoin d de du des un une le la les l est ce que qu avez vendez ya y a t prix quel quelle quels quelles combien coute pour mon ma mes s il te plait svp bonjour bonsoir salut montre moi voir aussi encore chez ici dans en et ou avec pas cher".split(" "));
  /* Le premier mot utile de la demande : c'est lui qu'on tape dans la recherche. */
  function searchWord(message) {
    const words = String(message || "").toLowerCase().replace(/[^\p{L}\p{N}\s'-]/gu, " ").split(/[\s']+/).filter(Boolean);
    const watch = words.find(w => /^montres?$/.test(w));
    const found = words.find(w => w.length > 2 && !/^montres?$/.test(w) && !STOPWORDS.has(clean(w))) || watch || "";
    return found.length > 3 ? found.replace(/s$/, "") : found;
  }

  /* Niveau 3 : les questions sur les chiffres de la boutique. « comment… » reste une demande de conseil. */
  function sellerTopic(q) {
    if (/(combien.*jour|quand|expire|termine|fini|reste).*(abonnement|formule|essai)|(abonnement|formule|essai).*(quand|expire|termine|fini|reste|jours)/.test(q)) return "subscription";
    if (/^(comment|pourquoi|que faire)/.test(q)) return "";
    if (/point du jour|resume|bilan|quoi de neuf|ma journee/.test(q)) return "summary";
    if (/(pas paye|non paye|impaye|me doit|doivent|qui.*doit|qui.*pas.*paye|encaisser)/.test(q)) return "unpaid";
    if (/(stock (faible|bas|fini)|presque fini|bientot fini|rupture|epuise|reapprovisionner|racheter|produits? finis?)/.test(q)) return "low";
    if (/(meilleur|plus vendu|marche le mieux|se vend le mieux)/.test(q)) return "top";
    if (/a confirmer|combien.*commande|commandes? en attente|(dois|faut).*confirmer/.test(q)) return "to_confirm";
    if (/(combien|total).*(vendu|gagne|encaisse|fait)|j ai (vendu|gagne)|(mes )?(ventes?|recettes?).*(jour|aujourd|hier|semaine|mois)|^mes ventes$|chiffre d'? ?affaires?/.test(q)) return "sales";
    return "";
  }

  function understand(message, role) {
    const q = correct(message);
    if (!q) return { intent: "empty" };
    if (/^(bonjour|bonsoir|salut|hello|coucou)( .{0,14})?$/.test(q)) return { intent: "talk", text: role === "seller" ? "Bonjour ! Que voulez-vous faire dans votre boutique ?" : "Bonjour ! Que cherchez-vous aujourd'hui ?" };
    if (/^(merci|ok|d'accord|super|cool|parfait)( .{0,14})?$/.test(q)) return { intent: "talk", text: "Avec plaisir. Je reste là si vous avez besoin." };
    if (/^(au revoir|a plus|bonne (journee|soiree|nuit))/.test(q)) return { intent: "talk", text: "À bientôt !" };
    if (role === "buyer") {
      if (/(vendre|vendeur|ouvrir.*boutique)/.test(q)) return { intent: "sell" };
      if (/panier/.test(q)) return { intent: "cart" };
      const answer = BUYER_ANSWERS.find(([pattern]) => pattern.test(q));
      if (answer) return { intent: "answer", text: answer[1], action: answer[2] };
      if (/(suivre|suivi|ma commande|mes commandes|numero de commande)/.test(q)) return { intent: "track" };
      if (/(valider|finaliser|passer).*commande/.test(q)) return { intent: "checkout" };
      if (/(cherche|je veux|voudrais|besoin|vous avez|avez vous|vendez|prix|combien|acheter|montre moi|trouver|y a |ou (est|sont) (le|la|les) )/.test(q) || q.split(" ").length <= 3) {
        const word = searchWord(message);
        if (word) return { intent: "find", query: word };
      }
      return classifyIntent(q, role);
    }
    if (role === "seller") {
      const topic = sellerTopic(q);
      if (topic) return { intent: "data", topic };
      if (/logo/.test(q)) return { intent: "answer", text: "Dans « Ma boutique », à « Logo de la boutique », touchez « Choisir une photo », cadrez, puis validez.", action: "store" };
      if (/(ajoute|ajouter|ajout|mettre|mets|publie|publier|rajoute|creer|cree|enregistrer).*(produit|article)|nouveau (produit|article)/.test(q) && !/comment/.test(q)) return { intent: "add_product" };
      if (/(supprim|efface|retire|enleve).*(produit|article)/.test(q)) return { intent: "answer", text: "Dans « Mes produits », utilisez le bouton de suppression de la fiche. Un produit lié à des commandes non annulées peut être protégé.", action: "products" };
      if (/(chang|modifi|baiss|augment|corrig).*(prix|stock|photo|produit|article)/.test(q) && !/(panier moyen|vente)/.test(q)) return { intent: "answer", text: "Dans « Mes produits », ouvrez la fiche du produit, changez ce qu'il faut et enregistrez.", action: "products" };
      if (/(publicite|affiche|promo)/.test(q) && !/(comment|payer)/.test(q)) return { intent: "studio" };
      if (/(retirer|recuperer|encaisser|toucher).*(argent|sous|gain)|mon argent$/.test(q)) return { intent: "answer", text: "Le client vous paie à la réception, à vous ou à votre livreur : VENDORA ne garde pas votre argent. Vous reversez seulement la commission.", action: "orders" };
      if (/(ne vends? (rien|pas)|aucune vente|pas de (vente|client|commande))/.test(q)) return { intent: "ask_assistant", question: "Pourquoi je ne vends pas ?" };
      if (/^(comment|pourquoi|que |quoi|est ce|puis je|peut on|combien de)/.test(q)) return { intent: "ask_assistant", question: String(message) };
    }
    return classifyIntent(q, role);
  }

  return Object.freeze({ REQUIRED_STORE_FIELDS, clean, correct, searchWord, sellerTopic, understand, missingStoreFields, classifyIntent, decidePrompt });
});
