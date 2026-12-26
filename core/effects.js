/* CineNova: four named effects, without libraries. Each one explains a change and stays still with reduced motion. */
(() => {
  "use strict";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const el = (className, text = "") => { const node = document.createElement("span"); node.className = className; node.textContent = text; return node; };
  // A screen reader gets the whole text. The animated copy is hidden from it.
  const show = (target, text, visual) => { visual.setAttribute("aria-hidden", "true"); target.replaceChildren(el("sr-only", text), visual); };

  /** Text letter by letter, for a short name that just changed. */
  function letters(target, text) {
    if (reduced.matches || text.length > 40) { target.textContent = text; return; }
    const visual = el("fx-letters");
    let index = 0;
    text.split(" ").forEach((word, position) => {
      if (position) visual.append(" ");
      const box = el("fx-word");
      for (const letter of word) {
        const node = el("fx-letter", letter);
        node.style.animationDelay = `${index++ * 18}ms`;
        box.append(node);
      }
      visual.append(box);
    });
    show(target, text, visual);
  }

  /** Odometer: the digits roll from the last total to the new one. */
  function odometer(target, text) {
    const before = target.dataset.odometer || "";
    target.dataset.odometer = text.match(/^[\d.,]+/)?.[0] || "";
    const total = target.dataset.odometer;
    if (reduced.matches || !total) { target.textContent = text; return; }
    const visual = el("fx-odometer");
    const old = before.padStart(total.length, "0");
    const rolls = [];
    [...total].forEach((char, position) => {
      if (!/\d/.test(char)) { visual.append(char); return; }
      const slot = el("fx-slot"), roll = el("fx-roll");
      const from = Number(old[old.length - total.length + position]) || 0;
      roll.style.transform = `translateY(${from * -10}%)`;
      rolls.push([roll, Number(char)]);
      slot.append(roll);
      visual.append(slot);
    });
    visual.append(text.slice(total.length));
    show(target, text, visual);
    void visual.offsetWidth; // The browser needs the starting position before the transition.
    rolls.forEach(([roll, digit]) => { roll.style.transform = `translateY(${digit * -10}%)`; });
  }

  /** The poster flies to "Mi lista". The count and the message have already changed. */
  function flyToList(image) {
    if (reduced.matches || !image || image.hidden) return;
    const goal = [...document.querySelectorAll('.desktop-nav [data-view="list"], .mobile-nav [data-view="list"]')].find((node) => node.getClientRects().length);
    if (!goal) return;
    const from = image.getBoundingClientRect(), to = goal.getBoundingClientRect();
    const flyer = image.cloneNode();
    flyer.removeAttribute("loading");
    flyer.alt = "";
    flyer.className = "fx-flyer";
    flyer.setAttribute("aria-hidden", "true");
    Object.assign(flyer.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
    document.body.append(flyer);
    const x = to.left + to.width / 2 - from.left - from.width / 2, y = to.top + to.height / 2 - from.top - from.height / 2;
    flyer.animate([
      { transform: "none", opacity: 1 },
      { transform: `translate(${x * .5}px, ${y * .5 - 40}px) scale(.5)`, opacity: 1, offset: .5 },
      { transform: `translate(${x}px, ${y}px) scale(.08)`, opacity: .3 }
    ], { duration: 600, easing: "cubic-bezier(.4, 0, .6, 1)" }).finished.catch(() => {}).finally(() => flyer.remove());
  }

  /** Magnetic button: only the inner face moves, at most 8 px, so the target never escapes. */
  for (const button of document.querySelectorAll("[data-magnetic]")) {
    const face = button.querySelector(".button-face");
    button.addEventListener("pointermove", (event) => {
      if (reduced.matches || event.pointerType !== "mouse" || button.disabled) return;
      const box = button.getBoundingClientRect();
      const pull = (point, start, size) => ((point - start) / size - .5) * 16;
      face.style.transform = `translate(${pull(event.clientX, box.left, box.width)}px, ${pull(event.clientY, box.top, box.height)}px)`;
    });
    button.addEventListener("pointerleave", () => { face.style.transform = ""; });
  }

  window.CineNovaEffects = Object.freeze({ letters, odometer, flyToList });
})();
