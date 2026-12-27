/* Logo de boutique : le vendeur choisit ou prend une photo, la cadre dans un carré, puis l'enregistre.
   N'utilise que la colonne stores.logo_url et le stockage des photos déjà en place. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const SIZE = 512, MAX_FILE = 15 * 1024 * 1024;
  let img = null, view = 1, zoom = 1, ox = 0, oy = 0, busy = false, drag = null;

  const canvas = () => $("logoCanvas");
  const fit = () => Math.min(SIZE / img.width, SIZE / img.height);          // toute l'image visible
  const cover = () => Math.max(SIZE / img.width, SIZE / img.height);        // le carré rempli
  function draw() {
    const scale = fit() * zoom, w = img.width * scale, h = img.height * scale;
    /* Jamais de bande vide inutile : centré si l'image est plus petite que le cadre, sinon bord à bord. */
    const clamp = (v, len) => len <= SIZE ? (SIZE - len) / 2 : Math.min(0, Math.max(SIZE - len, v));
    ox = clamp(ox, w); oy = clamp(oy, h);
    const ctx = canvas().getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, ox, oy, w, h);
    view = canvas().getBoundingClientRect().width / SIZE || 1;
  }
  function setZoom(value) {
    const before = fit() * zoom, after = fit() * value, c = SIZE / 2;
    ox = c - (c - ox) * after / before; oy = c - (c - oy) * after / before;
    zoom = value; draw();
  }
  function open(file) {
    if (!file) return;
    if (!/^image\//.test(file.type) || file.size > MAX_FILE) return showToast("Choisissez une photo (15 Mo au maximum).", "error");
    const url = URL.createObjectURL(file), picture = new Image();
    picture.onload = () => {
      URL.revokeObjectURL(url);
      img = picture; zoom = 1; ox = 0; oy = 0;
      $("logoZoom").max = String(Math.max(4, cover() / fit() * 4)); $("logoZoom").value = "1";
      openModal("logoModal"); draw();
    };
    picture.onerror = () => { URL.revokeObjectURL(url); showToast("Cette photo est illisible. Essayez une autre (JPG ou PNG).", "error"); };
    picture.src = url;
  }
  const ready = () => {
    if (cloudReady && cloudStore && sb) return true;
    showToast("Connexion à votre compte requise pour changer le logo.", "error");
    return false;
  };
  async function store(url) {
    const { data: row, error } = await sb.from("stores")
      .update({ logo_url: url, updated_at: new Date().toISOString() })
      .eq("id", cloudStore.id).select().single();
    if (error) throw error;
    cloudStore = row;
    /* Seul le logo change à l'écran : les champs en cours de saisie ne sont pas touchés. */
    data.store = { ...data.store, logoUrl: row.logo_url || "" };
    saveData();
    renderStoreLogos();
  }
  async function save() {
    if (busy || !img || !ready()) return;
    busy = true;
    const button = $("logoSave"); button.disabled = true; button.textContent = "Envoi…";
    const previous = cloudStore.logo_url;
    let uploaded = "";
    try {
      uploaded = await uploadProductImage(canvas().toDataURL("image/jpeg", 0.86));
      await store(uploaded);
      if (previous && previous !== uploaded) removeProductImage(previous);   // seulement après la réussite
      closeModal("logoModal");
      showToast("Logo enregistré.");
    } catch (error) {
      console.error("Logo non enregistré :", error);
      if (uploaded) removeProductImage(uploaded);
      showToast("Logo non enregistré : " + cloudErrorMessage(error), "error");
    } finally {
      busy = false; button.disabled = false; button.textContent = "Valider ce logo";
    }
  }
  async function remove() {
    if (busy || !ready() || !window.confirm("Retirer le logo ? La première lettre du nom reviendra.")) return;
    busy = true;
    const previous = cloudStore.logo_url;
    try {
      await store(null);
      if (previous) removeProductImage(previous);
      showToast("Logo retiré.");
    } catch (error) {
      showToast("Impossible de retirer le logo : " + cloudErrorMessage(error), "error");
    } finally { busy = false; }
  }

  $("logoFile").addEventListener("change", e => { const file = e.target.files[0]; e.target.value = ""; if (ready()) open(file); });
  $("logoPick").addEventListener("click", () => $("logoFile").click());
  $("logoRemove").addEventListener("click", remove);
  $("logoSave").addEventListener("click", save);
  $("logoZoom").addEventListener("input", e => { if (img) setZoom(Number(e.target.value)); });
  canvas().addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY }; canvas().setPointerCapture?.(e.pointerId); });
  canvas().addEventListener("pointermove", e => {
    if (!drag || !img) return;
    ox += (e.clientX - drag.x) / view; oy += (e.clientY - drag.y) / view;
    drag = { x: e.clientX, y: e.clientY }; draw();
  });
  ["pointerup", "pointercancel"].forEach(t => canvas().addEventListener(t, () => { drag = null; }));
})();
