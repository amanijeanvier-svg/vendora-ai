/* Visites guidées, raccordées aux vrais écrans de VENDORA (espace vendeur et marché acheteur). */
(() => {
  "use strict";
  const seller = [
    ["dashboard", "#page-dashboard .stats-grid", "Voici votre tableau de bord : vos ventes, commandes et clients en un coup d'œil."],
    ["store", "#page-store .page-heading", "Ma boutique : nom, ville, téléphone, livraison et paiements. Une boutique complète inspire confiance."],
    ["products", "#page-products .page-heading", "Mes produits : ajoutez un article avec jusqu'à 5 photos, son prix et son stock."],
    ["orders", "#page-orders .page-heading", "Commandes : confirmez, préparez, livrez. Terminez la commande quand elle est payée."],
    ["customers", "#page-customers .page-heading", "Mes clients : les personnes qui ont commandé chez vous."],
    ["subscription", "#page-subscription .page-heading", "Mon abonnement : votre formule et votre commission."],
    ["stats", "#page-stats h1", "Statistiques : les analyses détaillées de la formule BUSINESS, avec mes explications."]
  ];
  const buyer = [
    ["#m", "#bzMain", "Bienvenue sur le marché VENDORA. Ici, vous découvrez les produits des boutiques."],
    ["#m", "#bzSearch", "Cherchez un produit ou une boutique avec cette barre."],
    ["#m", "#bzMain .bz-card", "Touchez un produit pour voir ses photos, ses tailles et l'ajouter au panier."],
    ["#m", "#buyerApp [data-bz=\"cart\"]", "Votre panier. Vous commandez sans créer de compte."],
    ["#m", "#buyerApp [data-bz=\"menu\"]", "Dans ce menu : suivre ma commande et l'aide."]
  ];
  let list = [], index = 0, active = false, kind = "seller";
  const isBuyer = () => document.body.classList.contains("buyer-mode");
  const signedIn = () => !document.body.classList.contains("auth-locked");

  function go(step) {
    if (kind === "buyer") { if (!isBuyer() || location.hash !== "#m") location.hash = step[0]; return; }
    if (!document.querySelector("#page-" + step[0] + ".active")) window.navigate?.(step[0]);
  }
  function controls() {
    document.getElementById("vbot-guide-controls")?.remove();
    document.getElementById("vbot-root")?.classList.remove("vbot-guiding");
  }
  function finish() {
    active = false;
    window.VBot?.clearHighlight();
    controls();
    window.VBot?.celebrate("Visite terminée ! Touchez mon bouton quand vous avez besoin de moi.");
  }
  function show(skipped) {
    if (!active) return;
    if (index >= list.length) return finish();
    const step = list[index];
    go(step);
    setTimeout(() => {
      if (!active || list[index] !== step) return;
      const target = document.querySelector(step[1]);
      if (!target) { index++; return show(); }
      window.VBot?.say(step[2], "happy", { open: true });
      window.VBot?.highlight(target);
      /* L'élément montré reste en haut de l'écran, au-dessus du panneau. */
      target.style.scrollMarginTop = "130px";
      target.scrollIntoView({ block: "start", inline: "nearest" });
      let box = document.getElementById("vbot-guide-controls");
      if (!box) {
        box = document.createElement("div");
        box.id = "vbot-guide-controls";
        box.className = "vbot-actions";
        document.querySelector("#vbot-panel .vbot-body")?.append(box);
      }
      document.getElementById("vbot-root")?.classList.add("vbot-guiding");
      const button = (label, cls, onClick) => { const b = document.createElement("button"); b.type = "button"; b.className = cls; b.textContent = label; b.addEventListener("click", onClick); return b; };
      const back = button("Précédent", "vbot-secondary", () => { index = Math.max(0, index - 1); show(); });
      back.disabled = index === 0;
      box.replaceChildren(back,
        button(index === list.length - 1 ? "Terminer" : "Suivant", "vbot-primary", () => { index++; show(); }),
        button("Quitter", "vbot-secondary", stop));
    }, 80);
  }
  function stop() { active = false; controls(); window.VBot?.hide(); }
  function start(which) {
    kind = which || (isBuyer() || !signedIn() ? "buyer" : "seller");
    if (kind === "seller" && !signedIn()) kind = "buyer";
    list = kind === "buyer" ? buyer : seller;
    index = 0; active = true; show();
  }
  /* Fermer le panneau met aussi fin à la visite. */
  document.addEventListener("click", e => { if (e.target.closest(".vbot-close, #vbot-dock") && active) { active = false; controls(); window.VBot?.clearHighlight(); } });
  window.VBotGuide = { start, startSeller: () => start("seller"), startBuyer: () => start("buyer"), stop, isActive: () => active };
})();
