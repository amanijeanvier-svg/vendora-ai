/* VENDORA AI — thème clair / sombre. Choix gardé sur l'appareil (aucune donnée envoyée). */
(function (global) {
  "use strict";
  var KEY = "vendora-theme", root = document.documentElement;
  function saved() { try { var v = localStorage.getItem(KEY); return v === "light" || v === "dark" || v === "auto" ? v : "light"; } catch (e) { return "light"; } }
  function effective(mode) { return mode === "auto" ? (global.matchMedia && global.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : mode; }
  function apply(mode) {
    var eff = effective(mode);
    root.setAttribute("data-theme", eff);
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute("content", eff === "dark" ? "#0c0e0d" : "#6554d9");
    var ic = eff === "dark" ? '<svg class="ico" aria-hidden="true"><use href="#i-sun"/></svg>' : "🌙", lb = eff === "dark" ? "Passer au thème clair" : "Passer au thème sombre";
    document.querySelectorAll("[data-theme-toggle]").forEach(function (b) { b.innerHTML = ic; b.setAttribute("aria-label", lb); b.title = lb; });
    document.querySelectorAll("input[name=vTheme]").forEach(function (r) { r.checked = r.value === mode; });
  }
  function set(mode) { try { localStorage.setItem(KEY, mode); } catch (e) {} apply(mode); }
  function toggle() { set(root.getAttribute("data-theme") === "dark" ? "light" : "dark"); }
  apply(saved());
  if (global.matchMedia) { var mq = global.matchMedia("(prefers-color-scheme: dark)"); var h = function () { if (saved() === "auto") apply("auto"); }; mq.addEventListener ? mq.addEventListener("change", h) : mq.addListener && mq.addListener(h); }

  function btn(cls) { var b = document.createElement("button"); b.type = "button"; b.className = cls; b.setAttribute("data-theme-toggle", ""); b.addEventListener("click", toggle); return b; }
  function mount() {
    var bell = document.querySelector(".topbar-right .bell-wrap");
    if (bell && !document.querySelector(".topbar-right [data-theme-toggle]")) bell.before(btn("btn btn-light btn-small"));
    var acts = document.querySelector(".bz-actions");
    if (acts && !acts.querySelector("[data-theme-toggle]")) acts.prepend(btn("bz-iconbtn"));
    var auth = document.getElementById("authScreen");
    if (auth && !auth.querySelector("[data-theme-toggle]")) { var b = btn("btn btn-light btn-small"); b.style.cssText = "position:absolute;top:14px;right:14px;z-index:3"; auth.appendChild(b); }
    var acc = document.getElementById("page-account");
    if (acc && !document.getElementById("themePanel")) {
      var p = document.createElement("div"); p.className = "panel settings-panel"; p.id = "themePanel";
      p.innerHTML = '<h2>Apparence</h2><p class="small-note" style="margin-bottom:10px">Choisissez l\'ambiance de l\'application. Ce choix est gardé sur cet appareil.</p>' +
        [["light", "☀️ Clair (original)"], ["dark", "🌙 Sombre"], ["auto", "📱 Automatique (comme votre téléphone)"]].map(function (o) {
          return '<label class="pay-option"><input type="radio" name="vTheme" value="' + o[0] + '"> ' + o[1] + '</label>'; }).join("");
      p.addEventListener("change", function (e) { if (e.target && e.target.name === "vTheme") set(e.target.value); });
      acc.appendChild(p);
    }
    apply(saved());
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
  // l'espace acheteur est dessiné après coup : on rattache le bouton quand il apparaît
  global.addEventListener("load", function () { mount(); setTimeout(mount, 800); });
  global.VendoraTheme = { set: set, toggle: toggle, mode: saved };
})(window);
