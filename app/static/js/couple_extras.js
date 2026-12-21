/* Hedgieship Couple Extras: Love Coupons, Time-Capsule Mailbox, Shared & Personal Piggy Banks + Rich Animations */
(function () {
  const COUPON_COLORS = [
    { id: "rose", label: "Розовый", bg: "#FCEBF1", accent: "#C96B8C", border: "#F0C5D5" },
    { id: "peach", label: "Персик", bg: "#FDF0E6", accent: "#D07D5C", border: "#F2CEB8" },
    { id: "lavender", label: "Лаванда", bg: "#F2ECFC", accent: "#886CC4", border: "#D7C8F2" },
    { id: "mint", label: "Мята", bg: "#E9F7F1", accent: "#4E957C", border: "#BCE0D1" },
    { id: "gold", label: "Золото", bg: "#FDF6E2", accent: "#B88832", border: "#ECD79E" },
    { id: "sky", label: "Небо", bg: "#EBF3FC", accent: "#5A84C4", border: "#C2D8F2" },
  ];

  const ENVELOPE_THEMES = [
    { id: "cream", label: "Кремовый", body: "#FAF3E8", flap: "#F2E4CE", seal: "#C9637A", border: "#DEC9AD" },
    { id: "blush", label: "Нежная роза", body: "#FCEBF0", flap: "#F5D3DF", seal: "#B84C6E", border: "#E5B4C5" },
    { id: "lavender", label: "Лаванда", body: "#F3EEFA", flap: "#E3D6F5", seal: "#7C5CB0", border: "#C9B7E8" },
    { id: "sage", label: "Шалфей", body: "#ECF6F0", flap: "#D6EBDF", seal: "#4B8B6E", border: "#B2D6C3" },
    { id: "starry", label: "Звёздная ночь", body: "#ECEEF9", flap: "#D7DCF2", seal: "#C99B3B", border: "#B7C0E3" },
  ];

  const PIGGY_ICONS = [
    { id: "piggy", label: "Копилка" },
    { id: "plane", label: "Отпуск" },
    { id: "home", label: "Дом" },
    { id: "gift", label: "Подарок" },
    { id: "ring", label: "Событие" },
    { id: "star", label: "Мечта" },
    { id: "camera", label: "Техника" },
    { id: "car", label: "Авто" },
  ];

  const COUPON_ICONS = [
    { id: "heart", label: "Сердце" },
    { id: "spa", label: "Массаж" },
    { id: "coffee", label: "Завтрак" },
    { id: "film", label: "Кино" },
    { id: "utensils", label: "Ужин" },
    { id: "sparkles", label: "Забота" },
    { id: "gift", label: "Сюрприз" },
    { id: "star", label: "Желание" },
  ];

  function couponColor(id) {
    return COUPON_COLORS.find((c) => c.id === id) || COUPON_COLORS[0];
  }

  function envTheme(id) {
    return ENVELOPE_THEMES.find((t) => t.id === id) || ENVELOPE_THEMES[0];
  }

  function extraSvg(key) {
    const map = {
      heart: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 20.5c-.35 0-.7-.13-.96-.38C6.6 16.08 3.6 13.15 3.6 9.35 3.6 6.45 5.88 4.2 8.7 4.2c1.62 0 3.02.82 3.3 1.96.28-1.14 1.68-1.96 3.3-1.96 2.82 0 5.1 2.25 5.1 5.15 0 3.8-3 6.73-7.44 10.77-.26.25-.61.38-.96.38Z"/></svg>`,
      spa: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4c3 3.5 4.5 7 4.5 10a4.5 4.5 0 1 1-9 0C7.5 11 9 7.5 12 4Z"/><path d="M12 18c-4.2 0-7.5-2.2-8.5-5.5 2.5-.5 5.2.5 7.2 2.4"/><path d="M12 18c4.2 0 7.5-2.2 8.5-5.5-2.5-.5-5.2.5-7.2 2.4"/></svg>`,
      coffee: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5v-5Z"/><path d="M16 11h2a2.5 2.5 0 0 1 0 5h-2"/><path d="M7.5 6.5c0-1 .8-1.5.8-2.5M12 6.5c0-1 .8-1.5.8-2.5"/></svg>`,
      film: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M7 5v14M17 5v14M3 9.5h4M3 14.5h4M17 9.5h4M17 14.5h4"/></svg>`,
      utensils: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3v7a2.5 2.5 0 0 0 5 0V3M8.5 3v18"/><path d="M17 3v18M17 3c2.2 0 3.5 2 3.5 5.5S19.2 13 17 13"/></svg>`,
      sparkles: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z"/></svg>`,
      gift: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7M12 8v13"/><path d="M12 8H8.5a2.2 2.2 0 1 1 0-4.4C10.8 3.6 12 8 12 8Zm0 0h3.5a2.2 2.2 0 1 0 0-4.4C13.2 3.6 12 8 12 8Z"/></svg>`,
      star: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 2.7 5.5 6 .9-4.35 4.2 1 6L12 16.8 6.65 19.6l1-6L3.3 9.4l6-.9L12 3Z"/></svg>`,
      piggy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 11c0-3.5-3.2-6-7.2-6-3.4 0-6.2 1.8-6.9 4.5L3 10.5v3l2 .8c.6 1.7 1.9 3 3.5 3.6V20h2.5v-1.6h3V20h2.5v-2.1c1.6-.9 2.5-2.6 2.5-4.4h1.5v-2.5H19Z"/><path d="M10 8h4"/><circle cx="7.5" cy="11.5" r="0.8" fill="currentColor" stroke="none"/></svg>`,
      plane: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5L21 16Z"/></svg>`,
      home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9.5"/></svg>`,
      ring: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="14" r="6"/><path d="M9.5 6.5 12 4l2.5 2.5L12 8.5 9.5 6.5Z"/></svg>`,
      camera: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8.5A2.5 2.5 0 0 1 6.5 6H8l1.6-2h4.8L16 6h1.5A2.5 2.5 0 0 1 20 8.5v9A2.5 2.5 0 0 1 17.5 20h-11A2.5 2.5 0 0 1 4 17.5v-9Z"/><circle cx="12" cy="13" r="3.2"/></svg>`,
      car: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12 6.8 7.5A2 2 0 0 1 8.6 6h6.8a2 2 0 0 1 1.8 1.5L19 12"/><rect x="3.5" y="12" width="17" height="5.5" rx="2"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="16.5" cy="17.5" r="1.5"/></svg>`,
    };
    return map[key] || map.heart;
  }

  function piggyIllustrationSvg(colorTheme, broken = false) {
    const col = couponColor(colorTheme);
    if (broken) {
      return `
        <svg viewBox="0 0 120 96" fill="none" xmlns="http://www.w3.org/2000/svg" class="piggy-art-svg is-broken">
          <ellipse cx="60" cy="84" rx="44" ry="8" fill="rgba(75,52,58,0.1)"/>
          <path d="M18 68 L36 52 L50 64 L44 80 L22 78 Z" fill="${col.bg}" stroke="${col.accent}" stroke-width="2.6" stroke-linejoin="round"/>
          <path d="M70 64 L86 50 L102 68 L94 80 L72 78 Z" fill="${col.bg}" stroke="${col.accent}" stroke-width="2.6" stroke-linejoin="round"/>
          <circle cx="48" cy="74" r="7" fill="#F8D264" stroke="#9C711E" stroke-width="2"/>
          <circle cx="60" cy="70" r="8" fill="#FFE07D" stroke="#9C711E" stroke-width="2"/>
          <circle cx="72" cy="75" r="7" fill="#F8D264" stroke="#9C711E" stroke-width="2"/>
          <circle cx="56" cy="56" r="6" fill="#FFE89C" stroke="#9C711E" stroke-width="2"/>
          <path d="M60 16 L63 24 L71 26 L63 29 L60 37 L57 29 L49 26 L57 24 Z" fill="#F5C95A"/>
        </svg>`;
    }
    return `
      <svg viewBox="0 0 120 96" fill="none" xmlns="http://www.w3.org/2000/svg" class="piggy-art-svg">
        <ellipse cx="62" cy="85" rx="38" ry="7.5" fill="rgba(75,52,58,0.1)"/>
        <path d="M97 48 C105 45, 108 38, 102 36 C97 34, 96 42, 102 44" stroke="${col.accent}" stroke-width="3" stroke-linecap="round"/>
        <path d="M38 30 C32 18, 43 15, 50 25" fill="${col.bg}" stroke="${col.accent}" stroke-width="3" stroke-linejoin="round"/>
        <ellipse cx="62" cy="52" rx="36" ry="27" fill="${col.bg}" stroke="${col.accent}" stroke-width="3.2"/>
        <rect x="44" y="72" width="11" height="12" rx="5" fill="${col.bg}" stroke="${col.accent}" stroke-width="2.8"/>
        <rect x="70" y="72" width="11" height="12" rx="5" fill="${col.bg}" stroke="${col.accent}" stroke-width="2.8"/>
        <ellipse cx="24" cy="54" rx="9" ry="11" fill="${col.border}" stroke="${col.accent}" stroke-width="3"/>
        <circle cx="22" cy="51" r="1.8" fill="${col.accent}"/>
        <circle cx="26" cy="56" r="1.8" fill="${col.accent}"/>
        <circle cx="40" cy="44" r="3.4" fill="#4A3640"/>
        <circle cx="39" cy="43" r="1.1" fill="#FFFFFF"/>
        <ellipse cx="45" cy="53" rx="5.5" ry="3.2" fill="#F29DB4" opacity="0.5"/>
        <rect x="52" y="31" width="22" height="5.5" rx="2.75" fill="${col.accent}"/>
        <path d="M58 24 C63 20, 74 22, 82 30" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity="0.65"/>
      </svg>`;
  }

  function formatMoney(amount, symbol) {
    const n = Number(amount || 0);
    const formatted = Number.isInteger(n)
      ? n.toLocaleString("ru-RU")
      : n.toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `${formatted} ${symbol || ""}`.trim();
  }

  function formatShortDate(iso) {
    if (!iso) return "";
    const parts = String(iso).slice(0, 10).split("-");
    if (parts.length !== 3) return iso;
    return `${parts[2]}.${parts[1]}.${parts[0]}`;
  }

  // =========================================================================
  // Cinema Animation Overlay (Coupons, Letters, Coin Drop, Piggy Smash)
  // =========================================================================
  let fxTimers = [];

  function scheduleFxTimer(fn, ms) {
    const id = setTimeout(fn, ms);
    fxTimers.push(id);
    return id;
  }

  function clearFxTimers() {
    while (fxTimers.length) clearTimeout(fxTimers.pop());
  }

  function getFxOverlay() {
    let el = document.getElementById("extras-fx-overlay");
    if (!el) {
      el = document.createElement("div");
      el.id = "extras-fx-overlay";
      el.className = "extras-fx-overlay hidden";
      el.setAttribute("role", "dialog");
      el.setAttribute("aria-modal", "true");
      document.body.appendChild(el);
    }
    clearFxTimers();
    el.onclick = null;
    return el;
  }

  function hideFxOverlay() {
    clearFxTimers();
    const el = document.getElementById("extras-fx-overlay");
    if (el) {
      el.onclick = null;
      el.classList.add("hidden");
      el.innerHTML = "";
    }
  }

  function localTodayIso(daysAdd = 0) {
    const d = new Date();
    d.setDate(d.getDate() + daysAdd);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  // Two-tap safe delete helper so users never lose coupons/letters/piggy banks from a stray thumb tap
  function bindTwoTapDelete(btn, haptic, onConfirmed) {
    let resetTimer = null;
    btn.addEventListener("click", async () => {
      if (btn.disabled) return;
      if (btn.dataset.armed !== "1") {
        haptic("select");
        btn.dataset.armed = "1";
        btn.dataset.origHtml = btn.innerHTML;
        btn.classList.add("is-confirm");
        btn.textContent = "Точно?";
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
          if (!btn.isConnected) return;
          btn.dataset.armed = "0";
          btn.classList.remove("is-confirm");
          if (btn.dataset.origHtml) btn.innerHTML = btn.dataset.origHtml;
        }, 3000);
        return;
      }
      clearTimeout(resetTimer);
      btn.disabled = true;
      try {
        await onConfirmed();
      } catch (_) {
        btn.disabled = false;
        btn.dataset.armed = "0";
        btn.classList.remove("is-confirm");
        if (btn.dataset.origHtml) btn.innerHTML = btn.dataset.origHtml;
      }
    });
  }

  function buildConfettiPieces(count = 22) {
    const palette = ["#F29EB8", "#F8D264", "#9AD4BC", "#BFAEEB", "#F6B997", "#95C4ED"];
    return Array.from({ length: count }, (_, idx) => {
      const ang = (idx / count) * Math.PI * 2 + (Math.random() * 0.35 - 0.17);
      const dist = 75 + Math.random() * 95;
      const tx = Math.round(Math.cos(ang) * dist);
      const ty = Math.round(Math.sin(ang) * dist - 20);
      const rot = Math.round((Math.random() - 0.5) * 420);
      const col = palette[idx % palette.length];
      const delay = (Math.random() * 0.18).toFixed(2);
      return `<span class="fx-confetti-bit" style="--tx:${tx}px;--ty:${ty}px;--rot:${rot}deg;--col:${col};--delay:${delay}s;"></span>`;
    }).join("");
  }

  function playCouponCreateAnimation(coupon, esc, haptic, onDone) {
    const ov = getFxOverlay();
    const col = couponColor(coupon.color_theme);
    haptic("notify", "success");
    ov.innerHTML = `
      <div class="fx-stage-card fx-coupon-create-stage">
        <div class="fx-confetti-burst">${buildConfettiPieces(18)}</div>
        <div class="fx-ticket-unfold" style="--tc-bg:${col.bg};--tc-accent:${col.accent};--tc-border:${col.border};">
          <div class="fx-ticket-ribbon"></div>
          <div class="fx-ticket-icon">${extraSvg(coupon.icon_key)}</div>
          <div class="fx-ticket-kicker">КУПОН ПОДАРЕН</div>
          <div class="fx-ticket-title">${esc(coupon.title)}</div>
          ${coupon.description ? `<div class="fx-ticket-desc">${esc(coupon.description)}</div>` : ""}
        </div>
        <p class="fx-stage-caption">Уведомление отправлено в Telegram</p>
        <button type="button" class="btn btn-primary btn-sm" id="fx-close-btn">Отлично</button>
      </div>`;
    ov.classList.remove("hidden");
    const close = () => {
      hideFxOverlay();
      if (onDone) onDone();
    };
    ov.querySelector("#fx-close-btn").addEventListener("click", close);
    ov.onclick = (ev) => {
      if (ev.target === ov) close();
    };
  }

  function playCouponRedeemAnimation(coupon, esc, haptic, onDone) {
    const ov = getFxOverlay();
    const col = couponColor(coupon.color_theme);
    haptic("impact", "heavy");
    scheduleFxTimer(() => haptic("notify", "success"), 340);
    ov.innerHTML = `
      <div class="fx-stage-card fx-coupon-redeem-stage">
        <div class="fx-confetti-burst">${buildConfettiPieces(26)}</div>
        <div class="fx-redeem-ticket" style="--tc-bg:${col.bg};--tc-accent:${col.accent};--tc-border:${col.border};">
          <div class="fx-redeem-main">
            <div class="fx-ticket-icon">${extraSvg(coupon.icon_key)}</div>
            <div class="fx-ticket-title">${esc(coupon.title)}</div>
            <div class="fx-stamp-badge">АКТИВИРОВАН</div>
          </div>
          <div class="fx-redeem-stub">
            <span>КУПОН</span>
          </div>
        </div>
        <p class="fx-stage-caption">Партнёр получил уведомление — пора исполнять обещание!</p>
        <button type="button" class="btn btn-primary btn-sm" id="fx-close-btn">Готово</button>
      </div>`;
    ov.classList.remove("hidden");
    const close = () => {
      hideFxOverlay();
      if (onDone) onDone();
    };
    ov.querySelector("#fx-close-btn").addEventListener("click", close);
    ov.onclick = (ev) => {
      if (ev.target === ov) close();
    };
  }

  function playLetterSealAnimation(letter, esc, haptic, onDone) {
    const ov = getFxOverlay();
    const env = envTheme(letter.envelope_theme);
    haptic("impact", "medium");
    scheduleFxTimer(() => haptic("notify", "success"), 900);
    ov.innerHTML = `
      <div class="fx-stage-card fx-letter-seal-stage">
        <div class="fx-envelope-scene is-sealing" style="--env-body:${env.body};--env-flap:${env.flap};--env-seal:${env.seal};--env-border:${env.border};">
          <div class="fx-env-back"></div>
          <div class="fx-env-paper">
            <div class="fx-paper-line l1"></div>
            <div class="fx-paper-line l2"></div>
            <div class="fx-paper-line l3"></div>
          </div>
          <div class="fx-env-front"></div>
          <div class="fx-env-flap"></div>
          <div class="fx-wax-seal">${extraSvg("heart")}</div>
        </div>
        <div class="fx-stage-title">Письмо запечатано!</div>
        <p class="fx-stage-caption">
          Откроется ${esc(letter.open_date_label)} · текст скрыт до этой даты
        </p>
        <button type="button" class="btn btn-primary btn-sm" id="fx-close-btn">В почту</button>
      </div>`;
    ov.classList.remove("hidden");
    const close = () => {
      hideFxOverlay();
      if (onDone) onDone();
    };
    ov.querySelector("#fx-close-btn").addEventListener("click", close);
    ov.onclick = (ev) => {
      if (ev.target === ov) close();
    };
  }

  function playLetterOpenAnimation(letter, icons, esc, haptic, onDone) {
    const ov = getFxOverlay();
    const env = envTheme(letter.envelope_theme);
    const alreadyOpened = !letter._justOpened;
    ov.innerHTML = `
      <div class="fx-stage-card fx-letter-read-stage">
        <div class="fx-envelope-scene ${alreadyOpened ? "is-opened-instant" : "is-ready-open"}" id="fx-open-env-scene" style="--env-body:${env.body};--env-flap:${env.flap};--env-seal:${env.seal};--env-border:${env.border};">
          <div class="fx-env-back"></div>
          <div class="fx-env-paper-rise"></div>
          <div class="fx-env-front"></div>
          <div class="fx-env-flap"></div>
          <button type="button" class="fx-wax-seal fx-wax-seal-btn" id="fx-break-seal-btn" aria-label="Распечатать сургучную печать">
            ${extraSvg("heart")}
          </button>
        </div>

        <div class="fx-parchment-letter ${alreadyOpened ? "visible" : ""}" id="fx-parchment-card">
          <div class="fx-parchment-head">
            <span class="fx-parchment-from">От ${esc(letter.sender_name)}</span>
            <span class="fx-parchment-date">Написано ${esc(letter.created_date_label || "")}</span>
          </div>
          <h3 class="fx-parchment-title">${esc(letter.title)}</h3>
          <div class="fx-parchment-body">${esc(letter.body || "").replace(/\n/g, "<br/>")}</div>
        </div>

        <p class="fx-stage-caption ${alreadyOpened ? "hidden" : ""}" id="fx-seal-hint">
          Нажмите на сургучную печать, чтобы открыть конверт
        </p>

        <button type="button" class="btn btn-primary btn-sm ${alreadyOpened ? "" : "hidden"}" id="fx-close-btn">
          Закрыть письмо
        </button>
      </div>`;
    ov.classList.remove("hidden");

    const envScene = ov.querySelector("#fx-open-env-scene");
    const sealBtn = ov.querySelector("#fx-break-seal-btn");
    const parchment = ov.querySelector("#fx-parchment-card");
    const sealHint = ov.querySelector("#fx-seal-hint");
    const closeBtn = ov.querySelector("#fx-close-btn");

    function triggerUnseal() {
      if (envScene.classList.contains("is-opening")) return;
      haptic("impact", "heavy");
      envScene.classList.remove("is-ready-open");
      envScene.classList.add("is-opening");
      if (sealHint) sealHint.classList.add("hidden");
      scheduleFxTimer(() => {
        haptic("notify", "success");
        if (parchment) parchment.classList.add("visible");
        if (closeBtn) closeBtn.classList.remove("hidden");
      }, 680);
    }

    if (!alreadyOpened && sealBtn) {
      sealBtn.addEventListener("click", triggerUnseal);
      envScene.addEventListener("click", triggerUnseal);
    }

    const close = () => {
      hideFxOverlay();
      if (onDone) onDone();
    };
    closeBtn.addEventListener("click", close);
    ov.onclick = (ev) => {
      if (ev.target === ov && (!closeBtn.classList.contains("hidden") || alreadyOpened)) close();
    };
  }

  function playCoinDropAnimation(bank, addedAmount, goalReached, esc, haptic, onDone) {
    const ov = getFxOverlay();
    haptic("impact", "medium");
    scheduleFxTimer(() => haptic("notify", "success"), 480);
    ov.innerHTML = `
      <div class="fx-stage-card fx-coin-stage">
        ${goalReached ? `<div class="fx-confetti-burst">${buildConfettiPieces(24)}</div>` : ""}
        <div class="fx-piggy-drop-wrap">
          <div class="fx-coin-falling c1"><span>${esc(bank.currency_symbol || "")}</span></div>
          <div class="fx-coin-falling c2"><span>${esc(bank.currency_symbol || "")}</span></div>
          <div class="fx-coin-falling c3"><span>${esc(bank.currency_symbol || "")}</span></div>
          <div class="fx-piggy-bounce-box">
            ${piggyIllustrationSvg(bank.color_theme, false)}
          </div>
          <div class="fx-coin-amount-float">+${esc(formatMoney(addedAmount, bank.currency_symbol))}</div>
        </div>
        <div class="fx-stage-title">${goalReached ? "Цель 100% собрана!" : "Копилка пополнена!"}</div>
        <p class="fx-stage-caption">
          ${esc(bank.title)} · ${esc(formatMoney(bank.current_amount, bank.currency_symbol))} из ${esc(formatMoney(bank.target_amount, bank.currency_symbol))} (${bank.progress_pct}%)
        </p>
        <button type="button" class="btn btn-primary btn-sm" id="fx-close-btn">
          ${goalReached ? "К копилке" : "Отлично"}
        </button>
      </div>`;
    ov.classList.remove("hidden");
    const close = () => {
      hideFxOverlay();
      if (onDone) onDone();
    };
    ov.querySelector("#fx-close-btn").addEventListener("click", close);
    ov.onclick = (ev) => {
      if (ev.target === ov) close();
    };
  }

  function playPiggySmashAnimation(bank, esc, haptic, onDone) {
    const ov = getFxOverlay();
    const col = couponColor(bank.color_theme);
    haptic("impact", "heavy");
    scheduleFxTimer(() => haptic("impact", "heavy"), 320);
    scheduleFxTimer(() => haptic("notify", "success"), 640);

    const shards = [
      { tx: "-86px", ty: "-58px", rot: "-48deg" },
      { tx: "84px", ty: "-52px", rot: "52deg" },
      { tx: "-64px", ty: "26px", rot: "-85deg" },
      { tx: "68px", ty: "24px", rot: "78deg" },
      { tx: "-18px", ty: "-88px", rot: "-24deg" },
      { tx: "26px", ty: "-82px", rot: "34deg" },
    ];

    ov.innerHTML = `
      <div class="fx-stage-card fx-smash-stage">
        <div class="fx-confetti-burst fx-delayed-burst">${buildConfettiPieces(30)}</div>
        <div class="fx-smash-arena">
          <div class="fx-mallet-arm" aria-hidden="true">
            <svg viewBox="0 0 64 64" fill="none">
              <rect x="28" y="24" width="8" height="36" rx="4" fill="#C99463" stroke="#66452A" stroke-width="2.6"/>
              <rect x="12" y="10" width="40" height="19" rx="7" fill="#E8B784" stroke="#66452A" stroke-width="2.8"/>
            </svg>
          </div>
          <div class="fx-smash-piggy-whole">${piggyIllustrationSvg(bank.color_theme, false)}</div>
          <div class="fx-smash-shards">
            ${shards
              .map(
                (s) =>
                  `<span class="fx-ceramic-shard" style="--tx:${s.tx};--ty:${s.ty};--rot:${s.rot};background:${col.bg};border-color:${col.accent};"></span>`
              )
              .join("")}
          </div>
          <div class="fx-smash-coins">
            <span class="fx-burst-coin b1"></span>
            <span class="fx-burst-coin b2"></span>
            <span class="fx-burst-coin b3"></span>
            <span class="fx-burst-coin b4"></span>
            <span class="fx-burst-coin b5"></span>
            <span class="fx-burst-coin b6"></span>
          </div>
        </div>
        <div class="fx-stage-title">Копилка разбита!</div>
        <p class="fx-stage-caption">
          «${esc(bank.title)}» — накоплено ${esc(formatMoney(bank.current_amount, bank.currency_symbol))}! Пусть мечта сбудется!
        </p>
        <button type="button" class="btn btn-primary btn-sm" id="fx-close-btn">Ура!</button>
      </div>`;
    ov.classList.remove("hidden");
    const close = () => {
      hideFxOverlay();
      if (onDone) onDone();
    };
    ov.querySelector("#fx-close-btn").addEventListener("click", close);
    ov.onclick = (ev) => {
      if (ev.target === ov) close();
    };
  }

  // =========================================================================
  // 1. LOVE COUPONS SHEET
  // =========================================================================
  function openCouponsSheet(ctx) {
    const { api, icons, esc, haptic, showToast, openSheet, onExtrasUpdated } = ctx;
    let activeTab = "received"; // received | gifted
    let data = null;

    openSheet(
      `
        <div class="sheet-header">
          <div>
            <h3 class="sheet-title">Купоны любви</h3>
            <p class="extras-sub">Дарите друг другу приятные обещания и сюрпризы</p>
          </div>
          <button type="button" class="sheet-close-btn" data-close-sheet>${icons.close}</button>
        </div>
        <div id="coupons-sheet-root">
          <div class="card empty-state" style="box-shadow:none;background:var(--surface-soft);margin-bottom:0;">
            <p class="empty-state-desc">Открываем шкатулку купонов...</p>
          </div>
        </div>
      `,
      (panel) => {
        const root = panel.querySelector("#coupons-sheet-root");

        function renderCoupons() {
          if (!data) return;
          const list = activeTab === "received" ? data.received || [] : data.gifted || [];
          const activeRec = (data.summary && data.summary.active_received) || 0;
          const activeGift = (data.summary && data.summary.active_gifted) || 0;

          root.innerHTML = `
            <div class="extras-top-bar">
              <div class="segmented-control" style="flex:1;margin:0;">
                <button type="button" class="seg-btn ${activeTab === "received" ? "active" : ""}" data-ctab="received">
                  <span>Мне · ${activeRec}</span>
                </button>
                <button type="button" class="seg-btn ${activeTab === "gifted" ? "active" : ""}" data-ctab="gifted">
                  <span>От меня · ${activeGift}</span>
                </button>
              </div>
              <button type="button" class="btn btn-primary btn-sm" id="btn-new-coupon">
                ${icons.plus}
                <span>Подарить</span>
              </button>
            </div>

            ${
              list.length === 0
                ? `
                  <div class="card empty-state" style="box-shadow:none;background:var(--surface-soft);margin:14px 0 8px;">
                    <div class="empty-state-icon">${extraSvg("gift")}</div>
                    <h4 class="empty-state-title">${activeTab === "received" ? "Пока нет подаренных купонов" : "Вы ещё не дарили купоны"}</h4>
                    <p class="empty-state-desc">
                      ${activeTab === "received" ? "Намекните партнёру или подарите первый купон сами!" : "Выберите готовый шаблон ниже или придумайте свой купон."}
                    </p>
                  </div>
                  <div class="coupon-presets-strip">
                    ${(data.presets || [])
                      .slice(0, 4)
                      .map((p, i) => {
                        const c = couponColor(p.color_theme);
                        return `
                          <button type="button" class="coupon-preset-chip" data-quick-preset="${i}" style="--tc-bg:${c.bg};--tc-accent:${c.accent};--tc-border:${c.border};">
                            <span class="coupon-preset-ic">${extraSvg(p.icon_key)}</span>
                            <span>${esc(p.title)}</span>
                          </button>`;
                      })
                      .join("")}
                  </div>
                `
                : `
                  <div class="coupon-list">
                    ${list
                      .map((c) => {
                        const col = couponColor(c.color_theme);
                        const statusText = c.is_used
                          ? "Использован"
                          : c.is_expired
                            ? "Срок истёк"
                            : c.expires_at
                              ? `До ${formatShortDate(c.expires_at)}`
                              : "Бессрочный";
                        return `
                          <div class="coupon-ticket ${c.is_used ? "is-used" : ""} ${c.is_expired ? "is-expired" : ""}" style="--tc-bg:${col.bg};--tc-accent:${col.accent};--tc-border:${col.border};">
                            <div class="coupon-ticket-left">
                              <span class="coupon-ticket-icon">${extraSvg(c.icon_key)}</span>
                              <div class="coupon-ticket-body">
                                <div class="coupon-ticket-title">${esc(c.title)}</div>
                                ${c.description ? `<div class="coupon-ticket-desc">${esc(c.description)}</div>` : ""}
                                <div class="coupon-ticket-meta">
                                  <span>${c.is_mine_gifted ? "Подарен вами" : `От ${esc(c.created_by_name)}`}</span>
                                  <span>·</span>
                                  <span>${esc(statusText)}</span>
                                </div>
                              </div>
                            </div>
                            <div class="coupon-ticket-divider"></div>
                            <div class="coupon-ticket-right">
                              ${
                                c.can_use
                                  ? `<button type="button" class="btn btn-primary btn-sm coupon-use-btn" data-use-coupon="${c.id}">Использовать</button>`
                                  : c.is_used
                                    ? `<span class="coupon-stamp-mini">Готово</span>`
                                    : c.can_delete
                                      ? `<button type="button" class="icon-btn-sm danger" data-del-coupon="${c.id}" aria-label="Удалить">${icons.trash}</button>`
                                      : `<span class="coupon-stamp-mini muted">Истёк</span>`
                              }
                            </div>
                          </div>`;
                      })
                      .join("")}
                  </div>
                `
            }
          `;

          root.querySelectorAll("[data-ctab]").forEach((btn) => {
            btn.addEventListener("click", () => {
              haptic("select");
              activeTab = btn.getAttribute("data-ctab");
              renderCoupons();
            });
          });

          root.querySelector("#btn-new-coupon").addEventListener("click", () => {
            haptic("select");
            openCreateCouponForm(null);
          });

          root.querySelectorAll("[data-quick-preset]").forEach((btn) => {
            btn.addEventListener("click", () => {
              const idx = Number(btn.getAttribute("data-quick-preset"));
              haptic("select");
              openCreateCouponForm((data.presets || [])[idx] || null);
            });
          });

          root.querySelectorAll("[data-use-coupon]").forEach((btn) => {
            btn.addEventListener("click", async () => {
              const cid = Number(btn.getAttribute("data-use-coupon"));
              btn.disabled = true;
              try {
                const res = await api.useCoupon(cid);
                if (onExtrasUpdated) onExtrasUpdated();
                playCouponRedeemAnimation(res.coupon, esc, haptic, () => loadCoupons());
              } catch (err) {
                haptic("notify", "error");
                showToast(err.message);
                btn.disabled = false;
              }
            });
          });

          root.querySelectorAll("[data-del-coupon]").forEach((btn) => {
            const cid = Number(btn.getAttribute("data-del-coupon"));
            bindTwoTapDelete(btn, haptic, async () => {
              try {
                await api.deleteCoupon(cid);
                haptic("notify", "success");
                showToast("Купон удалён");
                if (onExtrasUpdated) onExtrasUpdated();
                await loadCoupons();
              } catch (err) {
                showToast(err.message);
                throw err;
              }
            });
          });
        }

        function openCreateCouponForm(preset) {
          let selIcon = (preset && preset.icon_key) || "heart";
          let selColor = (preset && preset.color_theme) || "rose";
          const presets = (data && data.presets) || [];

          root.innerHTML = `
            <div class="extras-subform-head">
              <button type="button" class="btn btn-soft btn-sm" id="btn-coupon-back">${icons.chevronLeft}<span>К купонам</span></button>
              <span class="extras-subform-title">Новый купон</span>
            </div>

            <div class="field">
              <label class="field-label">Быстрые идеи</label>
              <div class="coupon-presets-scroll">
                ${presets
                  .map((p, i) => {
                    const c = couponColor(p.color_theme);
                    return `
                      <button type="button" class="coupon-preset-chip" data-fill-preset="${i}" style="--tc-bg:${c.bg};--tc-accent:${c.accent};--tc-border:${c.border};">
                        <span class="coupon-preset-ic">${extraSvg(p.icon_key)}</span>
                        <span>${esc(p.title)}</span>
                      </button>`;
                  })
                  .join("")}
              </div>
            </div>

            <form id="coupon-create-form">
              <div class="field">
                <label class="field-label">Название купона</label>
                <input type="text" class="field-input" id="cf-title" maxlength="140" required value="${esc((preset && preset.title) || "")}" placeholder="Например: Массаж 20 минут" />
              </div>
              <div class="field">
                <label class="field-label">Подробности (необязательно)</label>
                <textarea class="field-input" id="cf-desc" rows="2" maxlength="400" placeholder="Условия или милая записка...">${esc((preset && preset.description) || "")}</textarea>
              </div>
              <div class="field">
                <label class="field-label">Цвет карточки</label>
                <div class="extras-color-row" id="cf-colors">
                  ${COUPON_COLORS.map(
                    (c) => `
                    <button type="button" class="extras-swatch-btn ${selColor === c.id ? "selected" : ""}" data-cf-color="${c.id}" style="background:${c.bg};border-color:${c.accent};" title="${c.label}">
                      <span style="background:${c.accent};"></span>
                    </button>`
                  ).join("")}
                </div>
              </div>
              <div class="field">
                <label class="field-label">Иконка</label>
                <div class="extras-icon-row" id="cf-icons">
                  ${COUPON_ICONS.map(
                    (ic) => `
                    <button type="button" class="extras-icon-pick ${selIcon === ic.id ? "selected" : ""}" data-cf-icon="${ic.id}" title="${ic.label}">
                      ${extraSvg(ic.id)}
                    </button>`
                  ).join("")}
                </div>
              </div>
              <div class="field">
                <label class="field-label">Действует до (необязательно)</label>
                <input type="date" class="field-input" id="cf-expires" min="${localTodayIso(0)}" />
              </div>
              <button type="submit" class="btn btn-primary btn-block" id="cf-submit-btn">Подарить купон</button>
            </form>
          `;

          root.querySelector("#btn-coupon-back").addEventListener("click", () => {
            haptic("select");
            renderCoupons();
          });

          root.querySelectorAll("[data-fill-preset]").forEach((btn) => {
            btn.addEventListener("click", () => {
              const p = presets[Number(btn.getAttribute("data-fill-preset"))];
              if (!p) return;
              haptic("select");
              root.querySelector("#cf-title").value = p.title;
              root.querySelector("#cf-desc").value = p.description || "";
              selIcon = p.icon_key || "heart";
              selColor = p.color_theme || "rose";
              root.querySelectorAll("[data-cf-color]").forEach((b) =>
                b.classList.toggle("selected", b.getAttribute("data-cf-color") === selColor)
              );
              root.querySelectorAll("[data-cf-icon]").forEach((b) =>
                b.classList.toggle("selected", b.getAttribute("data-cf-icon") === selIcon)
              );
            });
          });

          root.querySelectorAll("[data-cf-color]").forEach((btn) => {
            btn.addEventListener("click", () => {
              haptic("select");
              selColor = btn.getAttribute("data-cf-color");
              root.querySelectorAll("[data-cf-color]").forEach((b) => b.classList.toggle("selected", b === btn));
            });
          });

          root.querySelectorAll("[data-cf-icon]").forEach((btn) => {
            btn.addEventListener("click", () => {
              haptic("select");
              selIcon = btn.getAttribute("data-cf-icon");
              root.querySelectorAll("[data-cf-icon]").forEach((b) => b.classList.toggle("selected", b === btn));
            });
          });

          root.querySelector("#coupon-create-form").addEventListener("submit", async (ev) => {
            ev.preventDefault();
            const submitBtn = root.querySelector("#cf-submit-btn");
            const title = (root.querySelector("#cf-title").value || "").trim();
            if (!title) return;
            submitBtn.disabled = true;
            try {
              const res = await api.createCoupon({
                title,
                description: (root.querySelector("#cf-desc").value || "").trim() || null,
                icon_key: selIcon,
                color_theme: selColor,
                expires_at: root.querySelector("#cf-expires").value || null,
              });
              activeTab = "gifted";
              if (onExtrasUpdated) onExtrasUpdated();
              playCouponCreateAnimation(res.coupon, esc, haptic, () => loadCoupons());
            } catch (err) {
              haptic("notify", "error");
              showToast(err.message);
              submitBtn.disabled = false;
            }
          });
        }

        async function loadCoupons() {
          try {
            data = await api.getCoupons();
            renderCoupons();
          } catch (err) {
            root.innerHTML = `<div class="card empty-state" style="box-shadow:none;"><p class="empty-state-desc">${esc(err.message)}</p></div>`;
          }
        }

        loadCoupons();
      }
    );
  }

  // =========================================================================
  // 2. TIME-CAPSULE MAILBOX («Почта» / «Письмо в будущее»)
  // =========================================================================
  function openMailboxSheet(ctx) {
    const { api, icons, esc, haptic, showToast, openSheet, onExtrasUpdated } = ctx;
    let activeTab = "inbox"; // inbox | sent
    let data = null;

    openSheet(
      `
        <div class="sheet-header">
          <div>
            <h3 class="sheet-title">Почта и письма в будущее</h3>
            <p class="extras-sub">Запечатанные капсулы времени — откроются точно в выбранный день</p>
          </div>
          <button type="button" class="sheet-close-btn" data-close-sheet>${icons.close}</button>
        </div>
        <div id="mailbox-sheet-root">
          <div class="card empty-state" style="box-shadow:none;background:var(--surface-soft);margin-bottom:0;">
            <p class="empty-state-desc">Открываем почтовый ящик...</p>
          </div>
        </div>
      `,
      (panel) => {
        const root = panel.querySelector("#mailbox-sheet-root");

        function renderMailbox() {
          if (!data) return;
          const inbox = data.inbox || [];
          const sent = data.sent || [];
          const list = activeTab === "inbox" ? inbox : sent;
          const readyCount = (data.summary && data.summary.ready_unread) || 0;

          root.innerHTML = `
            <div class="extras-top-bar">
              <div class="segmented-control extras-seg" style="flex:1;margin:0;">
                <button type="button" class="seg-btn ${activeTab === "inbox" ? "active" : ""}" data-mtab="inbox">
                  <span>Входящие · ${inbox.length}</span>
                </button>
                <button type="button" class="seg-btn ${activeTab === "sent" ? "active" : ""}" data-mtab="sent">
                  <span>Отправленные</span>
                </button>
              </div>
              <button type="button" class="btn btn-primary btn-sm" id="btn-new-letter" style="white-space:nowrap;flex-shrink:0;">
                ${icons.plus}
                <span>Написать</span>
              </button>
            </div>

            ${
              list.length === 0
                ? `
                  <div class="card empty-state" style="box-shadow:none;background:var(--surface-soft);margin:14px 0 4px;">
                    <div class="empty-state-icon">${icons.mail}</div>
                    <h4 class="empty-state-title">${activeTab === "inbox" ? "Входящих писем пока нет" : "Вы ещё не отправляли писем"}</h4>
                    <p class="empty-state-desc">
                      Напишите письмо на годовщину, Новый год или просто через месяц — бот напомнит, когда конверт можно будет открыть!
                    </p>
                  </div>
                `
                : `
                  <div class="mailbox-list">
                    ${list
                      .map((l) => {
                        const env = envTheme(l.envelope_theme);
                        let badgeHtml = "";
                        if (l.status === "ready") {
                          badgeHtml = `<span class="letter-badge is-ready">Можно открыть!</span>`;
                        } else if (l.status === "sealed") {
                          badgeHtml = `<span class="letter-badge is-sealed">${icons.lock}<span>Через ${l.days_left} дн.</span></span>`;
                        } else {
                          badgeHtml = `<span class="letter-badge is-opened">${icons.check}<span>Прочитано</span></span>`;
                        }
                        return `
                          <div class="letter-envelope-card status-${esc(l.status)}" style="--env-body:${env.body};--env-flap:${env.flap};--env-seal:${env.seal};--env-border:${env.border};" data-letter-card="${l.id}">
                            <div class="letter-env-mini">
                              <div class="letter-env-mini-flap"></div>
                              <span class="letter-env-mini-seal">${l.status === "opened" ? icons.check : extraSvg("heart")}</span>
                            </div>
                            <div class="letter-card-info">
                              <div class="letter-card-top">
                                <span class="letter-card-title">${esc(l.title)}</span>
                                ${badgeHtml}
                              </div>
                              <div class="letter-card-meta">
                                ${
                                  l.is_sender
                                    ? l.status === "opened"
                                      ? `Отправлено · прочитано партнёром`
                                      : l.status === "ready"
                                        ? `Отправлено · ждёт открытия (${esc(l.open_date_label)})`
                                        : `Отправлено · откроется ${esc(l.open_date_label)}`
                                    : `От ${esc(l.sender_name)} · ${l.status === "sealed" ? `откроется ${esc(l.open_date_label)}` : `открыто ${esc(l.open_date_label)}`}`
                                }
                              </div>
                              <div class="letter-card-actions">
                                ${
                                  !l.is_sender && l.status === "ready"
                                    ? `<button type="button" class="btn btn-primary btn-sm" data-open-letter="${l.id}">Распечатать конверт</button>`
                                    : !l.is_sender && l.status === "opened"
                                      ? `<button type="button" class="btn btn-soft btn-sm" data-read-letter="${l.id}">Перечитать</button>`
                                      : l.is_sender
                                        ? `
                                          <button type="button" class="btn btn-soft btn-sm" data-read-sent="${l.id}">Просмотр</button>
                                          ${l.can_delete ? `<button type="button" class="icon-btn-sm danger" data-del-letter="${l.id}" aria-label="Удалить">${icons.trash}</button>` : ""}
                                        `
                                        : `<span class="letter-locked-note">Запечатано до ${esc(formatShortDate(l.open_date))}</span>`
                                }
                              </div>
                            </div>
                          </div>`;
                      })
                      .join("")}
                  </div>
                `
            }
          `;

          root.querySelectorAll("[data-mtab]").forEach((btn) => {
            btn.addEventListener("click", () => {
              haptic("select");
              activeTab = btn.getAttribute("data-mtab");
              renderMailbox();
            });
          });

          root.querySelector("#btn-new-letter").addEventListener("click", () => {
            haptic("select");
            openComposeLetterForm();
          });

          root.querySelectorAll("[data-open-letter]").forEach((btn) => {
            btn.addEventListener("click", async () => {
              const lid = Number(btn.getAttribute("data-open-letter"));
              btn.disabled = true;
              try {
                const res = await api.openLetter(lid);
                const ltr = res.letter;
                ltr._justOpened = true;
                if (onExtrasUpdated) onExtrasUpdated();
                playLetterOpenAnimation(ltr, icons, esc, haptic, () => loadMailbox());
              } catch (err) {
                haptic("notify", "error");
                showToast(err.message);
                btn.disabled = false;
              }
            });
          });

          root.querySelectorAll("[data-read-letter], [data-read-sent]").forEach((btn) => {
            btn.addEventListener("click", () => {
              const lid = Number(btn.getAttribute("data-read-letter") || btn.getAttribute("data-read-sent"));
              const pool = [...(data.inbox || []), ...(data.sent || [])];
              const found = pool.find((x) => x.id === lid);
              if (!found) return;
              haptic("select");
              playLetterOpenAnimation({ ...found, _justOpened: false }, icons, esc, haptic);
            });
          });

          root.querySelectorAll("[data-del-letter]").forEach((btn) => {
            const lid = Number(btn.getAttribute("data-del-letter"));
            bindTwoTapDelete(btn, haptic, async () => {
              try {
                await api.deleteLetter(lid);
                haptic("notify", "success");
                showToast("Письмо удалено");
                if (onExtrasUpdated) onExtrasUpdated();
                await loadMailbox();
              } catch (err) {
                showToast(err.message);
                throw err;
              }
            });
          });
        }

        function computeFutureIso(daysAdd) {
          const d = new Date();
          d.setDate(d.getDate() + daysAdd);
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, "0");
          const day = String(d.getDate()).padStart(2, "0");
          return `${y}-${m}-${day}`;
        }

        function openComposeLetterForm() {
          let selEnv = "cream";
          const todayIso = computeFutureIso(0);
          const defaultIso = computeFutureIso(30);

          root.innerHTML = `
            <div class="extras-subform-head">
              <button type="button" class="btn btn-soft btn-sm" id="btn-letter-back">${icons.chevronLeft}<span>В почту</span></button>
              <span class="extras-subform-title">Новое письмо в будущее</span>
            </div>

            <form id="letter-compose-form">
              <div class="field">
                <label class="field-label">Тема письма</label>
                <input type="text" class="field-input" id="lf-title" maxlength="160" required placeholder="Например: Открой на нашу годовщину" />
              </div>
              <div class="field">
                <label class="field-label">Текст письма</label>
                <textarea class="field-input" id="lf-body" rows="5" maxlength="4000" required placeholder="Напишите тёплые слова, которые партнёр прочитает в выбранный день..."></textarea>
              </div>
              <div class="field">
                <label class="field-label">Дата открытия конверта</label>
                <div class="letter-quick-dates">
                  <button type="button" class="filter-pill" data-ldays="7">+7 дней</button>
                  <button type="button" class="filter-pill" data-ldays="30">+1 месяц</button>
                  <button type="button" class="filter-pill" data-ldays="180">+Полгода</button>
                  <button type="button" class="filter-pill" data-ldays="365">+1 год</button>
                </div>
                <input type="date" class="field-input" id="lf-date" min="${todayIso}" value="${defaultIso}" required />
              </div>
              <div class="field">
                <label class="field-label">Оформление конверта</label>
                <div class="extras-color-row">
                  ${ENVELOPE_THEMES.map(
                    (e) => `
                    <button type="button" class="extras-swatch-btn ${selEnv === e.id ? "selected" : ""}" data-lf-env="${e.id}" style="background:${e.body};border-color:${e.border};" title="${e.label}">
                      <span style="background:${e.seal};"></span>
                    </button>`
                  ).join("")}
                </div>
              </div>
              <div class="privacy-note-bar" style="margin-bottom:12px;">
                ${icons.lock}
                <span>Бот в Telegram не покажет текст письма — только пришлёт уведомление открыть раздел «Почта»</span>
              </div>
              <button type="submit" class="btn btn-primary btn-block" id="lf-submit-btn">Запечатать и отправить</button>
            </form>
          `;

          root.querySelector("#btn-letter-back").addEventListener("click", () => {
            haptic("select");
            renderMailbox();
          });

          root.querySelectorAll("[data-ldays]").forEach((btn) => {
            btn.addEventListener("click", () => {
              haptic("select");
              const days = Number(btn.getAttribute("data-ldays"));
              root.querySelector("#lf-date").value = computeFutureIso(days);
            });
          });

          root.querySelectorAll("[data-lf-env]").forEach((btn) => {
            btn.addEventListener("click", () => {
              haptic("select");
              selEnv = btn.getAttribute("data-lf-env");
              root.querySelectorAll("[data-lf-env]").forEach((b) => b.classList.toggle("selected", b === btn));
            });
          });

          root.querySelector("#letter-compose-form").addEventListener("submit", async (ev) => {
            ev.preventDefault();
            const submitBtn = root.querySelector("#lf-submit-btn");
            const title = (root.querySelector("#lf-title").value || "").trim();
            const body = (root.querySelector("#lf-body").value || "").trim();
            const open_date = root.querySelector("#lf-date").value;
            if (!title || !body || !open_date) return;
            submitBtn.disabled = true;
            try {
              const res = await api.createLetter({
                title,
                body,
                open_date,
                envelope_theme: selEnv,
              });
              activeTab = "sent";
              if (onExtrasUpdated) onExtrasUpdated();
              playLetterSealAnimation(res.letter, esc, haptic, () => loadMailbox());
            } catch (err) {
              haptic("notify", "error");
              showToast(err.message);
              submitBtn.disabled = false;
            }
          });
        }

        async function loadMailbox() {
          try {
            data = await api.getLetters();
            renderMailbox();
          } catch (err) {
            root.innerHTML = `<div class="card empty-state" style="box-shadow:none;"><p class="empty-state-desc">${esc(err.message)}</p></div>`;
          }
        }

        loadMailbox();
      }
    );
  }

  // =========================================================================
  // 3. SHARED & PERSONAL DREAM PIGGY BANKS («Копилки»)
  // =========================================================================
  function openPiggyBanksSheet(ctx) {
    const { api, icons, esc, haptic, showToast, openSheet, getCouple, onExtrasUpdated } = ctx;
    let activeFilter = "all"; // all | shared | personal | broken
    let data = null;

    openSheet(
      `
        <div class="sheet-header">
          <div>
            <h3 class="sheet-title">Копилки на мечту</h3>
            <p class="extras-sub">Общие и личные цели накопления — партнёр видит прогресс</p>
          </div>
          <button type="button" class="sheet-close-btn" data-close-sheet>${icons.close}</button>
        </div>
        <div id="piggy-sheet-root">
          <div class="card empty-state" style="box-shadow:none;background:var(--surface-soft);margin-bottom:0;">
            <p class="empty-state-desc">Загружаем копилки...</p>
          </div>
        </div>
      `,
      (panel) => {
        const root = panel.querySelector("#piggy-sheet-root");

        function renderPiggyList() {
          if (!data) return;
          const active = data.active || [];
          const broken = data.broken || [];
          let shown = [];
          if (activeFilter === "broken") shown = broken;
          else if (activeFilter === "shared") shown = active.filter((b) => b.scope === "shared");
          else if (activeFilter === "personal") shown = active.filter((b) => b.scope === "personal");
          else shown = active;

          root.innerHTML = `
            <div class="extras-top-bar" style="flex-wrap:wrap;gap:8px;">
              <div class="piggy-filter-pills">
                <button type="button" class="filter-pill ${activeFilter === "all" ? "active" : ""}" data-pfilt="all">Активные · ${active.length}</button>
                <button type="button" class="filter-pill ${activeFilter === "shared" ? "active" : ""}" data-pfilt="shared">Общие</button>
                <button type="button" class="filter-pill ${activeFilter === "personal" ? "active" : ""}" data-pfilt="personal">Личные</button>
                <button type="button" class="filter-pill ${activeFilter === "broken" ? "active" : ""}" data-pfilt="broken">Сбылись · ${broken.length}</button>
              </div>
              <button type="button" class="btn btn-primary btn-sm" id="btn-new-piggy">
                ${icons.plus}
                <span>Создать</span>
              </button>
            </div>

            ${
              shown.length === 0
                ? `
                  <div class="card empty-state" style="box-shadow:none;background:var(--surface-soft);margin:14px 0 4px;">
                    <div class="empty-state-icon">${extraSvg("piggy")}</div>
                    <h4 class="empty-state-title">${activeFilter === "broken" ? "Пока нет разбитых копилок" : "Копилок пока нет"}</h4>
                    <p class="empty-state-desc">
                      Создайте общую копилку на отпуск или личную копилку на мечту — а когда сумма соберётся, красиво её разбейте!
                    </p>
                  </div>
                `
                : `
                  <div class="piggy-cards-list">
                    ${shown
                      .map((b) => {
                        const col = couponColor(b.color_theme);
                        return `
                          <div class="piggy-card ${b.is_broken ? "is-broken" : ""} ${b.can_smash ? "is-full" : ""}" style="--tc-bg:${col.bg};--tc-accent:${col.accent};--tc-border:${col.border};">
                            <div class="piggy-card-top">
                              <div class="piggy-art-thumb">${piggyIllustrationSvg(b.color_theme, b.is_broken)}</div>
                              <div class="piggy-card-head-info">
                                <div class="piggy-badges-row">
                                  <span class="piggy-scope-pill ${b.scope}">
                                    ${b.scope === "shared" ? "Общая" : `Личная · ${esc(b.owner_name)}`}
                                  </span>
                                  ${!b.can_manage && !b.is_broken ? `<span class="piggy-readonly-pill">Просмотр</span>` : ""}
                                </div>
                                <div class="piggy-card-title">${esc(b.title)}</div>
                                ${b.note ? `<div class="piggy-card-note">${esc(b.note)}</div>` : ""}
                              </div>
                            </div>

                            <div class="piggy-progress-block">
                              <div class="piggy-amounts-row">
                                <span class="piggy-cur-amount">${esc(formatMoney(b.current_amount, b.currency_symbol))}</span>
                                <span class="piggy-target-amount">из ${esc(formatMoney(b.target_amount, b.currency_symbol))} · ${b.progress_pct}%</span>
                              </div>
                              <div class="piggy-bar-track">
                                <div class="piggy-bar-fill" style="width:${b.progress_pct}%;"></div>
                              </div>
                            </div>

                            <div class="piggy-card-actions">
                              ${
                                b.can_smash
                                  ? `<button type="button" class="btn btn-gold btn-sm" data-smash-piggy="${b.id}">Разбить копилку!</button>`
                                  : ""
                              }
                              ${
                                b.can_manage && !b.is_broken
                                  ? `<button type="button" class="btn btn-primary btn-sm" data-contrib-piggy="${b.id}">Бросить монетку</button>`
                                  : ""
                              }
                              <button type="button" class="btn btn-soft btn-sm" data-history-piggy="${b.id}">
                                История (${(b.entries || []).length})
                              </button>
                              ${
                                b.can_manage && !b.is_broken
                                  ? `<button type="button" class="icon-btn-sm" data-edit-piggy="${b.id}" aria-label="Изменить">${icons.edit}</button>`
                                  : ""
                              }
                              ${
                                b.can_manage
                                  ? `<button type="button" class="icon-btn-sm danger" data-del-piggy="${b.id}" aria-label="Удалить">${icons.trash}</button>`
                                  : ""
                              }
                            </div>
                          </div>`;
                      })
                      .join("")}
                  </div>
                `
            }
          `;

          root.querySelectorAll("[data-pfilt]").forEach((btn) => {
            btn.addEventListener("click", () => {
              haptic("select");
              activeFilter = btn.getAttribute("data-pfilt");
              renderPiggyList();
            });
          });

          root.querySelector("#btn-new-piggy").addEventListener("click", () => {
            haptic("select");
            openCreatePiggyForm();
          });

          const allBanks = [...active, ...broken];

          root.querySelectorAll("[data-contrib-piggy]").forEach((btn) => {
            btn.addEventListener("click", () => {
              const bid = Number(btn.getAttribute("data-contrib-piggy"));
              const bank = allBanks.find((x) => x.id === bid);
              if (bank) {
                haptic("select");
                openContributeForm(bank);
              }
            });
          });

          root.querySelectorAll("[data-smash-piggy]").forEach((btn) => {
            btn.addEventListener("click", async () => {
              const bid = Number(btn.getAttribute("data-smash-piggy"));
              btn.disabled = true;
              try {
                const res = await api.smashPiggyBank(bid);
                activeFilter = "broken";
                if (onExtrasUpdated) onExtrasUpdated();
                playPiggySmashAnimation(res.piggy, esc, haptic, () => loadPiggy());
              } catch (err) {
                haptic("notify", "error");
                showToast(err.message);
                btn.disabled = false;
              }
            });
          });

          root.querySelectorAll("[data-history-piggy]").forEach((btn) => {
            btn.addEventListener("click", () => {
              const bid = Number(btn.getAttribute("data-history-piggy"));
              const bank = allBanks.find((x) => x.id === bid);
              if (bank) {
                haptic("select");
                openPiggyHistory(bank);
              }
            });
          });

          root.querySelectorAll("[data-edit-piggy]").forEach((btn) => {
            btn.addEventListener("click", () => {
              const bid = Number(btn.getAttribute("data-edit-piggy"));
              const bank = allBanks.find((x) => x.id === bid);
              if (bank) {
                haptic("select");
                openEditPiggyForm(bank);
              }
            });
          });

          root.querySelectorAll("[data-del-piggy]").forEach((btn) => {
            const bid = Number(btn.getAttribute("data-del-piggy"));
            bindTwoTapDelete(btn, haptic, async () => {
              try {
                await api.deletePiggyBank(bid);
                haptic("notify", "success");
                showToast("Копилка удалена");
                if (onExtrasUpdated) onExtrasUpdated();
                await loadPiggy();
              } catch (err) {
                showToast(err.message);
                throw err;
              }
            });
          });
        }

        function openEditPiggyForm(bank) {
          let selColor = bank.color_theme || "rose";
          let selIcon = bank.icon_key || "piggy";

          root.innerHTML = `
            <div class="extras-subform-head">
              <button type="button" class="btn btn-soft btn-sm" id="btn-edit-piggy-back">${icons.chevronLeft}<span>К копилкам</span></button>
              <span class="extras-subform-title">Редактировать копилку</span>
            </div>

            <form id="piggy-edit-form">
              <div class="field">
                <label class="field-label">Название</label>
                <input type="text" class="field-input" id="pe-title" maxlength="160" required value="${esc(bank.title)}" />
              </div>
              <div class="field">
                <label class="field-label">Целевая сумма (${esc(bank.currency_symbol)})</label>
                <input type="number" class="field-input" id="pe-target" min="1" step="0.01" required value="${esc(bank.target_amount)}" />
              </div>
              <div class="field">
                <label class="field-label">Заметка</label>
                <input type="text" class="field-input" id="pe-note" maxlength="400" value="${esc(bank.note || "")}" placeholder="Детали мечты..." />
              </div>
              <div class="field">
                <label class="field-label">Цвет копилки</label>
                <div class="extras-color-row">
                  ${COUPON_COLORS.map(
                    (c) => `
                    <button type="button" class="extras-swatch-btn ${selColor === c.id ? "selected" : ""}" data-pe-color="${c.id}" style="background:${c.bg};border-color:${c.accent};" title="${c.label}">
                      <span style="background:${c.accent};"></span>
                    </button>`
                  ).join("")}
                </div>
              </div>
              <div class="field">
                <label class="field-label">Символ цели</label>
                <div class="extras-icon-row">
                  ${PIGGY_ICONS.map(
                    (ic) => `
                    <button type="button" class="extras-icon-pick ${selIcon === ic.id ? "selected" : ""}" data-pe-icon="${ic.id}" title="${ic.label}">
                      ${extraSvg(ic.id)}
                    </button>`
                  ).join("")}
                </div>
              </div>
              <button type="submit" class="btn btn-primary btn-block" id="pe-submit-btn">Сохранить изменения</button>
            </form>
          `;

          root.querySelector("#btn-edit-piggy-back").addEventListener("click", () => {
            haptic("select");
            renderPiggyList();
          });
          root.querySelectorAll("[data-pe-color]").forEach((btn) => {
            btn.addEventListener("click", () => {
              haptic("select");
              selColor = btn.getAttribute("data-pe-color");
              root.querySelectorAll("[data-pe-color]").forEach((b) => b.classList.toggle("selected", b === btn));
            });
          });
          root.querySelectorAll("[data-pe-icon]").forEach((btn) => {
            btn.addEventListener("click", () => {
              haptic("select");
              selIcon = btn.getAttribute("data-pe-icon");
              root.querySelectorAll("[data-pe-icon]").forEach((b) => b.classList.toggle("selected", b === btn));
            });
          });
          root.querySelector("#piggy-edit-form").addEventListener("submit", async (ev) => {
            ev.preventDefault();
            const submitBtn = root.querySelector("#pe-submit-btn");
            const title = (root.querySelector("#pe-title").value || "").trim();
            const target = Number(root.querySelector("#pe-target").value);
            if (!title || !(target > 0)) return;
            submitBtn.disabled = true;
            try {
              await api.updatePiggyBank(bank.id, {
                title,
                target_amount: target,
                note: (root.querySelector("#pe-note").value || "").trim(),
                icon_key: selIcon,
                color_theme: selColor,
              });
              haptic("notify", "success");
              showToast("Копилка обновлена");
              if (onExtrasUpdated) onExtrasUpdated();
              await loadPiggy();
            } catch (err) {
              haptic("notify", "error");
              showToast(err.message);
              submitBtn.disabled = false;
            }
          });
        }

        function openCreatePiggyForm() {
          const couple = getCouple ? getCouple() : null;
          let selScope = "shared";
          let selColor = "rose";
          let selIcon = "piggy";
          const defCur = (couple && couple.currency) || "BYN";

          root.innerHTML = `
            <div class="extras-subform-head">
              <button type="button" class="btn btn-soft btn-sm" id="btn-piggy-back">${icons.chevronLeft}<span>К копилкам</span></button>
              <span class="extras-subform-title">Новая копилка</span>
            </div>

            <form id="piggy-create-form">
              <div class="field">
                <label class="field-label">Тип копилки</label>
                <div class="segmented-control" style="margin:0;">
                  <button type="button" class="seg-btn active" data-pscope="shared">Общая (вдвоём)</button>
                  <button type="button" class="seg-btn" data-pscope="personal">Личная (только я)</button>
                </div>
                <p class="piggy-scope-hint" id="pf-scope-hint">Пополнять и разбить общую копилку могут оба партнёра.</p>
              </div>
              <div class="field">
                <label class="field-label">На что копим?</label>
                <input type="text" class="field-input" id="pf-title" maxlength="160" required placeholder="Например: Поездка к морю" />
              </div>
              <div class="field-grid-2">
                <div class="field">
                  <label class="field-label">Целевая сумма</label>
                  <input type="number" class="field-input" id="pf-target" min="1" step="0.01" required placeholder="1000" />
                </div>
                <div class="field">
                  <label class="field-label">Валюта</label>
                  <select class="field-input" id="pf-currency">
                    ${["BYN", "RUB", "USD", "EUR"]
                      .map((c) => `<option value="${c}" ${c === defCur ? "selected" : ""}>${c}</option>`)
                      .join("")}
                  </select>
                </div>
              </div>
              <div class="field">
                <label class="field-label">Заметка (необязательно)</label>
                <input type="text" class="field-input" id="pf-note" maxlength="400" placeholder="Детали мечты..." />
              </div>
              <div class="field">
                <label class="field-label">Цвет копилки</label>
                <div class="extras-color-row">
                  ${COUPON_COLORS.map(
                    (c) => `
                    <button type="button" class="extras-swatch-btn ${selColor === c.id ? "selected" : ""}" data-pf-color="${c.id}" style="background:${c.bg};border-color:${c.accent};" title="${c.label}">
                      <span style="background:${c.accent};"></span>
                    </button>`
                  ).join("")}
                </div>
              </div>
              <div class="field">
                <label class="field-label">Символ цели</label>
                <div class="extras-icon-row">
                  ${PIGGY_ICONS.map(
                    (ic) => `
                    <button type="button" class="extras-icon-pick ${selIcon === ic.id ? "selected" : ""}" data-pf-icon="${ic.id}" title="${ic.label}">
                      ${extraSvg(ic.id)}
                    </button>`
                  ).join("")}
                </div>
              </div>
              <button type="submit" class="btn btn-primary btn-block" id="pf-submit-btn">Открыть копилку</button>
            </form>
          `;

          root.querySelector("#btn-piggy-back").addEventListener("click", () => {
            haptic("select");
            renderPiggyList();
          });

          root.querySelectorAll("[data-pscope]").forEach((btn) => {
            btn.addEventListener("click", () => {
              haptic("select");
              selScope = btn.getAttribute("data-pscope");
              root.querySelectorAll("[data-pscope]").forEach((b) => b.classList.toggle("selected", b === btn));
              root.querySelectorAll("[data-pscope]").forEach((b) => b.classList.toggle("active", b === btn));
              const hint = root.querySelector("#pf-scope-hint");
              if (hint) {
                hint.textContent =
                  selScope === "shared"
                    ? "Пополнять и разбить общую копилку могут оба партнёра."
                    : "Партнёр увидит вашу цель и прогресс, но пополнять и разбить копилку сможете только вы.";
              }
            });
          });

          root.querySelectorAll("[data-pf-color]").forEach((btn) => {
            btn.addEventListener("click", () => {
              haptic("select");
              selColor = btn.getAttribute("data-pf-color");
              root.querySelectorAll("[data-pf-color]").forEach((b) => b.classList.toggle("selected", b === btn));
            });
          });

          root.querySelectorAll("[data-pf-icon]").forEach((btn) => {
            btn.addEventListener("click", () => {
              haptic("select");
              selIcon = btn.getAttribute("data-pf-icon");
              root.querySelectorAll("[data-pf-icon]").forEach((b) => b.classList.toggle("selected", b === btn));
            });
          });

          root.querySelector("#piggy-create-form").addEventListener("submit", async (ev) => {
            ev.preventDefault();
            const submitBtn = root.querySelector("#pf-submit-btn");
            const title = (root.querySelector("#pf-title").value || "").trim();
            const target = Number(root.querySelector("#pf-target").value);
            if (!title || !(target > 0)) return;
            submitBtn.disabled = true;
            try {
              await api.createPiggyBank({
                title,
                target_amount: target,
                scope: selScope,
                currency: root.querySelector("#pf-currency").value,
                note: (root.querySelector("#pf-note").value || "").trim() || null,
                icon_key: selIcon,
                color_theme: selColor,
              });
              haptic("notify", "success");
              showToast("Копилка создана!", true);
              if (onExtrasUpdated) onExtrasUpdated();
              await loadPiggy();
            } catch (err) {
              haptic("notify", "error");
              showToast(err.message);
              submitBtn.disabled = false;
            }
          });
        }

        function openContributeForm(bank) {
          let direction = "deposit";
          const quickAmounts = [10, 25, 50, 100];

          root.innerHTML = `
            <div class="extras-subform-head">
              <button type="button" class="btn btn-soft btn-sm" id="btn-contrib-back">${icons.chevronLeft}<span>Назад</span></button>
              <span class="extras-subform-title">${esc(bank.title)}</span>
            </div>

            <div class="piggy-contrib-hero">
              ${piggyIllustrationSvg(bank.color_theme, false)}
              <div class="piggy-contrib-stat">
                <strong>${esc(formatMoney(bank.current_amount, bank.currency_symbol))}</strong>
                <span>из ${esc(formatMoney(bank.target_amount, bank.currency_symbol))} (${bank.progress_pct}%)</span>
              </div>
            </div>

            <form id="piggy-contrib-form">
              <div class="segmented-control" style="margin-bottom:12px;">
                <button type="button" class="seg-btn active" data-pdir="deposit">Пополнить (+)</button>
                <button type="button" class="seg-btn" data-pdir="withdraw">Снять (-)</button>
              </div>

              <div class="piggy-quick-coins">
                ${quickAmounts
                  .map(
                    (amt) =>
                      `<button type="button" class="filter-pill" data-qamt="${amt}">+${amt} ${esc(bank.currency_symbol)}</button>`
                  )
                  .join("")}
              </div>

              <div class="field">
                <label class="field-label">Сумма (${esc(bank.currency_symbol)})</label>
                <input type="number" class="field-input" id="pc-amount" min="0.01" step="0.01" required placeholder="50" />
              </div>
              <div class="field">
                <label class="field-label">Комментарий (необязательно)</label>
                <input type="text" class="field-input" id="pc-note" maxlength="200" placeholder="Например: с зарплаты / сэкономили на кофе" />
              </div>
              <button type="submit" class="btn btn-primary btn-block" id="pc-submit-btn">Бросить монетку</button>
            </form>
          `;

          root.querySelector("#btn-contrib-back").addEventListener("click", () => {
            haptic("select");
            renderPiggyList();
          });

          root.querySelectorAll("[data-pdir]").forEach((btn) => {
            btn.addEventListener("click", () => {
              haptic("select");
              direction = btn.getAttribute("data-pdir");
              root.querySelectorAll("[data-pdir]").forEach((b) => b.classList.toggle("active", b === btn));
              const sub = root.querySelector("#pc-submit-btn");
              if (sub) sub.textContent = direction === "deposit" ? "Бросить монетку" : "Снять сумму";
            });
          });

          root.querySelectorAll("[data-qamt]").forEach((btn) => {
            btn.addEventListener("click", () => {
              haptic("select");
              const cur = Number(root.querySelector("#pc-amount").value || 0);
              const next = Math.round((cur + Number(btn.getAttribute("data-qamt"))) * 100) / 100;
              root.querySelector("#pc-amount").value = next;
            });
          });

          root.querySelector("#piggy-contrib-form").addEventListener("submit", async (ev) => {
            ev.preventDefault();
            const submitBtn = root.querySelector("#pc-submit-btn");
            const amount = Number(root.querySelector("#pc-amount").value);
            if (!(amount > 0)) return;
            submitBtn.disabled = true;
            try {
              const res = await api.contributePiggyBank(bank.id, {
                amount,
                direction,
                note: (root.querySelector("#pc-note").value || "").trim() || null,
              });
              if (onExtrasUpdated) onExtrasUpdated();
              if (direction === "withdraw") {
                haptic("notify", "success");
                showToast(`Снято ${formatMoney(amount, res.piggy.currency_symbol)} из копилки`);
                await loadPiggy();
              } else {
                playCoinDropAnimation(res.piggy, amount, res.goal_just_reached, esc, haptic, () =>
                  loadPiggy()
                );
              }
            } catch (err) {
              haptic("notify", "error");
              showToast(err.message);
              submitBtn.disabled = false;
            }
          });
        }

        function openPiggyHistory(bank) {
          const entries = bank.entries || [];
          root.innerHTML = `
            <div class="extras-subform-head">
              <button type="button" class="btn btn-soft btn-sm" id="btn-hist-back">${icons.chevronLeft}<span>К копилкам</span></button>
              <span class="extras-subform-title">${esc(bank.title)}</span>
            </div>
            ${
              entries.length === 0
                ? `<div class="card empty-state" style="box-shadow:none;background:var(--surface-soft);"><p class="empty-state-desc">Операций пока нет</p></div>`
                : `
                  <div class="piggy-history-list">
                    ${entries
                      .map((e) => {
                        const pos = Number(e.amount) >= 0;
                        return `
                          <div class="piggy-history-row">
                            <div>
                              <div class="piggy-history-who">${esc(e.user_name)}</div>
                              ${e.note ? `<div class="piggy-history-note">${esc(e.note)}</div>` : ""}
                              <div class="piggy-history-date">${esc(formatShortDate(e.created_at))}</div>
                            </div>
                            <span class="piggy-history-amt ${pos ? "pos" : "neg"}">
                              ${pos ? "+" : "-"}${esc(formatMoney(Math.abs(e.amount), bank.currency_symbol))}
                            </span>
                          </div>`;
                      })
                      .join("")}
                  </div>
                `
            }
          `;
          root.querySelector("#btn-hist-back").addEventListener("click", () => {
            haptic("select");
            renderPiggyList();
          });
        }

        async function loadPiggy() {
          try {
            data = await api.getPiggyBanks();
            renderPiggyList();
          } catch (err) {
            root.innerHTML = `<div class="card empty-state" style="box-shadow:none;"><p class="empty-state-desc">${esc(err.message)}</p></div>`;
          }
        }

        loadPiggy();
      }
    );
  }

  window.HedgeExtras = {
    extraSvg,
    piggyIllustrationSvg,
    openCouponsSheet,
    openMailboxSheet,
    openPiggyBanksSheet,
  };
})();

