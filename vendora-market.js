/* VENDORA AI — le marché : rayons, bannières et barre du bas.
   Les photos (photo-*.jpg) se posent sur un dessin : si une photo manque, le dessin reste visible. */
(function (global) {
  "use strict";
  const svg = (box, body) => `<svg viewBox="${box}" aria-hidden="true">${body}</svg>`;
  const r = (x, y, w, h, f, rx) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx || 0}" fill="${f}"/>`;
  const c = (x, y, rad, f) => `<circle cx="${x}" cy="${y}" r="${rad}" fill="${f}"/>`;
  const p = (d, f) => `<path d="${d}" fill="${f}"/>`;
  const l = (d, s, w) => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

  /* Dessins dans un carré de 64. */
  const dress = p("M25 9l4 3h6l4-3 4 7-5 7 12 30q-18 7-36 0l12-30-5-7z", "#e5486f") + p("M26 24h12l1 4H25z", "#9d2348") + l("M28 32l-4 21M37 32l4 21", "#c13358", 1.6);
  const food = p("M9 34h46q-2 21-23 21T9 34z", "#c2642b") + `<ellipse cx="32" cy="34" rx="23" ry="7" fill="#7d3a17"/>` + c(23, 29, 8, "#e23d2c") + l("M22 21q3-4 6-2", "#2f8a3c", 3) + p("M28 33q2-17 17-17 6 7 1 14-7 7-18 3z", "#f2b33d") + l("M36 29q4-6 8-9", "#b97a17", 1.6) + c(34, 34, 6, "#58a83e") + l("M16 43h32", "#f7d9b5", 2.4);
  const beauty = r(11, 26, 17, 30, "#8a5cf6", 5) + r(15, 17, 9, 9, "#4b2aa6", 2) + l("M19.5 32v12", "#d9c8ff", 3) + r(36, 33, 15, 23, "#f0568f", 3) + r(39, 24, 9, 10, "#f7c3d6", 1) + p("M39.5 24v-10l8-5v15z", "#d8225f") + c(52, 14, 2.4, "#ffc247") + c(31, 12, 1.8, "#ffc247");
  const phone = r(17, 6, 30, 52, "#1d2340", 7) + r(20, 11, 24, 40, "#36c5f0", 3) + p("M20 40l9-10 6 7 4-4 5 6v12H20z", "#1f7ed6") + c(37, 20, 4, "#ffd35a") + r(27, 8, 10, 2, "#5b6285", 1) + c(32, 54.5, 2, "#8c93b5");
  const tv = r(7, 12, 50, 33, "#232844", 5) + r(11, 16, 42, 25, "#5b45e0", 2) + p("M27 21l13 7.500-13 7.500z", "#fff") + l("M22 54l5-9M42 54l-5-9", "#232844", 3) + l("M17 55h30", "#232844", 3);
  const appliance = r(19, 5, 28, 54, "#dfe7f2", 6) + l("M19 25h28", "#9fb0c8", 2) + l("M25 13v7M25 31v13", "#54678a", 3.4) + r(32, 36, 10, 10, "#35b6e6", 3) + l("M24 59v2M42 59v2", "#54678a", 3);
  const home = p("M13 29q0-9 9-9h20q9 0 9 9v12H13z", "#e07b39") + r(6, 31, 12, 18, "#f29a55", 6) + r(46, 31, 12, 18, "#f29a55", 6) + r(16, 37, 32, 12, "#ffb575", 3) + l("M14 50l-2 6M50 50l2 6", "#7a4320", 3.4) + l("M32 24v12", "#c2622a", 2);
  const kids = c(17, 17, 8, "#b5763f") + c(47, 17, 8, "#b5763f") + c(17, 17, 4, "#e8b98a") + c(47, 17, 4, "#e8b98a") + c(32, 34, 21, "#c98a4f") + `<ellipse cx="32" cy="42" rx="11" ry="9" fill="#f3d7b4"/>` + c(24, 30, 2.800, "#2b1b10") + c(40, 30, 2.800, "#2b1b10") + p("M28 38h8l-4 4z", "#2b1b10") + l("M32 42v3q-3 3-6 1M32 45q3 3 6 1", "#2b1b10", 1.6);
  const leisure = c(27, 30, 19, "#f08a24") + l("M8 30h38M27 11v38M14 17q11 13 0 26M40 17q-11 13 0 26", "#7a3f0a", 1.8) + r(33, 36, 24, 20, "#1f9d74", 3) + r(36, 39, 18, 14, "#fff", 1) + l("M39 43h12M39 47h12M39 51h7", "#1f9d74", 1.8);
  const car = p("M8 39l5-13q2-5 8-5h19q6 0 9 5l7 13v11H8z", "#3f6fe0") + p("M17 28q1-3 4-3h7v11H14zM32 25h8q3 0 5 3l5 8H32z", "#cfe4ff") + c(19, 50, 7, "#20263f") + c(46, 50, 7, "#20263f") + c(19, 50, 2.800, "#b9c3de") + c(46, 50, 2.800, "#b9c3de") + r(52, 39, 5, 5, "#ffd35a", 2);
  const other = p("M13 22h38l3 33q0 4-4 4H14q-4 0-4-4z", "#3f6fe0") + l("M23 27v-9q0-9 9-9t9 9v9", "#20337a", 3.6) + c(23, 30, 2.400, "#fff") + c(41, 30, 2.400, "#fff") + l("M24 43q8 7 16 0", "#fff", 3);

  /* Articles de mode : chacun son dessin, pour qu'une montre sans photo ne ressemble pas à une robe. */
  const watch = r(25, 4, 14, 16, "#7a4a2a", 3) + r(25, 44, 14, 16, "#7a4a2a", 3) + c(32, 32, 17, "#f2b33d") + c(32, 32, 13, "#fff") + l("M32 24v8l6 4", "#232844", 2.6) + r(49, 29, 4, 6, "#c98a1a", 1);
  const shoe = p("M7 42q2-16 10-19l9 8q10 7 24 8 8 2 8 9v3H8z", "#3f6fe0") + r(7, 47, 51, 7, "#fff", 3.5) + l("M27 33l-4 5M33 36l-4 5M39 38l-3 5", "#fff", 2) + l("M8 54h49", "#20337a", 2);
  const jersey = p("M22 10l-16 9 6 13 7-3v25h26V29l7 3 6-13-16-9q-3 6-10 6t-10-6z", "#f08a24") + l("M22 10q3 6 10 6t10-6", "#fff", 3) + r(19, 44, 26, 5, "#1f9d74", 1) + l("M29 28l4-3v13", "#fff", 3.4);
  const bag = p("M11 27h42l3 25q0 5-5 5H13q-5 0-5-5z", "#a8652d") + l("M22 30v-9q0-10 10-10t10 10v9", "#6b3d18", 3.6) + r(27, 36, 10, 6, "#f2b33d", 2);
  const SPECIAL = { "Bijoux et montres": watch, "Chaussures": shoe, "Maillots et tenues de sport": jersey, "Sacs": bag };

  /* id = nom du groupe dans VendoraCategories. */
  const GROUPS = [
    { id: "Mode", photo: "mode", shots: 2, cell: 0, label: "Mode", bg: "#fde6ee", art: dress },
    { id: "Nourriture", photo: "nourriture", shots: 2, cell: 1, label: "Nourriture", bg: "#fdf0d8", art: food },
    { id: "Beauté et santé", photo: "beaute", shots: 2, cell: 8, label: "Beauté", bg: "#efe7ff", art: beauty },
    { id: "Téléphones et informatique", photo: "telephones", shots: 3, cell: 2, label: "Téléphones", bg: "#def3fc", art: phone },
    { id: "TV, son et jeux", photo: "tv", shots: 5, cell: 3, label: "TV et jeux", bg: "#e6e6fb", art: tv },
    { id: "Électroménager", photo: "electro", shots: 2, cell: 4, label: "Électro", bg: "#e8eef7", art: appliance },
    { id: "Maison", photo: "maison", shots: 1, cell: 5, label: "Maison", bg: "#fdeadc", art: home },
    { id: "Enfants", photo: "enfants", shots: 2, cell: 6, label: "Enfants", bg: "#f8ecdf", art: kids },
    { id: "Culture et loisirs", photo: "loisirs", shots: 2, cell: 7, label: "Loisirs", bg: "#def4ea", art: leisure },
    { id: "Autres rayons", photo: "autres", shots: 1, cell: 9, label: "Autres", bg: "#e2ebfd", art: other }
  ];
  const OTHER = GROUPS[GROUPS.length - 1];

  function groupOf(category) {
    const known = (global.VendoraCategories?.groups || []).find(g => g[1].includes(category));
    return known ? known[0] : OTHER.id;
  }
  const info = id => GROUPS.find(g => g.id === id) || OTHER;
  const picture = g => `<span class="vm-art" style="background:${g.bg}">${svg("0 0 64 64", g.art)}</span>`;
  /* Pastille d'un rayon : sa case dans photo-rayons.jpg (10 cases côte à côte). */
  const tile = g => g.photo ? `<span class="vm-art" style="background:${g.bg}">${svg("0 0 64 64", g.art)}<i class="vm-ph" style="background-position:${(g.cell * 100 / 9).toFixed(3)}% 0"></i></span>` : picture(g);
  /* Grandes photos en tête d'un rayon, qui défilent ; vide si le rayon n'a pas encore de photo.
     Fichiers : photo-rayon-mode.jpg, photo-rayon-mode-2.jpg, … (le nombre est dans « shots »). */
  function banner(id) {
    const g = info(id);
    if (!g.photo) return "";
    const list = Array.from({ length: g.shots }, (_, i) => `photo-rayon-${g.photo}${i ? "-" + (i + 1) : ""}.jpg`);
    return `<div class="vm-rayon"><div class="vm-shots">${list.map((src, i) => `<img src="${src}" alt="" width="736" height="460"${i ? ' loading="lazy"' : ""} onerror="this.remove()">`).join("")}</div><h1>${g.id}</h1>${list.length > 1 ? `<div class="vm-dots" aria-hidden="true">${list.map((_, i) => `<i class="${i ? "" : "on"}"></i>`).join("")}</div>` : ""}</div>`;
  }
  /* Affiches et photos défilent toutes les 4 secondes ; elles attendent si le doigt vient de les toucher. */
  let touched = 0;
  ["pointerdown", "touchstart"].forEach(type => document.addEventListener(type, event => {
    if (event.target.closest?.(".vm-rayon,.vm-hero")) touched = Date.now();
  }, { passive: true }));
  setInterval(() => {
    if (document.hidden || Date.now() - touched < 8000 || global.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    document.querySelectorAll(".vm-slides,.vm-shots").forEach(box => {
      const count = box.children.length;
      if (count < 2 || !box.clientWidth) return;
      const step = box.children[1].offsetLeft - box.children[0].offsetLeft;
      const next = (Math.round(box.scrollLeft / step) + 1) % count;
      box.scrollTo({ left: next * step, behavior: "smooth" });
    });
  }, 4000);
  /* Image d'un article sans photo : un dessin, jamais la photo d'un autre produit. */
  const placeholder = category => picture(category === "Auto et moto" ? { bg: OTHER.bg, art: car } : SPECIAL[category] ? { bg: info(groupOf(category)).bg, art: SPECIAL[category] } : info(groupOf(category)));

  function tiles() {
    return `<section class="vm-sec" id="vmRayons"><div class="vm-head"><h2>Rayons</h2><button type="button" data-bz="all">Tout voir</button></div>
      <div class="vm-tiles">${GROUPS.map(g => `<button type="button" class="vm-tile" data-bz="group" data-v="${g.id}">${tile(g)}<span>${g.label}</span></button>`).join("")}</div></section>`;
  }

  /* Scènes des bannières (160 × 140). */
  const at = (x, y, s, art) => `<g transform="translate(${x} ${y}) scale(${s})">${art}</g>`;
  const bubble = (x, y, rad, art, s) => c(x, y, rad, "#fff") + at(x - 32 * s, y - 32 * s, s, art);
  const sceneMarket = c(90, 74, 64, "rgba(255,255,255,.12)") + bubble(62, 52, 34, dress, .82) + bubble(120, 42, 28, phone, .66) + bubble(112, 101, 36, food, .9) + bubble(46, 112, 23, beauty, .54) + c(148, 80, 5, "#ffd35a") + c(24, 74, 3.500, "#ffd35a") + c(86, 12, 3, "#7ee9ff");
  const scenePay = c(90, 74, 64, "rgba(255,255,255,.12)") + r(34, 56, 84, 62, "#d99a55", 6) + r(34, 56, 84, 16, "#b97a35", 6) + r(68, 56, 16, 62, "#f6d9ae") + c(116, 52, 26, "#ffd35a") + c(116, 52, 19, "#f4b221") + l("M106 52l7 7 13-14", "#fff", 5) + r(20, 98, 46, 28, "#2fbf87", 4) + c(43, 112, 8, "#d8fff0") + c(132, 112, 10, "#ffd35a") + c(146, 100, 7, "#f4b221");
  const sceneSell = c(90, 74, 64, "rgba(255,255,255,.14)") + r(36, 60, 92, 60, "#fff", 4) + p("M28 62l10-30h88l10 30z", "#ff6b3d") + l("M28 62q9 14 18 0q9 14 18 0q9 14 18 0q9 14 18 0q9 14 18 0q9 14 18 0", "#ffb59c", 6) + p("M58 32h16l-3 30H52zM94 32h16l6 30H97z", "#fff") + r(48, 82, 26, 38, "#5b45e0", 3) + r(84, 82, 32, 22, "#bfeaff", 3) + c(68, 102, 2.500, "#fff") + l("M20 120h124", "#fff", 4) + c(142, 36, 4, "#ffd35a");

  const sceneBrands = c(90, 74, 64, "rgba(255,255,255,.1)") + [0, 1, 2].map(i => [0, 1, 2].map(j => r(40 + i * 34, 24 + j * 34, 29, 29, (i + j) % 2 ? "#ffd35a" : "#fff", 7)).join("")).join("");
  const SLIDES = [
    { tone: "a", photo: "marche", title: "Le marché des boutiques d’ici", text: "Commandez sans créer de compte.", button: "Voir les articles", act: "all", scene: sceneMarket },
    { tone: "b", photo: "livraison", title: "Payez à la réception", text: "Vous payez quand l’article arrive.", button: "Voir les boutiques", act: "menu-go", v: "stores", scene: scenePay },
    { tone: "c", photo: "vendeur", title: "Vous vendez ?", text: "Ouvrez votre boutique en ligne.", button: "Vendre", act: "sell", scene: sceneSell },
    { tone: "d", photo: "marques", title: "Le marché des marques", text: "Chaque marque a son espace.", button: "Entrer", act: "brand", v: "*", whole: true, scene: sceneBrands }
  ];
  function hero() {
    return `<section class="vm-hero" aria-label="À la une"><div class="vm-slides">${SLIDES.map(s => `<div class="vm-slide ${s.tone}"${s.whole ? ` data-bz="${s.act}" data-v="${s.v}"` : ""}><div class="vm-txt"><h2>${s.title}</h2><p>${s.text}</p><button type="button" data-bz="${s.act}" data-v="${s.v || ""}">${s.button}</button></div>${svg("0 0 160 140", s.scene)}${s.photo ? `<img class="vm-photo" src="photo-banniere-${s.photo}.jpg" alt="" onerror="this.remove()">` : ""}</div>`).join("")}</div>
      <div class="vm-dots" aria-hidden="true">${SLIDES.map((s, i) => `<i class="${i ? "" : "on"}"></i>`).join("")}</div></section>`;
  }
  document.addEventListener("scroll", event => {
    const box = event.target;
    if (!box.classList || !(box.classList.contains("vm-slides") || box.classList.contains("vm-shots"))) return;
    const index = Math.round(box.scrollLeft / Math.max(1, box.clientWidth));
    box.parentNode.querySelectorAll(".vm-dots i").forEach((dot, i) => dot.classList.toggle("on", i === index));
  }, true);

  const ico = d => svg("0 0 24 24", l(d, "currentColor", 1.9));
  const NAV = [
    { id: "home", label: "Accueil", icon: ico("M3 11l9-7 9 7v9h-6v-6H9v6H3z") },
    { id: "rayons", label: "Rayons", icon: ico("M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z") },
    { id: "stores", label: "Boutiques", icon: ico("M4 4h16l1 5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM5 12v8h14v-8") },
    { id: "track", label: "Ma commande", icon: ico("M12 3l8 4v10l-8 4-8-4V7zM4 7l8 4 8-4M12 11v10") }
  ];
  function nav(active) {
    const el = document.getElementById("vmNav");
    if (!el) return;
    el.hidden = active === null;
    el.innerHTML = NAV.map(n => `<button type="button" data-bz="${n.id === "rayons" ? "rayons" : "menu-go"}" data-v="${n.id}" ${n.id === active ? 'class="on" aria-current="page"' : ""}>${n.icon}<span>${n.label}</span></button>`).join("");
  }

  /* Rayon « Marques » : la marque est lue dans le NOM de l'article (aucune donnée nouvelle).
     Aucun logo n'est dessiné : les marques ne sont pas partenaires de VENDORA. */
  const BRANDS = [
    ["Jordan", "jordan"], ["Nike", "nike"], ["Adidas", "adidas"], ["Puma", "puma"], ["New Balance", "new ?balance"], ["Lacoste", "lacoste"],
    ["Reebok", "reebok"], ["Converse", "converse"], ["Apple", "apple|iphone|ipad|airpods"], ["Samsung", "samsung"], ["Tecno", "tecno"],
    ["Infinix", "infinix"], ["Itel", "itel"], ["Xiaomi", "xiaomi|redmi"], ["Sony", "sony|playstation|ps4|ps5"], ["LG", "lg"], ["Under Armour", "under ?armour"], ["Oraimo", "oraimo"]
  ];
  const plain = text => String(text || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  /* « Coque pour iPhone », « style Nike » ou « copie » ne sont pas des articles de la marque. */
  function brandOf(name) {
    const n = plain(name);
    if (/\b(copie|replique|imitation|contrefacon|inspiree?)\b/.test(n)) return "";
    const found = BRANDS.find(b => new RegExp("\\b(" + b[1] + ")\\b").test(n) && !new RegExp("\\b(pour|compatible|type|style|facon|genre)\\s+(\\S+\\s+)?(" + b[1] + ")\\b").test(n));
    return found ? found[0] : "";
  }
  /* Le second marché : les marques en carreaux, trois par rangée. Les logos sont réunis dans
     photo-marques.jpg (6 colonnes, 3 lignes, dans l'ordre ci-dessous) ; sans ce fichier, le nom reste visible. */
  const FIRST = ["Nike", "Adidas", "Jordan", "Puma", "New Balance", "Lacoste", "Reebok", "Converse", "Under Armour", "Apple", "Samsung", "Tecno", "Infinix", "Itel", "Xiaomi", "Oraimo", "Sony", "LG"];
  const logo = name => { const i = FIRST.indexOf(name); return i < 0 ? "" : `<i class="vm-logo" style="background-position:${(i % 6) * 20}% ${Math.floor(i / 6) * 50}%"></i>`; };
  function brandMarket(products) {
    const count = {};
    products.forEach(x => { const b = brandOf(x.name); if (b) count[b] = (count[b] || 0) + 1; });
    return `<div class="vm-cover"><img src="photo-couverture-marques.jpg" alt="" onerror="this.remove()"><h1>Le marché des marques</h1></div>
      <p class="vm-brandnote">VENDORA n’est pas partenaire de ces marques.</p>
      <div class="vm-brands">${FIRST.map(b => `<button type="button" class="vm-brand" data-bz="brand" data-v="${b}" aria-label="${b}${count[b] ? ", " + count[b] + " article(s)" : ""}"><b>${b}</b>${logo(b)}${count[b] ? `<small>${count[b]}</small>` : ""}</button>`).join("")}</div>`;
  }
  const ORDER = ["Chaussures", "Maillots et tenues de sport", "Vêtements", "Sacs", "Bijoux et montres"];
  const rank = c => { const i = ORDER.indexOf(c); return i < 0 ? ORDER.length : i; };
  /* L'espace d'une marque : son enseigne, puis un rayon par type d'article. */
  function brandHead(name, total) {
    return `<div class="vm-brandhead">${logo(name)}<h1>${name}</h1><p>${total ? total + " article" + (total > 1 ? "s" : "") : "Bientôt disponible"}</p></div>
      <p class="vm-brandnote">Marque indiquée par le vendeur : vérifiez l’article avant de payer.</p>`;
  }
  function brandShelves(list, card) {
    const by = {};
    list.forEach(x => { (by[x.category] = by[x.category] || []).push(x); });
    return Object.keys(by).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, "fr")).map(c =>
      `<section class="vm-sec vm-shelf"><div class="vm-head"><h2>${placeholder(c)}<span>${String(c).replace(/[&<>"]/g, "")}</span></h2><em>${by[c].length}</em></div><div class="bz-grid">${by[c].map(card).join("")}</div></section>`).join("");
  }
  function brandEmpty(name) {
    return `<div class="vm-empty"><p>Vous vendez du ${name} original ?<br>Écrivez « ${name} » dans le nom de l’article.</p><button type="button" class="bz-btn primary" data-bz="sell">Vendre</button></div>`;
  }

  global.VendoraMarket = { groupOf, info, placeholder, banner, tiles, hero, nav, brandOf, brandMarket, brandHead, brandShelves, brandEmpty };
})(window);
