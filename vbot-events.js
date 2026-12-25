/* Pont événementiel. À appeler depuis les gestionnaires réels après confirmation serveur. */
(() => {
  "use strict";
  const allowed = new Set(["first_order","first_sale","subscription_expired","payment_pending","shop_incomplete","technical_error","product_limit","mission_complete"]);
  function emit(type, detail={}) {
    if (!allowed.has(type)) return false;
    if (!window.VBot) return false;
    return window.VBot.notify(type, detail);
  }
  window.VBotEvents = {
    emit,
    firstOrder: detail=>emit("first_order",detail),
    firstSale: detail=>emit("first_sale",detail),
    subscriptionExpired: detail=>emit("subscription_expired",detail),
    paymentPending: detail=>emit("payment_pending",detail),
    shopIncomplete: detail=>emit("shop_incomplete",detail),
    technicalError: detail=>emit("technical_error",detail),
    productLimit: detail=>emit("product_limit",detail),
    missionComplete: detail=>emit("mission_complete",detail)
  };
  document.addEventListener("vbot:event", event => {
    const d=event.detail||{};
    emit(d.type,d);
  });
})();