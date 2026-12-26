/* VENDORA AI — Studio publicitaire : affiche prête à partager + textes de vente.
   Règle : l'affiche n'affirme que ce qui est vrai dans la boutique (prix, stock, tailles, livraison, paiement).
   Tout est fabriqué sur le téléphone ; rien n'est envoyé à un service extérieur. */
(function (global) {
  "use strict";
  const $ = id => document.getElementById(id);
  const st = { photo: null, own: false, photoUrl: "", product: null, blob: null, captions: [], run: 0 };
  const TITLE = '"Bricolage Grotesque", Inter, "Segoe UI", sans-serif';
  const BODY = 'Inter, "Segoe UI", Roboto, sans-serif';

  const HEADLINES = {
    promotion: ["OFFRE DU MOMENT", "PRIX À SAISIR", "C'EST LE MOMENT"],
    nouveaute: ["VIENT D'ARRIVER", "NOUVEAU CHEZ NOUS", "TOUT FRAIS"],
    vente: ["DISPONIBLE MAINTENANT", "IL VOUS LE FAUT", "COMMANDEZ LE VÔTRE"],
    premium: ["LA CLASSE, SIMPLEMENT", "FAITES LA DIFFÉRENCE", "CHOISI POUR VOUS"]
  };
  const THEMES = {
    choc: { bg: "#FFD100", ink: "#141414", accent: "#E5231B", onAccent: "#FFFFFF", band: "#141414", onBand: "#FFFFFF", cta: "#1FAF54" },
    marche: { bg: "#0B6B52", ink: "#FFFFFF", accent: "#FFB020", onAccent: "#1B1B1B", band: "#FFF8EC", onBand: "#17271F", cta: "#E8591C" },
    chic: { bg: "#17131F", ink: "#F6EEDC", accent: "#D8B46A", onAccent: "#17131F", band: "#17131F", onBand: "#F6EEDC", cta: "#D8B46A" },
    epure: { bg: "#FFFFFF", ink: "#16161D", accent: "#5B45E0", onAccent: "#FFFFFF", band: "#FFFFFF", onBand: "#16161D", cta: "#16161D" }
  };

  const fcfa = n => Math.round(Number(n)).toLocaleString("fr-FR").replace(/\u202f/g, "\u00a0") + " FCFA";
  const store = () => (typeof data !== "undefined" && data.store) || {};
  const products = () => (typeof data !== "undefined" && Array.isArray(data.products) ? data.products : []);
  const toast = (m, t) => { if (typeof showToast === "function") showToast(m, t); };

  /* ---------- Informations vraies tirées de la boutique et du produit ---------- */
  function facts(product) {
    const s = store(), out = { chips: [], stock: null, sizes: [], colors: [] };
    let stockChip = "";
    if (product) {
      const variants = (product.variants || []).filter(v => Number(v.stock) > 0);
      out.stock = Number(product.stock);
      const uniq = list => [...new Set(list.map(x => String(x || "").trim()).filter(Boolean))];
      const split = text => String(text || "").split(/[,;/]+/);
      out.sizes = uniq(product.variants && product.variants.length ? variants.map(v => v.size) : split(product.sizes));
      out.colors = uniq(product.variants && product.variants.length ? variants.map(v => v.color) : split(product.colors));
      if (out.stock > 0 && out.stock <= 5) stockChip = "Plus que " + out.stock + " en stock";
      if (out.sizes.length) out.chips.push("Tailles : " + out.sizes.slice(0, 6).join(", "));
      if (out.colors.length > 1) out.chips.push(out.colors.length + " couleurs");
    }
    const pays = Array.isArray(s.acceptedPayments) ? s.acceptedPayments : [];
    if (pays.includes("cash_on_delivery")) out.chips.push("Payez à la livraison");
    if (Number(s.freeDeliveryAbove) > 0) out.chips.push("Livraison offerte dès " + fcfa(s.freeDeliveryAbove));
    else if (Number(s.deliveryFee) > 0) out.chips.push("Livraison " + fcfa(s.deliveryFee));
    /* Le plus décisif d'abord : la rareté, puis le paiement à la réception. */
    const pay = out.chips.indexOf("Payez à la livraison");
    if (pay > 0) out.chips.unshift(...out.chips.splice(pay, 1));
    if (stockChip) out.chips.unshift(stockChip);
    return out;
  }
  function shopLink() {
    const s = store();
    if (!s.slug || typeof publicBaseUrl !== "function") return "";
    return publicBaseUrl() + "#m/boutique/" + encodeURIComponent(s.slug);
  }

  /* ---------- Lecture du formulaire ---------- */
  function form() {
    const name = $("adProduct").value.trim();
    const price = Number($("adPrice").value);
    const old = Number($("adOldPrice").value);
    const type = $("adType").value;
    const custom = $("adHeadline").value.trim();
    const discount = old > price && price > 0 ? Math.round((1 - price / old) * 100) : 0;
    const list = HEADLINES[type] || HEADLINES.vente;
    let headline = custom || list[st.run % list.length];
    if (!custom && type === "promotion" && discount >= 5) headline = "PROMO -" + discount + " %";
    return { name, price, old: discount ? old : 0, discount, type, headline, style: $("adStyle").value, format: $("adFormat").value, network: $("adNetwork").value };
  }

  /* ---------- Photo ---------- */
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("image"));
      img.src = src;
    });
  }
  /* Les photos en ligne passent par un téléchargement, sinon le navigateur refuse d'enregistrer l'affiche. */
  async function photoFrom(src) {
    if (!src) return null;
    if (/^(data|blob):/.test(src)) return loadImage(src);
    const response = await fetch(src, { mode: "cors", cache: "reload" });
    if (!response.ok) throw new Error("image");
    const url = URL.createObjectURL(await response.blob());
    try { return await loadImage(url); } finally { URL.revokeObjectURL(url); }
  }

  /* ---------- Outils de dessin ---------- */
  function round(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function box(c, x, y, w, h, r, color) { c.fillStyle = color; round(c, x, y, w, h, r); c.fill(); }
  const font = (weight, size, family) => weight + " " + size + "px " + family;
  function lines(c, text, width) {
    const out = [];
    let line = "";
    for (const word of String(text).split(/\s+/)) {
      const next = line ? line + " " + word : word;
      if (line && c.measureText(next).width > width) { out.push(line); line = word; } else line = next;
    }
    if (line) out.push(line);
    return out;
  }
  /* Texte le plus grand possible qui tient dans la largeur et le nombre de lignes. */
  function fit(c, text, width, max, min, maxLines, weight, family) {
    for (let size = max; size >= min; size -= 4) {
      c.font = font(weight, size, family);
      const l = lines(c, text, width);
      if (l.length <= maxLines && l.every(x => c.measureText(x).width <= width)) return { size, lines: l };
    }
    c.font = font(weight, min, family);
    const l = lines(c, text, width).slice(0, maxLines);
    l[l.length - 1] = l[l.length - 1].replace(/.{2}$/, "") + "…";
    return { size: min, lines: l };
  }
  function write(c, f, x, y, weight, family, color, lineGap) {
    c.fillStyle = color; c.font = font(weight, f.size, family);
    f.lines.forEach((l, i) => c.fillText(l, x, y + i * f.size * (lineGap || 1.04)));
  }
  function cover(c, img, x, y, w, h, zoom) {
    const k = Math.max(w / img.width, h / img.height) * (zoom || 1);
    c.drawImage(img, x + (w - img.width * k) / 2, y + (h - img.height * k) / 2, img.width * k, img.height * k);
  }
  /* La photo entière reste visible ; le fond est la même photo, floutée. */
  function drawPhoto(c, img, x, y, w, h, r, theme, name) {
    c.save(); round(c, x, y, w, h, r); c.clip();
    if (!img) {
      c.fillStyle = theme.accent; c.fillRect(x, y, w, h);
      c.textAlign = "center";
      const f = fit(c, name.toUpperCase(), w - 120, 150, 60, 3, 800, TITLE);
      write(c, f, x + w / 2, y + h / 2 - (f.lines.length - 1) * f.size / 2 + f.size / 3, 800, TITLE, theme.onAccent);
    } else {
      c.fillStyle = "#e9e6df"; c.fillRect(x, y, w, h);
      if ("filter" in c) c.filter = "blur(36px) brightness(0.88)";
      cover(c, img, x, y, w, h, 1.15);
      c.filter = "none";
      const loss = 1 - Math.min(w / img.width, h / img.height) / Math.max(w / img.width, h / img.height);
      if (loss < 0.14) cover(c, img, x, y, w, h);
      else { const k = Math.min(w / img.width, h / img.height); c.drawImage(img, x + (w - img.width * k) / 2, y + (h - img.height * k) / 2, img.width * k, img.height * k); }
    }
    c.restore();
  }
  /* Étiquette de prix ronde, posée sur la photo. */
  function priceBurst(c, cx, cy, r, ad, theme) {
    c.save(); c.translate(cx, cy); c.rotate(-0.14);
    c.shadowColor = "rgba(0,0,0,.3)"; c.shadowBlur = 28; c.shadowOffsetY = 10;
    c.fillStyle = theme.accent; c.beginPath();
    for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, rr = i % 2 ? r : r * 0.92; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    c.closePath(); c.fill(); c.shadowColor = "transparent";
    c.textAlign = "center"; c.fillStyle = theme.onAccent;
    const [amount, unit] = [fcfa(ad.price).replace(/\s*FCFA$/, ""), "FCFA"];
    if (ad.old) {
      c.font = font(600, Math.round(r * 0.19), BODY);
      const t = fcfa(ad.old); c.fillText(t, 0, -r * 0.34);
      const w = c.measureText(t).width; c.fillRect(-w / 2 - 6, -r * 0.34 - r * 0.07, w + 12, Math.max(5, r * 0.028));
    }
    const f = fit(c, amount, r * 1.5, Math.round(r * 0.56), 30, 1, 800, TITLE);
    c.fillText(f.lines[0], 0, ad.old ? r * 0.17 : r * 0.1);
    c.font = font(700, Math.round(r * 0.22), BODY); c.fillText(unit, 0, ad.old ? r * 0.45 : r * 0.4);
    c.restore();
  }
  function chips(c, list, x, y, width, theme, onDark, center, maxRows) {
    c.font = font(700, 33, BODY);
    const rows = [[]];
    let used = 0;
    for (const text of list) {
      const w = c.measureText(text).width + 52;
      if (used + w > width && rows[rows.length - 1].length) { if (rows.length === (maxRows || 2)) break; rows.push([]); used = 0; }
      rows[rows.length - 1].push({ text, w }); used += w + 14;
    }
    rows.forEach((row, i) => {
      if (!row.length) return;
      let cx = center ? x + (width - row.reduce((n, b) => n + b.w + 14, -14)) / 2 : x;
      row.forEach(b => {
        box(c, cx, y + i * 76, b.w, 62, 31, onDark ? "rgba(255,255,255,.14)" : "rgba(0,0,0,.08)");
        c.textAlign = "left"; c.fillStyle = onDark ? "#fff" : theme.onBand; c.font = font(700, 33, BODY);
        c.fillText(b.text, cx + 26, y + i * 76 + 43);
        cx += b.w + 14;
      });
    });
    return list.length ? rows.length * 76 : 0;
  }
  /* Bas de l'affiche : bouton de commande, numéro et boutique. */
  function footer(c, W, H, theme, outline) {
    const s = store();
    const x = 60, w = W - 120, y = H - 236;
    if (outline) { c.strokeStyle = theme.cta; c.lineWidth = 4; round(c, x, y, w, 128, 64); c.stroke(); }
    else box(c, x, y, w, 128, 64, theme.cta);
    c.textAlign = "center"; c.fillStyle = outline ? theme.cta : "#fff";
    const call = s.phone ? "Commandez : " + s.phone : "Commandez dès maintenant";
    const f = fit(c, call, w - 80, 56, 34, 1, 800, TITLE);
    write(c, f, W / 2, y + 64 + f.size * 0.35, 800, TITLE, outline ? theme.cta : "#fff");
    const who = [s.name || "Ma boutique", s.city].filter(Boolean).join("  •  ");
    const g = fit(c, who, w, 38, 26, 1, 700, BODY);
    write(c, g, W / 2, H - 60, 700, BODY, theme.onBand);
  }

  /* ---------- Les quatre affiches ---------- */
  function paint(canvas, ad, img, info) {
    const W = 1080, H = ad.format === "story" ? 1920 : 1350, story = H > 1350;
    canvas.width = W; canvas.height = H;
    const c = canvas.getContext("2d");
    const theme = THEMES[ad.style] || THEMES.choc;
    c.textBaseline = "alphabetic";
    c.fillStyle = theme.bg; c.fillRect(0, 0, W, H);
    const chipList = info.chips.slice(0, 4);

    if (ad.style === "epure") {
      const ph = story ? 1240 : 790;
      drawPhoto(c, img, 0, 0, W, ph, 0, theme, ad.name);
      c.font = font(800, 40, BODY);
      const tag = ad.headline, tw = Math.min(c.measureText(tag).width + 70, W - 120);
      box(c, 50, 50, tw, 82, 41, theme.accent);
      c.textAlign = "left"; write(c, fit(c, tag, tw - 60, 40, 24, 1, 800, BODY), 85, 105, 800, BODY, theme.onAccent);
      const f = fit(c, ad.name, W - 120, 76, 44, 2, 800, TITLE);
      write(c, f, 60, ph + 90, 800, TITLE, theme.ink);
      let y = ph + 90 + (f.lines.length - 1) * f.size * 1.04 + 108;
      const p = fcfa(ad.price);
      c.font = font(800, 92, TITLE); c.fillStyle = theme.accent; c.fillText(p, 60, y);
      if (ad.old) {
        const x = 60 + c.measureText(p).width + 34;
        c.font = font(600, 40, BODY); c.fillStyle = "#8a8a96"; const t = fcfa(ad.old);
        c.fillText(t, x, y - 8); c.fillRect(x, y - 22, c.measureText(t).width, 4);
      }
      if (y + 40 + 140 < H - 250) chips(c, chipList, 60, y + 40, W - 120, theme, false, false);
      else chips(c, chipList.slice(0, 2), 60, y + 30, W - 120, theme, false, false);
      footer(c, W, H, theme, false);
      return;
    }

    let top = 0;
    if (ad.style === "marche") {
      /* Auvent de marché : le même que celui de V-BOT. */
      for (let i = 0; i < 9; i++) {
        c.fillStyle = i % 2 ? "#FFF8EC" : "#E8591C";
        c.fillRect(i * 120, 0, 120, 78);
        c.beginPath(); c.arc(i * 120 + 60, 78, 60, 0, Math.PI); c.fill();
      }
      top = 140;
    }
    if (ad.style === "chic") {
      c.strokeStyle = theme.accent; c.lineWidth = 3; c.strokeRect(28, 28, W - 56, H - 56);
      top = 40;
    }
    c.textAlign = "center";
    const chic = ad.style === "chic";
    const family = chic ? 'Georgia, "Times New Roman", serif' : TITLE;
    const head = fit(c, ad.headline, W - 110, chic ? (story ? 76 : 66) : (story ? 118 : 92), 46, 2, chic ? 400 : 800, family);
    let y = top + (story ? 70 : 24) + head.size;
    write(c, head, W / 2, y, chic ? 400 : 800, family, chic ? theme.accent : theme.ink);
    y += (head.lines.length - 1) * head.size * 1.04 + 40;

    const reserved = story ? 620 : 500;
    const ph = H - y - reserved;
    const px = chic ? 90 : 60, pw = W - px * 2;
    c.save(); c.shadowColor = "rgba(0,0,0,.28)"; c.shadowBlur = 34; c.shadowOffsetY = 14; box(c, px, y, pw, ph, chic ? 6 : 40, "#fff"); c.restore();
    drawPhoto(c, img, px + 10, y + 10, pw - 20, ph - 20, chic ? 2 : 32, theme, ad.name);
    priceBurst(c, W - 225, y + ph - 40, story ? 190 : 165, ad, theme);

    c.textAlign = "left";
    const name = fit(c, ad.name, W - 120 - 370, story ? 66 : 52, 34, 2, chic ? 400 : 800, family);
    write(c, name, 60, y + ph + (story ? 92 : 68), chic ? 400 : 800, family, theme.ink);
    if (chipList.length) chips(c, chipList, 60, H - (story ? 436 : 356), W - 120, theme, ad.style !== "choc", false, story ? 2 : 1);
    if (ad.style === "choc") { c.fillStyle = theme.band; c.fillRect(0, H - 270, W, 270); footer(c, W, H, { cta: theme.cta, onBand: theme.onBand }, false); }
    else footer(c, W, H, { cta: theme.cta, onBand: theme.ink }, chic);
  }

  /* ---------- Textes de vente ---------- */
  function hashtags(ad) {
    const s = store(), product = st.product;
    const clean = t => "#" + String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "");
    const list = [s.city && clean(s.city), product && product.category && product.category !== "Autres" && clean(product.category), "#CoteDIvoire", s.name && clean(s.name), ad.type === "nouveaute" ? "#Nouveaute" : "#BonPlan"];
    return [...new Set(list.filter(x => x && x.length > 2))].join(" ");
  }
  function captions(ad, info) {
    const s = store(), name = ad.name, shop = s.name || "notre boutique", link = shopLink();
    const wa = ad.network === "WhatsApp";
    const b = t => (wa ? "*" + t + "*" : t);
    const price = ad.old ? "Au lieu de " + fcfa(ad.old) + ", il est à " + b(fcfa(ad.price)) + " (-" + ad.discount + " %)" : "Prix : " + b(fcfa(ad.price));
    const proofs = info.chips.map(x => "✅ " + x).join("\n");
    const order = s.phone ? "📲 Écrivez « JE VEUX » au " + s.phone : "📲 Écrivez-nous « JE VEUX »";
    const where = !link ? "" : ad.network === "Instagram" || ad.network === "TikTok" ? "🛒 Boutique en ligne : lien dans notre bio." : "🛒 Commandez en ligne ici : " + link;
    const tags = wa ? "" : hashtags(ad);
    const stock = info.stock > 0 && info.stock <= 5 ? "Il n'en reste que " + info.stock + " : le premier qui écrit est servi." : "Réservez le vôtre aujourd'hui.";
    const join = parts => parts.filter(Boolean).join("\n\n");
    const hook = { promotion: "🔥 " + b("Bon prix sur " + name + " !"), nouveaute: "✨ " + b(name + " vient d'arriver !"), vente: "🛍️ " + b(name + " est disponible !"), premium: "💎 " + b(name + " : la différence se voit.") }[ad.type];
    return [
      { label: "Donner envie", text: join([hook, "Imaginez-vous avec : on vous demandera forcément où vous l'avez trouvé 😍", price, proofs, stock, order, where, tags]) },
      { label: "Court et direct", text: join([hook, price, order, where, tags]) },
      { label: "Question qui accroche", text: join(["👀 " + b("Vous cherchiez " + name + " à bon prix ?"), "Ne cherchez plus : " + shop + (s.city ? " (" + s.city + ")" : "") + " l'a pour vous.", price, proofs, order, where, tags]) }
    ];
  }

  /* ---------- Écran ---------- */
  function fillProducts() {
    const select = $("adSource");
    if (!select) return;
    const list = products(), current = select.value;
    const signature = list.map(p => p.id + p.name + p.price).join("|");
    if (select.dataset.sig === signature) return;
    select.dataset.sig = signature;
    select.replaceChildren(new Option(list.length ? "Choisir un de mes produits…" : "Aucun produit : remplissez à la main", ""));
    list.forEach(p => select.add(new Option(p.name + " — " + fcfa(p.price), p.id)));
    select.value = list.some(p => p.id === current) ? current : "";
  }
  function pickProduct() {
    const product = products().find(p => p.id === $("adSource").value) || null;
    st.product = product; st.photo = null; st.own = false; st.photoUrl = "";
    $("adPhoto").value = "";
    if (!product) return;
    $("adProduct").value = product.name;
    $("adPrice").value = product.price;
    $("adOldPrice").value = "";
    st.photoUrl = (product.images && product.images[0]) || product.image || "";
  }
  async function pickPhoto() {
    const file = $("adPhoto").files[0];
    if (!file) return;
    if (!/^image\//.test(file.type)) return toast("Veuillez choisir une image.", "error");
    const url = URL.createObjectURL(file);
    try { st.photo = await loadImage(url); st.own = true; } catch (e) { st.photo = null; st.own = false; toast("Impossible de lire cette image.", "error"); }
    finally { URL.revokeObjectURL(url); }
  }

  function showCaption(index) {
    const area = $("generatedAdText");
    if (!area) return;
    area.value = st.captions[index].text;
    document.querySelectorAll("[data-ad-caption]").forEach(b => b.setAttribute("aria-pressed", String(Number(b.dataset.adCaption) === index)));
  }

  async function generate() {
    const ad = form();
    if (!ad.name || !Number.isFinite(ad.price) || ad.price <= 0) return toast("Indiquez un produit et un prix valide.", "error");
    if ($("adOldPrice").value && !ad.old) toast("L'ancien prix doit être plus grand que le prix actuel : il n'est pas affiché.", "error");
    const button = $("adGenerate");
    if (button.disabled) return;
    button.disabled = true;
    try {
      /* Si le nom ou le prix ont été changés à la main, ce n'est plus le produit choisi. */
      if (st.product && st.product.name !== ad.name) { st.product = null; st.photoUrl = ""; $("adSource").value = ""; if (!st.own) st.photo = null; }
      if (!st.photo && st.photoUrl) {
        try { st.photo = await photoFrom(st.photoUrl); }
        catch (e) { toast("La photo du produit n'a pas pu être chargée : ajoutez-la avec « Autre photo ».", "error"); }
      }
      try { await Promise.race([Promise.all([document.fonts.load('800 80px "Bricolage Grotesque"'), document.fonts.ready]), new Promise(r => setTimeout(r, 1500))]); } catch (e) { /* police de secours */ }
      const info = facts(st.product);
      const canvas = document.createElement("canvas");
      paint(canvas, ad, st.photo, info);
      st.blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.92));
      st.captions = captions(ad, info);
      st.run++;

      const preview = $("adPreview");
      canvas.className = "ad-poster";
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", "Affiche : " + ad.headline + ", " + ad.name + ", " + fcfa(ad.price));
      const tabs = document.createElement("div");
      tabs.className = "ad-tabs";
      st.captions.forEach((item, i) => {
        const b = document.createElement("button");
        b.type = "button"; b.dataset.adCaption = i; b.textContent = item.label;
        b.addEventListener("click", () => showCaption(i));
        tabs.append(b);
      });
      const area = document.createElement("textarea");
      area.id = "generatedAdText"; area.rows = 10; area.setAttribute("aria-label", "Texte de la publicité (modifiable)");
      preview.replaceChildren(canvas);
      if (!st.photo) {
        const note = document.createElement("p");
        note.className = "ad-note";
        note.textContent = "Ajoutez une photo du produit : une affiche avec photo donne beaucoup plus envie d'acheter.";
        preview.append(note);
      }
      preview.append(tabs, area);
      showCaption(0);
      $("adActions").hidden = false;
      preview.scrollIntoView({ behavior: "smooth", block: "start" });
      toast("Votre affiche est prête.");
    } finally {
      button.disabled = false;
    }
  }

  const fileName = () => "affiche-" + ($("adProduct").value.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "vendora") + ".jpg";
  function download() {
    if (!st.blob) return toast("Générez d'abord une publicité.", "error");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(st.blob); a.download = fileName();
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast("Affiche enregistrée dans vos téléchargements.");
  }
  async function share() {
    if (!st.blob) return toast("Générez d'abord une publicité.", "error");
    const file = new File([st.blob], fileName(), { type: "image/jpeg" });
    const text = $("generatedAdText") ? $("generatedAdText").value : "";
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], text }); return; }
      catch (e) { if (e && e.name === "AbortError") return; }
    }
    download();
    toast("Partage direct impossible ici : envoyez l'image téléchargée, puis collez le texte.");
  }
  function copy() {
    const area = $("generatedAdText");
    if (!area) return toast("Générez d'abord une publicité.", "error");
    copyText(area.value);
  }

  function init() {
    if (!$("adSource")) return;
    $("adSource").addEventListener("change", pickProduct);
    $("adPhoto").addEventListener("change", pickPhoto);
    $("page-studio").addEventListener("pointerdown", fillProducts);
    $("page-studio").addEventListener("focusin", fillProducts);
    if (window.MutationObserver) new MutationObserver(() => { if ($("page-studio").classList.contains("active")) fillProducts(); }).observe($("page-studio"), { attributes: true, attributeFilter: ["class"] });
    fillProducts();
  }

  global.generateAd = generate;
  global.copyAd = copy;
  global.VendoraStudio = { download, share, facts };
  init();
})(window);
