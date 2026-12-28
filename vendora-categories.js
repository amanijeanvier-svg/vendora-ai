/* VENDORA AI — catégories de produits : une seule par produit, avec « Autre (je précise) ».
   La base enregistre un simple texte : les anciennes catégories restent valables. */
(function (global) {
  "use strict";
  const GROUPS = [
    ["Mode", ["Vêtements", "Chaussures", "Maillots et tenues de sport", "Sacs", "Accessoires", "Bijoux et montres", "Lunettes", "Pagnes et tissus"]],
    ["Nourriture", ["Vivres (igname, riz, attiéké)", "Fruits et légumes", "Plats cuisinés", "Poissons et viandes", "Épices et condiments", "Pâtisseries et douceurs", "Boissons", "Alimentation et boissons"]],
    ["Beauté et santé", ["Beauté et cosmétiques", "Parfums", "Cheveux et perruques", "Hygiène et bien-être"]],
    ["Téléphones et informatique", ["Téléphones et tablettes", "Ordinateurs", "Accessoires téléphone et informatique"]],
    ["TV, son et jeux", ["Télévisions", "Audio et son", "Jeux vidéo et consoles", "Photo et caméras"]],
    ["Électroménager", ["Réfrigérateurs et congélateurs", "Machines à laver", "Fers à repasser", "Ventilateurs et climatiseurs", "Petit électroménager", "Cuisinières et fours"]],
    ["Maison", ["Meubles", "Décoration", "Cuisine et vaisselle", "Literie et linge de maison", "Outils et bricolage", "Énergie et solaire"]],
    ["Enfants", ["Bébé et puériculture", "Jouets", "Vêtements enfants"]],
    ["Culture et loisirs", ["Livres", "Fournitures scolaires et bureau", "Sport et fitness", "Instruments de musique", "Art et artisanat"]],
    ["Autres rayons", ["Auto et moto", "Animaux", "Jardin et agriculture"]]
  ];
  const ALL = GROUPS.flatMap(g => g[1]);
  const CUSTOM = "__autre";
  const $ = id => document.getElementById(id);
  const plain = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

  function fill() {
    const select = $("productCategory");
    if (!select) return;
    select.replaceChildren();
    GROUPS.forEach(([label, list]) => {
      const group = document.createElement("optgroup");
      group.label = label;
      list.forEach(name => group.append(new Option(name, name)));
      select.append(group);
    });
    select.append(new Option("Autres", "Autres"), new Option("Autre (je précise)", CUSTOM));
    select.options[0].defaultSelected = true;
    const input = document.createElement("input");
    input.id = "productCategoryCustom"; input.type = "text"; input.maxLength = 30; input.hidden = true;
    input.placeholder = "Écrivez votre catégorie (ex. : Matelas)";
    input.setAttribute("aria-label", "Ma catégorie");
    input.style.marginTop = "8px";
    select.after(input);
    select.addEventListener("change", () => { input.hidden = select.value !== CUSTOM; if (!input.hidden) input.focus(); });
  }
  function set(category) {
    const select = $("productCategory"), input = $("productCategoryCustom");
    if (!select || !input) return;
    const value = String(category || "").trim();
    const known = !value || value === "Autres" || ALL.includes(value);
    select.value = !value ? ALL[0] : known ? value : CUSTOM;
    input.value = known ? "" : value;
    input.hidden = known;
  }
  function get() {
    const select = $("productCategory"), input = $("productCategoryCustom");
    if (!select) return "Autres";
    if (select.value !== CUSTOM) return select.value || "Autres";
    const text = input.value.replace(/\s+/g, " ").trim().slice(0, 30);
    if (!text) return "Autres";
    /* « sacs » écrit à la main rejoint la catégorie « Sacs » au lieu d'en créer un doublon. */
    return ALL.find(name => plain(name) === plain(text)) || text.charAt(0).toUpperCase() + text.slice(1);
  }
  /* Le filtre du vendeur ne propose que les catégories qu'il utilise. */
  function filter() {
    const select = $("productCategoryFilter");
    if (!select || typeof data === "undefined") return;
    const list = [...new Set((data.products || []).map(p => p.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));
    const current = select.value;
    if (select.dataset.sig === list.join("|")) return;
    select.dataset.sig = list.join("|");
    select.replaceChildren(new Option("Toutes les catégories", ""), ...list.map(name => new Option(name, name)));
    select.value = list.includes(current) ? current : "";
  }

  fill();
  const toolbar = $("productCategoryFilter");
  if (toolbar) { toolbar.addEventListener("pointerdown", filter); toolbar.addEventListener("focus", filter); }
  global.VendoraCategories = { set, get, filter, groups: GROUPS };
})(window);
