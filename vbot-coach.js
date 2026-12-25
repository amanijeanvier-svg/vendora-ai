/* V-BOT NEON — explications commerciales. Utilise uniquement window.VBot : même robot, même panneau.
   Aucun chiffre inventé : les analyses ne reprennent que les résultats calculés par la page Statistiques. */
(() => {
  "use strict";
  const n = v => Number(v || 0).toLocaleString("fr-FR");
  const f = v => n(v) + " FCFA";
  const T = {
    revenue: ["Chiffre d'affaires", "L'argent des commandes abouties (terminées, ou livrées et payées), livraison comprise.", "Somme des totaux des commandes abouties passées pendant la période.", "Proposez un 2e article avec une petite remise (ex. : 2 pagnes à 9 000 FCFA au lieu de 10 000). Partagez vos produits sur WhatsApp. Gardez en stock ce qui se vend."],
    profit: ["Bénéfice estimé", "Ce qui reste après le prix d'achat des articles vendus. La commission VENDORA, la livraison et vos autres frais ne sont pas retirés.", "Somme de (prix de vente − prix d'achat actuel) × quantité, pour les articles dont le prix d'achat est rempli. La fiabilité indique la part des ventes concernées.", "Remplissez le prix d'achat de chaque produit. Comparez la marge : un article acheté 3 000 FCFA et vendu 5 000 FCFA vous laisse 2 000 FCFA."],
    basket: ["Panier moyen", "Ce qu'un client dépense en moyenne par commande aboutie.", "Chiffre d'affaires ÷ nombre de commandes abouties.", "Proposez un accessoire assorti, un lot, ou la livraison offerte à partir d'un montant (ex. : dès 15 000 FCFA)."],
    doneRate: ["Commandes abouties", "Sur 100 commandes reçues, combien sont allées jusqu'au bout.", "Commandes abouties ÷ commandes reçues. Les commandes récentes encore en cours font baisser le chiffre pour l'instant.", "Avancez vite chaque commande, prévenez le client avant de livrer et notez la commande « terminée » quand elle est payée."],
    confirmRate: ["Taux de confirmation", "Sur 100 commandes reçues, combien vous avez confirmées.", "Commandes confirmées (ou plus avancées) ÷ commandes reçues.", "Appelez ou écrivez au client dans l'heure. Confirmez l'article, la taille, le prix, le quartier et l'heure de livraison. Mettez votre stock à jour pour ne pas refuser."],
    cancelRate: ["Annulées ou refusées", "Sur 100 commandes reçues, combien ont été perdues.", "(Commandes annulées + refusées) ÷ commandes reçues. Ici, plus le chiffre est bas, mieux c'est.", "Montrez de vraies photos sous plusieurs angles, indiquez tailles et frais de livraison, confirmez rapidement et respectez l'heure annoncée."],
    conversion: ["Consultations → commandes", "Combien de commandes pour 100 ouvertures de vos fiches produits. Une consultation n'est pas un visiteur unique : la même personne peut compter plusieurs fois.", "Commandes du marché contenant un produit consulté ÷ consultations des fiches. Non affiché sous 20 consultations.", "Améliorez la fiche : photo claire en premier, jusqu'à 5 photos, nom précis, tailles, matière, prix juste."],
    chart: ["Évolution des ventes", "Chaque barre montre les ventes abouties d'un jour (ou d'une semaine pour les longues périodes). Plus la barre est haute, plus vous avez vendu.", "Somme des ventes abouties, rangées selon la date de la commande.", "Repérez vos meilleurs jours et publiez vos nouveautés juste avant."],
    top: ["Produits performants", "Vos articles les plus vendus sur la période.", "Quantités des commandes abouties, puis montant.", "Ne laissez pas ces articles en rupture et mettez-les en avant dans vos partages."],
    watched: ["Consultés mais peu achetés", "Des articles que l'on ouvre sans beaucoup les commander.", "Au moins 5 consultations ; classés par commandes ÷ consultations.", "Vérifiez la photo principale, le prix, les tailles disponibles et la description. Changez une seule chose à la fois pour voir ce qui agit."],
    clients: ["Analyse des clients", "Combien de personnes ont commandé, et combien sont revenues.", "Clients distincts hors commandes annulées. « Revenu » : une commande plus ancienne, ou deux sur la période.", "Remerciez après la livraison, demandez un avis, et prévenez vos clients quand une nouveauté arrive (s'ils sont d'accord)."],
    cities: ["Répartition géographique", "D'où viennent vos commandes.", "Commandes non annulées rangées par ville indiquée par le client.", "Organisez vos livraisons par zone et indiquez clairement les frais pour vos villes principales."]
  };

  function show(text, mood) {
    window.VBot?.clearHighlight();
    document.getElementById("vbot-guide-controls")?.remove();
    document.getElementById("vbot-root")?.classList.add("vbot-reading");
    window.VBot?.say(text, mood || "happy", { open: true });
    const msg = document.getElementById("vbot-message");
    if (msg) msg.scrollTop = 0;
  }
  const valueOf = (key, r) => {
    const c = r.current;
    const one = { revenue: f(c.revenue), profit: c.profit == null ? null : f(c.profit) + " (fiabilité " + c.reliability + " %)", basket: c.basket == null ? null : f(c.basket), doneRate: c.doneRate == null ? null : n(c.doneRate) + " %", confirmRate: c.confirmRate == null ? null : n(c.confirmRate) + " %", cancelRate: c.cancelRate == null ? null : n(c.cancelRate) + " %", conversion: c.conversion == null ? null : n(c.conversion) + " %" }[key];
    return one ? "\n\nVotre résultat sur " + r.days + " jours : " + one + "." : "";
  };

  function explain(key) {
    const t = T[key]; if (!t) return;
    show(t[0] + "\n\n" + t[1] + "\n\nCalcul : " + t[2]);
  }
  function improve(key, result) {
    const t = T[key]; if (!t) return;
    show(t[0] + (result ? valueOf(key, result) : "") + "\n\nConseils à essayer :\n" + t[3], "thinking");
  }

  function analyze(r) {
    if (!r || !window.VendoraStats?.allowed()) return show("L'analyse de vos résultats est réservée à la formule BUSINESS. Les explications des indicateurs restent disponibles.", "thinking");
    const c = r.current, p = r.previous;
    if (!c.received) return show("Faits mesurés : aucune commande sur ces " + r.days + " jours. Je ne peux pas en tirer de conclusion.\n\nRecommandation : publiez vos produits avec de bonnes photos et partagez le lien de votre boutique.", "thinking");
    const facts = [c.received + " commande(s) reçue(s), " + c.done + " aboutie(s), " + c.running + " en cours, " + (c.cancelled + c.rejected) + " annulée(s) ou refusée(s).", "Chiffre d'affaires : " + f(c.revenue) + " (période d'avant : " + f(p.revenue) + ")."];
    const read = [], guess = [], todo = [];
    if (c.received < 10) read.push("Moins de 10 commandes : les pourcentages bougent beaucoup avec une seule commande.");
    if (p.revenue && c.revenue !== p.revenue) read.push("Vos ventes sont en " + (c.revenue > p.revenue ? "hausse" : "baisse") + " de " + Math.abs(Math.round((c.revenue - p.revenue) / p.revenue * 100)) + " %.");
    if (p.cancelRate != null && c.cancelRate - p.cancelRate >= 5) { read.push("La part de commandes perdues a augmenté."); guess.push("Cela peut venir d'un stock non à jour, d'une réponse lente ou des frais de livraison : je ne peux pas le vérifier."); todo.push(T.cancelRate[3]); }
    const waiting = c.received - c.confirmed - c.cancelled - c.rejected;
    if (waiting > 0) { facts.push(waiting + " commande(s) encore à confirmer."); todo.push("Traitez d'abord les commandes à confirmer."); }
    if (c.watched[0] && c.watched[0].orders === 0) { facts.push("« " + c.watched[0].name + " » : " + c.watched[0].views + " consultations, aucune commande."); guess.push("La photo, le prix ou la taille proposée freinent peut-être l'achat."); todo.push("Retravaillez la fiche de « " + c.watched[0].name + " »."); }
    if (c.profit == null || c.reliability < 80) todo.push("Remplissez les prix d'achat pour connaître votre vrai bénéfice.");
    if (c.clients >= 3 && !c.returning) todo.push(T.clients[3]);
    if (!todo.length) todo.push("Continuez : gardez vos meilleurs produits en stock et répondez vite.");
    const block = (title, list) => (list.length ? "\n\n" + title + " :\n• " + list.join("\n• ") : "");
    show("Analyse sur " + r.days + " jours" + block("Faits mesurés", facts) + block("Interprétation", read) + block("Hypothèses à vérifier", guess) + block("Recommandations", todo.slice(0, 4)), "proud");
  }

  window.VBotCoach = { explain, improve, analyze, keys: () => Object.keys(T), title: k => (T[k] ? T[k][0] : "") };
})();
