"use strict";
(() => {
  const THEME_KEY = "erika_tet_theme_enabled_v1";
  const EFFECTS_KEY = "erika_tet_effects_v1";
  const allowed = typeof TET_THEME_ENABLED !== "undefined" && TET_THEME_ENABLED === true;
  const settings = document.getElementById("tetSettings");
  const toggle = document.getElementById("tetToggle");
  const flowers = document.getElementById("tetFlowers");
  const fireworks = document.getElementById("tetFireworks");
  const banner = document.querySelector(".tet-banner");
  const read = (key, fallback) => {
    try { const value = localStorage.getItem(key); return value === null ? fallback : JSON.parse(value); }
    catch { return fallback; }
  };
  const write = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Trang vẫn dùng lựa chọn trong phiên. */ }
  };
  let enabled = allowed && read(THEME_KEY, true) === true;
  const storedEffects = read(EFFECTS_KEY, {});
  let effects = {
    flowers: storedEffects?.flowers !== false,
    fireworks: storedEffects?.fireworks !== false
  };
  let petals = null;
  function update() {
    const active = allowed && enabled;
    document.documentElement.classList.toggle("tet-active", active);
    document.documentElement.classList.toggle("tet-fireworks", active && effects.fireworks);
    settings.hidden = !allowed;
    banner.hidden = !active;
    toggle.textContent = active ? "Chế độ Tết: ON" : "Chế độ Tết: OFF";
    toggle.setAttribute("aria-pressed", String(active));
    flowers.checked = effects.flowers;
    fireworks.checked = effects.fireworks;
    flowers.disabled = fireworks.disabled = !active;
    if (petals) { petals.remove(); petals = null; }
    if (active && effects.flowers && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      petals = document.createElement("div");
      petals.className = "tet-petals";
      petals.setAttribute("aria-hidden", "true");
      for (let i = 0; i < 10; i++) {
        const flower = document.createElement("i");
        flower.style.setProperty("--x", ((i * 37 + 7) % 100) + "%");
        flower.style.setProperty("--delay", (-i * 1.7) + "s");
        flower.style.setProperty("--duration", (13 + i % 4 * 2) + "s");
        flower.style.setProperty("--size", (10 + i % 3 * 3) + "px");
        petals.append(flower);
      }
      document.body.append(petals);
    }
  }
  toggle.addEventListener("click", () => { enabled = !enabled; write(THEME_KEY, enabled); update(); });
  flowers.addEventListener("change", () => { effects.flowers = flowers.checked; write(EFFECTS_KEY, effects); update(); });
  fireworks.addEventListener("change", () => { effects.fireworks = fireworks.checked; write(EFFECTS_KEY, effects); update(); });
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (motion.addEventListener) motion.addEventListener("change", update);
  update();
})();
