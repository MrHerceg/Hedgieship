/* Hedgieship Telegram Mini App — Reactive Pastel SPA (Strictly Zero Emojis) */
(function () {
  const API = window.HedgeAPI;
  const ICONS = window.HedgeIcons;
  const tg = API.tg;

  const THEMES = [
    { id: "pearl_rose", label: "Жемчужная роза", colors: ["#c77494", "#efe5fa", "#fae9f0"], bg: "#fcf8fa" },
    { id: "mint_cream", label: "Мятный крем", colors: ["#5e9e88", "#e5f5ee", "#fceee5"], bg: "#f6fbf8" },
    { id: "sky_silk", label: "Небесный шёлк", colors: ["#6c8ed4", "#e7effc", "#f2eafb"], bg: "#f6f9fd" },
    { id: "peach_sunset", label: "Персиковый закат", colors: ["#d47e65", "#fcebe1", "#f8e7ef"], bg: "#fdf8f4" },
  ];

  const CURRENCIES = [
    { code: "BYN", label: "BYN (Br)" },
    { code: "RUB", label: "RUB (₽)" },
    { code: "USD", label: "USD ($)" },
    { code: "EUR", label: "EUR (€)" },
  ];

  const MOOD_LABELS = {
    great: "Отлично",
    ok: "Норм",
    sad: "Грустно",
  };

  const DATE_CATEGORIES = [
    { id: "anniversary", label: "Годовщина", badgeClass: "" },
    { id: "birthday", label: "День рождения", badgeClass: "alt-lavender" },
    { id: "trip", label: "Поездка", badgeClass: "alt-sage" },
    { id: "special", label: "Особенное", badgeClass: "alt-amber" },
  ];

  const PET_CATALOG = [
    { id: "hedgehog", label: "Ёжик", sub: "Уютный хранитель" },
    { id: "bear", label: "Медвежонок", sub: "Ласковый спутник" },
    { id: "cat", label: "Котик", sub: "Нежный мурлыка" },
    { id: "dog", label: "Собачка", sub: "Верный друг" },
    { id: "reindeer", label: "Оленёнок", sub: "Новогодний малыш" },
    { id: "squirrel", label: "Белочка", sub: "Любительница желудей" },
    { id: "bunny", label: "Зайчик", sub: "Ценитель ягодок и яблок" },
    { id: "fox", label: "Лисичка", sub: "Сладкоежка с какао" },
  ];

  const SCENE_CATALOG = [
    {
      id: "cozy_room",
      label: "Уютная гостиная",
      sub: "Солнечный уголок с мягким ковром",
      image_url: "/static/assets/scenes/cozy_room.webp",
    },
    {
      id: "meadow",
      label: "Цветочная поляна",
      sub: "Нежные холмы и полевые цветы",
      image_url: "/static/assets/scenes/meadow.webp",
    },
    {
      id: "evening_terrace",
      label: "Вечерняя веранда",
      sub: "Тёплые гирлянды и закатное небо",
      image_url: "/static/assets/scenes/evening_terrace.webp",
    },
    {
      id: "cafe_window",
      label: "Кофейня у окна",
      sub: "Уютный подоконник и выпечка",
      image_url: "/static/assets/scenes/cafe_window.webp",
    },
    {
      id: "winter_village",
      label: "Зимняя сказка",
      sub: "Домик Санты, сани и мягкий снег",
      image_url: "/static/assets/scenes/winter_village.webp",
    },
    {
      id: "magic_forest",
      label: "Сказочная роща",
      sub: "Солнечная дубовая опушка и светлячки",
      image_url: "/static/assets/scenes/magic_forest.webp",
    },
  ];

  const BUDGET_TIERS = [
    { id: "cheap", label: "Дёшево", cls: "tier-cheap" },
    { id: "medium", label: "Средне", cls: "tier-medium" },
    { id: "expensive", label: "Дорого", cls: "tier-expensive" },
  ];

  const DEFAULT_TAGS_FALLBACK = {
    shopping: ["Срочно", "На ужин", "По акции", "Для дома", "Вкусное"],
    todos: ["Дом", "Срочно", "Выходные", "Вместе", "Покупки"],
    cravings: ["Прямо сейчас", "Вкусняшка", "Уют", "Прогулка", "Забота"],
    places: ["Кафе", "Прогулка", "Кино", "Романтика", "Природа", "Море", "Горы", "Уикенд"],
    wishlist: ["День рождения", "Праздник", "Для уюта", "Техника", "Одежда", "Мечта"],
    dates: ["Годовщина", "День рождения", "Поездка", "Праздник", "Важное"],
  };

  const QUICK_CRAVINGS_COUPLE = [
    "Хочу обнимашек",
    "Хочу сладкого",
    "Хочу сок",
    "Хочу погулять",
    "Хочу чай / кофе",
    "Хочу массаж",
  ];

  const QUICK_CRAVINGS_FRIEND = [
    "Хочу кофе / чай",
    "Хочу погулять",
    "Хочу вкусно поесть",
    "Хочу сладкого",
    "Хочу поболтать",
    "Хочу поиграть",
  ];

  const state = {
    user: null,
    couple: null,
    spaces: [],
    pet: null,
    moods: null,
    upcomingDates: [],
    upcomingPlaces: [],
    checkinBrief: null,
    questsSummary: null,
    match3Summary: null,
    extrasSummary: null,
    tagsMap: {},
    botUsername: "Hedgieship_bot",

    activeTab: "us",
    homeSubTab: "shopping", // shopping | todos
    shoppingFilter: "groceries", // groceries | other
    placesSection: "date", // date | trip
    placesStatusFilter: "planned", // planned | visited
    placesKindFilter: "all", // all | planned | spontaneous
    placesSearch: "",
    wishCategory: "gifts", // gifts | watch | dreams
    wishOwnerTab: "mine", // mine | partner (gifts)
    wishWatchFilter: "active", // active | done (watch)
    wishDreamFilter: "all", // all | mine | partner (dreams)
    checkinSubTab: "survey", // survey | charts
    checkinEditing: false,
    checkinDraft: {},
    checkinDraftNote: "",
    chartMode: "week", // week | all
    chartWeekStart: null,
    chartInspectIdx: 0,
    onboardingSpecies: "hedgehog",
    onboardingSpaceType: "couple",

    homeData: null,
    placesData: null,
    wishlistData: null,
    datesData: null,
    checkinsData: null,
    renderedTabKey: null,
    dataSig: {
      us: "",
      home: "",
      places: "",
      checkins: "",
      wishlist: "",
      dates: "",
    },

    // Optimistic pet tapping queue
    pendingTaps: 0,
    tapFlushTimer: null,
    isFlushingTaps: false,

    // Render memoization & network guards
    headerSig: "",
    lastSpacesFetchedAt: 0,
    switchingSpace: false,
  };

  const preloadedImageUrls = new Set();
  const preloadedImageRefs = [];

  function preloadImageUrl(url) {
    if (!url || preloadedImageUrls.has(url)) return;
    preloadedImageUrls.add(url);
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    // Keep bounded references in memory so mobile WebKit keeps decoded bitmaps warm
    preloadedImageRefs.push(img);
    if (preloadedImageRefs.length > 40) {
      preloadedImageRefs.shift();
    }
  }

  function preloadSpaceAvatars(spaces, couple, pet) {
    if (couple) {
      if (couple.me && couple.me.avatar_url) preloadImageUrl(couple.me.avatar_url);
      if (couple.partner && couple.partner.avatar_url) preloadImageUrl(couple.partner.avatar_url);
    }
    if (Array.isArray(spaces)) {
      spaces.forEach((sp) => {
        if (sp && sp.me && sp.me.avatar_url) preloadImageUrl(sp.me.avatar_url);
        if (sp && sp.partner && sp.partner.avatar_url) preloadImageUrl(sp.partner.avatar_url);
      });
    }
    if (pet) {
      if (pet.image_url) {
        preloadImageUrl(pet.image_url);
        const blinkUrl = getPetBlinkUrl(pet.image_url);
        if (blinkUrl) preloadImageUrl(blinkUrl);
      }
      if (pet.scene_image_url) preloadImageUrl(pet.scene_image_url);
    }
  }

  function syncActiveSpacePetInState(pet) {
    if (!pet || !state.couple || !Array.isArray(state.spaces)) return;
    const active = state.spaces.find((s) => s.id === state.couple.id);
    if (!active) return;
    active.pet_name = pet.name;
    active.pet_species = pet.species;
    active.pet_image_url = pet.image_url;
    if (typeof pet.streak_days === "number") active.streak_days = pet.streak_days;
  }

  const els = {
    header: document.getElementById("app-header"),
    brandMark: document.getElementById("brand-mark-slot"),
    brandHomeBtn: document.getElementById("brand-home-btn"),
    headerAvatars: document.getElementById("header-couple-avatars"),
    headerMailboxBtn: document.getElementById("header-mailbox-btn"),
    headerSettingsBtn: document.getElementById("header-settings-btn"),
    main: document.getElementById("main-content"),
    bottomNav: document.getElementById("bottom-nav"),
    sheetBackdrop: document.getElementById("sheet-backdrop"),
    sheetPanel: document.getElementById("sheet-panel"),
    cropOverlay: document.getElementById("crop-overlay"),
    gameOverlay: document.getElementById("game-overlay"),
    toastContainer: document.getElementById("toast-container"),
  };

  // =========================================================================
  // Utilities
  // =========================================================================
  function esc(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function haptic(type, value) {
    try {
      if (!tg || !tg.HapticFeedback) return;
      if (type === "impact") tg.HapticFeedback.impactOccurred(value || "light");
      else if (type === "notify") tg.HapticFeedback.notificationOccurred(value || "success");
      else if (type === "select") tg.HapticFeedback.selectionChanged();
    } catch (_) {
      // Ignore outside Telegram
    }
  }

  let activeToastEl = null;
  let activeToastTimer = null;
  let activeToastRemoveTimer = null;

  function showToast(message, celebrate = false) {
    const duration = celebrate ? 3200 : 2200;

    // Deduplicate: if exact same toast is already visible, just keep it without stacking
    if (activeToastEl && activeToastEl.isConnected && activeToastEl.textContent === message) {
      clearTimeout(activeToastTimer);
      clearTimeout(activeToastRemoveTimer);
      activeToastEl.style.transition = "";
      activeToastEl.style.opacity = "1";
      activeToastEl.style.transform = "translateY(0)";
    } else {
      clearTimeout(activeToastTimer);
      clearTimeout(activeToastRemoveTimer);
      els.toastContainer.innerHTML = "";
      const el = document.createElement("div");
      el.className = `toast${celebrate ? " celebrate" : ""}`;
      el.textContent = message;
      els.toastContainer.appendChild(el);
      activeToastEl = el;
    }

    const targetEl = activeToastEl;
    activeToastTimer = setTimeout(() => {
      if (!targetEl || !targetEl.isConnected) return;
      targetEl.style.transition = "opacity 0.25s ease, transform 0.25s ease";
      targetEl.style.opacity = "0";
      targetEl.style.transform = "translateY(-8px)";
      activeToastRemoveTimer = setTimeout(() => {
        if (targetEl.isConnected) targetEl.remove();
        if (activeToastEl === targetEl) activeToastEl = null;
      }, 260);
    }, duration);
  }

  function applyTheme(themeId) {
    const theme = THEMES.find((t) => t.id === themeId) || THEMES[0];
    document.documentElement.setAttribute("data-theme", theme.id);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme.bg);
    try {
      if (tg && tg.setHeaderColor) tg.setHeaderColor(theme.bg);
      if (tg && tg.setBackgroundColor) tg.setBackgroundColor(theme.bg);
    } catch (_) {
      // Older Telegram WebApp clients may ignore custom hex
    }
  }

  function renderAvatar(user, extraClass = "") {
    if (!user) {
      return `<span class="avatar-circle partner-tint ${extraClass}">?</span>`;
    }
    if (user.avatar_url) {
      return `
        <span class="avatar-circle ${extraClass}">
          <img src="${esc(user.avatar_url)}" alt="${esc(user.display_name)}"
               onerror="this.parentElement.textContent='${esc(user.initials)}'" />
        </span>`;
    }
    return `<span class="avatar-circle ${extraClass}">${esc(user.initials || "?")}</span>`;
  }

  function copyText(text, label = "Скопировано") {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => {
          haptic("notify", "success");
          showToast(label);
        },
        () => fallbackCopy(text, label)
      );
    } else {
      fallbackCopy(text, label);
    }
  }

  function fallbackCopy(text, label) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      haptic("notify", "success");
      showToast(label);
    } catch (_) {
      showToast("Не удалось скопировать");
    }
    ta.remove();
  }

  function shareInviteInTelegram(couple) {
    if (!couple || !couple.invite_link) return;
    const isFriend = couple.space_type === "friend";
    const shareText = isFriend
      ? `Присоединяйся к нашему пространству друзей в Hedgieship! Код приглашения: ${couple.invite_code}`
      : `Присоединяйся к нашей паре в Hedgieship! Код приглашения: ${couple.invite_code}`;
    const shareUrl =
      `https://t.me/share/url?url=${encodeURIComponent(couple.invite_link)}` +
      `&text=${encodeURIComponent(shareText)}`;
    if (tg && tg.openTelegramLink) {
      tg.openTelegramLink(shareUrl);
    } else {
      window.open(shareUrl, "_blank", "noopener");
    }
  }

  function spaceTypeMeta(spaceType) {
    if (spaceType === "friend") {
      return {
        key: "friend",
        label: "Друг",
        icon: ICONS.users,
        badgeClass: "is-friend",
      };
    }
    return {
      key: "couple",
      label: "Пара",
      icon: ICONS.heartFilled,
      badgeClass: "is-couple",
    };
  }

  function renderSpaceTypeBadge(spaceType, compact = false) {
    const meta = spaceTypeMeta(spaceType);
    return `<span class="space-type-badge ${meta.badgeClass}${compact ? " compact" : ""}">${meta.icon}<span>${meta.label}</span></span>`;
  }

  function pageSectionClass(tabKey, extraClass = "") {
    const isTabSwitch = state.renderedTabKey !== tabKey;
    state.renderedTabKey = tabKey;
    return [extraClass, isTabSwitch ? "page-enter" : ""].filter(Boolean).join(" ");
  }

  function computeUsDataSig(data) {
    return JSON.stringify({
      couple: data.couple || null,
      pet: data.pet || null,
      moods: data.moods || null,
      upcoming_dates: data.upcoming_dates || [],
      upcoming_places: data.upcoming_places || [],
      checkin_brief: data.checkin_brief || null,
      quests_summary: data.quests_summary || null,
      match3_summary: data.match3_summary || null,
      extras_summary: data.extras_summary || null,
    });
  }

  function clearSpaceCaches() {
    state.homeData = null;
    state.placesData = null;
    state.upcomingPlaces = [];
    state.placesSearch = "";
    state.wishlistData = null;
    state.datesData = null;
    state.checkinsData = null;
    state.questsSummary = null;
    state.match3Summary = null;
    state.extrasSummary = null;
    state.tagsMap = {};
    state.renderedTabKey = null;
    state.dataSig = { us: "", home: "", places: "", checkins: "", wishlist: "", dates: "" };
    state.checkinDraft = {};
    state.checkinDraftNote = "";
    state.checkinEditing = false;
    state.chartWeekStart = null;
    state.pendingTaps = 0;
    if (state.tapFlushTimer) {
      clearTimeout(state.tapFlushTimer);
      state.tapFlushTimer = null;
    }
  }

  function getThemePrimaryColor(themeId) {
    const found = THEMES.find((t) => t.id === themeId) || THEMES[0];
    return found.colors[0];
  }

  function getPetBlinkUrl(imageUrl) {
    if (!imageUrl || !imageUrl.endsWith(".webp")) return "";
    if (imageUrl.includes("hedgehog_adult.webp")) return "";
    return imageUrl.replace(/\.webp$/, "_blink.webp");
  }

  function renderSceneEffectsHtml(sceneId) {
    if (!sceneId || sceneId === "none") return "";

    if (sceneId === "cozy_room") {
      return `
        <div class="scene-fx-layer scene-fx-cozy-room" aria-hidden="true">
          <span class="scene-curtain-veil" style="left:3.5%;top:3%;width:12.5%;height:58%;--dur:5.4s;--delay:0s;"></span>
          <span class="scene-curtain-veil curtain-right" style="left:25.5%;top:8%;width:11%;height:52%;--dur:5.9s;--delay:-1.7s;"></span>
          <span class="scene-curtain-veil curtain-draft" style="left:11%;top:10%;width:22%;height:42%;--dur:6.2s;--delay:-0.9s;"></span>
          <span class="scene-sunbeam" style="left:8%;top:14%;width:30%;height:86%;--ang-a:-27deg;--ang-b:-21deg;--dur:8.6s;--delay:0s;"></span>
          <span class="scene-sunbeam" style="left:20%;top:18%;width:22%;height:78%;--ang-a:-24deg;--ang-b:-18deg;--dur:9.4s;--delay:-3.2s;"></span>
          <span class="scene-sun-mote" style="left:16%;top:38%;--sz:5px;--dur:6.8s;--delay:0s;"></span>
          <span class="scene-sun-mote" style="left:26%;top:52%;--sz:4px;--dur:7.5s;--delay:-2.1s;"></span>
          <span class="scene-sun-mote" style="left:34%;top:44%;--sz:6px;--dur:8.2s;--delay:-4.3s;"></span>
          <span class="scene-sun-mote" style="left:22%;top:64%;--sz:4px;--dur:6.4s;--delay:-1.2s;"></span>
          <span class="scene-sun-mote" style="left:41%;top:58%;--sz:5px;--dur:7.9s;--delay:-3.6s;"></span>
        </div>`;
    }

    if (sceneId === "cafe_window") {
      return `
        <div class="scene-fx-layer scene-fx-cafe-window" aria-hidden="true">
          <span class="scene-curtain-veil" style="left:6.5%;top:0%;width:15%;height:55%;--dur:5.2s;--delay:0s;"></span>
          <span class="scene-curtain-veil curtain-right" style="left:46%;top:2%;width:14%;height:54%;--dur:5.8s;--delay:-1.4s;"></span>
          <span class="scene-curtain-veil curtain-draft" style="left:17%;top:6%;width:33%;height:44%;--dur:6.4s;--delay:-2.2s;"></span>
          <span class="scene-sunbeam" style="left:15%;top:8%;width:34%;height:92%;--ang-a:-24deg;--ang-b:-18deg;--dur:8.8s;--delay:0s;"></span>
          <span class="scene-sunbeam" style="left:33%;top:12%;width:24%;height:84%;--ang-a:-21deg;--ang-b:-15deg;--dur:9.6s;--delay:-3.5s;"></span>
          <span class="scene-sun-mote" style="left:22%;top:32%;--sz:5px;--dur:6.6s;--delay:-0.5s;"></span>
          <span class="scene-sun-mote" style="left:36%;top:42%;--sz:6px;--dur:7.8s;--delay:-2.4s;"></span>
          <span class="scene-sun-mote" style="left:48%;top:50%;--sz:4px;--dur:6.9s;--delay:-4.1s;"></span>
          <span class="scene-sun-mote" style="left:29%;top:58%;--sz:5px;--dur:7.4s;--delay:-1.6s;"></span>
          <span class="scene-sun-mote" style="left:56%;top:62%;--sz:4px;--dur:8.1s;--delay:-3.1s;"></span>
        </div>`;
    }

    if (sceneId === "meadow") {
      const tuftSvgLeft = `<svg width="84" height="62" viewBox="0 0 84 62" fill="none"><path d="M12 62 C10 42 16 24 22 10" stroke="#6f9c68" stroke-width="2.4" stroke-linecap="round"/><path d="M24 62 C26 44 33 30 41 16" stroke="#7da870" stroke-width="2.2" stroke-linecap="round"/><path d="M38 62 C41 47 48 36 56 26" stroke="#85b077" stroke-width="2" stroke-linecap="round"/><path d="M6 62 C7 48 11 36 14 26" stroke="#689262" stroke-width="2" stroke-linecap="round"/><circle cx="22" cy="10" r="4.2" fill="#f7b7c8"/><circle cx="22" cy="10" r="1.6" fill="#f6dc7a"/><circle cx="41" cy="16" r="3.6" fill="#fbe08a"/><circle cx="56" cy="26" r="3.2" fill="#b7d8f7"/></svg>`;
      const tuftSvgRight = `<svg width="88" height="64" viewBox="0 0 88 64" fill="none"><path d="M74 64 C76 44 70 25 63 11" stroke="#6e9a66" stroke-width="2.4" stroke-linecap="round"/><path d="M58 64 C56 46 49 32 42 18" stroke="#7ea972" stroke-width="2.2" stroke-linecap="round"/><path d="M44 64 C41 49 34 38 28 28" stroke="#8ab57b" stroke-width="2" stroke-linecap="round"/><path d="M82 64 C80 48 77 36 74 26" stroke="#679160" stroke-width="2" stroke-linecap="round"/><circle cx="63" cy="11" r="4.4" fill="#fbe08a"/><circle cx="63" cy="11" r="1.6" fill="#d99a54"/><circle cx="42" cy="18" r="3.8" fill="#f6b2c6"/><circle cx="28" cy="28" r="3.2" fill="#c0daf8"/></svg>`;
      return `
        <div class="scene-fx-layer scene-fx-meadow" aria-hidden="true">
          <span class="scene-breeze-wisp" style="left:6%;top:36%;width:68px;--dur:6.2s;--delay:0s;"></span>
          <span class="scene-breeze-wisp" style="left:28%;top:50%;width:82px;--dur:7.4s;--delay:-2.6s;"></span>
          <span class="scene-breeze-wisp" style="left:16%;top:64%;width:60px;--dur:5.8s;--delay:-4.1s;"></span>
          <span class="scene-meadow-petal" style="left:4%;top:42%;--sz:7px;--h:5px;--col:rgba(255,214,226,0.92);--dur:7.4s;--delay:0s;"></span>
          <span class="scene-meadow-petal" style="left:14%;top:56%;--sz:5px;--h:5px;--col:rgba(255,255,255,0.90);--dur:6.6s;--delay:-1.8s;"></span>
          <span class="scene-meadow-petal" style="left:8%;top:68%;--sz:7px;--h:4px;--col:rgba(255,234,158,0.92);--dur:8.1s;--delay:-3.5s;"></span>
          <span class="scene-meadow-petal" style="left:24%;top:34%;--sz:6px;--h:4px;--col:rgba(255,222,232,0.88);--dur:7.8s;--delay:-4.9s;"></span>
          <span class="scene-meadow-petal" style="left:32%;top:60%;--sz:5px;--h:5px;--col:rgba(255,255,255,0.86);--dur:6.9s;--delay:-2.9s;"></span>
          <span class="scene-meadow-tuft" style="left:-4px;--rot-a:-5deg;--rot-b:7deg;--dur:3.4s;--delay:0s;">${tuftSvgLeft}</span>
          <span class="scene-meadow-tuft" style="left:16%;opacity:0.78;--rot-a:-4deg;--rot-b:6deg;--dur:3.9s;--delay:-1.3s;">${tuftSvgLeft}</span>
          <span class="scene-meadow-tuft" style="right:-4px;--rot-a:-6deg;--rot-b:5deg;--dur:3.6s;--delay:-0.7s;">${tuftSvgRight}</span>
          <span class="scene-meadow-tuft" style="right:15%;opacity:0.78;--rot-a:-5deg;--rot-b:6deg;--dur:4.1s;--delay:-2.1s;">${tuftSvgRight}</span>
        </div>`;
    }

    if (sceneId === "evening_terrace") {
      const bulbs = [
        { x: 9, y: 14, dur: "2.3s", delay: "0s", sz: "20px" },
        { x: 16, y: 15, dur: "3.1s", delay: "-0.8s", sz: "22px" },
        { x: 25, y: 16, dur: "2.6s", delay: "-1.4s", sz: "22px" },
        { x: 34, y: 11, dur: "3.4s", delay: "-0.4s", sz: "24px" },
        { x: 41, y: 15, dur: "2.2s", delay: "-1.9s", sz: "22px" },
        { x: 46, y: 16, dur: "2.9s", delay: "-0.6s", sz: "24px" },
        { x: 50, y: 17, dur: "3.3s", delay: "-2.2s", sz: "24px" },
        { x: 55, y: 16, dur: "2.5s", delay: "-1.1s", sz: "22px" },
        { x: 65, y: 11, dur: "3.0s", delay: "-0.3s", sz: "24px" },
        { x: 73, y: 16, dur: "2.4s", delay: "-1.7s", sz: "22px" },
        { x: 82, y: 16, dur: "3.2s", delay: "-0.9s", sz: "22px" },
        { x: 91, y: 14, dur: "2.7s", delay: "-2.0s", sz: "20px" },
      ];
      return `
        <div class="scene-fx-layer scene-fx-evening-terrace" aria-hidden="true">
          ${bulbs
            .map(
              (b) =>
                `<span class="scene-bulb-glow" style="left:${b.x}%;top:${b.y}%;--sz:${b.sz};--dur:${b.dur};--delay:${b.delay};"></span>`
            )
            .join("")}
          <span class="scene-sky-star" style="left:31%;top:24%;--dur:2.9s;--delay:-0.4s;"></span>
          <span class="scene-sky-star" style="left:65%;top:18%;--dur:3.5s;--delay:-1.6s;"></span>
          <span class="scene-sky-star" style="left:43%;top:22%;--dur:3.1s;--delay:-2.3s;"></span>
          <span class="scene-terrace-leaf" style="left:6%;top:28%;--sz:8px;--h:5px;--col:rgba(156,204,142,0.92);--dx1:16px;--dx2:-6px;--dx3:12px;--dur:6.4s;--delay:0s;"></span>
          <span class="scene-terrace-leaf" style="left:11%;top:35%;--sz:7px;--h:5px;--col:rgba(246,188,202,0.92);--dx1:12px;--dx2:24px;--dx3:8px;--dur:7.2s;--delay:-2.4s;"></span>
          <span class="scene-terrace-leaf" style="left:8%;top:24%;--sz:6px;--h:4px;--col:rgba(174,216,158,0.88);--dx1:18px;--dx2:4px;--dx3:20px;--dur:6.9s;--delay:-4.3s;"></span>
          <span class="scene-terrace-leaf" style="left:90%;top:27%;--sz:8px;--h:5px;--col:rgba(156,204,142,0.92);--dx1:-16px;--dx2:6px;--dx3:-14px;--dur:6.6s;--delay:-1.1s;"></span>
          <span class="scene-terrace-leaf" style="left:86%;top:34%;--sz:7px;--h:5px;--col:rgba(246,192,208,0.92);--dx1:-12px;--dx2:-22px;--dx3:-6px;--dur:7.5s;--delay:-3.6s;"></span>
          <span class="scene-terrace-leaf" style="left:93%;top:24%;--sz:6px;--h:4px;--col:rgba(176,216,162,0.88);--dx1:-18px;--dx2:-4px;--dx3:-16px;--dur:6.8s;--delay:-5.1s;"></span>
        </div>`;
    }

    if (sceneId === "winter_village") {
      // Aligned to winter_village.webp: Santa's cabin lights (left), pine fairy lights (right), sleigh lantern & chimney smoke
      const cabinBulbs = [
        { x: 9, y: 49, sz: "13px", dur: "2.4s", delay: "0s" },
        { x: 16, y: 48, sz: "14px", dur: "3.1s", delay: "-0.8s" },
        { x: 25, y: 39, sz: "13px", dur: "2.7s", delay: "-1.5s" },
        { x: 30, y: 29, sz: "14px", dur: "2.2s", delay: "-0.4s" },
        { x: 35, y: 39, sz: "13px", dur: "3.0s", delay: "-1.9s" },
        { x: 43, y: 48, sz: "13px", dur: "2.5s", delay: "-1.1s" },
        // Pine tree fairy lights on the right
        { x: 78, y: 42, sz: "14px", dur: "2.8s", delay: "-0.3s" },
        { x: 82, y: 47, sz: "14px", dur: "2.3s", delay: "-1.4s" },
        { x: 90, y: 32, sz: "15px", dur: "3.2s", delay: "-0.6s" },
        { x: 94, y: 43, sz: "15px", dur: "2.6s", delay: "-2.1s" },
        { x: 89, y: 50, sz: "14px", dur: "2.9s", delay: "-1.0s" },
        { x: 96, y: 59, sz: "14px", dur: "2.4s", delay: "-1.7s" },
      ];
      const flakes = [
        { x: 7, sz: "5px", dur: "5.8s", delay: "0s", dx: "16px" },
        { x: 18, sz: "4px", dur: "6.9s", delay: "-2.1s", dx: "-12px" },
        { x: 29, sz: "6px", dur: "5.2s", delay: "-3.6s", dx: "18px" },
        { x: 39, sz: "4px", dur: "7.3s", delay: "-1.2s", dx: "-14px" },
        { x: 48, sz: "5px", dur: "6.1s", delay: "-4.4s", dx: "14px" },
        { x: 57, sz: "6px", dur: "5.5s", delay: "-0.7s", dx: "-16px" },
        { x: 66, sz: "4px", dur: "6.8s", delay: "-2.8s", dx: "15px" },
        { x: 76, sz: "5px", dur: "5.9s", delay: "-4.9s", dx: "-12px" },
        { x: 85, sz: "6px", dur: "5.4s", delay: "-1.8s", dx: "14px" },
        { x: 93, sz: "4px", dur: "6.5s", delay: "-3.3s", dx: "-15px" },
      ];
      return `
        <div class="scene-fx-layer scene-fx-winter-village" aria-hidden="true">
          <span class="scene-winter-moon-halo" style="left:67.5%;top:14.5%;"></span>
          <span class="scene-sky-star" style="left:46.5%;top:11.5%;--dur:2.8s;--delay:-0.3s;"></span>
          <span class="scene-sky-star" style="left:58%;top:8.5%;--dur:3.4s;--delay:-1.5s;"></span>
          <span class="scene-sky-star" style="left:57%;top:22.5%;--dur:2.6s;--delay:-2.2s;"></span>
          <span class="scene-sky-star" style="left:80%;top:7.5%;--dur:3.1s;--delay:-0.9s;"></span>
          <span class="scene-winter-smoke" style="left:15.5%;top:20%;--sz:26px;--dur:6.2s;--delay:0s;"></span>
          <span class="scene-winter-smoke" style="left:16.5%;top:19%;--sz:32px;--dur:6.8s;--delay:-2.1s;"></span>
          <span class="scene-winter-smoke" style="left:17.5%;top:18%;--sz:28px;--dur:6.5s;--delay:-4.2s;"></span>
          <span class="scene-winter-glow" style="left:11%;top:55.5%;--sz:34px;--dur:4.2s;--delay:0s;"></span>
          <span class="scene-winter-glow" style="left:22%;top:55%;--sz:36px;--dur:4.6s;--delay:-1.4s;"></span>
          <span class="scene-winter-glow" style="left:35.3%;top:53%;--sz:26px;--dur:3.4s;--delay:-0.7s;"></span>
          <span class="scene-winter-glow" style="left:71.6%;top:67.5%;--sz:34px;--dur:3.0s;--delay:-1.1s;"></span>
          ${cabinBulbs
            .map(
              (b) =>
                `<span class="scene-winter-bulb" style="left:${b.x}%;top:${b.y}%;--sz:${b.sz};--dur:${b.dur};--delay:${b.delay};"></span>`
            )
            .join("")}
          ${flakes
            .map(
              (f) =>
                `<span class="scene-winter-flake" style="left:${f.x}%;--sz:${f.sz};--dur:${f.dur};--delay:${f.delay};--dx:${f.dx};"></span>`
            )
            .join("")}
        </div>`;
    }

    if (sceneId === "magic_forest") {
      const fireflies = [
        { x: 15, y: 34, sz: "9px", dur: "4.6s", delay: "0s", dx: "12px", dy: "-10px" },
        { x: 26, y: 46, sz: "7px", dur: "5.2s", delay: "-1.4s", dx: "-10px", dy: "-14px" },
        { x: 35, y: 28, sz: "8px", dur: "4.9s", delay: "-2.7s", dx: "14px", dy: "8px" },
        { x: 64, y: 31, sz: "9px", dur: "5.4s", delay: "-0.8s", dx: "-14px", dy: "-11px" },
        { x: 75, y: 42, sz: "10px", dur: "4.4s", delay: "-2.1s", dx: "11px", dy: "-12px" },
        { x: 84, y: 35, sz: "7px", dur: "5.8s", delay: "-3.5s", dx: "-12px", dy: "9px" },
        { x: 20, y: 58, sz: "8px", dur: "5.1s", delay: "-1.9s", dx: "15px", dy: "-9px" },
        { x: 80, y: 56, sz: "8px", dur: "4.7s", delay: "-3.1s", dx: "-13px", dy: "-10px" },
        { x: 51, y: 44, sz: "6px", dur: "5.6s", delay: "-0.5s", dx: "9px", dy: "-12px" },
      ];
      return `
        <div class="scene-fx-layer scene-fx-magic-forest" aria-hidden="true">
          <span class="scene-sunbeam" style="left:28%;top:0%;width:24%;height:88%;--ang-a:-18deg;--ang-b:-12deg;--dur:9.2s;--delay:0s;"></span>
          <span class="scene-sunbeam" style="left:48%;top:0%;width:22%;height:84%;--ang-a:16deg;--ang-b:22deg;--dur:9.8s;--delay:-3.4s;"></span>
          ${fireflies
            .map(
              (ff) =>
                `<span class="scene-forest-firefly" style="left:${ff.x}%;top:${ff.y}%;--sz:${ff.sz};--dur:${ff.dur};--delay:${ff.delay};--dx:${ff.dx};--dy:${ff.dy};"></span>`
            )
            .join("")}
          <span class="scene-terrace-leaf" style="left:12%;top:12%;--sz:8px;--h:5px;--col:rgba(148,196,124,0.92);--dx1:18px;--dx2:-6px;--dx3:14px;--dur:7.2s;--delay:0s;"></span>
          <span class="scene-terrace-leaf" style="left:24%;top:10%;--sz:7px;--h:5px;--col:rgba(232,196,104,0.92);--dx1:12px;--dx2:24px;--dx3:10px;--dur:8.1s;--delay:-2.9s;"></span>
          <span class="scene-terrace-leaf" style="left:76%;top:11%;--sz:8px;--h:5px;--col:rgba(154,202,130,0.92);--dx1:-18px;--dx2:6px;--dx3:-14px;--dur:7.5s;--delay:-1.4s;"></span>
          <span class="scene-terrace-leaf" style="left:87%;top:16%;--sz:7px;--h:4px;--col:rgba(238,186,112,0.9);--dx1:-14px;--dx2:-22px;--dx3:-8px;--dur:7.9s;--delay:-4.3s;"></span>
        </div>`;
    }

    return "";
  }

  function applyBootstrapData(data) {
    if (data.user) state.user = data.user;
    state.couple = data.couple || null;
    if (Array.isArray(data.spaces)) {
      state.spaces = data.spaces;
      state.lastSpacesFetchedAt = Date.now();
    }
    state.pet = data.pet || null;
    state.moods = data.moods || null;
    state.upcomingDates = data.upcoming_dates || [];
    state.upcomingPlaces = data.upcoming_places || [];
    state.checkinBrief = data.checkin_brief || null;
    state.questsSummary = data.quests_summary || null;
    state.match3Summary = data.match3_summary || null;
    state.extrasSummary = data.extras_summary || null;
    if (data.tags_map) state.tagsMap = data.tags_map;
    if (data.bot_username) state.botUsername = data.bot_username;
    state.dataSig.us = computeUsDataSig(data);

    preloadSpaceAvatars(state.spaces, state.couple, state.pet);

    const activeTheme =
      (state.couple && state.couple.theme) || (state.user && state.user.theme) || "pearl_rose";
    applyTheme(activeTheme);

    if (state.couple && state.couple.space_type === "friend") {
      if (state.activeTab === "checkins") state.activeTab = "us";
      if (state.homeSubTab === "shopping") state.homeSubTab = "todos";
      if (state.wishCategory === "dreams") state.wishCategory = "gifts";
    }
  }

  async function switchToSpace(coupleId) {
    if (!coupleId || (state.couple && state.couple.id === coupleId)) {
      dismissSheetAnimated();
      return;
    }
    if (state.switchingSpace) return;
    state.switchingSpace = true;
    haptic("select");
    try {
      const res = await API.switchSpace(coupleId);
      clearSpaceCaches();
      applyBootstrapData(res);
      closeSheet();
      updateHeader();
      renderActiveTab();
      if (state.activeTab === "home") await loadHomeData();
      else if (state.activeTab === "places") await loadPlacesData();
      else if (state.activeTab === "checkins") await loadCheckinsData();
      else if (state.activeTab === "wishlist") await loadWishlistData();
      else if (state.activeTab === "dates") await loadDatesData();
      if (state.couple) prefetchTabDataQuietly(state.couple.id);
      haptic("notify", "success");
      showToast(`Пространство: ${res.couple.name}`);
    } catch (err) {
      haptic("notify", "error");
      showToast(err.message);
    } finally {
      state.switchingSpace = false;
    }
  }

  function renderTagChipsHtml(tags) {
    if (!Array.isArray(tags) || tags.length === 0) return "";
    return `
      <div class="item-tags-row">
        ${tags.map((t) => `<span class="item-tag-pill">#${esc(t)}</span>`).join("")}
      </div>`;
  }

  function getAvailableTags(scope) {
    const serverList = state.tagsMap && Array.isArray(state.tagsMap[scope]) ? state.tagsMap[scope] : [];
    const fallback = DEFAULT_TAGS_FALLBACK[scope] || [];
    const out = [];
    const seen = new Set();
    for (const t of [...serverList, ...fallback]) {
      const clean = String(t || "").trim();
      if (!clean) continue;
      const low = clean.toLowerCase();
      if (!seen.has(low)) {
        seen.add(low);
        out.push(clean);
      }
    }
    return out;
  }

  function renderTagPickerHtml(scope, selectedTags) {
    const selected = Array.isArray(selectedTags) ? selectedTags : [];
    const selectedLow = new Set(selected.map((t) => String(t).toLowerCase()));
    const pool = getAvailableTags(scope);
    for (const t of selected) {
      if (!pool.some((x) => x.toLowerCase() === String(t).toLowerCase())) {
        pool.unshift(t);
      }
    }
    return `
      <div class="field" data-tag-picker-scope="${esc(scope)}">
        <label class="field-label">Теги</label>
        <div class="tag-picker-chips" data-tag-chips>
          ${pool
            .map(
              (t) => `
              <button type="button" class="tag-pick-chip ${selectedLow.has(t.toLowerCase()) ? "selected" : ""}" data-tag-val="${esc(t)}">
                <span>#${esc(t)}</span>
              </button>`
            )
            .join("")}
          <button type="button" class="tag-pick-chip add-custom-chip" data-tag-add-toggle>
            ${ICONS.plus}
            <span>Свой тег</span>
          </button>
        </div>
        <div class="tag-custom-row hidden" data-tag-custom-row>
          <input type="text" class="field-input" data-tag-custom-input maxlength="32" placeholder="Название тега..." autocomplete="off" />
          <button type="button" class="btn btn-soft btn-sm" data-tag-custom-save>Добавить</button>
        </div>
      </div>`;
  }

  function mountTagPicker(panel, scope, initialSelected) {
    const root = panel.querySelector(`[data-tag-picker-scope="${scope}"]`);
    const selected = [];
    const seenInit = new Set();
    (Array.isArray(initialSelected) ? initialSelected : []).forEach((t) => {
      const clean = String(t || "").trim().replace(/^#+/, "").trim();
      if (clean && !seenInit.has(clean.toLowerCase())) {
        seenInit.add(clean.toLowerCase());
        selected.push(clean);
      }
    });
    if (!root) return { getTags: () => [...selected] };

    const chipsWrap = root.querySelector("[data-tag-chips]");
    const customRow = root.querySelector("[data-tag-custom-row]");
    const customInput = root.querySelector("[data-tag-custom-input]");
    const customSave = root.querySelector("[data-tag-custom-save]");

    function renderChips() {
      const selLow = new Set(selected.map((x) => x.toLowerCase()));
      const pool = getAvailableTags(scope);
      for (const t of selected) {
        if (!pool.some((x) => x.toLowerCase() === t.toLowerCase())) {
          pool.unshift(t);
        }
      }
      chipsWrap.innerHTML =
        pool
          .map(
            (t) => `
            <button type="button" class="tag-pick-chip ${selLow.has(t.toLowerCase()) ? "selected" : ""}" data-tag-val="${esc(t)}">
              <span>#${esc(t)}</span>
            </button>`
          )
          .join("") +
        `<button type="button" class="tag-pick-chip add-custom-chip" data-tag-add-toggle>
           ${ICONS.plus}
           <span>Свой тег</span>
         </button>`;

      chipsWrap.querySelectorAll("[data-tag-val]").forEach((btn) => {
        btn.addEventListener("click", () => {
          haptic("select");
          const val = btn.getAttribute("data-tag-val");
          const idx = selected.findIndex((x) => x.toLowerCase() === val.toLowerCase());
          if (idx >= 0) {
            selected.splice(idx, 1);
          } else if (selected.length < 8) {
            selected.push(val);
          } else {
            showToast("Можно выбрать до 8 тегов");
          }
          renderChips();
        });
      });

      const addToggle = chipsWrap.querySelector("[data-tag-add-toggle]");
      if (addToggle) {
        addToggle.addEventListener("click", () => {
          haptic("select");
          customRow.classList.toggle("hidden");
          if (!customRow.classList.contains("hidden")) {
            customInput.focus();
          }
        });
      }
    }

    async function commitCustomTag() {
      const raw = (customInput.value || "").trim().replace(/^#+/, "").trim();
      if (!raw) return;
      const clean = raw.replace(/\s+/g, " ").slice(0, 32);
      if (!selected.some((x) => x.toLowerCase() === clean.toLowerCase())) {
        if (selected.length >= 8) {
          showToast("Можно выбрать до 8 тегов");
          return;
        }
        selected.push(clean);
      }
      if (!state.tagsMap[scope]) state.tagsMap[scope] = [];
      if (!state.tagsMap[scope].some((x) => x.toLowerCase() === clean.toLowerCase())) {
        state.tagsMap[scope].unshift(clean);
      }
      customInput.value = "";
      customRow.classList.add("hidden");
      renderChips();
      haptic("notify", "success");
      try {
        const res = await API.createTag(scope, clean);
        if (res && res.tags) state.tagsMap = res.tags;
      } catch (_) {
        // Optimistic tag stays selected and will also be saved with the item
      }
    }

    customSave.addEventListener("click", commitCustomTag);
    customInput.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        commitCustomTag();
      }
    });

    renderChips();
    return { getTags: () => [...selected] };
  }

  function renderSpacesListHtml(spaces) {
    const list = Array.isArray(spaces) ? spaces : [];
    if (list.length === 0) {
      return `<div class="empty-state" style="padding: 16px 8px;"><p class="empty-state-desc">Пока нет пространств</p></div>`;
    }
    return `
      <div class="space-list">
        ${list
          .map((sp) => {
            const isActive = Boolean(sp.is_active || (state.couple && state.couple.id === sp.id));
            const subParts = [esc(sp.pet_name || "Питомец")];
            if (!sp.is_complete) subParts.push("Ожидает приглашённого");
            return `
              <button type="button" class="space-list-card ${isActive ? "active" : ""}" data-switch-space="${sp.id}">
                <span class="space-list-avatars">
                  ${renderAvatar(sp.me)}
                  ${renderAvatar(sp.partner, "partner-tint")}
                </span>
                <span class="space-list-info">
                  <span class="space-list-top">
                    <span class="space-theme-dot" style="background:${getThemePrimaryColor(sp.theme)};" aria-hidden="true"></span>
                    <span class="space-list-name">${esc(sp.name)}</span>
                    ${renderSpaceTypeBadge(sp.space_type, true)}
                  </span>
                  <span class="space-list-sub">
                    <span>${subParts.join(" · ")}</span>
                    <span class="space-list-flame">${ICONS.flame}<span>${sp.streak_days || 0} дн.</span></span>
                  </span>
                </span>
                <span class="space-list-status" aria-hidden="true">
                  ${isActive ? ICONS.check : ICONS.chevronRight}
                </span>
              </button>`;
          })
          .join("")}
      </div>`;
  }

  function openExternalLink(url) {
    if (!url) return;
    if (tg && tg.openLink) {
      tg.openLink(url);
    } else {
      window.open(url, "_blank", "noopener");
    }
  }

  function daysWord(n) {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return "день";
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "дня";
    return "дней";
  }

  // =========================================================================
  // Bottom Sheet System (Locked X-axis + Tactile Drag-to-Dismiss Handle)
  // =========================================================================
  let sheetCleanup = null;
  let sheetDismissTimer = null;

  function openSheet(htmlContent, onMount) {
    if (sheetDismissTimer) {
      clearTimeout(sheetDismissTimer);
      sheetDismissTimer = null;
    }
    if (sheetCleanup) {
      sheetCleanup();
      sheetCleanup = null;
    }

    els.sheetPanel.classList.remove("dragging");
    els.sheetPanel.style.transition = "";
    els.sheetPanel.style.transform = "";
    els.sheetBackdrop.style.backgroundColor = "";
    els.sheetBackdrop.style.opacity = "";

    els.sheetPanel.innerHTML =
      `<div class="sheet-drag-zone" data-sheet-drag role="button" tabindex="0" aria-label="Потяните вниз, чтобы скрыть панель">` +
      `<div class="sheet-handle"></div>` +
      `</div>` +
      `<div class="sheet-scroll-body">${htmlContent}</div>`;
    const scrollBody = els.sheetPanel.querySelector(".sheet-scroll-body");
    if (scrollBody) {
      scrollBody.scrollTop = 0;
      scrollBody.scrollLeft = 0;
    }
    els.sheetBackdrop.classList.remove("hidden");
    document.body.classList.add("sheet-open");

    const closeBtn = els.sheetPanel.querySelector("[data-close-sheet]");
    if (closeBtn) closeBtn.addEventListener("click", () => dismissSheetAnimated());

    sheetCleanup = attachSheetDrag(els.sheetPanel, els.sheetBackdrop);
    if (onMount) onMount(els.sheetPanel);
  }

  function dismissSheetAnimated() {
    if (els.sheetBackdrop.classList.contains("hidden")) return;
    els.sheetPanel.classList.remove("dragging");
    els.sheetPanel.style.transition = "transform 0.22s cubic-bezier(0.32, 0.72, 0, 1)";
    els.sheetPanel.style.transform = "translate3d(0, 102%, 0)";
    els.sheetBackdrop.style.backgroundColor = "rgba(42, 28, 40, 0)";
    sheetDismissTimer = setTimeout(() => {
      sheetDismissTimer = null;
      closeSheet();
    }, 215);
  }

  function closeSheet() {
    if (sheetDismissTimer) {
      clearTimeout(sheetDismissTimer);
      sheetDismissTimer = null;
    }
    if (sheetCleanup) {
      sheetCleanup();
      sheetCleanup = null;
    }
    els.sheetBackdrop.classList.add("hidden");
    els.sheetBackdrop.style.backgroundColor = "";
    els.sheetBackdrop.style.opacity = "";
    els.sheetPanel.classList.remove("dragging");
    els.sheetPanel.style.transition = "";
    els.sheetPanel.style.transform = "";
    els.sheetPanel.innerHTML = "";
    document.body.classList.remove("sheet-open");
  }

  function attachSheetDrag(panel, backdrop) {
    const dragZone = panel.querySelector("[data-sheet-drag]");
    const scrollBody = panel.querySelector(".sheet-scroll-body") || panel;
    const header = panel.querySelector(".sheet-header");

    let active = false;
    let dragging = false;
    let startedOnHandle = false;
    let startedOnDragZone = false;
    let startY = 0;
    let startX = 0;
    let currentDy = 0;
    let startTime = 0;

    function isInteractiveTarget(target) {
      return Boolean(target && target.closest("button, a, input, select, textarea, label"));
    }

    function beginDrag(clientX, clientY, target) {
      const onHandle = Boolean(dragZone && dragZone.contains(target));
      const onHeader = Boolean(header && header.contains(target) && !isInteractiveTarget(target));
      const atTopOfPanel = scrollBody.scrollTop <= 1 && !isInteractiveTarget(target);
      if (!onHandle && !onHeader && !atTopOfPanel) return false;

      active = true;
      dragging = false;
      startedOnDragZone = onHandle;
      startedOnHandle = onHandle || onHeader;
      startX = clientX;
      startY = clientY;
      currentDy = 0;
      startTime = Date.now();
      return true;
    }

    function moveDrag(clientX, clientY, ev) {
      if (!active) return;
      const dy = clientY - startY;
      const dx = clientX - startX;

      // Cancel if user tries to scroll up inside panel content
      if (!dragging) {
        if (!startedOnHandle && (scrollBody.scrollTop > 1 || dy <= 6 || Math.abs(dx) > dy)) {
          active = false;
          return;
        }
        if (startedOnHandle && dy <= 2) {
          if (ev.cancelable) ev.preventDefault();
          return;
        }
        dragging = true;
        panel.classList.add("dragging");
        panel.style.animation = "none";
        panel.style.transition = "none";
      }

      if (ev.cancelable) ev.preventDefault();
      currentDy = Math.max(0, dy);
      panel.style.transform = `translate3d(0, ${currentDy}px, 0)`;

      const progress = Math.min(1, currentDy / Math.max(240, panel.offsetHeight * 0.65));
      backdrop.style.backgroundColor = `rgba(42, 28, 40, ${(0.36 * (1 - progress)).toFixed(3)})`;
    }

    function endDrag() {
      if (!active) return;
      const elapsed = Math.max(1, Date.now() - startTime);
      const velocity = currentDy / elapsed;
      const wasDragging = dragging;
      const wasHandleTap = startedOnDragZone && !wasDragging && elapsed < 260;

      active = false;
      dragging = false;
      panel.classList.remove("dragging");

      if (wasHandleTap) {
        haptic("impact", "light");
        dismissSheetAnimated();
        return;
      }

      if (!wasDragging) return;

      const closeThreshold = Math.min(110, panel.offsetHeight * 0.24);
      if (currentDy > closeThreshold || (currentDy > 36 && velocity > 0.45)) {
        haptic("impact", "light");
        dismissSheetAnimated();
      } else {
        panel.style.transition = "transform 0.26s cubic-bezier(0.22, 1, 0.36, 1)";
        panel.style.transform = "translate3d(0, 0, 0)";
        backdrop.style.backgroundColor = "rgba(42, 28, 40, 0.36)";
      }
    }

    function onTouchStart(ev) {
      if (ev.touches.length !== 1) return;
      const t = ev.touches[0];
      beginDrag(t.clientX, t.clientY, ev.target);
    }

    function onTouchMove(ev) {
      if (!active || ev.touches.length !== 1) return;
      const t = ev.touches[0];
      moveDrag(t.clientX, t.clientY, ev);
    }

    function onMouseDown(ev) {
      if (ev.button !== 0) return;
      if (!dragZone || !dragZone.contains(ev.target)) return;
      beginDrag(ev.clientX, ev.clientY, ev.target);
    }

    function onMouseMove(ev) {
      if (!active) return;
      moveDrag(ev.clientX, ev.clientY, ev);
    }

    function onMouseUp() {
      if (!active) return;
      endDrag();
    }

    panel.addEventListener("touchstart", onTouchStart, { passive: true });
    panel.addEventListener("touchmove", onTouchMove, { passive: false });
    panel.addEventListener("touchend", endDrag, { passive: true });
    panel.addEventListener("touchcancel", endDrag, { passive: true });
    panel.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);

    return () => {
      panel.removeEventListener("touchstart", onTouchStart);
      panel.removeEventListener("touchmove", onTouchMove);
      panel.removeEventListener("touchend", endDrag);
      panel.removeEventListener("touchcancel", endDrag);
      panel.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }

  els.sheetBackdrop.addEventListener("click", (ev) => {
    if (ev.target === els.sheetBackdrop) dismissSheetAnimated();
  });

  // =========================================================================
  // =========================================================================
  // Interactive WYSIWYG Photo Cropper (Exact Section Format + Live Previews)
  // =========================================================================
  const CROP_PRESETS = {
    gifts: {
      id: "gifts",
      sectionLabel: "Подарки",
      ratioLabel: "1:1",
      w: 244,
      h: 244,
      outW: 840,
      outH: 840,
      cardMiniW: 54,
      cardMiniH: 54,
      detailMiniW: 60,
      detailMiniH: 60,
    },
    dreams: {
      id: "dreams",
      sectionLabel: "Мечты",
      ratioLabel: "1:1",
      w: 244,
      h: 244,
      outW: 840,
      outH: 840,
      cardMiniW: 54,
      cardMiniH: 54,
      detailMiniW: 60,
      detailMiniH: 60,
    },
    watch: {
      id: "watch",
      sectionLabel: "Посмотреть",
      ratioLabel: "3:4",
      w: 186,
      h: 248,
      outW: 660,
      outH: 880,
      cardMiniW: 44,
      cardMiniH: 58,
      detailMiniW: 46,
      detailMiniH: 61,
    },
    places: {
      id: "places",
      sectionLabel: "Места",
      ratioLabel: "16:10",
      w: 288,
      h: 180,
      outW: 960,
      outH: 600,
      cardMiniW: 76,
      cardMiniH: 48,
      detailMiniW: 76,
      detailMiniH: 48,
    },
  };

  function openImageCropper(imageSource, presetKey, onConfirm) {
    const preset = CROP_PRESETS[presetKey] || CROP_PRESETS.gifts;

    let rotation = 0; // 0, 90, 180, 270
    let fitMode = false; // false = fill frame (cover), true = fit whole photo cleanly inside exact ratio
    let zoom = 1;
    let offsetX = 0;
    let offsetY = 0;

    const rawImg = new Image();
    rawImg.crossOrigin = "anonymous";
    let orientedCanvas = null;

    function buildOrientedCanvas() {
      const natW = rawImg.naturalWidth || 1;
      const natH = rawImg.naturalHeight || 1;
      const swapped = rotation === 90 || rotation === 270;
      const cw = swapped ? natH : natW;
      const ch = swapped ? natW : natH;
      const c = document.createElement("canvas");
      c.width = cw;
      c.height = ch;
      const ctx = c.getContext("2d");
      ctx.translate(cw / 2, ch / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.drawImage(rawImg, -natW / 2, -natH / 2);
      orientedCanvas = c;
    }

    function getMetrics() {
      const srcW = orientedCanvas ? orientedCanvas.width : 1;
      const srcH = orientedCanvas ? orientedCanvas.height : 1;
      const vw = preset.w;
      const vh = preset.h;
      const baseScale = fitMode ? Math.min(vw / srcW, vh / srcH) : Math.max(vw / srcW, vh / srcH);
      const scale = baseScale * zoom;
      const drawW = srcW * scale;
      const drawH = srcH * scale;
      const maxOffX = Math.max(0, (drawW - vw) / 2);
      const maxOffY = Math.max(0, (drawH - vh) / 2);
      return { srcW, srcH, vw, vh, scale, drawW, drawH, maxOffX, maxOffY };
    }

    function clampOffsets() {
      const { maxOffX, maxOffY } = getMetrics();
      offsetX = Math.max(-maxOffX, Math.min(maxOffX, offsetX));
      offsetY = Math.max(-maxOffY, Math.min(maxOffY, offsetY));
    }

    function renderFrameToContext(targetCtx, targetW, targetH) {
      if (!orientedCanvas) return;
      const { srcW, srcH, vw, vh, drawW, drawH } = getMetrics();
      const ratioX = targetW / vw;
      const ratioY = targetH / vh;

      targetCtx.save();
      if (fitMode) {
        // Soft blurred backdrop so uncropped screenshots look cohesive in the exact aspect ratio
        const coverScale = Math.max(targetW / srcW, targetH / srcH);
        const bgW = srcW * coverScale;
        const bgH = srcH * coverScale;
        targetCtx.fillStyle = "#f4edf2";
        targetCtx.fillRect(0, 0, targetW, targetH);
        targetCtx.save();
        targetCtx.filter = "blur(16px)";
        targetCtx.globalAlpha = 0.42;
        targetCtx.drawImage(orientedCanvas, (targetW - bgW) / 2, (targetH - bgH) / 2, bgW, bgH);
        targetCtx.restore();
      } else {
        targetCtx.fillStyle = "#1f1920";
        targetCtx.fillRect(0, 0, targetW, targetH);
      }
      const dx = (vw / 2 + offsetX - drawW / 2) * ratioX;
      const dy = (vh / 2 + offsetY - drawH / 2) * ratioY;
      targetCtx.drawImage(orientedCanvas, dx, dy, drawW * ratioX, drawH * ratioY);
      targetCtx.restore();
    }

    function closeCropper() {
      els.cropOverlay.classList.add("hidden");
      els.cropOverlay.innerHTML = "";
    }

    els.cropOverlay.innerHTML = `
      <div class="crop-dialog">
        <div class="sheet-header" style="margin-bottom: 0;">
          <div>
            <h3 class="sheet-title">Кадрирование фото</h3>
            <p class="crop-format-sub">Формат раздела «${esc(preset.sectionLabel)}» · ${esc(preset.ratioLabel)}</p>
          </div>
          <button type="button" class="sheet-close-btn" id="crop-close-btn">${ICONS.close}</button>
        </div>

        <div class="crop-stage-wrap">
          <div class="crop-viewport" id="crop-viewport" style="width:${preset.w}px;height:${preset.h}px;">
            <canvas id="crop-canvas" class="crop-canvas"></canvas>
            <div class="crop-grid-lines"></div>
          </div>
        </div>

        <div class="crop-live-previews">
          <div class="crop-preview-item">
            <div class="crop-mini-card">
              <canvas
                id="crop-mini-list"
                class="crop-mini-canvas"
                style="width:${preset.cardMiniW}px;height:${preset.cardMiniH}px;"
              ></canvas>
              <div class="crop-mini-lines"><span></span><span class="short"></span></div>
            </div>
            <span class="crop-preview-cap">В списке</span>
          </div>
          <div class="crop-preview-item">
            <div class="crop-mini-detail">
              <canvas
                id="crop-mini-open"
                class="crop-mini-canvas"
                style="width:${preset.detailMiniW}px;height:${preset.detailMiniH}px;"
              ></canvas>
            </div>
            <span class="crop-preview-cap">При открытии</span>
          </div>
        </div>

        <p class="crop-hint">
          Двигайте фото пальцем — в карточке и при открытии оно отобразится точно так же, без лишней обрезки
        </p>

        <div class="crop-controls-row">
          <span style="font-size: 12px; font-weight: 800; color: var(--text-secondary);">Зум</span>
          <input id="crop-zoom-slider" class="crop-zoom-slider" type="range" min="1" max="3" step="0.02" value="1" />
          <span id="crop-zoom-val" class="crop-zoom-val">1.0x</span>
        </div>

        <div class="crop-ratio-row">
          <button type="button" class="filter-pill" id="crop-fit-btn" style="height: 34px; padding: 0 12px; font-size: 12px;">
            Вместить целиком
          </button>
          <button type="button" class="btn btn-soft btn-sm" id="crop-rotate-btn" aria-label="Повернуть на 90 градусов">
            ${ICONS.rotateCw}
            <span>90°</span>
          </button>
        </div>

        <div class="btn-row">
          <button type="button" class="btn btn-outline" id="crop-cancel-btn">Отмена</button>
          <button type="button" class="btn btn-primary" id="crop-apply-btn">Применить</button>
        </div>
      </div>
    `;
    els.cropOverlay.classList.remove("hidden");

    const viewport = document.getElementById("crop-viewport");
    const canvas = document.getElementById("crop-canvas");
    const ctx = canvas.getContext("2d");
    const miniListCanvas = document.getElementById("crop-mini-list");
    const miniListCtx = miniListCanvas ? miniListCanvas.getContext("2d") : null;
    const miniOpenCanvas = document.getElementById("crop-mini-open");
    const miniOpenCtx = miniOpenCanvas ? miniOpenCanvas.getContext("2d") : null;
    const zoomSlider = document.getElementById("crop-zoom-slider");
    const zoomVal = document.getElementById("crop-zoom-val");
    const fitBtn = document.getElementById("crop-fit-btn");
    const applyBtn = document.getElementById("crop-apply-btn");

    function drawPreview() {
      if (!orientedCanvas) return;
      clampOffsets();
      const { vw, vh } = getMetrics();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      if (canvas.width !== Math.round(vw * dpr) || canvas.height !== Math.round(vh * dpr)) {
        canvas.width = Math.round(vw * dpr);
        canvas.height = Math.round(vh * dpr);
      }
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderFrameToContext(ctx, vw, vh);
      ctx.restore();

      // Update real-time card & detail mini previews
      if (miniListCanvas && miniListCtx) {
        const mw = Math.round(preset.cardMiniW * dpr);
        const mh = Math.round(preset.cardMiniH * dpr);
        if (miniListCanvas.width !== mw || miniListCanvas.height !== mh) {
          miniListCanvas.width = mw;
          miniListCanvas.height = mh;
        }
        miniListCtx.clearRect(0, 0, mw, mh);
        renderFrameToContext(miniListCtx, mw, mh);
      }
      if (miniOpenCanvas && miniOpenCtx) {
        const ow = Math.round(preset.detailMiniW * dpr);
        const oh = Math.round(preset.detailMiniH * dpr);
        if (miniOpenCanvas.width !== ow || miniOpenCanvas.height !== oh) {
          miniOpenCanvas.width = ow;
          miniOpenCanvas.height = oh;
        }
        miniOpenCtx.clearRect(0, 0, ow, oh);
        renderFrameToContext(miniOpenCtx, ow, oh);
      }

      zoomSlider.value = String(zoom);
      zoomVal.textContent = `${zoom.toFixed(1)}x`;
      if (fitBtn) fitBtn.classList.toggle("active", fitMode);
    }

    function exportCroppedDataUrl() {
      const out = document.createElement("canvas");
      out.width = preset.outW;
      out.height = preset.outH;
      const outCtx = out.getContext("2d");
      renderFrameToContext(outCtx, out.width, out.height);
      return out.toDataURL("image/jpeg", 0.9);
    }

    // Pan & pinch-to-zoom handlers on viewport
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let pinchStartDist = 0;
    let pinchStartZoom = 1;

    function touchDist(t1, t2) {
      return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
    }

    viewport.addEventListener(
      "touchstart",
      (ev) => {
        if (ev.touches.length === 1) {
          dragging = true;
          lastX = ev.touches[0].clientX;
          lastY = ev.touches[0].clientY;
        } else if (ev.touches.length === 2) {
          dragging = false;
          pinchStartDist = touchDist(ev.touches[0], ev.touches[1]);
          pinchStartZoom = zoom;
        }
      },
      { passive: true }
    );

    viewport.addEventListener(
      "touchmove",
      (ev) => {
        if (ev.cancelable) ev.preventDefault();
        if (ev.touches.length === 1 && dragging) {
          const nx = ev.touches[0].clientX;
          const ny = ev.touches[0].clientY;
          offsetX += nx - lastX;
          offsetY += ny - lastY;
          lastX = nx;
          lastY = ny;
          drawPreview();
        } else if (ev.touches.length === 2 && pinchStartDist > 0) {
          const dist = touchDist(ev.touches[0], ev.touches[1]);
          zoom = Math.max(1, Math.min(3, pinchStartZoom * (dist / pinchStartDist)));
          drawPreview();
        }
      },
      { passive: false }
    );

    viewport.addEventListener("touchend", () => {
      dragging = false;
      pinchStartDist = 0;
    });

    viewport.addEventListener("mousedown", (ev) => {
      if (ev.button !== 0) return;
      dragging = true;
      lastX = ev.clientX;
      lastY = ev.clientY;
    });

    const onWinMouseMove = (ev) => {
      if (!dragging) return;
      offsetX += ev.clientX - lastX;
      offsetY += ev.clientY - lastY;
      lastX = ev.clientX;
      lastY = ev.clientY;
      drawPreview();
    };
    const onWinMouseUp = () => {
      dragging = false;
    };
    window.addEventListener("mousemove", onWinMouseMove);
    window.addEventListener("mouseup", onWinMouseUp);

    function cleanupAndClose() {
      window.removeEventListener("mousemove", onWinMouseMove);
      window.removeEventListener("mouseup", onWinMouseUp);
      closeCropper();
    }

    zoomSlider.addEventListener("input", () => {
      zoom = Math.max(1, Math.min(3, Number(zoomSlider.value) || 1));
      drawPreview();
    });

    if (fitBtn) {
      fitBtn.addEventListener("click", () => {
        haptic("select");
        fitMode = !fitMode;
        zoom = 1;
        offsetX = 0;
        offsetY = 0;
        drawPreview();
      });
    }

    document.getElementById("crop-rotate-btn").addEventListener("click", () => {
      haptic("select");
      rotation = (rotation + 90) % 360;
      offsetX = 0;
      offsetY = 0;
      buildOrientedCanvas();
      drawPreview();
    });

    document.getElementById("crop-close-btn").addEventListener("click", cleanupAndClose);
    document.getElementById("crop-cancel-btn").addEventListener("click", cleanupAndClose);

    applyBtn.addEventListener("click", async () => {
      if (!orientedCanvas) return;
      applyBtn.disabled = true;
      applyBtn.textContent = "Загружаем...";
      try {
        const dataUrl = exportCroppedDataUrl();
        await onConfirm(dataUrl);
        haptic("notify", "success");
        cleanupAndClose();
      } catch (err) {
        showToast(err.message || "Не удалось сохранить фото");
        applyBtn.disabled = false;
        applyBtn.textContent = "Применить";
      }
    });

    rawImg.onload = () => {
      buildOrientedCanvas();
      drawPreview();
    };
    rawImg.onerror = () => {
      showToast("Не удалось открыть изображение для обрезки");
      cleanupAndClose();
    };
    rawImg.src = imageSource;
  }

  // =========================================================================
  // Header & Navigation Setup
  // =========================================================================
  function initChrome() {
    els.brandMark.innerHTML = ICONS.brandHeart;
    els.headerSettingsBtn.innerHTML = ICONS.settings;

    document.querySelectorAll(".nav-icon[data-icon]").forEach((slot) => {
      const key = slot.getAttribute("data-icon");
      slot.innerHTML = ICONS[key] || "";
    });

    els.brandHomeBtn.addEventListener("click", () => {
      if (state.couple) switchTab("us");
    });

    els.headerAvatars.addEventListener("click", () => {
      if (state.couple) openSpacesSheet();
    });

    els.headerSettingsBtn.addEventListener("click", () => {
      if (state.couple) openSettingsSheet();
    });

    if (els.headerMailboxBtn) {
      els.headerMailboxBtn.addEventListener("click", () => {
        if (state.couple && state.couple.space_type !== "friend") {
          haptic("select");
          openMailbox();
        }
      });
    }

    document.querySelectorAll(".bottom-nav .nav-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.getAttribute("data-tab");
        if (tab) switchTab(tab);
      });
    });
  }

  function updateHeader() {
    if (!state.couple) {
      els.header.classList.add("hidden");
      els.bottomNav.classList.add("hidden");
      state.headerSig = "";
      return;
    }
    els.header.classList.remove("hidden");
    els.bottomNav.classList.remove("hidden");
    const count = state.spaces ? state.spaces.length : 1;
    const me = state.couple.me;
    const partner = state.couple.partner;
    const isFriend = state.couple.space_type === "friend";
    const readyLetters = Number((state.extrasSummary && state.extrasSummary.letters_ready) || 0);
    const sealedLetters = Number((state.extrasSummary && state.extrasSummary.letters_sealed) || 0);
    const nextHeaderSig = [
      state.couple.id,
      state.couple.name,
      state.couple.space_type,
      count,
      readyLetters,
      sealedLetters,
      me ? `${me.avatar_url || ""}:${me.initials || ""}` : "",
      partner ? `${partner.avatar_url || ""}:${partner.initials || ""}` : "",
    ].join("|");

    if (nextHeaderSig !== state.headerSig) {
      state.headerSig = nextHeaderSig;
      els.headerAvatars.setAttribute(
        "aria-label",
        `Переключить пространство (${state.couple.name})`
      );
      els.headerAvatars.innerHTML = `
        <span class="avatar-pair-sm">
          ${renderAvatar(me)}
          ${renderAvatar(partner, "partner-tint")}
        </span>
        <span class="header-space-name">${esc(state.couple.name)}</span>
        <span class="header-space-meta">
          ${count > 1 ? `<span class="header-space-count">${count}</span>` : ""}
          <span class="header-space-chevron">${ICONS.chevronDown}</span>
        </span>`;

      if (els.headerMailboxBtn) {
        els.headerMailboxBtn.classList.toggle("hidden", isFriend);
        els.headerMailboxBtn.classList.toggle("has-ready-mail", !isFriend && readyLetters > 0);
        els.headerMailboxBtn.innerHTML = `
          ${ICONS.mail}
          ${
            readyLetters > 0
              ? `<span class="header-mail-badge">${readyLetters}</span>`
              : sealedLetters > 0
                ? `<span class="header-mail-dot"></span>`
                : ""
          }`;
      }

      // Adapt bottom-nav "Дом" -> "Дела" when active space is a friend space
      const homeNavBtn = document.querySelector('.bottom-nav .nav-item[data-tab="home"]');
      if (homeNavBtn) {
        const iconEl = homeNavBtn.querySelector(".nav-icon");
        const lblEl = homeNavBtn.querySelector(".nav-label");
        if (iconEl) iconEl.innerHTML = isFriend ? ICONS.checklist : ICONS.home;
        if (lblEl) lblEl.textContent = isFriend ? "Дела" : "Дом";
      }
    }
  }

  async function switchTab(tab) {
    if (tab === "checkins" && state.couple && state.couple.space_type === "friend") {
      tab = "us";
    }
    // Re-tapping the already active tab smoothly scrolls to top without wiping or flickering DOM
    if (tab === state.activeTab && state.renderedTabKey === tab) {
      haptic("select");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    haptic("select");
    state.activeTab = tab;
    const navTarget = tab === "checkins" ? "us" : tab;
    document.querySelectorAll(".bottom-nav .nav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-tab") === navTarget);
    });
    window.scrollTo({ top: 0, behavior: "instant" });

    if (tab === "us") {
      renderUsView();
      refreshBootstrapQuietly();
    } else if (tab === "home") {
      renderHomeView();
      await loadHomeData();
    } else if (tab === "places") {
      renderPlacesView();
      await loadPlacesData();
    } else if (tab === "checkins") {
      renderCheckinsView();
      await loadCheckinsData();
    } else if (tab === "wishlist") {
      renderWishlistView();
      await loadWishlistData();
    } else if (tab === "dates") {
      renderDatesView();
      await loadDatesData();
    }
  }

  // =========================================================================
  // Data Loading
  // =========================================================================
  async function loadBootstrap(requestedSpaceId) {
    try {
      const data = await API.getMe(requestedSpaceId || null);
      applyBootstrapData(data);

      updateHeader();
      if (!state.couple) {
        renderOnboardingView();
      } else {
        renderActiveTab();
        prefetchTabDataQuietly(state.couple.id);
      }
    } catch (err) {
      els.header.classList.add("hidden");
      els.bottomNav.classList.add("hidden");
      els.main.innerHTML = `
        <div class="card empty-state" style="margin-top: 40px;">
          <div class="empty-state-icon">${ICONS.lock}</div>
          <h2 class="empty-state-title">Нужен вход через Telegram</h2>
          <p class="empty-state-desc">${esc(err.message)}</p>
        </div>`;
    }
  }

  let prefetchToken = 0;

  async function prefetchTabDataQuietly(expectedCoupleId) {
    if (!expectedCoupleId) return;
    const myToken = ++prefetchToken;
    const isStale = () => myToken !== prefetchToken || !state.couple || state.couple.id !== expectedCoupleId;

    // Give first paint & interactive taps full priority over background warm-up
    await new Promise((resolve) => setTimeout(resolve, 350));
    if (isStale()) return;

    const tasks = [
      async () => {
        if (state.homeData) return;
        const fresh = await API.getHome();
        if (!isStale() && fresh && !state.homeData) {
          state.homeData = fresh;
          state.dataSig.home = JSON.stringify(fresh);
        }
      },
      async () => {
        if (state.placesData) return;
        const fresh = await API.getPlaces();
        if (!isStale() && fresh && !state.placesData) {
          state.placesData = fresh;
          state.dataSig.places = JSON.stringify(fresh);
        }
      },
      async () => {
        if (state.wishlistData) return;
        const fresh = await API.getWishlist();
        if (!isStale() && fresh && !state.wishlistData) {
          state.wishlistData = fresh;
          state.dataSig.wishlist = JSON.stringify(fresh);
        }
      },
      async () => {
        if (Array.isArray(state.datesData)) return;
        const res = await API.getDates();
        if (!isStale() && res && !Array.isArray(state.datesData)) {
          const dates = res.dates || [];
          state.datesData = dates;
          state.dataSig.dates = JSON.stringify(dates);
        }
      },
    ];

    // Fetch sequentially (1 at a time) so the VPS MySQL pool always stays free for instant user taps
    for (const runTask of tasks) {
      if (isStale()) return;
      try {
        await runTask();
      } catch (_) {
        // Background warm-up is best-effort
      }
    }
  }

  async function refreshBootstrapQuietly() {
    try {
      const data = await API.getMe();
      const prevSig = state.dataSig.us;
      const nextSig = computeUsDataSig(data);

      state.user = data.user;
      state.couple = data.couple;
      if (Array.isArray(data.spaces)) {
        state.spaces = data.spaces;
        state.lastSpacesFetchedAt = Date.now();
      }
      // Preserve optimistic taps if user is actively tapping right now
      if (state.pendingTaps === 0 && !state.isFlushingTaps) {
        state.pet = data.pet;
      }
      state.moods = data.moods;
      state.upcomingDates = data.upcoming_dates || [];
      state.upcomingPlaces = data.upcoming_places || [];
      state.checkinBrief = data.checkin_brief || null;
      state.questsSummary = data.quests_summary || null;
      state.match3Summary = data.match3_summary || null;
      state.extrasSummary = data.extras_summary || null;
      if (data.tags_map) state.tagsMap = data.tags_map;
      state.dataSig.us = nextSig;

      preloadSpaceAvatars(state.spaces, state.couple, state.pet);

      if (state.couple && state.couple.theme) {
        applyTheme(state.couple.theme);
      }
      updateHeader();
      if (
        state.activeTab === "us" &&
        state.couple &&
        state.pendingTaps === 0 &&
        nextSig !== prevSig
      ) {
        renderUsView();
      }
    } catch (_) {
      // Quiet background refresh
    }
  }

  async function loadHomeData() {
    const hadData = Boolean(state.homeData);
    try {
      const fresh = await API.getHome();
      const sig = JSON.stringify(fresh);
      const changed = !hadData || sig !== state.dataSig.home;
      state.homeData = fresh;
      state.dataSig.home = sig;
      if (state.activeTab === "home" && changed) renderHomeView();
    } catch (err) {
      showToast(err.message);
    }
  }

  async function loadPlacesData() {
    const hadData = Boolean(state.placesData);
    try {
      const fresh = await API.getPlaces();
      const sig = JSON.stringify(fresh);
      const changed = !hadData || sig !== state.dataSig.places;
      state.placesData = fresh;
      state.dataSig.places = sig;
      if (state.activeTab === "places" && changed) renderPlacesView();
    } catch (err) {
      showToast(err.message);
    }
  }

  async function loadCheckinsData() {
    const hadData = Boolean(state.checkinsData);
    try {
      const data = await API.getCheckins();
      const sig = JSON.stringify(data);
      const changed = !hadData || sig !== state.dataSig.checkins;
      state.checkinsData = data;
      state.dataSig.checkins = sig;
      if (data.current_week) {
        state.checkinBrief = {
          week_label: data.current_week.week_label,
          my_completed: data.current_week.my_completed,
          partner_completed: data.current_week.partner_completed,
          both_completed: data.current_week.both_completed,
        };
      }
      // Sync selected chart week to latest unlocked week if unset
      const unlocked = (data.history || []).filter((w) => w.both_completed);
      if (unlocked.length > 0 && !unlocked.some((w) => w.week_start === state.chartWeekStart)) {
        state.chartWeekStart = unlocked[0].week_start;
      }
      if (state.activeTab === "checkins" && changed) renderCheckinsView();
    } catch (err) {
      showToast(err.message);
    }
  }

  async function loadWishlistData() {
    const hadData = Boolean(state.wishlistData);
    try {
      const fresh = await API.getWishlist();
      const sig = JSON.stringify(fresh);
      const changed = !hadData || sig !== state.dataSig.wishlist;
      state.wishlistData = fresh;
      state.dataSig.wishlist = sig;
      if (state.activeTab === "wishlist" && changed) renderWishlistView();
    } catch (err) {
      showToast(err.message);
    }
  }

  async function loadDatesData() {
    const hadData = Array.isArray(state.datesData);
    try {
      const res = await API.getDates();
      const dates = res.dates || [];
      const sig = JSON.stringify(dates);
      const changed = !hadData || sig !== state.dataSig.dates;
      state.datesData = dates;
      state.upcomingDates = state.datesData.slice(0, 3);
      state.dataSig.dates = sig;
      if (state.activeTab === "dates" && changed) renderDatesView();
    } catch (err) {
      showToast(err.message);
    }
  }

  function renderActiveTab() {
    if (!state.couple) {
      renderOnboardingView();
      return;
    }
    if (state.activeTab === "us") renderUsView();
    else if (state.activeTab === "home") renderHomeView();
    else if (state.activeTab === "places") renderPlacesView();
    else if (state.activeTab === "checkins") renderCheckinsView();
    else if (state.activeTab === "wishlist") renderWishlistView();
    else if (state.activeTab === "dates") renderDatesView();
  }

  // =========================================================================
  // 1. Onboarding View (Create Space or Enter Invite Code — Default Hedgehog)
  // =========================================================================
  function renderOnboardingView() {
    const st = state.onboardingSpaceType || "couple";
    const isFriend = st === "friend";
    els.main.innerHTML = `
      <section class="${pageSectionClass("onboarding", "onboarding-wrap")}">
        <div class="card onboarding-hero">
          <div class="onboarding-art-wrap">
            <img src="/static/assets/pets/welcome_duo.webp" alt="Hedgieship" class="onboarding-art" />
          </div>
          <h1 class="onboarding-title">Hedgieship</h1>
          <p class="onboarding-desc">
            Нежное пространство для пары или близкого друга: общий питомец, огонёк активности, места, вишлист, важные даты и списки.
          </p>

          <div class="field-label" style="text-align: left; margin-top: 18px; margin-bottom: 8px;">Кто это для вас?</div>
          <div class="space-type-picker">
            <button type="button" class="space-type-card ${!isFriend ? "selected" : ""}" data-pick-space-type="couple">
              <span class="space-type-card-icon">${ICONS.heartFilled}</span>
              <span class="space-type-card-title">Пара</span>
              <span class="space-type-card-sub">Для отношений</span>
            </button>
            <button type="button" class="space-type-card is-friend ${isFriend ? "selected" : ""}" data-pick-space-type="friend">
              <span class="space-type-card-icon">${ICONS.users}</span>
              <span class="space-type-card-title">Друг</span>
              <span class="space-type-card-sub">Для дружбы</span>
            </button>
          </div>

          <button id="btn-create-couple" type="button" class="btn btn-primary btn-block" style="margin-top: 6px;">
            ${isFriend ? ICONS.users : ICONS.heartFilled}
            <span>${isFriend ? "Создать пространство (Друг)" : "Создать пространство (Пара)"}</span>
          </button>

          <div class="divider-label">или введите код приглашения</div>

          <form id="join-couple-form" class="code-input-row">
            <input
              id="join-code-input"
              type="text"
              class="code-input"
              placeholder="КОД"
              maxlength="12"
              autocomplete="off"
              required
            />
            <button type="submit" class="btn btn-outline">Войти</button>
          </form>
        </div>
      </section>
    `;

    els.main.querySelectorAll("[data-pick-space-type]").forEach((btn) => {
      btn.addEventListener("click", () => {
        haptic("select");
        state.onboardingSpaceType = btn.getAttribute("data-pick-space-type") || "couple";
        renderOnboardingView();
      });
    });

    const createBtn = document.getElementById("btn-create-couple");
    createBtn.addEventListener("click", async () => {
      createBtn.disabled = true;
      try {
        const res = await API.createCouple({
          space_type: state.onboardingSpaceType || "couple",
          pet_species: "hedgehog",
        });
        clearSpaceCaches();
        applyBootstrapData(res);
        haptic("notify", "success");
        showToast("Пространство создано! Отправьте код приглашения", true);
        updateHeader();
        renderActiveTab();
        if (state.couple) prefetchTabDataQuietly(state.couple.id);
      } catch (err) {
        showToast(err.message);
        createBtn.disabled = false;
      }
    });

    const joinForm = document.getElementById("join-couple-form");
    joinForm.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const input = document.getElementById("join-code-input");
      const submitBtn = joinForm.querySelector('button[type="submit"]');
      const code = (input.value || "").trim();
      if (!code || (submitBtn && submitBtn.disabled)) return;
      if (submitBtn) submitBtn.disabled = true;
      try {
        const res = await API.joinCouple(code);
        clearSpaceCaches();
        applyBootstrapData(res);
        haptic("notify", "success");
        showToast("Вы присоединились к пространству!", true);
        updateHeader();
        renderActiveTab();
        if (state.couple) prefetchTabDataQuietly(state.couple.id);
      } catch (err) {
        haptic("notify", "error");
        showToast(err.message);
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }

  // =========================================================================
  // 2. Us (Main) Tab — Couple Card + Shared Pet + Mood + Upcoming Dates
  // =========================================================================
  function renderUsView() {
    const couple = state.couple;
    const pet = state.pet;
    if (!couple || !pet) return;

    const myTaps = Math.min(pet.taps_target_per_partner, pet.my_taps);
    const totalSegs = 20;
    const filledSegs = Math.round((myTaps / pet.taps_target_per_partner) * totalSegs);
    const segmentsHtml = Array.from({ length: totalSegs }, (_, idx) =>
      `<span class="tap-seg ${idx < filledSegs ? "filled" : ""}"></span>`
    ).join("");

    const xpPct = Math.min(100, Math.round((pet.xp / Math.max(1, pet.xp_needed)) * 100));
    const species = PET_CATALOG.some((p) => p.id === pet.species) ? pet.species : "hedgehog";
    const sceneImgUrl = pet.scene_image_url || null;
    const myMood = state.moods ? state.moods.my_mood : null;
    const partnerMood = state.moods ? state.moods.partner_mood : null;

    const isFriend = couple.space_type === "friend";
    const openCravingsCount = Number((couple.stats && couple.stats.open_cravings_count) || 0);
    const homeStatsCount = isFriend
      ? couple.stats.open_todos_count
      : couple.stats.open_todos_count + couple.stats.open_shopping_count + openCravingsCount;
    const firstTileHtml = isFriend
      ? `
          <button type="button" class="stat-tile" id="tile-cravings">
            <span class="stat-tile-value">${openCravingsCount}</span>
            <span class="stat-tile-label">Желаний</span>
          </button>`
      : couple.days_together !== null
        ? `
          <button type="button" class="stat-tile" id="tile-start-date">
            <span class="stat-tile-value">${couple.days_together}</span>
            <span class="stat-tile-label">${daysWord(couple.days_together)} вместе</span>
          </button>`
        : `
          <button type="button" class="stat-tile dashed" id="tile-start-date">
            <span class="stat-tile-value" style="color: var(--accent);">+</span>
            <span class="stat-tile-label">Дата начала</span>
          </button>`;

    const inviteBannerHtml = !couple.is_complete
      ? `
        <div class="card invite-banner">
          <div class="invite-banner-top">
            <div>
              <div style="font-weight: 800; font-size: 14.5px;">${isFriend ? "Пригласите друга" : "Пригласите вашу половинку"}</div>
              <div style="font-size: 12.5px; color: var(--text-secondary); margin-top: 2px;">
                ${isFriend ? "Отправьте код или ссылку другу" : "Отправьте код или ссылку партнёру"}
              </div>
            </div>
            <span class="invite-code-pill">${esc(couple.invite_code)}</span>
          </div>
          <div class="invite-banner-actions">
            <button type="button" class="btn btn-soft btn-sm" style="flex: 1;" id="btn-copy-code">
              ${ICONS.copy}
              <span>Скопировать</span>
            </button>
            <button type="button" class="btn btn-primary btn-sm" style="flex: 1;" id="btn-share-code">
              ${ICONS.share}
              <span>Отправить</span>
            </button>
          </div>
        </div>`
      : "";

    const partnerMoodHtml = couple.partner
      ? partnerMood
        ? `
          <div class="partner-mood-row">
            ${renderAvatar(couple.partner, "mini-dot-avatar partner-tint")}
            <span>${esc(couple.partner.display_name)}:</span>
            <span class="partner-mood-chip">
              <img src="/static/assets/moods/${species}_${partnerMood}.webp" alt="${esc(MOOD_LABELS[partnerMood] || "")}" />
              <span>${esc(MOOD_LABELS[partnerMood] || "")}</span>
            </span>
          </div>`
        : `
          <div class="partner-mood-row">
            ${renderAvatar(couple.partner, "mini-dot-avatar partner-tint")}
            <span>${esc(couple.partner.display_name)}: пока без отметки сегодня</span>
          </div>`
      : "";

    const upcomingPlacesHtml =
      state.upcomingPlaces && state.upcomingPlaces.length > 0
        ? `
          <div class="card" style="padding: 16px;">
            <div class="card-header-row" style="margin-bottom: 10px; align-items: center; gap: 10px;">
              <h3 class="mood-card-title" style="margin: 0;">Ближайшие встречи</h3>
              <button type="button" class="btn btn-soft btn-sm" id="btn-go-places" style="white-space: nowrap; flex-shrink: 0;">Все места</button>
            </div>
            ${state.upcomingPlaces
              .map((p) => {
                const subBits = [];
                if (p.date_label) subBits.push(p.date_label + (p.event_time ? ` · ${p.event_time}` : ""));
                if (p.location) subBits.push(p.location);
                const thumbClass = p.is_masked_surprise ? "is-mystery" : p.section === "trip" ? "is-trip" : "";
                const thumbInner = p.is_masked_surprise
                  ? ICONS.eyeOff
                  : p.image_url
                    ? `<img src="${esc(p.image_url)}" alt="${esc(p.title)}" />`
                    : p.section === "trip"
                      ? ICONS.compass
                      : ICONS.mapPin;
                return `
                  <div class="upcoming-place-row" data-jump-place="${p.id}">
                    <span class="upcoming-place-thumb ${thumbClass}">${thumbInner}</span>
                    <div class="upcoming-place-info">
                      <div class="upcoming-place-title">${esc(p.title)}</div>
                      <div class="upcoming-place-sub">${esc(subBits.join(" · ") || "Запланировано")}</div>
                    </div>
                    ${
                      p.countdown_text
                        ? `<span class="date-countdown ${esc(p.countdown_kind)}">${esc(p.countdown_text)}</span>`
                        : ""
                    }
                  </div>`;
              })
              .join("")}
          </div>`
        : "";

    const upcomingHtml =
      state.upcomingDates.length > 0
        ? `
          <div class="card" style="padding: 16px;">
            <div class="card-header-row" style="margin-bottom: 10px; align-items: center;">
              <h3 class="mood-card-title" style="margin: 0;">Ближайшие даты</h3>
              <button type="button" class="btn btn-soft btn-sm" id="btn-go-dates">Все даты</button>
            </div>
            ${state.upcomingDates
              .map(
                (d, idx) => `
                <div class="date-card" style="margin-bottom: ${idx === state.upcomingDates.length - 1 ? 0 : 8}px; box-shadow: none; background: var(--surface-soft);">
                  <div class="date-badge ${getDateBadgeClass(d.category)}" style="width: 48px; height: 48px; border-radius: 15px;">
                    <span class="date-badge-month">${esc(d.month_short)}</span>
                    <span class="date-badge-day" style="font-size: 18px;">${d.day}</span>
                  </div>
                  <div class="date-info" data-jump-dates>
                    <div class="date-title">${esc(d.title)}</div>
                    <div class="date-sub">${d.is_recurring ? "Каждый год" : "Разовое событие"}</div>
                  </div>
                  <span class="date-countdown ${esc(d.status_kind)}">${esc(d.status_text)}</span>
                </div>`
              )
              .join("")}
          </div>`
        : "";

    const isNight = Boolean(pet.is_sleeping);
    const holiday = pet.holiday_today || null;
    const recentNote = pet.recent_note || null;
    const backAuraHtml = window.HedgeWardrobe ? window.HedgeWardrobe.renderPetBackAuraHtml(pet) : "";
    const wardrobeHtml = window.HedgeWardrobe ? window.HedgeWardrobe.renderPetAccessoriesHtml(pet) : "";
    const roomDecorHtml = window.HedgeWardrobe ? window.HedgeWardrobe.renderRoomDecorHtml(pet) : "";
    clearTimeout(petBubbleFadeTimer);
    clearTimeout(petBubbleHideTimer);

    const interactButtons = isFriend
      ? [
          { type: "pet", label: "Погладить", icon: ICONS.handHeart },
          { type: "play", label: "Поиграть", icon: ICONS.sparkles },
          { type: "wave", label: "Привет", icon: ICONS.star },
          { type: "highfive", label: "Дай пять", icon: ICONS.check },
        ]
      : [
          { type: "pet", label: "Погладить", icon: ICONS.handHeart },
          { type: "play", label: "Поиграть", icon: ICONS.sparkles },
          { type: "hug", label: "Обнимашки", icon: ICONS.heart },
          { type: "kiss", label: "Поцелуй", icon: ICONS.heartFilled },
        ];

    const ex = state.extrasSummary || { coupons_active: 0, letters_ready: 0, letters_sealed: 0, piggy_count: 0 };
    const coupleHubHtml = !isFriend
      ? `
        <div class="card couple-hub-card">
          <div class="couple-hub-head">
            <h3 class="mood-card-title" style="margin:0;">Для двоих</h3>
            <span class="couple-hub-sub">Тёплые сюрпризы и общие цели</span>
          </div>
          <div class="couple-hub-grid">
            <button type="button" class="couple-hub-tile tile-coupons" id="btn-hub-coupons">
              <span class="couple-hub-icon">${ICONS.ticket}</span>
              <span class="couple-hub-name">Купоны</span>
              <span class="couple-hub-meta">${ex.coupons_active > 0 ? `${ex.coupons_active} активн.` : "Подарить"}</span>
              ${ex.coupons_active > 0 ? `<span class="couple-hub-badge">${ex.coupons_active}</span>` : ""}
            </button>
            <button type="button" class="couple-hub-tile tile-mailbox ${ex.letters_ready > 0 ? "is-alert" : ""}" id="btn-hub-mailbox">
              <span class="couple-hub-icon">${ICONS.mail}</span>
              <span class="couple-hub-name">Почта</span>
              <span class="couple-hub-meta">${
                ex.letters_ready > 0
                  ? `${ex.letters_ready} к открытию`
                  : ex.letters_sealed > 0
                    ? `${ex.letters_sealed} в пути`
                    : "В будущее"
              }</span>
              ${ex.letters_ready > 0 ? `<span class="couple-hub-badge is-urgent">${ex.letters_ready}</span>` : ""}
            </button>
            <button type="button" class="couple-hub-tile tile-piggy" id="btn-hub-piggy">
              <span class="couple-hub-icon">${ICONS.piggyBank}</span>
              <span class="couple-hub-name">Копилки</span>
              <span class="couple-hub-meta">${ex.piggy_count > 0 ? `${ex.piggy_count} целей` : "На мечту"}</span>
            </button>
          </div>
        </div>`
      : "";

    const holidayBannerHtml = holiday
      ? `
        <div class="holiday-banner">
          <span class="holiday-banner-icon">${ICONS.party}</span>
          <div class="holiday-banner-text">
            <strong>С праздником: ${esc(holiday.title)}!</strong>
            <span>${esc(holiday.subtitle || "Особенный день для вас")}</span>
          </div>
        </div>`
      : "";

    const seenKey = `hedgieship_seen_pet_note_${couple.id}`;
    const lastSeenNoteId = Number(localStorage.getItem(seenKey) || 0);
    const hasFreshPartnerNote = Boolean(
      recentNote && recentNote.from_partner && Number(recentNote.id || 0) > lastSeenNoteId && recentNote.message
    );
    const speechBubbleHtml = `<button type="button" class="pet-speech-bubble hidden" id="pet-speech-bubble" title="Нажмите, чтобы скрыть"></button>`;

    const nightSkyHtml = isNight
      ? `
        <div class="pet-night-overlay" aria-hidden="true">
          <span class="night-star s1"></span>
          <span class="night-star s2"></span>
          <span class="night-star s3"></span>
          <span class="night-star s4"></span>
          <span class="night-star s5"></span>
        </div>`
      : "";

    const holidayConfettiHtml = holiday
      ? `
        <div class="pet-holiday-sparkles" aria-hidden="true">
          <span class="h-spark hs1"></span>
          <span class="h-spark hs2"></span>
          <span class="h-spark hs3"></span>
          <span class="h-spark hs4"></span>
          <span class="h-spark hs5"></span>
          <span class="h-spark hs6"></span>
        </div>`
      : "";

    els.main.innerHTML = `
      <section class="${pageSectionClass("us")}">
        <!-- Couple Header Card -->
        <div class="card couple-card">
          <button type="button" class="couple-card-edit" id="btn-edit-couple-inline" aria-label="Редактировать пространство">
            ${ICONS.edit}
          </button>
          <div class="couple-avatars-stage">
            ${renderAvatar(couple.me)}
            <span class="couple-heart-bridge ${isFriend ? "is-friend" : ""}">${isFriend ? ICONS.users : ICONS.heartFilled}</span>
            ${renderAvatar(couple.partner, "partner-tint")}
          </div>
          <h2 class="couple-name-title">${esc(couple.name)}</h2>
          <div class="couple-type-row">
            ${renderSpaceTypeBadge(couple.space_type)}
          </div>
          <div class="couple-stats-grid">
            ${firstTileHtml}
            <button type="button" class="stat-tile" id="tile-wishes">
              <span class="stat-tile-value">${couple.stats.wishes_count}</span>
              <span class="stat-tile-label">${isFriend ? "Вишлист" : "Желаний"}</span>
            </button>
            <button type="button" class="stat-tile" id="tile-todos">
              <span class="stat-tile-value">${homeStatsCount}</span>
              <span class="stat-tile-label">${isFriend ? "Дела" : "Для дома"}</span>
            </button>
          </div>
        </div>

        ${inviteBannerHtml}

        <!-- Shared Pet Card -->
        <div class="card pet-card ${holiday ? "is-holiday" : ""}">
          <div class="pet-header">
            <div style="min-width:0;">
              <div class="pet-title-row">
                <h2 class="pet-name" id="pet-name-label">${esc(pet.name)}</h2>
                <button type="button" class="inline-edit-btn" id="btn-rename-pet" aria-label="Переименовать питомца">
                  ${ICONS.edit}
                </button>
              </div>
              <div class="pet-meta-row">
                <span class="pet-meta" id="pet-meta-label">
                  ${esc(pet.stage_label)} · уровень ${pet.level} · ${esc(pet.species_label)}
                </span>
                ${
                  isNight
                    ? `<span class="pet-night-meta-pill">${ICONS.moon}<span>Ночь</span></span>`
                    : ""
                }
              </div>
            </div>
            <button type="button" class="streak-badge ${pet.streak_days > 0 ? "lit" : ""}" id="pet-streak-badge" aria-label="Открыть календарь огоньков">
              ${ICONS.flame}
              <span id="pet-streak-text">${pet.streak_days} дн.</span>
            </button>
          </div>

          ${holidayBannerHtml}

          <div class="pet-stage ${sceneImgUrl ? "has-scene" : ""} ${isNight ? "is-night" : ""} ${holiday ? "is-holiday" : ""}" id="pet-tap-stage" role="button" tabindex="0" aria-label="Покормить питомца">
            ${sceneImgUrl ? `<img src="${esc(sceneImgUrl)}" alt="" class="pet-stage-scene-bg" />` : ""}
            ${sceneImgUrl ? renderSceneEffectsHtml(pet.scene) : ""}
            ${nightSkyHtml}
            ${holidayConfettiHtml}
            ${roomDecorHtml}
            <div class="pet-stage-top">
              <div class="status-pill ${esc(pet.status_key)}" id="pet-status-pill">
                <span class="status-dot"></span>
                <span id="pet-status-text">${esc(pet.status_label)}</span>
              </div>
              <div class="pet-stage-rail">
                <button type="button" class="stage-circle-btn" id="btn-switch-pet" title="Образ питомца" aria-label="Образ питомца">
                  ${ICONS.palette}
                </button>
                <button type="button" class="stage-circle-btn" id="btn-open-wardrobe-top" title="Гардероб и комната" aria-label="Гардероб и комната питомца">
                  ${ICONS.hanger}
                </button>
              </div>
            </div>

            ${speechBubbleHtml}

            <div class="pet-avatar-zone">
              <div class="pet-shadow-oval"></div>
              <div class="pet-float-rig">
                <div class="pet-tap-rig" id="pet-tap-rig">
                  <div class="pet-wardrobe-back" id="pet-wardrobe-back">${backAuraHtml}</div>
                  <img
                    src="${esc(pet.image_url)}"
                    alt="${esc(pet.name)}"
                    id="pet-sprite-img"
                    class="pet-sprite"
                  />
                  ${
                    getPetBlinkUrl(pet.image_url)
                      ? `<img src="${esc(getPetBlinkUrl(pet.image_url))}" alt="" id="pet-blink-img" class="pet-blink-layer" aria-hidden="true" />`
                      : ""
                  }
                  <div class="pet-wardrobe-mount" id="pet-wardrobe-mount">${wardrobeHtml}</div>
                </div>
              </div>
            </div>

            <div class="tap-meter-pill">
              <span class="tap-meter-check ${pet.my_done ? "" : "hidden"}" id="pet-meter-check">${ICONS.check}</span>
              <div class="tap-segments" id="pet-tap-segments">${segmentsHtml}</div>
              <span class="tap-meter-text" id="pet-tap-counter">${myTaps}/${pet.taps_target_per_partner}</span>
            </div>

            <div class="tap-fx-layer" id="tap-fx-layer"></div>
          </div>

          <div class="pet-interact-bar" id="pet-interact-bar">
            ${interactButtons
              .map(
                (b) => `
                <button type="button" class="pet-interact-btn" data-pet-interact="${b.type}">
                  <span class="pet-interact-ic">${b.icon}</span>
                  <span>${b.label}</span>
                </button>`
              )
              .join("")}
          </div>

          <div class="partner-feed-row">
            <div class="partner-feed-chip ${pet.my_done ? "done" : ""}" id="chip-my-feed">
              <span class="partner-feed-who">
                ${renderAvatar(couple.me, "mini-dot-avatar")}
                <span>Ты</span>
              </span>
              <span id="chip-my-count">${myTaps}/${pet.taps_target_per_partner}</span>
            </div>
            <div class="partner-feed-chip ${pet.partner_done ? "done" : ""}" id="chip-partner-feed">
              <span class="partner-feed-who">
                ${renderAvatar(couple.partner, "mini-dot-avatar partner-tint")}
                <span>${esc(couple.partner ? couple.partner.display_name : "Партнёр")}</span>
              </span>
              <span id="chip-partner-count">
                ${couple.partner ? `${pet.partner_taps}/${pet.taps_target_per_partner}` : "ждём"}
              </span>
            </div>
          </div>

          <div class="xp-block">
            <div class="xp-label-row">
              <span id="xp-next-label">Опыт до ${pet.level + 1} уровня</span>
              <span class="xp-numbers" id="xp-numbers-label">${pet.xp} / ${pet.xp_needed} XP</span>
            </div>
            <div class="xp-track">
              <div class="xp-fill" id="xp-fill-bar" style="width: ${xpPct}%;"></div>
            </div>
          </div>

          <div class="pet-activities-row">
            <button
              type="button"
              class="pet-activity-btn ${state.questsSummary && state.questsSummary.claimable_count > 0 ? "is-ready" : ""}"
              id="btn-open-quests-card"
            >
              <span class="pet-activity-icon">${ICONS.trophy}</span>
              <span class="pet-activity-text">
                <span class="pet-activity-title">Задания</span>
                <span class="pet-activity-sub" id="pet-quests-card-sub">
                  ${
                    state.questsSummary && state.questsSummary.claimable_count > 0
                      ? "Награда"
                      : `Сегодня: ${state.questsSummary ? state.questsSummary.daily_done : 0}/${state.questsSummary ? state.questsSummary.daily_total : isFriend ? 3 : 4}`
                  }
                </span>
              </span>
              <span class="pet-activity-badge ${state.questsSummary && state.questsSummary.claimable_count > 0 ? "" : "hidden"}" id="pet-quests-card-badge">
                ${state.questsSummary ? state.questsSummary.claimable_count : 0}
              </span>
            </button>

            <button
              type="button"
              class="pet-activity-btn is-game"
              id="btn-open-match3-card"
            >
              <span class="pet-activity-icon">${ICONS.gamepad}</span>
              <span class="pet-activity-text">
                <span class="pet-activity-title">Мини-игра</span>
                <span class="pet-activity-sub" id="pet-match3-card-sub">
                  ${
                    state.match3Summary
                      ? `Ур. ${state.match3Summary.current_level} · Опыт ${state.match3Summary.rewarded_today}/${state.match3Summary.rewarded_cap}`
                      : "Три в ряд · 100 уровней"
                  }
                </span>
              </span>
              ${
                state.match3Summary &&
                state.match3Summary.partner_played_today &&
                !state.match3Summary.my_played_today &&
                !state.match3Summary.duet_done
                  ? `<span class="pet-activity-pill-tag" id="pet-match3-duet-tag">+15</span>`
                  : `<span class="pet-activity-pill-tag hidden" id="pet-match3-duet-tag">+15</span>`
              }
            </button>
          </div>
        </div>

        ${coupleHubHtml}

        <!-- Mood Check-in Card -->
        <div class="card">
          <h3 class="mood-card-title">Как ты сегодня?</h3>
          <div class="mood-options">
            ${["great", "ok", "sad"]
              .map(
                (m) => `
                <button type="button" class="mood-btn mood-${m} ${myMood === m ? "active" : ""}" data-set-mood="${m}">
                  <img src="/static/assets/moods/${species}_${m}.webp" alt="${esc(MOOD_LABELS[m])}" />
                  <span>${esc(MOOD_LABELS[m])}</span>
                </button>`
              )
              .join("")}
          </div>
          ${partnerMoodHtml}
        </div>

        ${
          !isFriend && state.checkinBrief
            ? `
              <div class="card checkin-banner-card">
                <div class="checkin-banner-left">
                  <span class="checkin-banner-icon">${ICONS.chartLine}</span>
                  <div style="min-width: 0;">
                    <div class="checkin-banner-title">Чек-ин недели · ${esc(state.checkinBrief.week_label)}</div>
                    <div class="checkin-banner-sub">
                      ${
                        !state.checkinBrief.is_open && !state.checkinBrief.both_completed
                          ? `Откроется ${esc(state.checkinBrief.next_open_label || "в субботу")} (сб–вс) · Прошлые графики доступны всегда`
                          : state.checkinBrief.both_completed
                            ? "Ответы обоих открыты — смотрите графики и сравнение"
                            : state.checkinBrief.my_completed
                              ? `Ваши ответы сохранены, ждём ${esc(couple.partner ? couple.partner.display_name : "партнёра")}`
                              : state.checkinBrief.partner_completed
                                ? `${esc(couple.partner ? couple.partner.display_name : "Партнёр")} уже прошёл(а) опрос`
                                : "Открыт на выходных · 10 вопросов от 1 до 5 о вашей неделе"
                      }
                    </div>
                  </div>
                </div>
                <div class="checkin-banner-actions">
                  <button type="button" class="btn ${!state.checkinBrief.is_open || state.checkinBrief.my_completed ? "btn-soft" : "btn-primary"} btn-sm" id="btn-open-weekly-checkin">
                    ${!state.checkinBrief.is_open && !state.checkinBrief.both_completed ? ICONS.lock : ICONS.checklist}
                    <span>${
                      state.checkinBrief.both_completed
                        ? "Ответы"
                        : !state.checkinBrief.is_open
                          ? "Откроется в сб"
                          : state.checkinBrief.my_completed
                            ? "Статус"
                            : "Пройти опрос"
                    }</span>
                  </button>
                  <button type="button" class="btn ${!state.checkinBrief.is_open || state.checkinBrief.both_completed ? "btn-primary" : "btn-outline"} btn-sm" id="btn-open-weekly-charts">
                    ${ICONS.chartLine}
                    <span>Графики</span>
                  </button>
                </div>
              </div>`
            : ""
        }

        ${upcomingPlacesHtml}

        ${upcomingHtml}
      </section>
    `;

    // Event bindings for Us view
    document.getElementById("btn-edit-couple-inline").addEventListener("click", openSettingsSheet);
    const startTile = document.getElementById("tile-start-date");
    if (startTile) startTile.addEventListener("click", openSettingsSheet);
    const cravingsTile = document.getElementById("tile-cravings");
    if (cravingsTile) {
      cravingsTile.addEventListener("click", () => {
        state.homeSubTab = "cravings";
        switchTab("home");
      });
    }
    document.getElementById("tile-wishes").addEventListener("click", () => switchTab("wishlist"));
    document.getElementById("tile-todos").addEventListener("click", () => {
      if (isFriend) state.homeSubTab = "todos";
      switchTab("home");
    });

    const copyBtn = document.getElementById("btn-copy-code");
    if (copyBtn) copyBtn.addEventListener("click", () => copyText(couple.invite_code, "Код приглашения скопирован"));
    const shareBtn = document.getElementById("btn-share-code");
    if (shareBtn) shareBtn.addEventListener("click", () => shareInviteInTelegram(couple));

    document.getElementById("btn-rename-pet").addEventListener("click", openPetCustomizeSheet);
    document.getElementById("pet-streak-badge").addEventListener("click", () => {
      haptic("select");
      openStreakCalendarSheet();
    });
    document.getElementById("btn-switch-pet").addEventListener("click", (ev) => {
      ev.stopPropagation();
      openPetCustomizeSheet();
    });
    const questsTopBtn = document.getElementById("btn-open-quests-top");
    if (questsTopBtn) {
      questsTopBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        haptic("select");
        openQuestsSheet();
      });
    }
    const questsCardBtn = document.getElementById("btn-open-quests-card");
    if (questsCardBtn) {
      questsCardBtn.addEventListener("click", () => {
        haptic("select");
        openQuestsSheet();
      });
    }
    const match3CardBtn = document.getElementById("btn-open-match3-card");
    if (match3CardBtn) {
      match3CardBtn.addEventListener("click", () => {
        haptic("select");
        openMatch3Game();
      });
    }

    const wardrobeTopBtn = document.getElementById("btn-open-wardrobe-top");
    if (wardrobeTopBtn) {
      wardrobeTopBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        haptic("select");
        openWardrobeStudio("head");
      });
    }

    const speechBubble = document.getElementById("pet-speech-bubble");
    if (speechBubble) {
      speechBubble.addEventListener("click", (ev) => {
        ev.stopPropagation();
        hidePetSpeechBubble(true);
      });
    }
    if (hasFreshPartnerNote && recentNote) {
      try {
        localStorage.setItem(seenKey, String(recentNote.id));
      } catch (_) {
        // Ignore storage quota errors
      }
      showPetSpeechBubble(recentNote.actor_name, recentNote.message, 2600);
    }

    els.main.querySelectorAll("[data-pet-interact]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const actionType = btn.getAttribute("data-pet-interact");
        handlePetMiniAction(actionType, btn);
      });
    });

    const hubCoupons = document.getElementById("btn-hub-coupons");
    if (hubCoupons) hubCoupons.addEventListener("click", () => { haptic("select"); openCoupons(); });
    const hubMailbox = document.getElementById("btn-hub-mailbox");
    if (hubMailbox) hubMailbox.addEventListener("click", () => { haptic("select"); openMailbox(); });
    const hubPiggy = document.getElementById("btn-hub-piggy");
    if (hubPiggy) hubPiggy.addEventListener("click", () => { haptic("select"); openPiggyBanks(); });

    const stage = document.getElementById("pet-tap-stage");
    stage.addEventListener("click", handlePetTap);

    els.main.querySelectorAll("[data-set-mood]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const mood = btn.getAttribute("data-set-mood");
        haptic("select");
        try {
          const res = await API.setMood(mood, null);
          state.moods = res.moods;
          const questUnlocked = applyQuestsSummaryUpdate(res.quests_summary, false);
          renderUsView();
          showToast(
            questUnlocked
              ? `Настроение отмечено! Задание выполнено — забери награду`
              : `Настроение отмечено: ${MOOD_LABELS[mood]}`,
            questUnlocked
          );
        } catch (err) {
          showToast(err.message);
        }
      });
    });

    const goPlaces = document.getElementById("btn-go-places");
    if (goPlaces) goPlaces.addEventListener("click", () => switchTab("places"));
    els.main.querySelectorAll("[data-jump-place]").forEach((el) => {
      el.addEventListener("click", () => {
        const pid = Number(el.getAttribute("data-jump-place"));
        const found = (state.upcomingPlaces || []).find((x) => x.id === pid);
        if (found) {
          state.placesSection = found.section || "date";
          state.placesStatusFilter = "planned";
        }
        switchTab("places");
      });
    });

    const goDates = document.getElementById("btn-go-dates");
    if (goDates) goDates.addEventListener("click", () => switchTab("dates"));
    const goCheckin = document.getElementById("btn-open-weekly-checkin");
    if (goCheckin) {
      goCheckin.addEventListener("click", () => {
        state.checkinSubTab = "survey";
        switchTab("checkins");
      });
    }
    const goCheckinCharts = document.getElementById("btn-open-weekly-charts");
    if (goCheckinCharts) {
      goCheckinCharts.addEventListener("click", () => {
        state.checkinSubTab = "charts";
        switchTab("checkins");
      });
    }
    els.main.querySelectorAll("[data-jump-dates]").forEach((el) => {
      el.addEventListener("click", () => switchTab("dates"));
    });
  }

  // =========================================================================
  // Pet Tapping Engine (Smooth 60fps Optimistic UI + Batched Server Sync)
  // =========================================================================
  let lastFedReminderAt = 0;
  let petBounceResetTimer = null;
  let petWakeTimer = null;
  let petReactionTimer = null;
  let petBubbleFadeTimer = null;
  let petBubbleHideTimer = null;

  const INSTANT_ACTION_BUBBLES = {
    pet: "Мурр... так приятно и уютно!",
    play: "Ура! Поиграем вместе!",
    hug: "Крепкие обнимашки для тебя!",
    kiss: "Нежный поцелуйчик прямо в щёчку!",
    wave: "Машет лапкой и передаёт привет!",
    highfive: "Дай пять лапкой!",
  };

  function hidePetSpeechBubble(immediate = false) {
    clearTimeout(petBubbleFadeTimer);
    clearTimeout(petBubbleHideTimer);
    const bubble = document.getElementById("pet-speech-bubble");
    if (!bubble) return;
    if (immediate) {
      bubble.classList.remove("fading-out");
      bubble.classList.add("hidden");
      bubble.style.display = "none";
      return;
    }
    bubble.classList.add("fading-out");
    petBubbleHideTimer = setTimeout(() => {
      const b = document.getElementById("pet-speech-bubble");
      if (b) {
        b.classList.remove("fading-out");
        b.classList.add("hidden");
        b.style.display = "none";
      }
    }, 220);
  }

  function showPetSpeechBubble(actorName, message, durationMs = 1800) {
    const bubble = document.getElementById("pet-speech-bubble");
    if (!bubble || !message) return;
    clearTimeout(petBubbleFadeTimer);
    clearTimeout(petBubbleHideTimer);
    bubble.style.display = "";
    bubble.classList.remove("fading-out", "hidden");
    bubble.innerHTML = `<span class="pet-speech-who">${esc(actorName)}:</span> <span class="pet-speech-msg">${esc(message)}</span>`;
    petBubbleFadeTimer = setTimeout(() => hidePetSpeechBubble(false), durationMs);
  }

  function wakePetBriefly() {
    const stage = document.getElementById("pet-tap-stage");
    if (!stage || !stage.classList.contains("is-night")) return;
    stage.classList.add("is-awake-brief");
    clearTimeout(petWakeTimer);
    petWakeTimer = setTimeout(() => {
      const s = document.getElementById("pet-tap-stage");
      if (s) s.classList.remove("is-awake-brief");
    }, 3200);
  }

  async function handlePetMiniAction(actionType, btnEl) {
    const pet = state.pet;
    if (!pet || !actionType) return;
    haptic("impact", "medium");
    wakePetBriefly();

    // Instant snappy bubble (1.8s) so it never lingers or waits on network latency
    const instantText = INSTANT_ACTION_BUBBLES[actionType];
    if (instantText) {
      showPetSpeechBubble(pet.name, instantText, 1800);
    }

    // Play lively instant pet reaction & particle burst
    const tapRig = document.getElementById("pet-tap-rig");
    const fxLayer = document.getElementById("tap-fx-layer");
    const stage = document.getElementById("pet-tap-stage");
    if (tapRig) {
      const reactClass = actionType === "play" || actionType === "highfive" ? "react-hop" : "react-purr";
      tapRig.classList.remove("react-hop", "react-purr");
      void tapRig.offsetWidth;
      tapRig.classList.add(reactClass);
      clearTimeout(petReactionTimer);
      petReactionTimer = setTimeout(() => {
        if (tapRig) tapRig.classList.remove("react-hop", "react-purr");
      }, 720);
    }
    if (fxLayer && stage) {
      const w = stage.clientWidth || 300;
      const h = stage.clientHeight || 220;
      for (let i = 0; i < 4; i++) {
        setTimeout(() => {
          spawnTapFX(fxLayer, w * (0.34 + Math.random() * 0.32), h * (0.32 + Math.random() * 0.25), false);
        }, i * 75);
      }
    }

    if (btnEl) btnEl.classList.add("is-sending");
    try {
      const res = await API.interactWithPet(actionType, null);
      if (res.notified_partner) {
        haptic("notify", "success");
        showToast(`${pet.name} передал(а) записку в Telegram!`, true);
      } else if (res.has_partner && res.cooldown_remaining_sec > 0) {
        const mins = Math.max(1, Math.ceil(res.cooldown_remaining_sec / 60));
        showToast(`${pet.name} радуется! Следующее уведомление через ${mins} мин.`);
      }
    } catch (err) {
      showToast(err.message);
    } finally {
      if (btnEl) btnEl.classList.remove("is-sending");
    }
  }

  function handlePetTap(ev) {
    if (
      ev.target.closest("#btn-switch-pet") ||
      ev.target.closest("#btn-open-wardrobe-top") ||
      ev.target.closest(".pet-stage-rail") ||
      ev.target.closest(".pet-stage-actions") ||
      ev.target.closest("#pet-speech-bubble")
    ) {
      return;
    }
    const pet = state.pet;
    if (!pet) return;
    wakePetBriefly();

    const stage = document.getElementById("pet-tap-stage");
    const fxLayer = document.getElementById("tap-fx-layer");
    const tapRig = document.getElementById("pet-tap-rig");

    // Calculate tap position relative to stage
    const rect = stage.getBoundingClientRect();
    const x = ev.clientX ? ev.clientX - rect.left : rect.width / 2;
    const y = ev.clientY ? ev.clientY - rect.top : rect.height / 2;

    // Independent bounce animation on inner rig so continuous up/down breathing NEVER stops
    if (tapRig) {
      tapRig.classList.remove("tapped");
      void tapRig.offsetWidth;
      tapRig.classList.add("tapped");
      clearTimeout(petBounceResetTimer);
      petBounceResetTimer = setTimeout(() => {
        if (tapRig) tapRig.classList.remove("tapped");
      }, 310);
    }

    // Spawn ripple + pastel SVG heart/sparkle particle
    spawnTapFX(fxLayer, x, y, pet.my_taps < pet.taps_target_per_partner);

    if (pet.my_taps >= pet.taps_target_per_partner) {
      haptic("impact", "soft");
      const now = Date.now();
      if (now - lastFedReminderAt > 2600) {
        lastFedReminderAt = now;
        if (!pet.both_done && pet.has_partner) {
          showToast(`Твои 30/30 готовы! Ждём тапы ${pet.partner_name}`);
        } else if (pet.both_done) {
          showToast(`${pet.name} уже сыт и доволен сегодня`);
        }
      }
      return;
    }

    haptic("impact", "light");
    pet.my_taps = Math.min(pet.taps_target_per_partner, pet.my_taps + 1);
    if (pet.my_taps >= pet.taps_target_per_partner) {
      pet.my_done = true;
    }
    state.pendingTaps += 1;

    updatePetMeterDOM();

    clearTimeout(state.tapFlushTimer);
    if (pet.my_taps >= pet.taps_target_per_partner) {
      flushPendingTaps();
    } else {
      state.tapFlushTimer = setTimeout(flushPendingTaps, 260);
    }
  }

  function spawnTapFX(layer, x, y, showPlus) {
    if (!layer) return;
    const ripple = document.createElement("span");
    ripple.className = "tap-ripple";
    ripple.style.left = `${x}px`;
    ripple.style.top = `${y}px`;
    layer.appendChild(ripple);
    setTimeout(() => ripple.remove(), 520);

    const particle = document.createElement("span");
    const isSparkle = Math.random() > 0.65;
    particle.className = `tap-particle${isSparkle ? " sparkle" : ""}`;
    particle.style.left = `${x}px`;
    particle.style.top = `${y - 8}px`;
    particle.style.setProperty("--drift", `${Math.round((Math.random() - 0.5) * 44)}px`);
    particle.innerHTML = `${isSparkle ? ICONS.sparkleFilled : ICONS.heartFilled}${showPlus ? "<span>+1</span>" : ""}`;
    layer.appendChild(particle);
    setTimeout(() => particle.remove(), 880);
  }

  function updatePetMeterDOM() {
    const pet = state.pet;
    if (!pet) return;
    const myTaps = Math.min(pet.taps_target_per_partner, pet.my_taps);
    const totalSegs = 20;
    const filledSegs = Math.round((myTaps / pet.taps_target_per_partner) * totalSegs);

    const segWrap = document.getElementById("pet-tap-segments");
    if (segWrap) {
      const segs = segWrap.children;
      for (let i = 0; i < segs.length; i++) {
        segs[i].classList.toggle("filled", i < filledSegs);
      }
    }
    const counter = document.getElementById("pet-tap-counter");
    if (counter) counter.textContent = `${myTaps}/${pet.taps_target_per_partner}`;
    const myChipCount = document.getElementById("chip-my-count");
    if (myChipCount) myChipCount.textContent = `${myTaps}/${pet.taps_target_per_partner}`;
    const myChip = document.getElementById("chip-my-feed");
    if (myChip) myChip.classList.toggle("done", myTaps >= pet.taps_target_per_partner);
    const meterCheck = document.getElementById("pet-meter-check");
    if (meterCheck) meterCheck.classList.toggle("hidden", myTaps < pet.taps_target_per_partner);
  }

  async function flushPendingTaps() {
    if (state.isFlushingTaps || state.pendingTaps <= 0) return;
    const reqCoupleId = state.couple ? state.couple.id : null;
    const countToSend = state.pendingTaps;
    state.pendingTaps = 0;
    state.isFlushingTaps = true;

    try {
      const res = await API.tapPet(countToSend);
      // Discard stale response if user switched to another space while tap was in flight
      if (!state.couple || state.couple.id !== reqCoupleId) return;
      const serverPet = res.pet;
      // Preserve any new optimistic taps tapped during network flight
      const extraLocalTaps = state.pendingTaps;
      state.pet = {
        ...serverPet,
        my_taps: Math.min(serverPet.taps_target_per_partner, serverPet.my_taps + extraLocalTaps),
      };
      syncActiveSpacePetInState(serverPet);

      // Update live XP, streak, status, sprite without full disruptive re-render
      if (res.quests_summary) {
        applyQuestsSummaryUpdate(res.quests_summary, false);
      }
      syncPetCardDOM();

      if (res.evolved) {
        haptic("notify", "success");
        showToast(`Ура! ${serverPet.name} повзрослел и стал: ${res.new_stage_label}`, true);
      } else if (res.leveled_up) {
        haptic("notify", "success");
        showToast(`Новый уровень! ${serverPet.name} достиг ${serverPet.level} уровня`, true);
      } else if (res.both_completed_now) {
        haptic("notify", "success");
        showToast(`Оба партнёра покормили питомца! Огонёк: ${serverPet.streak_days} дн.`, true);
      } else if (res.user_completed_now) {
        haptic("notify", "success");
        showToast(
          serverPet.has_partner
            ? `Твои 30/30 готовы! Остались тапы ${serverPet.partner_name}`
            : "Твои 30/30 готовы! Питомец получил опыт",
          true
        );
      }
    } catch (err) {
      showToast(err.message);
      await refreshBootstrapQuietly();
    } finally {
      state.isFlushingTaps = false;
      if (state.pendingTaps > 0) {
        flushPendingTaps();
      }
    }
  }

  function syncPetCardDOM() {
    const pet = state.pet;
    if (!pet || state.activeTab !== "us") return;

    updatePetMeterDOM();
    const metaEl = document.getElementById("pet-meta-label");
    if (metaEl) metaEl.textContent = `${pet.stage_label} · уровень ${pet.level} · ${pet.species_label}`;

    const streakBadge = document.getElementById("pet-streak-badge");
    const streakText = document.getElementById("pet-streak-text");
    if (streakBadge) streakBadge.classList.toggle("lit", pet.streak_days > 0);
    if (streakText) streakText.textContent = `${pet.streak_days} дн.`;

    const statusPill = document.getElementById("pet-status-pill");
    const statusText = document.getElementById("pet-status-text");
    if (statusPill) statusPill.className = `status-pill ${pet.status_key}`;
    if (statusText) statusText.textContent = pet.status_label;

    const sprite = document.getElementById("pet-sprite-img");
    if (sprite && sprite.getAttribute("src") !== pet.image_url) {
      sprite.setAttribute("src", pet.image_url);
      const tapRig = document.getElementById("pet-tap-rig");
      const blinkEl = document.getElementById("pet-blink-img");
      const nextBlink = getPetBlinkUrl(pet.image_url);
      if (blinkEl) {
        if (nextBlink) blinkEl.setAttribute("src", nextBlink);
        else blinkEl.remove();
      } else if (nextBlink && tapRig) {
        const img = document.createElement("img");
        img.src = nextBlink;
        img.alt = "";
        img.id = "pet-blink-img";
        img.className = "pet-blink-layer";
        img.setAttribute("aria-hidden", "true");
        tapRig.appendChild(img);
      }
    }
    const backAuraMount = document.getElementById("pet-wardrobe-back");
    if (backAuraMount && window.HedgeWardrobe) {
      backAuraMount.innerHTML = window.HedgeWardrobe.renderPetBackAuraHtml(pet);
    }
    const wardrobeMount = document.getElementById("pet-wardrobe-mount");
    if (wardrobeMount && window.HedgeWardrobe) {
      wardrobeMount.innerHTML = window.HedgeWardrobe.renderPetAccessoriesHtml(pet);
    }

    const xpPct = Math.min(100, Math.round((pet.xp / Math.max(1, pet.xp_needed)) * 100));
    const xpNext = document.getElementById("xp-next-label");
    const xpNums = document.getElementById("xp-numbers-label");
    const xpBar = document.getElementById("xp-fill-bar");
    if (xpNext) xpNext.textContent = `Опыт до ${pet.level + 1} уровня`;
    if (xpNums) xpNums.textContent = `${pet.xp} / ${pet.xp_needed} XP`;
    if (xpBar) xpBar.style.width = `${xpPct}%`;

    const partnerChip = document.getElementById("chip-partner-feed");
    const partnerCount = document.getElementById("chip-partner-count");
    if (partnerChip) partnerChip.classList.toggle("done", pet.partner_done);
    if (partnerCount && pet.has_partner) {
      partnerCount.textContent = `${pet.partner_taps}/${pet.taps_target_per_partner}`;
    }

    syncPetActivitiesDOM();
  }

  function syncPetActivitiesDOM() {
    const qs = state.questsSummary;
    const claimable = qs ? Number(qs.claimable_count || 0) : 0;
    const topBtn = document.getElementById("btn-open-quests-top");
    const topBadge = document.getElementById("quests-top-badge");
    if (topBtn) topBtn.classList.toggle("has-badge", claimable > 0);
    if (topBadge) {
      topBadge.textContent = String(claimable);
      topBadge.classList.toggle("hidden", claimable <= 0);
    }

    const qCardBtn = document.getElementById("btn-open-quests-card");
    const qCardSub = document.getElementById("pet-quests-card-sub");
    const qCardBadge = document.getElementById("pet-quests-card-badge");
    if (qCardBtn) qCardBtn.classList.toggle("is-ready", claimable > 0);
    if (qCardSub && qs) {
      qCardSub.textContent =
        claimable > 0
          ? "Награда"
          : `Сегодня: ${qs.daily_done}/${qs.daily_total}`;
    }
    if (qCardBadge) {
      qCardBadge.textContent = String(claimable);
      qCardBadge.classList.toggle("hidden", claimable <= 0);
    }

    const m3 = state.match3Summary;
    const m3Sub = document.getElementById("pet-match3-card-sub");
    const m3Tag = document.getElementById("pet-match3-duet-tag");
    if (m3Sub && m3) {
      m3Sub.textContent = `Ур. ${m3.current_level} · Опыт ${m3.rewarded_today}/${m3.rewarded_cap}`;
    }
    if (m3Tag && m3) {
      const showDuetInvite = Boolean(m3.partner_played_today && !m3.my_played_today && !m3.duet_done);
      m3Tag.classList.toggle("hidden", !showDuetInvite);
    }
  }

  function applyQuestsSummaryUpdate(nextSummary, announceToast = true) {
    if (!nextSummary) return false;
    const prevClaimable = state.questsSummary ? Number(state.questsSummary.claimable_count || 0) : 0;
    const nextClaimable = Number(nextSummary.claimable_count || 0);
    state.questsSummary = nextSummary;
    syncPetActivitiesDOM();
    const newlyReady = nextClaimable > prevClaimable;
    if (newlyReady && announceToast) {
      showToast("Задание выполнено! Можно забрать опыт у питомца", true);
    }
    return newlyReady;
  }

  function openWardrobeStudio(initialTab = "head") {
    if (!window.HedgeWardrobe) return;
    window.HedgeWardrobe.openWardrobeStudioSheet({
      api: API,
      icons: ICONS,
      esc,
      haptic,
      showToast,
      openSheet,
      getPet: () => state.pet,
      initialTab,
      onPetUpdated: (nextPet) => {
        state.pet = nextPet;
        syncActiveSpacePetInState(nextPet);
        if (state.activeTab === "us") renderUsView();
      },
    });
  }

  function openCoupons() {
    if (!window.HedgeExtras) return;
    window.HedgeExtras.openCouponsSheet({
      api: API,
      icons: ICONS,
      esc,
      haptic,
      showToast,
      openSheet,
      onExtrasUpdated: () => refreshBootstrapQuietly(),
    });
  }

  function openMailbox() {
    if (!window.HedgeExtras) return;
    window.HedgeExtras.openMailboxSheet({
      api: API,
      icons: ICONS,
      esc,
      haptic,
      showToast,
      openSheet,
      onExtrasUpdated: () => refreshBootstrapQuietly(),
    });
  }

  function openPiggyBanks() {
    if (!window.HedgeExtras) return;
    window.HedgeExtras.openPiggyBanksSheet({
      api: API,
      icons: ICONS,
      esc,
      haptic,
      showToast,
      openSheet,
      getCouple: () => state.couple,
      onExtrasUpdated: () => refreshBootstrapQuietly(),
    });
  }

  function openMatch3Game() {
    if (!window.HedgeMatch3 || !els.gameOverlay) {
      showToast("Игра временно недоступна");
      return;
    }
    window.HedgeMatch3.open({
      overlayEl: els.gameOverlay,
      api: API,
      icons: ICONS,
      esc,
      haptic,
      showToast,
      getPet: () => state.pet,
      onStateUpdated: (res) => {
        if (res && res.pet) {
          state.pet = res.pet;
          syncActiveSpacePetInState(res.pet);
        }
        if (res && res.game) {
          state.match3Summary = {
            current_level: res.game.current_level,
            cycle: res.game.cycle,
            total_levels: res.game.total_levels,
            total_completed: res.game.total_completed,
            best_score: res.game.best_score,
            rewarded_today: res.game.rewarded_today,
            rewarded_cap: res.game.rewarded_cap,
            xp_per_level: res.game.xp_per_level,
            duet_bonus_xp: res.game.duet_bonus_xp,
            my_played_today: res.game.my_played_today,
            partner_played_today: res.game.partner_played_today,
            duet_done: res.game.duet_done,
            has_partner: res.game.has_partner,
            partner_name: res.game.partner_name,
          };
        }
        syncPetCardDOM();
      },
    });
  }

  function jumpToQuestTarget(actionTarget) {
    closeSheet();
    if (actionTarget === "home_todos") {
      state.homeSubTab = "todos";
      switchTab("home");
    } else if (actionTarget === "home_cravings") {
      state.homeSubTab = "cravings";
      switchTab("home");
    } else if (actionTarget === "home_shopping") {
      state.homeSubTab = "shopping";
      switchTab("home");
    } else if (actionTarget === "places") {
      switchTab("places");
    } else if (actionTarget === "checkins") {
      state.checkinSubTab = "survey";
      switchTab("checkins");
    } else if (actionTarget === "mood") {
      switchTab("us");
      setTimeout(() => {
        const moodCard = document.querySelector(".mood-options");
        if (moodCard) moodCard.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 120);
    } else {
      switchTab("us");
    }
  }

  function openQuestsSheet() {
    let questsData = null;
    let claiming = false;

    openSheet(
      `
        <div class="sheet-header">
          <h3 class="sheet-title">Задания для питомца</h3>
          <button type="button" class="sheet-close-btn" data-close-sheet>${ICONS.close}</button>
        </div>
        <div id="quests-sheet-root">
          <div class="card empty-state" style="box-shadow: none; background: var(--surface-soft); margin-bottom: 0;">
            <p class="empty-state-desc">Загружаем задания...</p>
          </div>
        </div>
      `,
      (panel) => {
        const root = panel.querySelector("#quests-sheet-root");

        function renderQuestCard(q) {
          const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
          const rewardBadge = q.freeze_bonus
            ? `+${q.xp} XP · +1 заморозка`
            : `+${q.xp} XP`;
          let actionHtml = "";
          if (q.claimed) {
            actionHtml = `<span class="quest-done-pill">${ICONS.check}<span>Забрано</span></span>`;
          } else if (q.can_claim) {
            actionHtml = `<button type="button" class="btn btn-primary btn-sm quest-claim-btn" data-claim-quest="${esc(q.key)}">Забрать</button>`;
          } else {
            actionHtml = `<button type="button" class="btn btn-soft btn-sm quest-go-btn" data-quest-go="${esc(q.action_target)}">${esc(q.action_label)}</button>`;
          }

          return `
            <div class="quest-card ${q.can_claim ? "is-claimable" : ""} ${q.claimed ? "is-claimed" : ""}">
              <div class="quest-card-main">
                <div class="quest-card-top">
                  <span class="quest-card-title">${esc(q.title)}</span>
                  <span class="quest-xp-pill ${q.freeze_bonus ? "has-frost" : ""}">${esc(rewardBadge)}</span>
                </div>
                <p class="quest-card-desc">${esc(q.description)}</p>
                <div class="quest-progress-row">
                  <div class="quest-progress-track">
                    <div class="quest-progress-fill" style="width: ${pct}%;"></div>
                  </div>
                  <span class="quest-progress-num">${q.progress}/${q.target}</span>
                </div>
              </div>
              <div class="quest-card-action">${actionHtml}</div>
            </div>`;
        }

        function renderQuestsBody() {
          if (!questsData) return;
          const qd = questsData;
          const sum = qd.summary || {};
          const ap = qd.active_pet || {};

          root.innerHTML = `
            <div class="quest-recipient-bar">
              <div class="quest-recipient-info">
                <span class="quest-recipient-label">Опыт получит активный питомец</span>
                <span class="quest-recipient-name">${esc(ap.name || "Питомец")} · ${esc(ap.species_label || "")} · ур. ${ap.level || 1}</span>
              </div>
              <button type="button" class="btn btn-soft btn-sm" id="btn-quests-switch-pet">Сменить</button>
            </div>

            ${
              sum.claimable_count >= 2
                ? `
                  <button type="button" class="btn btn-primary btn-block quest-claim-all-btn" id="btn-claim-all-quests">
                    ${ICONS.sparkleFilled}
                    <span>Забрать все награды (+${sum.claimable_xp_total} XP)</span>
                  </button>`
                : ""
            }

            <div class="quest-section">
              <div class="quest-section-head">
                <h4 class="quest-section-title">Ежедневные</h4>
                <span class="quest-section-meta">${sum.daily_done || 0}/${sum.daily_total || 0} · сброс в 00:00</span>
              </div>
              <div class="quest-list">
                ${(qd.daily || []).map(renderQuestCard).join("")}
              </div>
            </div>

            <div class="quest-section">
              <div class="quest-section-head">
                <h4 class="quest-section-title">Еженедельные</h4>
                <span class="quest-section-meta">${sum.weekly_done || 0}/${sum.weekly_total || 0} · сброс в пн</span>
              </div>
              <div class="quest-list">
                ${(qd.weekly || []).map(renderQuestCard).join("")}
              </div>
            </div>

            <div class="quest-section">
              <div class="quest-section-head">
                <h4 class="quest-section-title">Вехи огонька</h4>
                <span class="quest-section-meta">Разовые награды</span>
              </div>
              <div class="quest-list">
                ${(qd.milestones || []).map(renderQuestCard).join("")}
              </div>
            </div>
          `;

          const switchBtn = root.querySelector("#btn-quests-switch-pet");
          if (switchBtn) {
            switchBtn.addEventListener("click", () => {
              haptic("select");
              openPetCustomizeSheet("pets");
            });
          }

          const claimAllBtn = root.querySelector("#btn-claim-all-quests");
          if (claimAllBtn) {
            claimAllBtn.addEventListener("click", async () => {
              if (claiming) return;
              claiming = true;
              claimAllBtn.disabled = true;
              try {
                const res = await API.claimAllQuests();
                handleClaimResult(res);
              } catch (err) {
                haptic("notify", "error");
                showToast(err.message);
                await resyncQuestsAndPet();
              } finally {
                claiming = false;
              }
            });
          }

          root.querySelectorAll("[data-claim-quest]").forEach((btn) => {
            btn.addEventListener("click", async () => {
              if (claiming) return;
              const qKey = btn.getAttribute("data-claim-quest");
              if (!qKey) return;
              claiming = true;
              btn.disabled = true;
              try {
                const res = await API.claimQuest(qKey);
                handleClaimResult(res);
              } catch (err) {
                haptic("notify", "error");
                showToast(err.message);
                await resyncQuestsAndPet();
              } finally {
                claiming = false;
              }
            });
          });

          root.querySelectorAll("[data-quest-go]").forEach((btn) => {
            btn.addEventListener("click", () => {
              const target = btn.getAttribute("data-quest-go");
              haptic("select");
              jumpToQuestTarget(target);
            });
          });
        }

        async function resyncQuestsAndPet() {
          try {
            const [qRes, pRes] = await Promise.all([API.getQuests(), API.getPet()]);
            if (pRes && pRes.pet) {
              state.pet = pRes.pet;
              syncActiveSpacePetInState(pRes.pet);
            }
            if (qRes && qRes.quests) {
              questsData = qRes.quests;
              state.questsSummary = qRes.quests.summary || state.questsSummary;
            }
            syncPetCardDOM();
            renderQuestsBody();
          } catch (_) {
            renderQuestsBody();
          }
        }

        function handleClaimResult(res) {
          if (res.pet) {
            state.pet = res.pet;
            syncActiveSpacePetInState(res.pet);
          }
          if (res.quests) {
            questsData = res.quests;
            state.questsSummary = res.quests.summary || state.questsSummary;
          }
          syncPetCardDOM();
          renderQuestsBody();

          const rw = res.reward || {};
          haptic("notify", "success");
          const parts = [`+${rw.xp_gained || 0} XP`];
          if (rw.freezes_added > 0) parts.push(`+${rw.freezes_added} заморозка`);
          if (rw.evolved) {
            showToast(`Ура! ${parts.join(", ")} — питомец стал: ${rw.new_stage_label}!`, true);
          } else if (rw.leveled_up) {
            showToast(`${parts.join(", ")} — новый уровень ${rw.new_level}!`, true);
          } else {
            showToast(`Награда получена: ${parts.join(", ")}`, true);
          }
        }

        API.getQuests()
          .then((res) => {
            questsData = res.quests;
            if (questsData && questsData.summary) {
              state.questsSummary = questsData.summary;
              syncPetActivitiesDOM();
            }
            renderQuestsBody();
          })
          .catch((err) => {
            root.innerHTML = `<div class="cal-detail-card"><p class="cal-detail-desc">${esc(err.message)}</p></div>`;
          });
      }
    );
  }

  function openStreakCalendarSheet(initYear, initMonth) {
    let viewYear = initYear || null;
    let viewMonth = initMonth || null;
    let calData = null;
    let selectedDate = null;

    openSheet(
      `
        <div class="sheet-header">
          <h3 class="sheet-title">Огонёк активности</h3>
          <button type="button" class="sheet-close-btn" data-close-sheet>${ICONS.close}</button>
        </div>
        <div id="streak-cal-root">
          <div class="card empty-state" style="box-shadow: none; background: var(--surface-soft); margin-bottom: 0;">
            <p class="empty-state-desc">Загружаем календарь...</p>
          </div>
        </div>
      `,
      (panel) => {
        const root = panel.querySelector("#streak-cal-root");

        function pickDefaultSelected(cal) {
          const days = cal.days || [];
          const todayItem = days.find((d) => d.is_today);
          if (todayItem) return todayItem.date;
          const lastActive = [...days].reverse().find((d) => d.status === "fed" || d.status === "frozen");
          return lastActive ? lastActive.date : (days[0] ? days[0].date : null);
        }

        function renderCalendarContent() {
          if (!calData) return;
          const cal = calData;
          const weekdays = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
          const blanks = Array.from({ length: cal.first_weekday }, () => `<span class="cal-cell-empty"></span>`).join("");

          const daysHtml = cal.days
            .map((d) => {
              const disabled = d.status === "before_couple" || d.status === "future";
              const isSelected = selectedDate === d.date;
              let markHtml = "";
              if (d.status === "fed") {
                markHtml = `<span class="cal-day-mark">${ICONS.flame}</span>`;
              } else if (d.status === "frozen") {
                markHtml = `<span class="cal-day-mark">${ICONS.snowflake}</span>`;
              } else if (d.status === "partial") {
                markHtml = `<span class="cal-day-dot"></span>`;
              }
              return `
                <button
                  type="button"
                  class="cal-day ${esc(d.status)}${d.is_today ? " is-today" : ""}${isSelected ? " selected" : ""}"
                  data-cal-date="${esc(d.date)}"
                  ${disabled ? "disabled" : ""}
                >
                  <span>${d.day}</span>
                  ${markHtml}
                </button>`;
            })
            .join("");

          const selDay = cal.days.find((d) => d.date === selectedDate) || null;
          let detailHtml = "";
          if (selDay) {
            const partnerLabel = cal.partner_name || "Партнёр";
            let statusTitle = "";
            let statusDesc = "";

            if (selDay.status === "fed") {
              statusTitle = "Огонёк зажжён";
              statusDesc = `Оба участника покормили питомца (30/30 от каждого).`;
            } else if (selDay.status === "frozen") {
              statusTitle = "Автозаморозка";
              statusDesc = "Заморозка сработала автоматически и сохранила ваш огонёк активности в этот день.";
            } else if (selDay.status === "today_pending") {
              statusTitle = "Сегодня";
              statusDesc =
                cal.freezes_remaining > 0
                  ? `Твои тапы: ${selDay.my_taps}/30 · ${partnerLabel}: ${selDay.partner_taps}/30. Если забудете покормить до полуночи, заморозка сработает автоматически.`
                  : `Твои тапы: ${selDay.my_taps}/30 · ${partnerLabel}: ${selDay.partner_taps}/30. Заморозок не осталось — успейте покормить питомца вдвоём до 00:00.`;
            } else if (selDay.status === "partial") {
              statusTitle = "Не завершено";
              statusDesc = `Твои тапы: ${selDay.my_taps}/30 · ${partnerLabel}: ${selDay.partner_taps}/30. В этот день питомца не покормили оба участника.`;
            } else {
              statusTitle = "Пропущенный день";
              statusDesc = "В этот день питомца не покормили оба участника.";
            }

            detailHtml = `
              <div class="cal-detail-card">
                <div class="cal-detail-header">
                  <span class="cal-detail-date">${esc(selDay.label_ru)}</span>
                  <span class="priority-pill">${esc(statusTitle)}</span>
                </div>
                <p class="cal-detail-desc">${esc(statusDesc)}</p>
              </div>`;
          }

          root.innerHTML = `
            <div class="streak-summary-grid">
              <div class="streak-stat-card accent">
                <span class="streak-stat-num">${ICONS.flame}<span>${cal.streak_days}</span></span>
                <span class="streak-stat-label">Огонёк</span>
              </div>
              <div class="streak-stat-card">
                <span class="streak-stat-num">${cal.best_streak}</span>
                <span class="streak-stat-label">Рекорд</span>
              </div>
              <div class="streak-stat-card frost">
                <span class="streak-stat-num">${ICONS.snowflake}<span>${cal.freezes_remaining}/${cal.freezes_total}</span></span>
                <span class="streak-stat-label">Автозаморозки</span>
              </div>
            </div>

            <div class="cal-card">
              <div class="cal-nav">
                <button type="button" class="cal-nav-btn" id="cal-prev-month" aria-label="Предыдущий месяц">
                  ${ICONS.chevronLeft}
                </button>
                <span class="cal-month-title">${esc(cal.month_label)}</span>
                <button type="button" class="cal-nav-btn" id="cal-next-month" aria-label="Следующий месяц">
                  ${ICONS.chevronRight}
                </button>
              </div>
              <div class="cal-weekdays">
                ${weekdays.map((w) => `<span class="cal-weekday">${w}</span>`).join("")}
              </div>
              <div class="cal-grid">
                ${blanks}
                ${daysHtml}
              </div>
              <div class="cal-legend">
                <span class="cal-legend-item"><span class="cal-legend-swatch fed"></span><span>Огонёк</span></span>
                <span class="cal-legend-item"><span class="cal-legend-swatch frozen"></span><span>Заморозка</span></span>
                <span class="cal-legend-item"><span class="cal-legend-swatch missed"></span><span>Пропущен</span></span>
              </div>
            </div>

            ${detailHtml}

            <div class="privacy-note-bar" style="margin-top: 10px; margin-bottom: 0;">
              ${ICONS.snowflake}
              <span>Заморозки срабатывают автоматически при пропуске дня, если они есть в наличии</span>
            </div>
          `;

          root.querySelector("#cal-prev-month").addEventListener("click", () => {
            haptic("select");
            const prevM = cal.month === 1 ? 12 : cal.month - 1;
            const prevY = cal.month === 1 ? cal.year - 1 : cal.year;
            loadMonth(prevY, prevM);
          });

          root.querySelector("#cal-next-month").addEventListener("click", () => {
            haptic("select");
            const nextM = cal.month === 12 ? 1 : cal.month + 1;
            const nextY = cal.month === 12 ? cal.year + 1 : cal.year;
            loadMonth(nextY, nextM);
          });

          root.querySelectorAll("[data-cal-date]").forEach((btn) => {
            btn.addEventListener("click", () => {
              if (btn.disabled) return;
              haptic("select");
              selectedDate = btn.getAttribute("data-cal-date");
              renderCalendarContent();
            });
          });
        }

        async function loadMonth(y, m) {
          viewYear = y;
          viewMonth = m;
          try {
            const res = await API.getStreakCalendar(viewYear, viewMonth);
            calData = res.calendar;
            selectedDate = pickDefaultSelected(calData);
            renderCalendarContent();
          } catch (err) {
            root.innerHTML = `<div class="cal-detail-card"><p class="cal-detail-desc">${esc(err.message)}</p></div>`;
          }
        }

        loadMonth(viewYear, viewMonth);
      }
    );
  }

  function getSpeciesProgressEntry(pet, speciesId) {
    const list = pet && Array.isArray(pet.species_progress) ? pet.species_progress : [];
    const found = list.find((item) => item.species === speciesId);
    if (found) return found;
    const catMeta = PET_CATALOG.find((p) => p.id === speciesId) || PET_CATALOG[0];
    const isAct = Boolean(pet && pet.species === catMeta.id);
    const lvl = isAct ? Number(pet.level || 1) : 1;
    const xp = isAct ? Number(pet.xp || 0) : 0;
    const xpNeeded = isAct ? Number(pet.xp_needed || 90) : 90;
    const disp = isAct ? pet.display_stage || pet.stage || "baby" : "baby";
    const stageMeta = [
      { key: "baby", label: "Малыш", min_level: 1 },
      { key: "teen", label: "Подросток", min_level: 5 },
      { key: "adult", label: "Взрослый", min_level: 10 },
    ];
    return {
      species: catMeta.id,
      label: catMeta.label,
      description: catMeta.sub,
      is_active: isAct,
      level: lvl,
      xp,
      xp_needed: xpNeeded,
      total_xp: isAct ? Number(pet.total_xp || 0) : 0,
      display_stage: disp,
      display_stage_label: (stageMeta.find((s) => s.key === disp) || stageMeta[0]).label,
      max_stage: lvl < 5 ? "baby" : lvl < 10 ? "teen" : "adult",
      unlocked_stages: stageMeta.filter((s) => lvl >= s.min_level).map((s) => s.key),
      image_url: `/static/assets/pets/${catMeta.id}_${disp}.webp`,
      stages: stageMeta.map((s) => ({
        ...s,
        unlocked: lvl >= s.min_level,
        is_selected: s.key === disp,
        image_url: `/static/assets/pets/${catMeta.id}_${s.key}.webp`,
      })),
    };
  }

  function openPetCustomizeSheet(initialTab = "pets") {
    const pet = state.pet;
    if (!pet) return;
    let activeTab = initialTab === "scenes" ? "scenes" : "pets";

    openSheet(
      `
        <div class="sheet-header">
          <h3 class="sheet-title">Образ питомца</h3>
          <button type="button" class="sheet-close-btn" data-close-sheet>${ICONS.close}</button>
        </div>
        <p class="pet-studio-subtitle">Всё общее и бесплатное — для вас обоих.</p>

        <form id="pet-rename-inline-form" class="pet-rename-bar">
          <input id="pet-name-input" class="field-input" type="text" maxlength="64" value="${esc(pet.name)}" placeholder="Имя питомца" required />
          <button type="submit" class="btn btn-soft btn-sm">Сохранить имя</button>
        </form>

        <div class="segmented-control" style="margin-bottom: 10px;">
          <button type="button" class="seg-btn ${activeTab === "pets" ? "active" : ""}" data-studio-tab="pets">
            ${ICONS.heartFilled}
            <span>Питомцы · ${PET_CATALOG.length}</span>
          </button>
          <button type="button" class="seg-btn ${activeTab === "scenes" ? "active" : ""}" data-studio-tab="scenes">
            ${ICONS.image}
            <span>Сцены · ${SCENE_CATALOG.length}</span>
          </button>
        </div>

        <button type="button" class="wardrobe-jump-banner" id="btn-jump-wardrobe-from-studio">
          <span class="wardrobe-jump-ic">${ICONS.hanger}</span>
          <span class="wardrobe-jump-txt">
            <strong>Гардероб и комната питомца</strong>
            <span>45 аксессуаров и 21 предмет декора за активность</span>
          </span>
          <span class="wardrobe-jump-arrow">${ICONS.chevronRight}</span>
        </button>

        <div id="pet-studio-body"></div>
      `,
      (panel) => {
        const jumpWardrobeBtn = panel.querySelector("#btn-jump-wardrobe-from-studio");
        if (jumpWardrobeBtn) {
          jumpWardrobeBtn.addEventListener("click", () => {
            haptic("select");
            openWardrobeStudio("head");
          });
        }
        const body = panel.querySelector("#pet-studio-body");

        function renderStudioBody() {
          const curPet = state.pet || pet;
          const curScene = curPet.scene || "none";

          panel.querySelectorAll("[data-studio-tab]").forEach((b) => {
            b.classList.toggle("active", b.getAttribute("data-studio-tab") === activeTab);
          });

          if (activeTab === "pets") {
            body.innerHTML = `
              <p style="margin: 0 0 6px; font-size: 13px; color: var(--text-secondary);">
                У каждого питомца свой уровень и взросление, а огонёк активности общий. Нажмите на питомца, чтобы выбрать его или настроить возраст.
              </p>
              <div class="pet-studio-grid">
                ${PET_CATALOG.map((p) => {
                  const prog = getSpeciesProgressEntry(curPet, p.id);
                  const isActive = curPet.species === p.id;
                  return `
                    <button type="button" class="pet-studio-card ${isActive ? "selected" : ""}" data-open-studio-pet="${p.id}">
                      <div class="pet-studio-thumb is-pet">
                        <span class="pet-studio-lvl-pill ${prog.level > 1 ? "leveled" : ""}">Ур. ${prog.level}</span>
                        <img src="${esc(prog.image_url)}" alt="${esc(p.label)}" />
                      </div>
                      <div class="pet-studio-card-body">
                        <div class="pet-studio-card-title">${esc(p.label)}</div>
                        <div class="pet-studio-card-state ${isActive ? "active" : ""}">
                          ${
                            isActive
                              ? `<span class="pet-studio-dot"></span><span>Выбран · ${esc(prog.display_stage_label)}</span>`
                              : `<span>${esc(prog.display_stage_label)} · Настроить</span>`
                          }
                        </div>
                      </div>
                    </button>`;
                }).join("")}
              </div>`;

            body.querySelectorAll("[data-open-studio-pet]").forEach((btn) => {
              btn.addEventListener("click", () => {
                const sp = btn.getAttribute("data-open-studio-pet");
                if (!sp) return;
                haptic("select");
                openPetSpeciesSheet(sp);
              });
            });
          } else {
            body.innerHTML = `
              <p style="margin: 0 0 6px; font-size: 13px; color: var(--text-secondary);">
                Фон за спиной питомца на главном экране — нажмите на сцену для предпросмотра.
              </p>
              <button type="button" class="scene-none-row ${curScene === "none" ? "selected" : ""}" id="btn-scene-none">
                <div>
                  <div class="pet-studio-card-title" style="font-size: 14px;">Без фона</div>
                  <div style="font-size: 12px; color: var(--text-secondary);">Чистый пастельный фон в цветах темы</div>
                </div>
                <span class="pet-studio-card-state ${curScene === "none" ? "active" : ""}" style="margin: 0;">
                  ${curScene === "none" ? `<span class="pet-studio-dot"></span><span>Выбрано</span>` : `<span>Выбрать</span>`}
                </span>
              </button>
              <div class="pet-studio-grid">
                ${SCENE_CATALOG.map((sc) => {
                  const isActive = curScene === sc.id;
                  return `
                    <button type="button" class="pet-studio-card ${isActive ? "selected" : ""}" data-preview-scene="${sc.id}">
                      <div class="pet-studio-thumb is-scene">
                        <img src="${esc(sc.image_url)}" alt="${esc(sc.label)}" />
                      </div>
                      <div class="pet-studio-card-body">
                        <div class="pet-studio-card-title">${esc(sc.label)}</div>
                        <div class="pet-studio-card-state ${isActive ? "active" : ""}">
                          ${isActive ? `<span class="pet-studio-dot"></span><span>Выбрано</span>` : `<span>Посмотреть</span>`}
                        </div>
                      </div>
                    </button>`;
                }).join("")}
              </div>`;

            const noneBtn = body.querySelector("#btn-scene-none");
            if (noneBtn) {
              noneBtn.addEventListener("click", async () => {
                if (state.pet.scene === "none" || noneBtn.disabled) return;
                haptic("select");
                noneBtn.disabled = true;
                try {
                  const res = await API.updatePet({ scene: "none" });
                  state.pet = res.pet;
                  syncActiveSpacePetInState(res.pet);
                  renderStudioBody();
                  if (state.activeTab === "us") renderUsView();
                  haptic("notify", "success");
                  showToast("Установлен стандартный фон");
                } catch (err) {
                  showToast(err.message);
                  noneBtn.disabled = false;
                }
              });
            }

            body.querySelectorAll("[data-preview-scene]").forEach((btn) => {
              btn.addEventListener("click", () => {
                const scId = btn.getAttribute("data-preview-scene");
                const scObj = SCENE_CATALOG.find((x) => x.id === scId);
                if (scObj) {
                  haptic("select");
                  openScenePreviewSheet(scObj);
                }
              });
            });
          }
        }

        panel.querySelectorAll("[data-studio-tab]").forEach((btn) => {
          btn.addEventListener("click", () => {
            haptic("select");
            activeTab = btn.getAttribute("data-studio-tab") || "pets";
            renderStudioBody();
          });
        });

        panel.querySelector("#pet-rename-inline-form").addEventListener("submit", async (ev) => {
          ev.preventDefault();
          const submitBtn = ev.target.querySelector('button[type="submit"]');
          const nameInput = panel.querySelector("#pet-name-input");
          const nameVal = (nameInput.value || "").trim();
          if (!nameVal || (submitBtn && submitBtn.disabled)) return;
          if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = "Сохраняем...";
          }
          try {
            const res = await API.updatePet({ name: nameVal });
            state.pet = res.pet;
            syncActiveSpacePetInState(res.pet);
            haptic("notify", "success");
            if (state.activeTab === "us") renderUsView();
            showToast(`Имя сохранено: ${res.pet.name}`);
          } catch (err) {
            haptic("notify", "error");
            showToast(err.message);
          } finally {
            if (submitBtn && submitBtn.isConnected) {
              submitBtn.disabled = false;
              submitBtn.textContent = "Сохранить имя";
            }
          }
        });

        renderStudioBody();
      }
    );
  }

  function openPetSpeciesSheet(speciesId) {
    const pet = state.pet;
    if (!pet) return;
    let prog = getSpeciesProgressEntry(pet, speciesId);
    let previewStage = prog.display_stage || "baby";
    let savingStage = false;

    function buildContent() {
      const curPet = state.pet || pet;
      prog = getSpeciesProgressEntry(curPet, speciesId);
      const isActive = curPet.species === prog.species;
      const stageObj = prog.stages.find((s) => s.key === previewStage) || prog.stages[0];
      const previewImg = stageObj.image_url;
      const blinkUrl = getPetBlinkUrl(previewImg);
      const xpPct = Math.min(100, Math.round((prog.xp / Math.max(1, prog.xp_needed)) * 100));
      const sceneImgUrl = curPet.scene_image_url || null;

      return `
        <div class="sheet-header">
          <h3 class="sheet-title">${esc(prog.label)}</h3>
          <button type="button" class="sheet-close-btn" data-close-sheet>${ICONS.close}</button>
        </div>

        <div class="pet-species-preview-stage ${sceneImgUrl ? "has-scene" : ""}">
          ${sceneImgUrl ? `<img src="${esc(sceneImgUrl)}" alt="" class="scene-preview-bg" />` : ""}
          ${sceneImgUrl ? renderSceneEffectsHtml(curPet.scene) : ""}
          <span class="pet-preview-badge left">Уровень ${prog.level}</span>
          <span class="pet-preview-badge right">${esc(stageObj.label)}</span>
          <div class="scene-preview-pet-rig">
            <img src="${esc(previewImg)}" alt="${esc(prog.label)}" class="scene-preview-pet" />
            ${blinkUrl ? `<img src="${esc(blinkUrl)}" alt="" class="pet-blink-layer" aria-hidden="true" />` : ""}
          </div>
        </div>

        <div class="pet-species-xp-box">
          <div class="xp-label-row">
            <span>Опыт до ${prog.level + 1} уровня</span>
            <span class="xp-numbers">${prog.xp} / ${prog.xp_needed} XP</span>
          </div>
          <div class="xp-track">
            <div class="xp-fill" style="width: ${xpPct}%;"></div>
          </div>
        </div>

        <div class="pet-age-section">
          <div class="pet-age-header">
            <span class="pet-age-title">Возраст для отображения</span>
            <span class="pet-age-count">Открыто ${prog.unlocked_stages.length} из ${prog.stages.length}</span>
          </div>
          <div class="pet-age-grid">
            ${prog.stages
              .map((st) => {
                const isSel = st.unlocked && st.key === previewStage;
                return `
                  <button
                    type="button"
                    class="pet-age-card ${st.unlocked ? "unlocked" : "locked"} ${isSel ? "selected" : ""}"
                    data-pick-age="${st.key}"
                    data-age-unlocked="${st.unlocked ? "1" : "0"}"
                    data-age-min-lvl="${st.min_level}"
                  >
                    <div class="pet-age-thumb">
                      <img src="${esc(st.image_url)}" alt="${st.unlocked ? esc(st.label) : "Заблокировано"}" class="${st.unlocked ? "" : "silhouette"}" />
                      ${st.unlocked ? "" : `<span class="pet-age-lock-badge" aria-hidden="true">${ICONS.lock}</span>`}
                    </div>
                    <div class="pet-age-label">${esc(st.label)}</div>
                    <div class="pet-age-sub ${isSel ? "active" : ""}">
                      ${!st.unlocked ? `С ${st.min_level} ур.` : isSel ? "Выбран" : "Открыт"}
                    </div>
                  </button>`;
              })
              .join("")}
          </div>
        </div>

        <div style="display: flex; flex-direction: column; gap: 9px;">
          <button type="button" class="btn ${isActive ? "btn-sage" : "btn-primary"} btn-block" id="btn-apply-species" ${isActive ? "disabled" : ""}>
            ${isActive ? `${ICONS.check}<span>Питомец выбран</span>` : `<span>Выбрать питомца</span>`}
          </button>
          <button type="button" class="btn btn-soft btn-block btn-sm" id="btn-back-to-pets" style="height: 40px;">
            ${ICONS.chevronLeft}
            <span>Ко всем питомцам</span>
          </button>
        </div>
      `;
    }

    function renderInto(panel) {
      const scrollBody = panel.querySelector(".sheet-scroll-body");
      if (!scrollBody) return;
      scrollBody.innerHTML = buildContent();

      const closeBtn = scrollBody.querySelector("[data-close-sheet]");
      if (closeBtn) closeBtn.addEventListener("click", () => dismissSheetAnimated());

      scrollBody.querySelectorAll("[data-pick-age]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const stKey = btn.getAttribute("data-pick-age");
          const unlocked = btn.getAttribute("data-age-unlocked") === "1";
          const minLvl = btn.getAttribute("data-age-min-lvl") || "3";
          if (!unlocked) {
            haptic("notify", "warning");
            showToast(`Откроется на ${minLvl} уровне (${prog.label})`);
            return;
          }
          if (!stKey || stKey === previewStage || savingStage) return;
          haptic("select");
          previewStage = stKey;

          const curPet = state.pet || pet;
          if (curPet.species === prog.species) {
            savingStage = true;
            renderInto(panel);
            try {
              const res = await API.updatePet({ display_stage: stKey });
              state.pet = res.pet;
              syncActiveSpacePetInState(res.pet);
              preloadSpaceAvatars(null, null, res.pet);
              if (state.activeTab === "us") renderUsView();
              haptic("notify", "success");
              showToast(`Возраст: ${res.pet.display_stage_label}`);
            } catch (err) {
              haptic("notify", "error");
              showToast(err.message);
              previewStage = (state.pet && state.pet.display_stage) || "baby";
            } finally {
              savingStage = false;
              renderInto(panel);
            }
          } else {
            renderInto(panel);
          }
        });
      });

      const applyBtn = scrollBody.querySelector("#btn-apply-species");
      if (applyBtn && !applyBtn.disabled) {
        applyBtn.addEventListener("click", async () => {
          applyBtn.disabled = true;
          try {
            const res = await API.updatePet({ species: prog.species, display_stage: previewStage });
            state.pet = res.pet;
            syncActiveSpacePetInState(res.pet);
            preloadSpaceAvatars(null, null, res.pet);
            haptic("notify", "success");
            closeSheet();
            if (state.activeTab === "us") renderUsView();
            showToast(`Питомец: ${res.pet.species_label} (${res.pet.display_stage_label})`, true);
          } catch (err) {
            haptic("notify", "error");
            showToast(err.message);
            applyBtn.disabled = false;
          }
        });
      }

      const backBtn = scrollBody.querySelector("#btn-back-to-pets");
      if (backBtn) {
        backBtn.addEventListener("click", () => {
          haptic("select");
          openPetCustomizeSheet("pets");
        });
      }
    }

    openSheet(buildContent(), (panel) => {
      renderInto(panel);
    });
  }

  function openScenePreviewSheet(sceneObj) {
    const pet = state.pet;
    if (!pet || !sceneObj) return;
    const isActive = pet.scene === sceneObj.id;

    openSheet(
      `
        <div class="sheet-header">
          <h3 class="sheet-title">${esc(sceneObj.label)}</h3>
          <button type="button" class="sheet-close-btn" data-close-sheet>${ICONS.close}</button>
        </div>

        <div class="scene-preview-stage">
          <img src="${esc(sceneObj.image_url)}" alt="${esc(sceneObj.label)}" class="scene-preview-bg" />
          ${renderSceneEffectsHtml(sceneObj.id)}
          <div class="scene-preview-pet-rig">
            <img src="${esc(pet.image_url)}" alt="${esc(pet.name)}" class="scene-preview-pet" />
            ${
              getPetBlinkUrl(pet.image_url)
                ? `<img src="${esc(getPetBlinkUrl(pet.image_url))}" alt="" class="pet-blink-layer" aria-hidden="true" />`
                : ""
            }
          </div>
        </div>

        <div class="scene-preview-features">
          <div class="scene-feature-row">
            <span class="scene-feature-icon">${ICONS.image}</span>
            <span>Фон за питомцем на главном экране</span>
          </div>
          <div class="scene-feature-row">
            <span class="scene-feature-icon">${ICONS.users}</span>
            <span>Одна общая сцена у вас обоих</span>
          </div>
        </div>

        <div style="display: flex; flex-direction: column; gap: 9px;">
          <button type="button" class="btn ${isActive ? "btn-sage" : "btn-primary"} btn-block" id="btn-apply-scene" ${isActive ? "disabled" : ""}>
            ${isActive ? `${ICONS.check}<span>Сцена уже выбрана</span>` : `<span>Выбрать сцену</span>`}
          </button>
          <button type="button" class="btn btn-soft btn-block btn-sm" id="btn-back-to-scenes" style="height: 40px;">
            ${ICONS.chevronLeft}
            <span>Ко всем сценам</span>
          </button>
        </div>
      `,
      (panel) => {
        const applyBtn = panel.querySelector("#btn-apply-scene");
        if (applyBtn && !isActive) {
          applyBtn.addEventListener("click", async () => {
            applyBtn.disabled = true;
            try {
              const res = await API.updatePet({ scene: sceneObj.id });
              state.pet = res.pet;
              syncActiveSpacePetInState(res.pet);
              preloadSpaceAvatars(null, null, res.pet);
              haptic("notify", "success");
              closeSheet();
              if (state.activeTab === "us") renderUsView();
              showToast(`Сцена установлена: ${sceneObj.label}`, true);
            } catch (err) {
              showToast(err.message);
              applyBtn.disabled = false;
            }
          });
        }
        panel.querySelector("#btn-back-to-scenes").addEventListener("click", () => {
          haptic("select");
          openPetCustomizeSheet("scenes");
        });
      }
    );
  }

  // =========================================================================
  // 3. Home / Todos Tab (Shopping List, Shared To-Do List & Quick Cravings)
  // =========================================================================
  function renderHomeView() {
    const isFriend = Boolean(state.couple && state.couple.space_type === "friend");
    if (isFriend && state.homeSubTab === "shopping") {
      state.homeSubTab = "todos";
    }
    const sub = state.homeSubTab;
    const data = state.homeData;

    let bodyHtml = `<div class="card empty-state"><p class="empty-state-desc">Загружаем списки...</p></div>`;

    if (data) {
      if (sub === "shopping" && !isFriend) {
        const filtered = (data.shopping || []).filter((i) => i.list_type === state.shoppingFilter);
        const activeItems = filtered.filter((i) => !i.is_bought);
        const boughtItems = filtered.filter((i) => i.is_bought);

        // Group active items by category
        const groups = new Map();
        activeItems.forEach((item) => {
          const cat = item.category || "Другое";
          if (!groups.has(cat)) groups.set(cat, []);
          groups.get(cat).push(item);
        });

        const groupedHtml = Array.from(groups.entries())
          .map(
            ([cat, items]) => `
            <div class="category-group">
              <div class="category-label">${esc(cat)}</div>
              <div class="card list-card">
                ${items.map((item) => renderShoppingRow(item)).join("")}
              </div>
            </div>`
          )
          .join("");

        const boughtHtml =
          boughtItems.length > 0
            ? `
            <div class="category-group" style="margin-top: 16px;">
              <div style="display: flex; align-items: center; justify-content: space-between; margin: 0 4px 8px;">
                <span class="category-label" style="margin: 0;">Куплено (${boughtItems.length})</span>
                <button type="button" class="btn btn-soft btn-sm" id="btn-clear-bought" style="height: 28px; padding: 0 11px; font-size: 12px;">
                  Очистить
                </button>
              </div>
              <div class="card list-card">
                ${boughtItems.map((item) => renderShoppingRow(item)).join("")}
              </div>
            </div>`
            : "";

        bodyHtml = `
          <div class="filter-pills-row">
            <button type="button" class="filter-pill ${state.shoppingFilter === "groceries" ? "active" : ""}" data-shop-filter="groceries">
              Продукты
            </button>
            <button type="button" class="filter-pill ${state.shoppingFilter === "other" ? "active" : ""}" data-shop-filter="other">
              Другие покупки
            </button>
          </div>

          <form id="quick-shopping-form" class="quick-add-form">
            <input
              id="quick-shopping-input"
              class="quick-add-input"
              type="text"
              placeholder="${state.shoppingFilter === "groceries" ? "Добавить молоко, сыр, фрукты..." : "Добавить покупку для дома..."}"
              maxlength="160"
              required
            />
            <button type="submit" class="quick-add-submit" aria-label="Добавить">${ICONS.plus}</button>
          </form>

          ${
            activeItems.length === 0 && boughtItems.length === 0
              ? `
                <div class="card empty-state">
                  <div class="empty-state-icon">${ICONS.cart}</div>
                  <h3 class="empty-state-title">Список покупок пуст</h3>
                  <p class="empty-state-desc">Добавьте первый пункт сверху — категория определится автоматически.</p>
                </div>`
              : `${groupedHtml}${boughtHtml}`
          }
        `;
      } else if (sub === "cravings") {
        const cravings = data.cravings || [];
        const activeCravings = cravings.filter((c) => !c.is_fulfilled);
        const doneCravings = cravings.filter((c) => c.is_fulfilled);
        const quickPresets = isFriend ? QUICK_CRAVINGS_FRIEND : QUICK_CRAVINGS_COUPLE;

        bodyHtml = `
          <form id="quick-craving-form" class="quick-add-form">
            <input
              id="quick-craving-input"
              class="quick-add-input"
              type="text"
              placeholder="${isFriend ? "Хочу кофе, погулять, поиграть..." : "Хочу обнимашек, сок, сладкого, гулять..."}"
              maxlength="200"
              required
            />
            <button type="submit" class="quick-add-submit" aria-label="Добавить желание">${ICONS.plus}</button>
          </form>

          <div class="craving-quick-chips">
            ${quickPresets
              .map(
                (label) => `
                  <button type="button" class="craving-chip-btn" data-quick-craving="${esc(label)}">
                    ${ICONS.plus}
                    <span>${esc(label)}</span>
                  </button>`
              )
              .join("")}
          </div>

          ${
            cravings.length === 0
              ? `
                <div class="card empty-state">
                  <div class="empty-state-icon">${ICONS.sparkles}</div>
                  <h3 class="empty-state-title">Пока нет желаний</h3>
                  <p class="empty-state-desc">
                    ${isFriend ? "Пишите простые идеи на прямо сейчас: кофе, прогулка, перекус — друг сразу получит уведомление." : "Пишите маленькие желания на прямо сейчас: обнимашек, сок, сладкого или прогулку — партнёр сразу получит уведомление."}
                  </p>
                </div>`
              : `
                ${
                  activeCravings.length > 0
                    ? `<div class="category-group">
                        <div class="category-label">Хочется сейчас (${activeCravings.length})</div>
                        <div class="card list-card">${activeCravings.map((c) => renderCravingRow(c)).join("")}</div>
                      </div>`
                    : ""
                }
                ${
                  doneCravings.length > 0
                    ? `<div class="category-group" style="margin-top: 14px;">
                        <div style="display: flex; align-items: center; justify-content: space-between; margin: 0 4px 8px;">
                          <span class="category-label" style="margin: 0;">Исполнено (${doneCravings.length})</span>
                          <button type="button" class="btn btn-soft btn-sm" id="btn-clear-cravings" style="height: 28px; padding: 0 11px; font-size: 12px;">
                            Очистить
                          </button>
                        </div>
                        <div class="card list-card">${doneCravings.map((c) => renderCravingRow(c)).join("")}</div>
                      </div>`
                    : ""
                }`
          }
        `;
      } else {
        const todos = data.todos || [];
        const openTodos = todos.filter((t) => !t.is_done);
        const doneTodos = todos.filter((t) => t.is_done);

        bodyHtml = `
          <form id="quick-todo-form" class="quick-add-form">
            <input
              id="quick-todo-input"
              class="quick-add-input"
              type="text"
              placeholder="Добавить общее дело..."
              maxlength="200"
              required
            />
            <button type="submit" class="quick-add-submit" aria-label="Добавить">${ICONS.plus}</button>
          </form>

          ${
            todos.length === 0
              ? `
                <div class="card empty-state">
                  <div class="empty-state-icon">${ICONS.checklist}</div>
                  <h3 class="empty-state-title">Пока нет задач</h3>
                  <p class="empty-state-desc">Записывайте общие дела, планы и поручения.</p>
                </div>`
              : `
                ${
                  openTodos.length > 0
                    ? `<div class="category-group">
                        <div class="category-label">Активные (${openTodos.length})</div>
                        <div class="card list-card">${openTodos.map((t) => renderTodoRow(t)).join("")}</div>
                      </div>`
                    : ""
                }
                ${
                  doneTodos.length > 0
                    ? `<div class="category-group">
                        <div class="category-label">Выполнено (${doneTodos.length})</div>
                        <div class="card list-card">${doneTodos.map((t) => renderTodoRow(t)).join("")}</div>
                      </div>`
                    : ""
                }`
          }
        `;
      }
    }

    const tabsHtml = isFriend
      ? `
        <div class="segmented-control">
          <button type="button" class="seg-btn ${sub === "todos" ? "active" : ""}" data-home-sub="todos">
            ${ICONS.checklist}
            <span>Дела</span>
          </button>
          <button type="button" class="seg-btn ${sub === "cravings" ? "active" : ""}" data-home-sub="cravings">
            ${ICONS.sparkles}
            <span>Желания</span>
          </button>
        </div>`
      : `
        <div class="segmented-control segmented-control-3">
          <button type="button" class="seg-btn ${sub === "shopping" ? "active" : ""}" data-home-sub="shopping">
            ${ICONS.cart}
            <span>Покупки</span>
          </button>
          <button type="button" class="seg-btn ${sub === "todos" ? "active" : ""}" data-home-sub="todos">
            ${ICONS.checklist}
            <span>Дела</span>
          </button>
          <button type="button" class="seg-btn ${sub === "cravings" ? "active" : ""}" data-home-sub="cravings">
            ${ICONS.sparkles}
            <span>Желания</span>
          </button>
        </div>`;

    els.main.innerHTML = `
      <section class="${pageSectionClass("home")}">
        <div class="section-heading">
          <div>
            <h1 class="page-title">${isFriend ? "Дела" : "Дом"}</h1>
            <p class="page-subtitle">${isFriend ? "Общие дела и маленькие желания" : "Покупки, дела и маленькие желания"}</p>
          </div>
          <button type="button" class="fab-add-btn" id="btn-home-add-sheet" aria-label="Добавить">
            ${ICONS.plus}
          </button>
        </div>

        ${tabsHtml}

        ${bodyHtml}
      </section>
    `;

    // Bindings
    els.main.querySelectorAll("[data-home-sub]").forEach((btn) => {
      btn.addEventListener("click", () => {
        haptic("select");
        state.homeSubTab = btn.getAttribute("data-home-sub");
        renderHomeView();
      });
    });

    document.getElementById("btn-home-add-sheet").addEventListener("click", () => {
      if (state.homeSubTab === "shopping" && !isFriend) openAddShoppingSheet();
      else if (state.homeSubTab === "cravings") openAddCravingSheet();
      else openAddTodoSheet();
    });

    els.main.querySelectorAll("[data-shop-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        haptic("select");
        state.shoppingFilter = btn.getAttribute("data-shop-filter");
        renderHomeView();
      });
    });

    const quickShop = document.getElementById("quick-shopping-form");
    if (quickShop) {
      quickShop.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const input = document.getElementById("quick-shopping-input");
        const title = input.value.trim();
        if (!title) return;
        input.value = "";
        try {
          await API.addShopping({ title, list_type: state.shoppingFilter });
          haptic("impact", "light");
          await loadHomeData();
        } catch (err) {
          showToast(err.message);
        }
      });
    }

    const clearBought = document.getElementById("btn-clear-bought");
    if (clearBought) {
      clearBought.addEventListener("click", async () => {
        try {
          await API.clearBoughtShopping(state.shoppingFilter);
          haptic("notify", "success");
          showToast("Купленные пункты очищены");
          await loadHomeData();
        } catch (err) {
          showToast(err.message);
        }
      });
    }

    const quickTodo = document.getElementById("quick-todo-form");
    if (quickTodo) {
      quickTodo.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const input = document.getElementById("quick-todo-input");
        const title = input.value.trim();
        if (!title) return;
        input.value = "";
        try {
          await API.addTodo({ title });
          haptic("impact", "light");
          await loadHomeData();
        } catch (err) {
          showToast(err.message);
        }
      });
    }

    const quickCraving = document.getElementById("quick-craving-form");
    if (quickCraving) {
      quickCraving.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const input = document.getElementById("quick-craving-input");
        const title = input.value.trim();
        if (!title) return;
        input.value = "";
        try {
          await API.addCraving({ title });
          haptic("notify", "success");
          showToast("Желание добавлено", true);
          await loadHomeData();
          refreshBootstrapQuietly();
        } catch (err) {
          showToast(err.message);
        }
      });
    }

    els.main.querySelectorAll("[data-quick-craving]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const title = btn.getAttribute("data-quick-craving");
        if (!title) return;
        btn.disabled = true;
        try {
          await API.addCraving({ title });
          haptic("notify", "success");
          showToast(`Добавлено: ${title}`, true);
          await loadHomeData();
          refreshBootstrapQuietly();
        } catch (err) {
          showToast(err.message);
          btn.disabled = false;
        }
      });
    });

    const clearCravings = document.getElementById("btn-clear-cravings");
    if (clearCravings) {
      clearCravings.addEventListener("click", async () => {
        try {
          await API.clearFulfilledCravings();
          haptic("notify", "success");
          showToast("Исполненные желания очищены");
          await loadHomeData();
          refreshBootstrapQuietly();
        } catch (err) {
          showToast(err.message);
        }
      });
    }

    els.main.querySelectorAll("[data-toggle-craving]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = Number(btn.getAttribute("data-toggle-craving"));
        const nextVal = btn.getAttribute("data-next") === "1";
        haptic("select");
        try {
          const res = await API.updateCraving(id, { is_fulfilled: nextVal });
          if (res && res.quests_summary) applyQuestsSummaryUpdate(res.quests_summary, true);
          await loadHomeData();
          refreshBootstrapQuietly();
        } catch (err) {
          showToast(err.message);
        }
      });
    });

    els.main.querySelectorAll("[data-del-craving]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = Number(btn.getAttribute("data-del-craving"));
        try {
          await API.deleteCraving(id);
          await loadHomeData();
          refreshBootstrapQuietly();
        } catch (err) {
          showToast(err.message);
        }
      });
    });

    els.main.querySelectorAll("[data-toggle-shop]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = Number(btn.getAttribute("data-toggle-shop"));
        const nextVal = btn.getAttribute("data-next") === "1";
        haptic("select");
        try {
          const res = await API.updateShopping(id, { is_bought: nextVal });
          if (res && res.quests_summary) applyQuestsSummaryUpdate(res.quests_summary, true);
          await loadHomeData();
        } catch (err) {
          showToast(err.message);
        }
      });
    });

    els.main.querySelectorAll("[data-del-shop]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = Number(btn.getAttribute("data-del-shop"));
        try {
          await API.deleteShopping(id);
          await loadHomeData();
        } catch (err) {
          showToast(err.message);
        }
      });
    });

    els.main.querySelectorAll("[data-toggle-todo]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = Number(btn.getAttribute("data-toggle-todo"));
        const nextVal = btn.getAttribute("data-next") === "1";
        haptic("select");
        try {
          const res = await API.updateTodo(id, { is_done: nextVal });
          if (res && res.quests_summary) applyQuestsSummaryUpdate(res.quests_summary, true);
          await loadHomeData();
        } catch (err) {
          showToast(err.message);
        }
      });
    });

    els.main.querySelectorAll("[data-del-todo]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = Number(btn.getAttribute("data-del-todo"));
        try {
          await API.deleteTodo(id);
          await loadHomeData();
        } catch (err) {
          showToast(err.message);
        }
      });
    });
  }

  function renderShoppingRow(item) {
    const tagsHtml = renderTagChipsHtml(item.tags);
    return `
      <div class="check-row ${item.is_bought ? "done" : ""}">
        <button type="button" class="round-check ${item.is_bought ? "checked" : ""}"
                data-toggle-shop="${item.id}" data-next="${item.is_bought ? "0" : "1"}" aria-label="Отметить">
          ${ICONS.check}
        </button>
        <div class="check-row-body">
          <div class="check-row-title">${esc(item.title)}</div>
          ${tagsHtml}
        </div>
        ${item.added_by ? renderAvatar(item.added_by, "mini-dot-avatar") : ""}
        <button type="button" class="row-delete-btn" data-del-shop="${item.id}" aria-label="Удалить">
          ${ICONS.trash}
        </button>
      </div>`;
  }

  function renderTodoRow(item) {
    const assigneeLabel = item.assigned_to ? item.assigned_to.display_name : "Общее";
    const tagsHtml = renderTagChipsHtml(item.tags);
    return `
      <div class="check-row ${item.is_done ? "done" : ""}">
        <button type="button" class="round-check ${item.is_done ? "checked" : ""}"
                data-toggle-todo="${item.id}" data-next="${item.is_done ? "0" : "1"}" aria-label="Отметить">
          ${ICONS.check}
        </button>
        <div class="check-row-body">
          <div class="check-row-title">${esc(item.title)}</div>
          <div class="check-row-sub">
            ${item.priority === "high" ? `<span class="priority-pill">Важное</span>` : ""}
            <span>${esc(assigneeLabel)}</span>
          </div>
          ${tagsHtml}
        </div>
        <button type="button" class="row-delete-btn" data-del-todo="${item.id}" aria-label="Удалить">
          ${ICONS.trash}
        </button>
      </div>`;
  }

  function openAddShoppingSheet() {
    const categories = (state.homeData && state.homeData.categories) || [
      "Молочное и яйца",
      "Овощи и фрукты",
      "Хлеб и выпечка",
      "Напитки",
      "Бытовое",
      "Другое",
    ];
    openSheet(
      `
        <div class="sheet-header">
          <h3 class="sheet-title">Добавить покупку</h3>
          <button type="button" class="sheet-close-btn" data-close-sheet>${ICONS.close}</button>
        </div>
        <form id="sheet-shop-form">
          <div class="field">
            <label class="field-label">Что купить</label>
            <input name="title" class="field-input" type="text" placeholder="Например, Сливки 20%" required maxlength="160" />
          </div>
          <div class="field">
            <label class="field-label">Раздел</label>
            <select name="list_type" class="field-select">
              <option value="groceries" ${state.shoppingFilter === "groceries" ? "selected" : ""}>Продукты</option>
              <option value="other" ${state.shoppingFilter === "other" ? "selected" : ""}>Другие покупки</option>
            </select>
          </div>
          <div class="field">
            <label class="field-label">Категория</label>
            <select name="category" class="field-select">
              <option value="">Определить автоматически</option>
              ${categories.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}
            </select>
          </div>
          ${renderTagPickerHtml("shopping", [])}
          <button type="submit" class="btn btn-primary btn-block">Сохранить</button>
        </form>
      `,
      (panel) => {
        const tagPicker = mountTagPicker(panel, "shopping", []);
        panel.querySelector("#sheet-shop-form").addEventListener("submit", async (ev) => {
          ev.preventDefault();
          const submitBtn = ev.target.querySelector('button[type="submit"]');
          if (submitBtn && submitBtn.disabled) return;
          if (submitBtn) submitBtn.disabled = true;
          const fd = new FormData(ev.target);
          try {
            await API.addShopping({
              title: fd.get("title"),
              list_type: fd.get("list_type"),
              category: fd.get("category") || null,
              tags: tagPicker.getTags(),
            });
            haptic("notify", "success");
            closeSheet();
            await loadHomeData();
          } catch (err) {
            showToast(err.message);
            if (submitBtn && submitBtn.isConnected) submitBtn.disabled = false;
          }
        });
      }
    );
  }

  function openAddTodoSheet() {
    const members = state.couple ? state.couple.members : [];
    let highPriority = false;

    openSheet(
      `
        <div class="sheet-header">
          <h3 class="sheet-title">Новая задача</h3>
          <button type="button" class="sheet-close-btn" data-close-sheet>${ICONS.close}</button>
        </div>
        <form id="sheet-todo-form">
          <div class="field">
            <label class="field-label">Что нужно сделать</label>
            <input name="title" class="field-input" type="text" placeholder="Например, Забронировать столик" required maxlength="200" />
          </div>
          <div class="field">
            <label class="field-label">Ответственный</label>
            <select name="assigned_to_user_id" class="field-select">
              <option value="">Общее дело</option>
              ${members.map((m) => `<option value="${m.id}">${esc(m.display_name)}</option>`).join("")}
            </select>
          </div>
          <div class="toggle-row" id="todo-priority-toggle">
            <span class="toggle-row-text">Отметить как важное</span>
            <span class="toggle-switch" id="todo-priority-switch"></span>
          </div>
          ${renderTagPickerHtml("todos", [])}
          <button type="submit" class="btn btn-primary btn-block">Добавить задачу</button>
        </form>
      `,
      (panel) => {
        const tagPicker = mountTagPicker(panel, "todos", []);
        const sw = panel.querySelector("#todo-priority-switch");
        panel.querySelector("#todo-priority-toggle").addEventListener("click", () => {
          highPriority = !highPriority;
          sw.classList.toggle("on", highPriority);
        });
        panel.querySelector("#sheet-todo-form").addEventListener("submit", async (ev) => {
          ev.preventDefault();
          const submitBtn = ev.target.querySelector('button[type="submit"]');
          if (submitBtn && submitBtn.disabled) return;
          if (submitBtn) submitBtn.disabled = true;
          const fd = new FormData(ev.target);
          const rawAssignee = fd.get("assigned_to_user_id");
          try {
            await API.addTodo({
              title: fd.get("title"),
              assigned_to_user_id: rawAssignee ? Number(rawAssignee) : null,
              priority: highPriority ? "high" : "normal",
              tags: tagPicker.getTags(),
            });
            haptic("notify", "success");
            closeSheet();
            await loadHomeData();
          } catch (err) {
            showToast(err.message);
            if (submitBtn && submitBtn.isConnected) submitBtn.disabled = false;
          }
        });
      }
    );
  }

  function renderCravingRow(item) {
    const tagsHtml = renderTagChipsHtml(item.tags);
    const authorLabel = item.created_by ? item.created_by.display_name : "";
    return `
      <div class="check-row ${item.is_fulfilled ? "done" : ""}">
        <button type="button" class="round-check ${item.is_fulfilled ? "checked" : ""}"
                data-toggle-craving="${item.id}" data-next="${item.is_fulfilled ? "0" : "1"}" aria-label="Исполнить">
          ${ICONS.check}
        </button>
        <div class="check-row-body">
          <div class="check-row-title">${esc(item.title)}</div>
          ${authorLabel ? `<div class="check-row-sub"><span>Хочет: ${esc(authorLabel)}</span></div>` : ""}
          ${tagsHtml}
        </div>
        ${item.created_by ? renderAvatar(item.created_by, "mini-dot-avatar") : ""}
        <button type="button" class="row-delete-btn" data-del-craving="${item.id}" aria-label="Удалить">
          ${ICONS.trash}
        </button>
      </div>`;
  }

  function openAddCravingSheet() {
    const isFriend = Boolean(state.couple && state.couple.space_type === "friend");
    openSheet(
      `
        <div class="sheet-header">
          <h3 class="sheet-title">Новое желание</h3>
          <button type="button" class="sheet-close-btn" data-close-sheet>${ICONS.close}</button>
        </div>
        <form id="sheet-craving-form">
          <div class="field">
            <label class="field-label">Чего хочется прямо сейчас?</label>
            <input name="title" class="field-input" type="text"
                   placeholder="${isFriend ? "Например, Хочу кофе и погулять" : "Например, Хочу обнимашек или сладкого"}"
                   required maxlength="200" />
          </div>
          ${renderTagPickerHtml("cravings", [])}
          <button type="submit" class="btn btn-primary btn-block">Отправить желание</button>
        </form>
      `,
      (panel) => {
        const tagPicker = mountTagPicker(panel, "cravings", []);
        panel.querySelector("#sheet-craving-form").addEventListener("submit", async (ev) => {
          ev.preventDefault();
          const submitBtn = ev.target.querySelector('button[type="submit"]');
          if (submitBtn && submitBtn.disabled) return;
          if (submitBtn) submitBtn.disabled = true;
          const fd = new FormData(ev.target);
          try {
            await API.addCraving({
              title: fd.get("title"),
              tags: tagPicker.getTags(),
            });
            haptic("notify", "success");
            closeSheet();
            showToast("Желание добавлено", true);
            await loadHomeData();
            refreshBootstrapQuietly();
          } catch (err) {
            showToast(err.message);
            if (submitBtn && submitBtn.isConnected) submitBtn.disabled = false;
          }
        });
      }
    );
  }

  // =========================================================================
  // 3a. Places Tab (Dates & Meetings, Cities & Trips, Surprises)
  // =========================================================================
  function getFilteredPlacesList() {
    const data = state.placesData;
    if (!data) return [];
    const sec = state.placesSection === "trip" ? "trip" : "date";
    const source = sec === "trip" ? data.trips || [] : data.dates || [];
    const wantVisited = state.placesStatusFilter === "visited";
    const query = (state.placesSearch || "").trim().toLowerCase();

    return source.filter((item) => {
      if (Boolean(item.is_visited) !== wantVisited) return false;
      if (sec === "date" && !wantVisited && state.placesKindFilter !== "all") {
        if (state.placesKindFilter === "planned" && !item.event_date && item.place_kind !== "planned") return false;
        if (state.placesKindFilter === "spontaneous" && item.place_kind !== "spontaneous") return false;
      }
      if (query) {
        const tagsStr = Array.isArray(item.tags) ? item.tags.join(" ") : "";
        const hay = `${item.title || ""} ${item.location || ""} ${item.description || ""} ${tagsStr}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }

  function renderPlaceCardMediaHtml(item) {
    if (item.is_masked_surprise) {
      return `
        <div class="place-card-media is-mystery" data-open-place="${item.id}">
          <span class="place-mystery-orb">${ICONS.eyeOff}</span>
          <span class="place-mystery-caption">Секретное место откроется к началу встречи</span>
          <div class="place-media-badges-left">
            <span class="place-media-badge surprise">${ICONS.eyeOff}<span>Сюрприз</span></span>
          </div>
          ${
            item.countdown_text && !item.is_visited
              ? `<span class="place-media-countdown ${esc(item.countdown_kind)}">${esc(item.countdown_text)}</span>`
              : ""
          }
        </div>`;
    }

    const isFriend = state.couple && state.couple.space_type === "friend";
    const isTrip = item.section === "trip";
    let kindBadge = "";
    if (item.is_visited) {
      kindBadge = `<span class="place-media-badge visited">${ICONS.check}<span>${isTrip ? "Побывали" : "Посещено"}</span></span>`;
    } else if (item.is_surprise) {
      const lbl = item.surprise_revealed ? "Сюрприз раскрыт" : "Сюрприз (скрыт от партнёра)";
      kindBadge = `<span class="place-media-badge surprise">${ICONS.eyeOff}<span>${lbl}</span></span>`;
    } else if (isTrip) {
      kindBadge = `<span class="place-media-badge">${ICONS.compass}<span>${item.place_kind === "city" ? "Город" : "Путешествие"}</span></span>`;
    } else if (item.place_kind === "spontaneous") {
      kindBadge = `<span class="place-media-badge">${ICONS.sparkles}<span>Идея</span></span>`;
    } else {
      kindBadge = `<span class="place-media-badge">${isFriend ? ICONS.users : ICONS.heartFilled}<span>${isFriend ? "Встреча" : "Свидание"}</span></span>`;
    }

    const mediaInner = item.image_url
      ? `<img src="${esc(item.image_url)}" alt="${esc(item.title)}" class="place-cover-photo" loading="lazy" decoding="async" />`
      : `<img src="${esc(item.placeholder_url)}" alt="${esc(item.title)}" class="place-placeholder-art" loading="lazy" decoding="async" />`;

    const mediaTagsHtml =
      !item.is_masked_surprise && Array.isArray(item.tags) && item.tags.length > 0
        ? `
          <div class="place-media-tags-row">
            ${item.tags.map((t) => `<span class="place-media-tag">#${esc(t)}</span>`).join("")}
          </div>`
        : "";

    return `
      <div class="place-card-media ${isTrip ? "is-trip" : ""}" data-open-place="${item.id}">
        ${mediaInner}
        <div class="place-media-badges-left">
          ${kindBadge}
          ${mediaTagsHtml}
        </div>
        ${
          item.countdown_text && !item.is_visited
            ? `<span class="place-media-countdown ${esc(item.countdown_kind)}">${esc(item.countdown_text)}</span>`
            : ""
        }
      </div>`;
  }

  function renderPlaceCardHtml(item) {
    const isTrip = item.section === "trip";
    const dateChip = item.date_label
      ? `
        <span class="place-meta-chip">
          ${item.event_time ? ICONS.clock : ICONS.calendar}
          <span>${esc(item.date_label)}${item.event_time ? ` · ${esc(item.event_time)}` : ""}</span>
        </span>`
      : "";
    const locChip = item.location
      ? `<span class="place-meta-chip">${ICONS.mapPin}<span>${esc(item.location)}</span></span>`
      : "";
    const budgetParts = [];
    if (item.budget_tier_label) budgetParts.push(item.budget_tier_label);
    if (item.budget_display) budgetParts.push(item.budget_display);
    const budgetChip =
      isTrip && !item.is_masked_surprise && budgetParts.length > 0
        ? `<span class="place-meta-chip budget-${esc(item.budget_tier || "medium")}">${ICONS.wallet}<span>${esc(budgetParts.join(" · "))}</span></span>`
        : "";
    const hasReminders = Boolean(item.event_date && !item.is_visited && (item.remind_day_before || item.remind_2h_before));
    const remindChip = hasReminders
      ? `<span class="place-meta-chip bell-chip">${ICONS.bell}<span>Напоминания</span></span>`
      : "";

    const authorAvatar = item.created_by_avatar_url
      ? `<span class="avatar-circle mini-dot-avatar"><img src="${esc(item.created_by_avatar_url)}" alt="${esc(item.created_by_name)}" /></span>`
      : `<span class="avatar-circle mini-dot-avatar">${esc(item.created_by_initials || "?")}</span>`;

    let actionBtnHtml = "";
    if (item.can_reveal_surprise) {
      actionBtnHtml = `
        <button type="button" class="btn btn-soft btn-sm" data-quick-reveal="${item.id}" style="height: 32px; padding: 0 11px; font-size: 12px;">
          ${ICONS.eye}
          <span>Раскрыть</span>
        </button>`;
    } else if (!item.is_masked_surprise) {
      actionBtnHtml = `
        <button type="button" class="btn ${item.is_visited ? "btn-outline" : "btn-sage"} btn-sm" data-quick-visit="${item.id}" style="height: 32px; padding: 0 11px; font-size: 12px;">
          ${ICONS.check}
          <span>${item.is_visited ? "В планы" : isTrip ? "Побывали" : "Посещено"}</span>
        </button>`;
    }

    return `
      <article class="place-card ${item.is_visited ? "visited" : ""}">
        ${renderPlaceCardMediaHtml(item)}
        <div class="place-card-body" data-open-place="${item.id}">
          <h3 class="place-card-title">${esc(item.title)}</h3>
          ${
            dateChip || locChip || budgetChip || remindChip
              ? `<div class="place-meta-chips">${dateChip}${locChip}${budgetChip}${remindChip}</div>`
              : ""
          }
          ${item.description ? `<p class="place-card-desc">${esc(item.description)}</p>` : ""}
          <div class="place-card-footer">
            <span class="place-author">
              ${authorAvatar}
              <span>${esc(item.created_by_name || "")}</span>
            </span>
            ${actionBtnHtml}
          </div>
        </div>
      </article>`;
  }

  function renderPlacesListMarkup() {
    const data = state.placesData;
    if (!data) {
      return `<div class="card empty-state"><p class="empty-state-desc">Загружаем ваши места...</p></div>`;
    }
    const items = getFilteredPlacesList();
    if (items.length === 0) {
      const isTrip = state.placesSection === "trip";
      const isVisited = state.placesStatusFilter === "visited";
      const hasSearch = Boolean((state.placesSearch || "").trim());
      if (hasSearch) {
        return `
          <div class="card empty-state">
            <div class="empty-state-icon">${ICONS.search}</div>
            <h3 class="empty-state-title">Ничего не найдено</h3>
            <p class="empty-state-desc">Попробуйте другой запрос по названию, адресу или городу.</p>
          </div>`;
      }
      return `
        <div class="card empty-state">
          <div style="width: 112px; height: 112px; margin: 0 auto 10px;">
            <img src="/static/assets/places/${isTrip ? "trip" : "date"}_placeholder.webp" alt="Места" style="width: 100%; height: 100%; object-fit: contain;" />
          </div>
          <h3 class="empty-state-title">
            ${
              isVisited
                ? isTrip
                  ? "Пока нет пройденных поездок"
                  : "Пока нет посещённых мест"
                : isTrip
                  ? "Добавьте первый город или поездку"
                  : "Запланируйте встречу или идею"
            }
          </h3>
          <p class="empty-state-desc">
            ${
              isTrip
                ? "Сохраняйте города, маршруты, даты путешествий, фотографии и заметки."
                : "Добавляйте дату, время, адрес, фото и включайте напоминания в Telegram-боте."
            }
          </p>
          ${
            !isVisited
              ? `<button type="button" class="btn btn-primary btn-sm" id="btn-places-empty-add" style="margin-top: 14px;">
                   ${ICONS.plus}
                   <span>${isTrip ? "Добавить поездку" : "Добавить место"}</span>
                 </button>`
              : ""
          }
        </div>`;
    }
    return `<div class="places-list">${items.map(renderPlaceCardHtml).join("")}</div>`;
  }

  function bindPlacesListEvents(container) {
    if (!container) return;
    const allItems = [
      ...((state.placesData && state.placesData.dates) || []),
      ...((state.placesData && state.placesData.trips) || []),
    ];
    const byId = new Map(allItems.map((x) => [x.id, x]));

    container.querySelectorAll("[data-open-place]").forEach((el) => {
      el.addEventListener("click", () => {
        const id = Number(el.getAttribute("data-open-place"));
        const item = byId.get(id);
        if (item) {
          haptic("select");
          openPlaceDetailSheet(item);
        }
      });
    });

    container.querySelectorAll("[data-quick-visit]").forEach((btn) => {
      btn.addEventListener("click", async (ev) => {
        ev.stopPropagation();
        const id = Number(btn.getAttribute("data-quick-visit"));
        const item = byId.get(id);
        if (!item) return;
        haptic("impact", "light");
        try {
          const res = await API.updatePlace(id, { is_visited: !item.is_visited });
          const qReady = res && res.quests_summary ? applyQuestsSummaryUpdate(res.quests_summary, false) : false;
          showToast(
            qReady
              ? "Отмечено как посещённое! Задание выполнено — забери опыт"
              : item.is_visited
                ? "Возвращено в планы"
                : "Отмечено как посещённое",
            !item.is_visited || qReady
          );
          await loadPlacesData();
          refreshBootstrapQuietly();
        } catch (err) {
          showToast(err.message);
        }
      });
    });

    container.querySelectorAll("[data-quick-reveal]").forEach((btn) => {
      btn.addEventListener("click", async (ev) => {
        ev.stopPropagation();
        const id = Number(btn.getAttribute("data-quick-reveal"));
        haptic("impact", "medium");
        try {
          await API.revealPlace(id);
          showToast("Сюрприз раскрыт! Партнёру отправлено уведомление", true);
          await loadPlacesData();
          refreshBootstrapQuietly();
        } catch (err) {
          showToast(err.message);
        }
      });
    });

    const emptyAdd = container.querySelector("#btn-places-empty-add");
    if (emptyAdd) {
      emptyAdd.addEventListener("click", () => openPlaceFormSheet(null, state.placesSection, false));
    }
  }

  function renderPlacesView() {
    const isFriend = state.couple && state.couple.space_type === "friend";
    const sec = state.placesSection === "trip" ? "trip" : "date";
    const statusF = state.placesStatusFilter === "visited" ? "visited" : "planned";
    const kindF = state.placesKindFilter || "all";
    const counts = (state.placesData && state.placesData.counts) || {
      dates_planned: 0,
      dates_visited: 0,
      trips_planned: 0,
      trips_visited: 0,
    };

    const plannedCount = sec === "trip" ? counts.trips_planned : counts.dates_planned;
    const visitedCount = sec === "trip" ? counts.trips_visited : counts.dates_visited;

    els.main.innerHTML = `
      <section class="${pageSectionClass("places")}">
        <div class="section-heading">
          <div>
            <h1 class="page-title">Места</h1>
            <p class="page-subtitle">${isFriend ? "Встречи, планы, города и путешествия" : "Свидания, встречи, города и путешествия"}</p>
          </div>
          <button type="button" class="fab-add-btn" id="btn-places-add" aria-label="Добавить место">
            ${ICONS.plus}
          </button>
        </div>

        <div class="segmented-control">
          <button type="button" class="seg-btn ${sec === "date" ? "active" : ""}" data-places-sec="date">
            ${ICONS.mapPin}
            <span>${isFriend ? "Встречи" : "Свидания"}${counts.dates_planned ? ` · ${counts.dates_planned}` : ""}</span>
          </button>
          <button type="button" class="seg-btn ${sec === "trip" ? "active" : ""}" data-places-sec="trip">
            ${ICONS.compass}
            <span>Путешествия${counts.trips_planned ? ` · ${counts.trips_planned}` : ""}</span>
          </button>
        </div>

        <div class="places-status-row">
          <button type="button" class="places-filter-chip ${statusF === "planned" ? "active" : ""}" data-places-status="planned">
            <span>${sec === "trip" ? "Планируем" : "Запланировано"} · ${plannedCount}</span>
          </button>
          <button type="button" class="places-filter-chip ${statusF === "visited" ? "active" : ""}" data-places-status="visited">
            <span>${sec === "trip" ? "Побывали" : "Посещено"} · ${visitedCount}</span>
          </button>
          ${
            sec === "date" && statusF === "planned"
              ? `
                <button type="button" class="places-filter-chip ${kindF === "spontaneous" ? "active" : ""}" data-places-kind="${kindF === "spontaneous" ? "all" : "spontaneous"}">
                  ${ICONS.sparkles}
                  <span>Идеи</span>
                </button>`
              : ""
          }
        </div>

        <div class="places-search-wrap">
          <span class="places-search-icon">${ICONS.search}</span>
          <input
            type="text"
            id="places-search-input"
            class="places-search-input"
            placeholder="${sec === "trip" ? "Поиск по городу или поездке..." : "Поиск по названию или адресу..."}"
            value="${esc(state.placesSearch || "")}"
            autocomplete="off"
          />
          <button type="button" id="places-search-clear" class="places-search-clear ${state.placesSearch ? "" : "hidden"}" aria-label="Очистить поиск">
            ${ICONS.close}
          </button>
        </div>

        <div id="places-list-wrap">
          ${renderPlacesListMarkup()}
        </div>
      </section>
    `;

    document.getElementById("btn-places-add").addEventListener("click", () => {
      haptic("select");
      openPlaceFormSheet(null, state.placesSection, false);
    });

    els.main.querySelectorAll("[data-places-sec]").forEach((btn) => {
      btn.addEventListener("click", () => {
        haptic("select");
        state.placesSection = btn.getAttribute("data-places-sec") || "date";
        state.placesStatusFilter = "planned";
        state.placesKindFilter = "all";
        renderPlacesView();
      });
    });

    els.main.querySelectorAll("[data-places-status]").forEach((btn) => {
      btn.addEventListener("click", () => {
        haptic("select");
        state.placesStatusFilter = btn.getAttribute("data-places-status") || "planned";
        state.placesKindFilter = "all";
        renderPlacesView();
      });
    });

    els.main.querySelectorAll("[data-places-kind]").forEach((btn) => {
      btn.addEventListener("click", () => {
        haptic("select");
        state.placesKindFilter = btn.getAttribute("data-places-kind") || "all";
        renderPlacesView();
      });
    });

    const listWrap = document.getElementById("places-list-wrap");
    bindPlacesListEvents(listWrap);

    const searchInput = document.getElementById("places-search-input");
    const searchClear = document.getElementById("places-search-clear");
    searchInput.addEventListener("input", () => {
      state.placesSearch = searchInput.value;
      searchClear.classList.toggle("hidden", !state.placesSearch);
      listWrap.innerHTML = renderPlacesListMarkup();
      bindPlacesListEvents(listWrap);
    });
    searchClear.addEventListener("click", () => {
      state.placesSearch = "";
      searchInput.value = "";
      searchClear.classList.add("hidden");
      listWrap.innerHTML = renderPlacesListMarkup();
      bindPlacesListEvents(listWrap);
    });
  }

  function openPlaceDetailSheet(item) {
    const isTrip = item.section === "trip";
    const remindParts = [];
    if (item.remind_day_before) remindParts.push("за 1 день");
    if (item.remind_2h_before) remindParts.push("за 2 часа");

    const remindersHtml =
      item.event_date && !item.is_visited && remindParts.length > 0
        ? `
          <div class="place-remind-box">
            <div class="place-remind-title">${ICONS.bell}<span>Напоминания в Telegram</span></div>
            <div style="font-size: 13px; color: var(--text-secondary);">
              Бот напомнит обоим участникам: ${esc(remindParts.join(" и "))}.
            </div>
          </div>`
        : "";

    openSheet(
      `
        <div class="sheet-header">
          <h3 class="sheet-title">${esc(isTrip ? "Путешествие" : "Детали места")}</h3>
          <button type="button" class="sheet-close-btn" data-close-sheet>${ICONS.close}</button>
        </div>

        <div class="place-detail-cover">
          ${renderPlaceCardMediaHtml(item)}
        </div>

        <h2 class="place-card-title" style="font-size: 21px; margin-bottom: 10px;">${esc(item.title)}</h2>

        <div class="place-meta-chips" style="margin-bottom: 12px;">
          ${
            item.date_label
              ? `<span class="place-meta-chip">${item.event_time ? ICONS.clock : ICONS.calendar}<span>${esc(item.date_label)}${item.event_time ? ` · ${esc(item.event_time)}` : ""}</span></span>`
              : ""
          }
          ${item.location ? `<span class="place-meta-chip">${ICONS.mapPin}<span>${esc(item.location)}</span></span>` : ""}
          ${
            isTrip && !item.is_masked_surprise && (item.budget_tier_label || item.budget_display)
              ? `<span class="place-meta-chip budget-${esc(item.budget_tier || "medium")}">${ICONS.wallet}<span>${esc(
                  [item.budget_tier_label, item.budget_display].filter(Boolean).join(" · ")
                )}</span></span>`
              : ""
          }
        </div>

        ${item.description ? `<div class="place-detail-desc">${esc(item.description)}</div>` : ""}

        ${
          item.url
            ? `<button type="button" class="btn btn-soft btn-block" id="btn-place-open-url" style="margin-bottom: 12px;">
                 ${ICONS.link}
                 <span>Открыть ссылку / карту</span>
               </button>`
            : ""
        }

        ${remindersHtml}

        ${
          item.can_reveal_surprise
            ? `<button type="button" class="btn btn-primary btn-block" id="btn-place-reveal-detail" style="margin-bottom: 10px;">
                 ${ICONS.eye}
                 <span>Раскрыть сюрприз сейчас</span>
               </button>`
            : ""
        }

        ${
          !item.is_masked_surprise
            ? `
              <div style="display: flex; flex-direction: column; gap: 9px;">
                <button type="button" class="btn ${item.is_visited ? "btn-outline" : "btn-sage"} btn-block" id="btn-place-toggle-visited">
                  ${ICONS.check}
                  <span>${item.is_visited ? "Вернуть в запланированные" : isTrip ? "Отметить: побывали" : "Отметить: посещено"}</span>
                </button>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                  <button type="button" class="btn btn-outline btn-sm" id="btn-place-edit" style="height: 42px;">
                    ${ICONS.edit}
                    <span>Редактировать</span>
                  </button>
                  <button type="button" class="btn btn-danger-soft btn-sm" id="btn-place-delete" style="height: 42px;">
                    ${ICONS.trash}
                    <span>Удалить</span>
                  </button>
                </div>
              </div>`
            : `<p style="font-size: 12.5px; color: var(--text-secondary); text-align: center; margin: 4px 0 0;">
                 Добавил(а): ${esc(item.created_by_name)}
               </p>`
        }
      `,
      (panel) => {
        const urlBtn = panel.querySelector("#btn-place-open-url");
        if (urlBtn && item.url) {
          urlBtn.addEventListener("click", () => openExternalLink(item.url));
        }

        const revealBtn = panel.querySelector("#btn-place-reveal-detail");
        if (revealBtn) {
          revealBtn.addEventListener("click", async () => {
            revealBtn.disabled = true;
            try {
              const res = await API.revealPlace(item.id);
              haptic("notify", "success");
              showToast("Сюрприз раскрыт! Отправлено уведомление", true);
              await loadPlacesData();
              refreshBootstrapQuietly();
              openPlaceDetailSheet(res.item);
            } catch (err) {
              showToast(err.message);
              revealBtn.disabled = false;
            }
          });
        }

        const toggleBtn = panel.querySelector("#btn-place-toggle-visited");
        if (toggleBtn) {
          toggleBtn.addEventListener("click", async () => {
            toggleBtn.disabled = true;
            try {
              const res = await API.updatePlace(item.id, { is_visited: !item.is_visited });
              const qReady = res && res.quests_summary ? applyQuestsSummaryUpdate(res.quests_summary, false) : false;
              haptic("notify", "success");
              closeSheet();
              showToast(
                qReady
                  ? "Отмечено как посещённое! Задание выполнено — забери опыт"
                  : item.is_visited
                    ? "Возвращено в планы"
                    : "Отмечено как посещённое",
                !item.is_visited || qReady
              );
              await loadPlacesData();
              refreshBootstrapQuietly();
            } catch (err) {
              showToast(err.message);
              toggleBtn.disabled = false;
            }
          });
        }

        const editBtn = panel.querySelector("#btn-place-edit");
        if (editBtn) {
          editBtn.addEventListener("click", () => {
            haptic("select");
            openPlaceFormSheet(item, item.section, item.is_surprise);
          });
        }

        const delBtn = panel.querySelector("#btn-place-delete");
        if (delBtn) {
          let confirmDel = false;
          delBtn.addEventListener("click", async () => {
            if (!confirmDel) {
              confirmDel = true;
              delBtn.textContent = "Точно удалить?";
              return;
            }
            delBtn.disabled = true;
            try {
              await API.deletePlace(item.id);
              haptic("notify", "success");
              closeSheet();
              showToast("Место удалено");
              await loadPlacesData();
              refreshBootstrapQuietly();
            } catch (err) {
              showToast(err.message);
              delBtn.disabled = false;
            }
          });
        }
      }
    );
  }

  function openPlaceFormSheet(existing, forcedSection, forceSurprise) {
    const isEdit = Boolean(existing);
    const isFriend = state.couple && state.couple.space_type === "friend";
    let activeSec = existing ? existing.section : forcedSection === "trip" ? "trip" : "date";
    let activeKind = existing
      ? existing.place_kind
      : activeSec === "trip"
        ? "trip"
        : "planned";
    let isSurprise = existing ? Boolean(existing.is_surprise) : Boolean(forceSurprise && activeSec === "date");
    let remindDay = existing ? Boolean(existing.remind_day_before) : true;
    let remind2h = existing ? Boolean(existing.remind_2h_before) : true;
    let uploadedImageUrl = existing && existing.image_url ? existing.image_url : "";
    let budgetTier = existing && existing.budget_tier ? existing.budget_tier : "";
    const defaultBudgetCurr =
      (existing && existing.budget_currency) || (state.couple && state.couple.currency) || "BYN";

    openSheet(
      `
        <div class="sheet-header">
          <h3 class="sheet-title">${isEdit ? "Редактировать место" : isSurprise ? (isFriend ? "Встреча-сюрприз" : "Свидание-сюрприз") : "Новое место"}</h3>
          <button type="button" class="sheet-close-btn" data-close-sheet>${ICONS.close}</button>
        </div>

        <form id="place-form">
          <div class="segmented-control" style="margin-bottom: 14px;">
            <button type="button" class="seg-btn ${activeSec === "date" ? "active" : ""}" data-place-form-sec="date">
              ${ICONS.mapPin}
              <span>${isFriend ? "Встреча" : "Свидание"}</span>
            </button>
            <button type="button" class="seg-btn ${activeSec === "trip" ? "active" : ""}" data-place-form-sec="trip">
              ${ICONS.compass}
              <span>Путешествие</span>
            </button>
          </div>

          <div class="field">
            <label class="field-label">Формат</label>
            <div class="place-kind-seg" id="place-kind-seg"></div>
          </div>

          <div class="field">
            <label class="field-label" id="place-title-label">${activeSec === "trip" ? "Город или название поездки *" : "Название места или встречи *"}</label>
            <input
              name="title"
              id="place-title-input"
              class="field-input"
              type="text"
              required
              maxlength="180"
              placeholder="${activeSec === "trip" ? "Например, Санкт-Петербург или Поездка на море" : "Например, Кофейня у парка или Вечер кино"}"
              value="${esc(existing ? existing.title : "")}"
            />
          </div>

          <div class="field">
            <label class="field-label" id="place-loc-label">${activeSec === "trip" ? "Страна, регион или маршрут" : "Место или адрес"}</label>
            <input
              name="location"
              id="place-loc-input"
              class="field-input"
              type="text"
              maxlength="220"
              placeholder="${activeSec === "trip" ? "Например, Россия · Центр" : "Например, ул. Советская, 15"}"
              value="${esc(existing && existing.location ? existing.location : "")}"
            />
          </div>

          <div class="field ${activeSec === "date" ? "" : "hidden"}" id="place-date-fields-date">
            <div class="field-row-equal">
              <div>
                <label class="field-label">День встречи</label>
                <input
                  name="event_date_date"
                  id="place-ev-date-1"
                  class="field-input"
                  type="date"
                  value="${esc(existing && existing.event_date ? existing.event_date : "")}"
                />
              </div>
              <div>
                <label class="field-label">Время</label>
                <input
                  name="event_time"
                  id="place-ev-time"
                  class="field-input"
                  type="time"
                  value="${esc(existing && existing.event_time ? existing.event_time : "")}"
                />
              </div>
            </div>
          </div>

          <div class="field ${activeSec === "trip" ? "" : "hidden"}" id="place-date-fields-trip">
            <div class="field-row-equal">
              <div>
                <label class="field-label">Начало</label>
                <input
                  name="event_date_trip"
                  id="place-ev-date-2"
                  class="field-input"
                  type="date"
                  value="${esc(existing && existing.event_date ? existing.event_date : "")}"
                />
              </div>
              <div>
                <label class="field-label">Окончание</label>
                <input
                  name="end_date"
                  id="place-end-date"
                  class="field-input"
                  type="date"
                  value="${esc(existing && existing.end_date ? existing.end_date : "")}"
                />
              </div>
            </div>
          </div>

          <div class="field ${activeSec === "trip" ? "" : "hidden"}" id="place-budget-wrap">
            <label class="field-label">Примерный бюджет</label>
            <div class="budget-tier-grid" id="place-budget-tier-grid">
              ${BUDGET_TIERS.map(
                (t) => `
                  <button type="button" class="budget-tier-btn ${budgetTier === t.id ? `active ${t.cls}` : ""}" data-budget-tier="${t.id}">
                    ${esc(t.label)}
                  </button>`
              ).join("")}
            </div>
            <div class="field-row-2">
              <input
                name="budget_amount"
                id="place-budget-amount"
                class="field-input"
                type="number"
                step="0.01"
                min="0"
                placeholder="Точная сумма (необязательно)"
                value="${existing && existing.budget_amount !== null && existing.budget_amount !== undefined ? esc(existing.budget_amount) : ""}"
              />
              <select name="budget_currency" id="place-budget-currency" class="field-select">
                ${CURRENCIES.map(
                  (c) => `<option value="${c.code}" ${defaultBudgetCurr === c.code ? "selected" : ""}>${c.code}</option>`
                ).join("")}
              </select>
            </div>
          </div>

          <div id="place-surprise-wrap" class="${activeSec === "date" ? "" : "hidden"}">
            <div class="toggle-row" id="place-surprise-toggle" style="margin-bottom: 12px;">
              <div>
                <div class="toggle-row-text">${isFriend ? "Сделать встречей-сюрпризом" : "Сделать свиданием-сюрпризом"}</div>
                <div style="font-size: 11.5px; color: var(--text-secondary); margin-top: 2px;">
                  Место, фото и описание скрыты от партнёра до начала
                </div>
              </div>
              <span class="toggle-switch ${isSurprise ? "on" : ""}" id="place-surprise-switch"></span>
            </div>
          </div>

          ${renderTagPickerHtml("places", existing && Array.isArray(existing.tags) ? existing.tags : [])}

          <div class="field">
            <label class="field-label">Описание и заметки</label>
            <textarea
              name="description"
              class="field-textarea"
              maxlength="1500"
              placeholder="План встречи, дресс-код, что посмотреть или впечатления..."
            >${esc(existing && existing.description ? existing.description : "")}</textarea>
          </div>

          <div class="field">
            <label class="field-label">Ссылка (карта, сайт, бронь)</label>
            <input
              name="url"
              class="field-input"
              type="url"
              maxlength="512"
              placeholder="https://..."
              value="${esc(existing && existing.url ? existing.url : "")}"
            />
          </div>

          <div class="field">
            <label class="field-label">Фотография</label>
            <label class="photo-upload-box">
              <div class="photo-upload-preview is-wide" id="place-photo-preview">
                ${uploadedImageUrl ? `<img src="${esc(uploadedImageUrl)}" alt="Превью" />` : ICONS.camera}
              </div>
              <div style="flex: 1; min-width: 0;">
                <div style="font-weight: 700; font-size: 13.5px;" id="place-upload-label">
                  ${uploadedImageUrl ? "Заменить фото" : "Загрузить и кадрировать фото"}
                </div>
                <div style="font-size: 12px; color: var(--text-secondary);">Формат 16:10 · JPG или PNG до 15 МБ</div>
              </div>
              <input type="file" id="place-file-input" accept="image/*" class="hidden" />
            </label>
            <div class="wish-photo-actions">
              <button
                type="button"
                id="place-recrop-btn"
                class="btn btn-soft btn-sm ${uploadedImageUrl && uploadedImageUrl.startsWith("/uploads/") ? "" : "hidden"}"
              >
                ${ICONS.crop}
                <span>Изменить кадрирование</span>
              </button>
              <button
                type="button"
                id="place-remove-photo-btn"
                class="btn btn-danger-soft btn-sm ${uploadedImageUrl ? "" : "hidden"}"
              >
                ${ICONS.trash}
                <span>Убрать</span>
              </button>
            </div>
            <input
              name="image_url_input"
              id="place-image-url-input"
              class="field-input"
              type="url"
              maxlength="512"
              style="margin-top: 8px; font-size: 13.5px; padding: 10px 13px;"
              placeholder="Или вставьте прямую ссылку на фото..."
              value="${esc(uploadedImageUrl && uploadedImageUrl.startsWith("http") ? uploadedImageUrl : "")}"
            />
          </div>

          <div class="place-remind-box">
            <div class="place-remind-title">${ICONS.bell}<span>Уведомления в Telegram-боте</span></div>
            <div class="toggle-row" id="place-rem-day-toggle" style="margin-bottom: 8px; padding: 8px 10px;">
              <span class="toggle-row-text" style="font-size: 13px;">Напомнить обоим за 1 день</span>
              <span class="toggle-switch ${remindDay ? "on" : ""}" id="place-rem-day-sw"></span>
            </div>
            <div class="toggle-row" id="place-rem-2h-toggle" style="margin-bottom: 0; padding: 8px 10px;">
              <span class="toggle-row-text" style="font-size: 13px;">Напомнить обоим за 2 часа</span>
              <span class="toggle-switch ${remind2h ? "on" : ""}" id="place-rem-2h-sw"></span>
            </div>
            <p class="place-remind-hint">
              Напоминания срабатывают автоматически, если указана дата. Партнёр также сразу получит уведомление при добавлении.
            </p>
          </div>

          <button type="submit" class="btn btn-primary btn-block" id="place-submit-btn">
            ${esc(isEdit ? "Сохранить изменения" : "Сохранить место")}
          </button>
        </form>
      `,
      (panel) => {
        const kindSeg = panel.querySelector("#place-kind-seg");
        const dateBox = panel.querySelector("#place-date-fields-date");
        const tripBox = panel.querySelector("#place-date-fields-trip");
        const budgetWrap = panel.querySelector("#place-budget-wrap");
        const surpriseWrap = panel.querySelector("#place-surprise-wrap");
        const titleLabel = panel.querySelector("#place-title-label");
        const titleInput = panel.querySelector("#place-title-input");
        const locLabel = panel.querySelector("#place-loc-label");
        const locInput = panel.querySelector("#place-loc-input");
        const tagPicker = mountTagPicker(
          panel,
          "places",
          existing && Array.isArray(existing.tags) ? existing.tags : []
        );

        panel.querySelectorAll("[data-budget-tier]").forEach((btn) => {
          btn.addEventListener("click", () => {
            haptic("select");
            const val = btn.getAttribute("data-budget-tier") || "";
            budgetTier = budgetTier === val ? "" : val;
            panel.querySelectorAll("[data-budget-tier]").forEach((b) => {
              const id = b.getAttribute("data-budget-tier");
              b.className = `budget-tier-btn ${budgetTier === id ? `active tier-${id}` : ""}`;
            });
          });
        });

        function renderKindButtons() {
          const opts =
            activeSec === "trip"
              ? [
                  { id: "trip", label: "Путешествие", icon: ICONS.compass },
                  { id: "city", label: "Город", icon: ICONS.mapPin },
                ]
              : [
                  { id: "planned", label: "Запланировано", icon: ICONS.calendar },
                  { id: "spontaneous", label: "Спонтанное / идея", icon: ICONS.sparkles },
                ];
          if (!opts.some((o) => o.id === activeKind)) {
            activeKind = opts[0].id;
          }
          kindSeg.innerHTML = opts
            .map(
              (o) => `
              <button type="button" class="place-kind-btn ${activeKind === o.id ? "active" : ""}" data-pick-pkind="${o.id}">
                ${o.icon}
                <span>${o.label}</span>
              </button>`
            )
            .join("");
          kindSeg.querySelectorAll("[data-pick-pkind]").forEach((b) => {
            b.addEventListener("click", () => {
              haptic("select");
              activeKind = b.getAttribute("data-pick-pkind");
              renderKindButtons();
            });
          });
        }

        function syncSectionUI() {
          const isTrip = activeSec === "trip";
          panel.querySelectorAll("[data-place-form-sec]").forEach((b) => {
            b.classList.toggle("active", b.getAttribute("data-place-form-sec") === activeSec);
          });
          dateBox.classList.toggle("hidden", isTrip);
          tripBox.classList.toggle("hidden", !isTrip);
          if (budgetWrap) budgetWrap.classList.toggle("hidden", !isTrip);
          surpriseWrap.classList.toggle("hidden", isTrip);
          titleLabel.textContent = isTrip ? "Город или название поездки *" : "Название места или встречи *";
          titleInput.placeholder = isTrip
            ? "Например, Санкт-Петербург или Поездка на море"
            : "Например, Кофейня у парка или Вечер кино";
          locLabel.textContent = isTrip ? "Страна, регион или маршрут" : "Место или адрес";
          locInput.placeholder = isTrip ? "Например, Россия · Центр" : "Например, ул. Советская, 15";
          if (isTrip) {
            isSurprise = false;
            panel.querySelector("#place-surprise-switch").classList.remove("on");
          }
          renderKindButtons();
        }

        syncSectionUI();

        panel.querySelectorAll("[data-place-form-sec]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const nextSec = btn.getAttribute("data-place-form-sec");
            if (!nextSec || nextSec === activeSec) return;
            haptic("select");
            // Keep typed date value when toggling between date & trip sections
            const d1 = panel.querySelector("#place-ev-date-1");
            const d2 = panel.querySelector("#place-ev-date-2");
            if (nextSec === "trip" && d1.value && !d2.value) d2.value = d1.value;
            if (nextSec === "date" && d2.value && !d1.value) d1.value = d2.value;
            activeSec = nextSec;
            syncSectionUI();
          });
        });

        const surpriseSw = panel.querySelector("#place-surprise-switch");
        panel.querySelector("#place-surprise-toggle").addEventListener("click", () => {
          haptic("select");
          isSurprise = !isSurprise;
          surpriseSw.classList.toggle("on", isSurprise);
        });

        const remDaySw = panel.querySelector("#place-rem-day-sw");
        panel.querySelector("#place-rem-day-toggle").addEventListener("click", () => {
          haptic("select");
          remindDay = !remindDay;
          remDaySw.classList.toggle("on", remindDay);
        });

        const rem2hSw = panel.querySelector("#place-rem-2h-sw");
        panel.querySelector("#place-rem-2h-toggle").addEventListener("click", () => {
          haptic("select");
          remind2h = !remind2h;
          rem2hSw.classList.toggle("on", remind2h);
        });

        const fileInput = panel.querySelector("#place-file-input");
        const preview = panel.querySelector("#place-photo-preview");
        const uploadLabel = panel.querySelector("#place-upload-label");
        const urlInput = panel.querySelector("#place-image-url-input");
        const recropBtn = panel.querySelector("#place-recrop-btn");
        const removePhotoBtn = panel.querySelector("#place-remove-photo-btn");

        function syncPhotoControls() {
          recropBtn.classList.toggle("hidden", !(uploadedImageUrl && uploadedImageUrl.startsWith("/uploads/")));
          removePhotoBtn.classList.toggle("hidden", !uploadedImageUrl);
        }

        urlInput.addEventListener("input", () => {
          const val = urlInput.value.trim();
          if (val.startsWith("http://") || val.startsWith("https://")) {
            uploadedImageUrl = val;
            preview.innerHTML = `<img src="${esc(val)}" alt="Превью" onerror="this.remove();" />`;
          } else if (!val && uploadedImageUrl.startsWith("http")) {
            uploadedImageUrl = "";
            preview.innerHTML = ICONS.camera;
          }
          syncPhotoControls();
        });

        fileInput.addEventListener("change", () => {
          const file = fileInput.files && fileInput.files[0];
          fileInput.value = "";
          if (!file) return;
          if (file.size > 15 * 1024 * 1024) {
            showToast("Фото слишком большое (максимум 15 МБ)");
            return;
          }
          const reader = new FileReader();
          reader.onload = () => {
            openImageCropper(String(reader.result), "places", async (croppedDataUrl) => {
              uploadLabel.textContent = "Загружаем фото...";
              try {
                const res = await API.uploadPlaceImage(croppedDataUrl);
                uploadedImageUrl = res.image_url;
                urlInput.value = "";
                preview.innerHTML = `<img src="${esc(uploadedImageUrl)}" alt="Превью" />`;
                uploadLabel.textContent = "Фото загружено";
                syncPhotoControls();
              } catch (err) {
                uploadLabel.textContent = "Не удалось загрузить";
                throw err;
              }
            });
          };
          reader.readAsDataURL(file);
        });

        recropBtn.addEventListener("click", () => {
          if (!uploadedImageUrl || !uploadedImageUrl.startsWith("/uploads/")) return;
          openImageCropper(uploadedImageUrl, "places", async (croppedDataUrl) => {
            const res = await API.uploadPlaceImage(croppedDataUrl);
            uploadedImageUrl = res.image_url;
            preview.innerHTML = `<img src="${esc(uploadedImageUrl)}" alt="Превью" />`;
            uploadLabel.textContent = "Фото обновлено";
          });
        });

        removePhotoBtn.addEventListener("click", () => {
          uploadedImageUrl = "";
          urlInput.value = "";
          preview.innerHTML = ICONS.camera;
          uploadLabel.textContent = "Загрузить и кадрировать фото";
          syncPhotoControls();
        });

        panel.querySelector("#place-form").addEventListener("submit", async (ev) => {
          ev.preventDefault();
          const submitBtn = panel.querySelector("#place-submit-btn");
          submitBtn.disabled = true;
          const fd = new FormData(ev.target);
          const title = String(fd.get("title") || "").trim();
          const location = String(fd.get("location") || "").trim();
          const description = String(fd.get("description") || "").trim();
          const url = String(fd.get("url") || "").trim();
          const rawEvDate =
            activeSec === "trip"
              ? String(fd.get("event_date_trip") || "").trim()
              : String(fd.get("event_date_date") || "").trim();
          const rawEvTime = activeSec === "date" ? String(fd.get("event_time") || "").trim() : "";
          const rawEndDate = activeSec === "trip" ? String(fd.get("end_date") || "").trim() : "";
          const rawBudgetAmt = activeSec === "trip" ? String(fd.get("budget_amount") || "").trim() : "";
          const budgetAmountVal = rawBudgetAmt !== "" ? Number(rawBudgetAmt) : null;
          const budgetCurrencyVal = activeSec === "trip" ? String(fd.get("budget_currency") || defaultBudgetCurr) : null;
          const budgetTierVal = activeSec === "trip" && budgetTier ? budgetTier : null;
          const pickedTags = tagPicker.getTags();

          try {
            if (isEdit) {
              await API.updatePlace(existing.id, {
                section: activeSec,
                place_kind: activeKind,
                title,
                location,
                event_date: rawEvDate || null,
                clear_event_date: !rawEvDate,
                event_time: rawEvTime || null,
                clear_event_time: !rawEvTime,
                end_date: rawEndDate || null,
                clear_end_date: !rawEndDate,
                budget_tier: budgetTierVal,
                clear_budget_tier: !budgetTierVal,
                budget_amount: budgetAmountVal,
                clear_budget_amount: budgetAmountVal === null,
                budget_currency: budgetCurrencyVal,
                tags: pickedTags,
                description,
                url,
                image_url: uploadedImageUrl,
                is_surprise: isSurprise,
                remind_day_before: remindDay,
                remind_2h_before: remind2h,
              });
              showToast("Место обновлено");
            } else {
              await API.createPlace({
                section: activeSec,
                place_kind: activeKind,
                title,
                location: location || null,
                event_date: rawEvDate || null,
                event_time: rawEvTime || null,
                end_date: rawEndDate || null,
                budget_tier: budgetTierVal,
                budget_amount: budgetAmountVal,
                budget_currency: budgetCurrencyVal,
                tags: pickedTags,
                description: description || null,
                url: url || null,
                image_url: uploadedImageUrl || null,
                is_surprise: isSurprise,
                remind_day_before: remindDay,
                remind_2h_before: remind2h,
              });
              showToast(isSurprise ? "Сюрприз создан! Партнёр получил секретное уведомление" : "Место добавлено!", true);
            }
            state.placesSection = activeSec;
            state.placesStatusFilter = "planned";
            haptic("notify", "success");
            closeSheet();
            await loadPlacesData();
            refreshBootstrapQuietly();
          } catch (err) {
            haptic("notify", "error");
            showToast(err.message);
            submitBtn.disabled = false;
          }
        });
      }
    );
  }

  function openRandomPlaceSheet() {
    let lastPickedId = null;

    openSheet(
      `
        <div class="sheet-header">
          <h3 class="sheet-title">Случайное место</h3>
          <button type="button" class="sheet-close-btn" data-close-sheet>${ICONS.close}</button>
        </div>
        <div id="random-place-root" class="place-random-stage">
          <p class="empty-state-desc" style="padding: 24px 0;">Выбираем идею для вас...</p>
        </div>
      `,
      (panel) => {
        const root = panel.querySelector("#random-place-root");

        async function rollRandom() {
          root.innerHTML = `<p class="empty-state-desc" style="padding: 24px 0;">Крутим колесо идей...</p>`;
          try {
            const res = await API.randomPlace({
              section: state.placesSection,
              exclude_id: lastPickedId,
            });
            if (!res.item) {
              const isTrip = state.placesSection === "trip";
              root.innerHTML = `
                <div style="width: 112px; height: 112px; margin: 4px auto 12px;">
                  <img src="/static/assets/places/${isTrip ? "trip" : "date"}_placeholder.webp" alt="Места" style="width: 100%; height: 100%; object-fit: contain;" />
                </div>
                <h4 class="empty-state-title">Пока нет запланированных мест</h4>
                <p class="empty-state-desc" style="margin-bottom: 16px;">
                  Добавьте пару любимых мест, кафе или городов, чтобы выбирать их случайно.
                </p>
                <button type="button" class="btn btn-primary btn-block" id="btn-rand-add">
                  ${ICONS.plus}
                  <span>Добавить место</span>
                </button>`;
              root.querySelector("#btn-rand-add").addEventListener("click", () => {
                openPlaceFormSheet(null, state.placesSection, false);
              });
              return;
            }

            const item = res.item;
            lastPickedId = item.id;
            root.innerHTML = `
              ${renderPlaceCardHtml(item)}
              <div style="display: grid; grid-template-columns: ${res.total_candidates > 1 ? "1fr 1fr" : "1fr"}; gap: 8px;">
                <button type="button" class="btn btn-primary" id="btn-rand-open">
                  <span>Открыть</span>
                </button>
                ${
                  res.total_candidates > 1
                    ? `<button type="button" class="btn btn-soft" id="btn-rand-again">
                         ${ICONS.dice}
                         <span>Ещё раз</span>
                       </button>`
                    : ""
                }
              </div>`;

            root.querySelector("#btn-rand-open").addEventListener("click", () => {
              haptic("select");
              openPlaceDetailSheet(item);
            });
            const againBtn = root.querySelector("#btn-rand-again");
            if (againBtn) {
              againBtn.addEventListener("click", () => {
                haptic("impact", "medium");
                rollRandom();
              });
            }
          } catch (err) {
            root.innerHTML = `<p class="empty-state-desc">${esc(err.message)}</p>`;
          }
        }

        rollRandom();
      }
    );
  }

  // =========================================================================
  // 3b. Weekly Check-In Tab (10 Questions 1-10 Circles + Dual-Line Charts)
  // =========================================================================
  function renderCheckinsView() {
    const data = state.checkinsData;
    const sub = state.checkinSubTab || "survey";

    let bodyHtml = `<div class="card empty-state"><p class="empty-state-desc">Загружаем еженедельный опрос...</p></div>`;
    if (data) {
      if (sub === "survey") {
        bodyHtml = renderCheckinSurveyHtml(data);
      } else {
        bodyHtml = renderCheckinChartsHtml(data);
      }
    }

    els.main.innerHTML = `
      <section class="${pageSectionClass("checkins")}">
        <button type="button" class="subpage-back-btn" id="btn-checkin-back">
          ${ICONS.chevronLeft}
          <span>На главную</span>
        </button>

        <div class="section-heading">
          <div>
            <h1 class="page-title">Чек-ин недели</h1>
            <p class="page-subtitle">Еженедельные 10 вопросов и графики гармонии</p>
          </div>
        </div>

        <div class="segmented-control">
          <button type="button" class="seg-btn ${sub === "survey" ? "active" : ""}" data-checkin-sub="survey">
            ${ICONS.checklist}
            <span>Опрос недели</span>
          </button>
          <button type="button" class="seg-btn ${sub === "charts" ? "active" : ""}" data-checkin-sub="charts">
            ${ICONS.chartLine}
            <span>Графики</span>
          </button>
        </div>

        ${bodyHtml}
      </section>
    `;

    const backBtn = document.getElementById("btn-checkin-back");
    if (backBtn) backBtn.addEventListener("click", () => switchTab("us"));

    els.main.querySelectorAll("[data-checkin-sub]").forEach((btn) => {
      btn.addEventListener("click", () => {
        haptic("select");
        state.checkinSubTab = btn.getAttribute("data-checkin-sub");
        state.chartInspectIdx = 0;
        renderCheckinsView();
      });
    });

    if (data) {
      if (sub === "survey") bindCheckinSurveyEvents(data);
      else bindCheckinChartsEvents(data);
    }
  }

  function renderCheckinSurveyHtml(data) {
    const cw = data.current_week;
    const questions = data.questions || [];
    const partnerName = data.partner_name || "Партнёр";

    const statusBarHtml = `
      <div class="checkin-status-bar">
        <div class="partner-feed-chip ${cw.my_completed ? "done" : ""}">
          <span class="partner-feed-who">
            ${renderAvatar(state.couple.me, "mini-dot-avatar")}
            <span>Ты</span>
          </span>
          <span>${cw.my_completed ? "пройден" : "ждёт"}</span>
        </div>
        <div class="partner-feed-chip ${cw.partner_completed ? "done" : ""}">
          <span class="partner-feed-who">
            ${renderAvatar(state.couple.partner, "mini-dot-avatar partner-tint")}
            <span>${esc(partnerName)}</span>
          </span>
          <span>${data.has_partner ? (cw.partner_completed ? "пройден" : "ждёт") : "нет пары"}</span>
        </div>
      </div>`;

    // Mode A: Both completed & not editing -> Full mutual unlocked comparison!
    if (cw.both_completed && !state.checkinEditing) {
      const notesHtml =
        cw.my_note || cw.partner_note
          ? `
            <div class="card" style="padding: 15px;">
              <h3 class="mood-card-title" style="margin-bottom: 10px;">Тёплые заметки недели</h3>
              ${
                cw.my_note
                  ? `<div class="note-quote-box"><div class="note-quote-author">${esc(data.me_name)}</div>${esc(cw.my_note)}</div>`
                  : ""
              }
              ${
                cw.partner_note
                  ? `<div class="note-quote-box partner" style="margin-bottom: 0;"><div class="note-quote-author">${esc(partnerName)}</div>${esc(cw.partner_note)}</div>`
                  : ""
              }
            </div>`
          : "";

      const rowsHtml = questions
        .map((q, idx) => {
          const myVal = cw.my_answers ? cw.my_answers[q.key] : 0;
          const pVal = cw.partner_answers ? cw.partner_answers[q.key] : 0;
          const diff = Math.abs(myVal - pVal);
          const diffClass = diff === 0 ? "match" : diff >= 2 ? "gap" : "";
          const diffText = diff === 0 ? "Совпали" : `Разница ${diff}`;
          return `
            <div class="card compare-row-card">
              <div class="compare-row-top">
                <div class="checkin-q-head" style="margin-bottom: 0; flex: 1;">
                  <span class="checkin-q-num">${idx + 1}</span>
                  <p class="checkin-q-text">${esc(q.text)}</p>
                </div>
                <span class="compare-diff-pill ${diffClass}">${esc(diffText)}</span>
              </div>
              <div class="compare-scores-pair">
                <div class="compare-score-chip me">
                  <span>${esc(data.me_name)}</span>
                  <span class="compare-circle-badge me">${myVal}</span>
                </div>
                <div class="compare-score-chip partner">
                  <span>${esc(partnerName)}</span>
                  <span class="compare-circle-badge partner">${pVal}</span>
                </div>
              </div>
            </div>`;
        })
        .join("");

      return `
        ${statusBarHtml}
        <div class="compare-summary-grid">
          <div class="compare-stat-box">
            <div class="compare-stat-val me">${cw.my_avg.toFixed(1)}</div>
            <div class="compare-stat-lbl">${esc(data.me_name)}</div>
          </div>
          <div class="compare-stat-box">
            <div class="compare-stat-val partner">${cw.partner_avg.toFixed(1)}</div>
            <div class="compare-stat-lbl">${esc(partnerName)}</div>
          </div>
          <div class="compare-stat-box">
            <div class="compare-stat-val">${cw.avg_diff !== null ? cw.avg_diff.toFixed(1) : "0.0"}</div>
            <div class="compare-stat-lbl">Ср. разница</div>
          </div>
        </div>

        <button type="button" class="btn btn-primary btn-block" style="margin-bottom: 14px;" id="btn-go-checkin-charts">
          ${ICONS.chartLine}
          <span>Смотреть на графике (${esc(cw.week_label)})</span>
        </button>

        ${notesHtml}
        ${rowsHtml}
      `;
    }

    // Mode B: I completed, waiting for partner -> Strictly locked partner results
    if (cw.my_completed && !state.checkinEditing) {
      const myRowsHtml = questions
        .map((q, idx) => {
          const val = cw.my_answers ? cw.my_answers[q.key] : 0;
          return `
            <div class="check-row" style="padding: 10px 0;">
              <span class="checkin-q-num">${idx + 1}</span>
              <div class="check-row-body">
                <div class="check-row-title" style="font-size: 13.5px;">${esc(q.short)}</div>
              </div>
              <span class="compare-circle-badge me">${val}</span>
            </div>`;
        })
        .join("");

      return `
        ${statusBarHtml}
        <div class="card empty-state" style="padding: 24px 18px;">
          <div class="empty-state-icon">${ICONS.lock}</div>
          <h3 class="empty-state-title">Ваши ответы сохранены</h3>
          <p class="empty-state-desc">
            Ответы ${esc(partnerName)} и графики за неделю ${esc(cw.week_label)} откроются сразу после того,
            как оба партнёра пройдут опрос.
          </p>
          <div style="margin-top: 14px; display: flex; justify-content: center; gap: 8px; flex-wrap: wrap;">
            <span class="chart-score-pill me">Твоя средняя оценка: ${cw.my_avg.toFixed(1)} / 5</span>
          </div>
          ${
            data.is_open
              ? `<button type="button" class="btn btn-soft btn-sm" style="margin-top: 14px;" id="btn-edit-my-checkin">
                   ${ICONS.edit}
                   <span>Изменить мои ответы</span>
                 </button>`
              : ""
          }
        </div>

        <div class="card list-card" style="padding: 8px 16px;">
          <div class="category-label" style="margin: 8px 0 4px;">Твои ответы (${esc(cw.week_label)})</div>
          ${myRowsHtml}
        </div>
      `;
    }

    // Mode B2: Weekday (Mon–Fri) — Check-in is locked until Saturday & Sunday!
    if (!data.is_open) {
      return `
        <div class="card empty-state" style="padding: 28px 20px;">
          <div class="empty-state-icon">${ICONS.calendar}</div>
          <h3 class="empty-state-title">Опрос откроется в выходные</h3>
          <p class="empty-state-desc">
            Еженедельный чек-ин за неделю <strong>${esc(cw.week_label)}</strong> открывается по субботам и воскресеньям, чтобы подвести итоги недели вдвоём.
          </p>
          <p class="empty-state-desc" style="margin-top: 8px; font-weight: 700; color: var(--accent-strong);">
            Откроется ${esc(data.next_open_label || "в субботу")} · бот напомнит в субботу в 08:00
          </p>
          <button type="button" class="btn btn-primary btn-block" style="margin-top: 16px;" id="btn-go-checkin-charts">
            ${ICONS.chartLine}
            <span>Смотреть графики и прошлые недели</span>
          </button>
        </div>
      `;
    }

    // Mode C: Survey Form (10 questions with 1-5 circles!)
    const scaleMax = Number(data.scale_max) || 5;
    const draft = state.checkinDraft || {};
    const answeredCount = questions.filter((q) => Number(draft[q.key]) >= 1 && Number(draft[q.key]) <= scaleMax).length;
    const progressPct = Math.round((answeredCount / Math.max(1, questions.length)) * 100);

    const questionsHtml = questions
      .map((q, idx) => {
        const picked = Number(draft[q.key] || 0);
        const circlesHtml = Array.from({ length: scaleMax }, (_, i) => {
          const num = i + 1;
          return `
            <button
              type="button"
              class="scale-circle-btn ${picked === num ? "selected" : ""}"
              data-q-key="${esc(q.key)}"
              data-q-val="${num}"
              aria-label="Оценка ${num} из ${scaleMax}"
            >${num}</button>`;
        }).join("");

        return `
          <div class="card checkin-question-card" id="checkin-card-${esc(q.key)}">
            <div class="checkin-q-head">
              <span class="checkin-q-num">${idx + 1}</span>
              <p class="checkin-q-text">${esc(q.text)}</p>
            </div>
            <div class="scale-circles-grid">${circlesHtml}</div>
            <div class="scale-anchors">
              <span>${esc(q.low || "1 — совсем нет")}</span>
              <span>${esc(q.high || `${scaleMax} — полностью`)}</span>
            </div>
          </div>`;
      })
      .join("");

    return `
      ${statusBarHtml}
      <div class="card checkin-progress-card">
        <div class="xp-label-row" style="margin-bottom: 7px;">
          <span>Неделя ${esc(cw.week_label)}</span>
          <span class="xp-numbers" id="checkin-progress-text">Отвечено: ${answeredCount} из ${questions.length}</span>
        </div>
        <div class="xp-track">
          <div class="xp-fill" id="checkin-progress-bar" style="width: ${progressPct}%;"></div>
        </div>
        <p class="pet-hint-note" style="margin-top: 9px;">
          Ответы партнёра откроются только после того, как оба пройдёте опрос.
        </p>
      </div>

      ${questionsHtml}

      <div class="card" style="padding: 15px;">
        <label class="field-label" for="checkin-note-input">Заметка недели для партнёра (необязательно)</label>
        <textarea
          id="checkin-note-input"
          class="field-textarea"
          maxlength="400"
          placeholder="Что особенно порадовало или за что хочется сказать спасибо..."
        >${esc(state.checkinDraftNote || "")}</textarea>
      </div>

      <button type="button" class="btn btn-primary btn-block" id="btn-submit-checkin">
        ${ICONS.check}
        <span>Отправить ответы (${answeredCount}/${questions.length})</span>
      </button>
      ${
        state.checkinEditing
          ? `<button type="button" class="btn btn-outline btn-block" style="margin-top: 8px;" id="btn-cancel-edit-checkin">Отмена</button>`
          : ""
      }
    `;
  }

  function bindCheckinSurveyEvents(data) {
    const cw = data.current_week;
    const questions = data.questions || [];

    const goCharts = document.getElementById("btn-go-checkin-charts");
    if (goCharts) {
      goCharts.addEventListener("click", () => {
        haptic("select");
        state.chartMode = "week";
        state.chartWeekStart = cw.week_start;
        state.chartInspectIdx = 0;
        state.checkinSubTab = "charts";
        renderCheckinsView();
      });
    }

    const editBtn = document.getElementById("btn-edit-my-checkin");
    if (editBtn) {
      editBtn.addEventListener("click", () => {
        haptic("select");
        state.checkinDraft = { ...(cw.my_answers || {}) };
        state.checkinDraftNote = cw.my_note || "";
        state.checkinEditing = true;
        renderCheckinsView();
      });
    }

    const cancelEditBtn = document.getElementById("btn-cancel-edit-checkin");
    if (cancelEditBtn) {
      cancelEditBtn.addEventListener("click", () => {
        state.checkinEditing = false;
        renderCheckinsView();
      });
    }

    const noteInput = document.getElementById("checkin-note-input");
    if (noteInput) {
      noteInput.addEventListener("input", () => {
        state.checkinDraftNote = noteInput.value;
      });
    }

    els.main.querySelectorAll("[data-q-key]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-q-key");
        const val = Number(btn.getAttribute("data-q-val"));
        haptic("select");
        state.checkinDraft[key] = val;

        // Lightweight DOM update (no jarring full page jump while tapping circles!)
        const card = document.getElementById(`checkin-card-${key}`);
        if (card) {
          card.querySelectorAll("[data-q-key]").forEach((b) => {
            b.classList.toggle("selected", Number(b.getAttribute("data-q-val")) === val);
          });
        }
        const answered = questions.filter((q) => Number(state.checkinDraft[q.key]) >= 1).length;
        const pct = Math.round((answered / Math.max(1, questions.length)) * 100);
        const progText = document.getElementById("checkin-progress-text");
        const progBar = document.getElementById("checkin-progress-bar");
        const submitBtn = document.getElementById("btn-submit-checkin");
        if (progText) progText.textContent = `Отвечено: ${answered} из ${questions.length}`;
        if (progBar) progBar.style.width = `${pct}%`;
        if (submitBtn) {
          const span = submitBtn.querySelector("span");
          if (span) span.textContent = `Отправить ответы (${answered}/${questions.length})`;
        }
      });
    });

    const submitBtn = document.getElementById("btn-submit-checkin");
    if (submitBtn) {
      submitBtn.addEventListener("click", async () => {
        const missing = questions.find((q) => !state.checkinDraft[q.key]);
        if (missing) {
          haptic("notify", "error");
          showToast("Ответьте на все 10 вопросов перед отправкой");
          const card = document.getElementById(`checkin-card-${missing.key}`);
          if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
          return;
        }
        submitBtn.disabled = true;
        try {
          const res = await API.submitCheckin({
            answers: state.checkinDraft,
            note: (state.checkinDraftNote || "").trim() || null,
          });
          state.checkinsData = res;
          state.checkinEditing = false;
          state.checkinDraft = {};
          state.checkinDraftNote = "";
          if (res.current_week) {
            state.checkinBrief = {
              week_label: res.current_week.week_label,
              my_completed: res.current_week.my_completed,
              partner_completed: res.current_week.partner_completed,
              both_completed: res.current_week.both_completed,
            };
          }
          if (res.quests_summary) {
            applyQuestsSummaryUpdate(res.quests_summary, false);
          }
          haptic("notify", "success");
          if (res.current_week && res.current_week.both_completed) {
            state.chartWeekStart = res.current_week.week_start;
            showToast("Оба партнёра прошли опрос! Графики открыты, а задание выполнено", true);
          } else {
            showToast("Ответы сохранены! Откроются, когда партнёр тоже пройдёт опрос", true);
          }
          renderCheckinsView();
        } catch (err) {
          showToast(err.message);
          submitBtn.disabled = false;
        }
      });
    }
  }

  function buildDualLineChartSVG(points, selectedIdx) {
    // Responsive dual-line SVG chart (scale strictly 1..5, theme-adaptive via CSS variables)
    const W = 340;
    const H = 206;
    const padL = 28;
    const padR = 14;
    const padT = 16;
    const padB = 28;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const n = points.length;

    const xOf = (idx) => {
      if (n <= 1) return padL + plotW / 2;
      return padL + (idx / (n - 1)) * plotW;
    };
    const yOf = (val) => {
      const clamped = Math.max(1, Math.min(5, Number(val)));
      return padT + ((5 - clamped) / 4) * plotH;
    };

    const yTicks = [5, 4, 3, 2, 1];
    const gridHtml = yTicks
      .map((tick) => {
        const y = yOf(tick).toFixed(1);
        return `
          <line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}"
                stroke="var(--border-strong)" stroke-width="1" stroke-dasharray="${tick === 1 ? "none" : "3 4"}" opacity="0.55" />
          <text x="${padL - 7}" y="${(Number(y) + 3.5).toFixed(1)}" text-anchor="end"
                font-size="9.5" font-weight="800" fill="var(--text-muted)">${tick}</text>`;
      })
      .join("");

    const meCoords = points.map((pt, i) => ({ x: xOf(i), y: yOf(pt.me) }));
    const pCoords = points.map((pt, i) => ({ x: xOf(i), y: yOf(pt.partner) }));

    // Soft shaded difference ribbon between partner lines when >= 2 points
    let ribbonHtml = "";
    if (n >= 2) {
      const forward = meCoords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
      const backward = [...pCoords]
        .reverse()
        .map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`)
        .join(" ");
      ribbonHtml = `<polygon points="${forward} ${backward}" fill="var(--accent-soft)" opacity="0.58" />`;
    }

    const mePath =
      n >= 2
        ? `<polyline fill="none" stroke="var(--chart-me)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"
            points="${meCoords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ")}" />`
        : "";

    const pPath =
      n >= 2
        ? `<polyline fill="none" stroke="var(--chart-partner)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"
            points="${pCoords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ")}" />`
        : "";

    const selIdx = Math.max(0, Math.min(n - 1, selectedIdx));
    const selX = xOf(selIdx).toFixed(1);
    const guideHtml = `<line x1="${selX}" y1="${padT}" x2="${selX}" y2="${H - padB}" stroke="var(--accent)" stroke-width="1.5" stroke-dasharray="3 3" opacity="0.6" />`;

    const dotsAndLabelsHtml = points
      .map((pt, i) => {
        const cx = xOf(i).toFixed(1);
        const myY = meCoords[i].y.toFixed(1);
        const pY = pCoords[i].y.toFixed(1);
        const isSel = i === selIdx;
        const r = isSel ? 5.8 : 4.2;
        const colW = n <= 1 ? plotW : plotW / n;
        const hitX = (xOf(i) - colW / 2).toFixed(1);

        // Keep X labels readable when many weeks exist
        const showLabel = n <= 10 || i === 0 || i === n - 1 || i % Math.ceil(n / 6) === 0;

        return `
          <g class="chart-hit-col" data-chart-point="${i}">
            <rect x="${hitX}" y="${padT - 6}" width="${colW.toFixed(1)}" height="${plotH + 28}" fill="transparent" />
            <circle cx="${cx}" cy="${pY}" r="${r}" fill="var(--chart-partner)" stroke="#ffffff" stroke-width="2" />
            <circle cx="${cx}" cy="${myY}" r="${r}" fill="var(--chart-me)" stroke="#ffffff" stroke-width="2" />
            ${
              showLabel
                ? `<text x="${cx}" y="${H - 7}" text-anchor="middle" font-size="9.5"
                    font-weight="${isSel ? "900" : "700"}"
                    fill="${isSel ? "var(--accent-strong)" : "var(--text-muted)"}">${esc(pt.xLabel)}</text>`
                : ""
            }
          </g>`;
      })
      .join("");

    return `
      <svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="График ответов партнёров">
        ${gridHtml}
        ${ribbonHtml}
        ${guideHtml}
        ${pPath}
        ${mePath}
        ${dotsAndLabelsHtml}
      </svg>`;
  }

  function renderCheckinChartsHtml(data) {
    const questions = data.questions || [];
    const history = data.history || [];
    const unlockedWeeks = history.filter((w) => w.both_completed);
    const allTime = data.all_time_series || [];
    const partnerName = data.partner_name || "Партнёр";
    const mode = state.chartMode === "all" ? "all" : "week";

    let chartCardHtml = "";
    if (unlockedWeeks.length === 0) {
      chartCardHtml = `
        <div class="card empty-state">
          <div class="empty-state-icon">${ICONS.chartLine}</div>
          <h3 class="empty-state-title">Графики откроются после первого общего опроса</h3>
          <p class="empty-state-desc">
            Когда оба партнёра ответят на 10 вопросов этой недели, здесь появятся две линии сравнения по шкале от 1 до 5.
          </p>
          <button type="button" class="btn btn-primary btn-sm" style="margin-top: 14px;" id="btn-empty-go-survey">
            Перейти к опросу
          </button>
        </div>`;
    } else {
      const selectedWeek =
        unlockedWeeks.find((w) => w.week_start === state.chartWeekStart) || unlockedWeeks[0];

      let points = [];
      let badgeLabel = "";
      let inspectorHtml = "";

      if (mode === "week") {
        badgeLabel = `Неделя ${selectedWeek.week_label}`;
        points = questions.map((q, idx) => ({
          xLabel: String(idx + 1),
          title: `Вопрос ${idx + 1} · ${q.short}`,
          subtitle: q.text,
          me: selectedWeek.my_answers[q.key],
          partner: selectedWeek.partner_answers[q.key],
        }));
        const idx = Math.max(0, Math.min(points.length - 1, state.chartInspectIdx));
        const cur = points[idx];
        const diff = Math.abs(cur.me - cur.partner);
        inspectorHtml = `
          <div class="chart-inspector">
            <div class="chart-inspector-title">${esc(cur.title)}</div>
            <p class="chart-inspector-sub">${esc(cur.subtitle)}</p>
            <div class="chart-inspector-scores">
              <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                <span class="chart-score-pill me">${esc(data.me_name)}: ${cur.me}/5</span>
                <span class="chart-score-pill partner">${esc(partnerName)}: ${cur.partner}/5</span>
              </div>
              <span class="compare-diff-pill ${diff === 0 ? "match" : diff >= 2 ? "gap" : ""}">
                ${diff === 0 ? "Совпали" : `Разница: ${diff}`}
              </span>
            </div>
          </div>`;
      } else {
        badgeLabel = `Всего недель: ${allTime.length}`;
        points = allTime.map((w) => ({
          xLabel: w.week_short,
          week_start: w.week_start,
          title: `Неделя ${w.week_label}`,
          subtitle: "Средняя оценка по всем 10 вопросам",
          me: Number(w.my_avg),
          partner: Number(w.partner_avg),
          avg_diff: w.avg_diff,
        }));
        const idx = Math.max(0, Math.min(points.length - 1, state.chartInspectIdx));
        const cur = points[idx];
        inspectorHtml = `
          <div class="chart-inspector">
            <div class="chart-inspector-title">${esc(cur.title)}</div>
            <p class="chart-inspector-sub">${esc(cur.subtitle)}</p>
            <div class="chart-inspector-scores">
              <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                <span class="chart-score-pill me">${esc(data.me_name)}: ${cur.me.toFixed(1)}</span>
                <span class="chart-score-pill partner">${esc(partnerName)}: ${cur.partner.toFixed(1)}</span>
              </div>
              <button type="button" class="btn btn-soft btn-sm" style="height: 28px; padding: 0 10px; font-size: 11.5px;" data-inspect-week="${esc(cur.week_start)}">
                По вопросам
              </button>
            </div>
          </div>`;
      }

      const svgHtml = buildDualLineChartSVG(points, state.chartInspectIdx);

      chartCardHtml = `
        <div class="card chart-card">
          <div class="chart-mode-bar">
            <button type="button" class="chart-mode-btn ${mode === "week" ? "active" : ""}" data-chart-mode="week">
              По вопросам недели
            </button>
            <button type="button" class="chart-mode-btn ${mode === "all" ? "active" : ""}" data-chart-mode="all">
              За всё время
            </button>
          </div>

          <div class="chart-legend-row">
            <div class="chart-legend-items">
              <span class="chart-legend-item"><span class="chart-line-swatch me"></span><span>${esc(data.me_name)}</span></span>
              <span class="chart-legend-item"><span class="chart-line-swatch partner"></span><span>${esc(partnerName)}</span></span>
            </div>
            <span class="chart-week-badge">${esc(badgeLabel)}</span>
          </div>

          <div class="chart-svg-wrap">${svgHtml}</div>

          ${
            mode === "all" && allTime.length === 1
              ? `<p class="pet-hint-note" style="margin-top: 8px;">Пройдите опрос на следующей неделе, чтобы увидеть динамику линий во времени.</p>`
              : `<p class="pet-hint-note" style="margin-top: 8px;">Нажмите на любую точку на графике, чтобы увидеть детали.</p>`
          }

          ${inspectorHtml}
        </div>`;
    }

    const historyListHtml = `
      <div class="category-label" style="margin: 14px 4px 8px;">Все еженедельные опросы (${history.length})</div>
      ${history
        .map((w) => {
          const isSel = w.both_completed && state.chartWeekStart === w.week_start && state.chartMode === "week";
          return `
            <button
              type="button"
              class="history-week-card ${isSel ? "selected" : ""}"
              data-pick-history-week="${esc(w.week_start)}"
              data-unlocked="${w.both_completed ? "1" : "0"}"
            >
              <div>
                <div class="history-week-title">${esc(w.week_label)}${w.is_current_week ? " · текущая" : ""}</div>
                <div class="history-week-sub">
                  ${
                    w.both_completed
                      ? `Средняя разница: ${w.avg_diff !== null ? w.avg_diff.toFixed(1) : "0.0"}`
                      : w.my_completed
                        ? `Ждём ответы ${esc(partnerName)}`
                        : w.partner_completed
                          ? `${esc(partnerName)} уже ответил(а) — твоя очередь`
                          : "Опрос ещё не пройден"
                  }
                </div>
              </div>
              <div class="history-scores-pair">
                ${
                  w.both_completed
                    ? `
                      <span class="chart-score-pill me">${w.my_avg.toFixed(1)}</span>
                      <span class="chart-score-pill partner">${w.partner_avg.toFixed(1)}</span>`
                    : `<span class="compare-diff-pill">${w.my_completed ? "Скрыто" : "Открыть"}</span>`
                }
              </div>
            </button>`;
        })
        .join("")}`;

    return `${chartCardHtml}${historyListHtml}`;
  }

  function bindCheckinChartsEvents(data) {
    const emptyGo = document.getElementById("btn-empty-go-survey");
    if (emptyGo) {
      emptyGo.addEventListener("click", () => {
        state.checkinSubTab = "survey";
        renderCheckinsView();
      });
    }

    els.main.querySelectorAll("[data-chart-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        haptic("select");
        state.chartMode = btn.getAttribute("data-chart-mode");
        state.chartInspectIdx = 0;
        renderCheckinsView();
      });
    });

    els.main.querySelectorAll("[data-chart-point]").forEach((el) => {
      el.addEventListener("click", () => {
        haptic("select");
        state.chartInspectIdx = Number(el.getAttribute("data-chart-point"));
        renderCheckinsView();
      });
    });

    els.main.querySelectorAll("[data-inspect-week]").forEach((btn) => {
      btn.addEventListener("click", () => {
        haptic("select");
        state.chartWeekStart = btn.getAttribute("data-inspect-week");
        state.chartMode = "week";
        state.chartInspectIdx = 0;
        renderCheckinsView();
      });
    });

    els.main.querySelectorAll("[data-pick-history-week]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const ws = btn.getAttribute("data-pick-history-week");
        const unlocked = btn.getAttribute("data-unlocked") === "1";
        haptic("select");
        if (unlocked) {
          state.chartWeekStart = ws;
          state.chartMode = "week";
          state.chartInspectIdx = 0;
          renderCheckinsView();
          window.scrollTo({ top: 0, behavior: "smooth" });
        } else if (data.current_week && ws === data.current_week.week_start) {
          state.checkinSubTab = "survey";
          renderCheckinsView();
        } else {
          showToast("Эта неделя осталась незавершённой обоими партнёрами");
        }
      });
    });
  }

  // =========================================================================
  // 4. Wishlist Tab (Подарки | Посмотреть | Мечты)
  // =========================================================================
  function getWishCategoryMeta(cat) {
    if (cat === "watch") {
      return {
        id: "watch",
        label: "Посмотреть",
        subtitle: "Фильмы и сериалы для уютных вечеров",
        placeholder: "/static/assets/pets/watch_placeholder.webp",
        icon: ICONS.eye,
        priorityBadge: "Очень хочу",
        doneBadge: "Просмотрено",
        doneAction: "Отметить просмотренным",
        undoneAction: "Вернуть к просмотру",
        linkLabel: "Открыть ссылку",
        formCreateTitle: "Добавить к просмотру",
        formEditTitle: "Редактировать фильм / сериал",
        titleLabel: "Название фильма или сериала",
        titlePlaceholder: "Например, Интерстеллар",
        linkFieldLabel: "Ссылка (Кинопоиск, трейлер, сайт)",
        photoFieldLabel: "Постер или фото (необязательно)",
        noteFieldLabel: "Описание, жанр или заметка",
        notePlaceholder: "Сезон, актёры, почему хотим посмотреть...",
        priorityToggleLabel: "Посмотреть в первую очередь",
        submitCreateLabel: "Добавить к просмотру",
      };
    }
    if (cat === "dreams") {
      return {
        id: "dreams",
        label: "Мечты",
        subtitle: "Большие и маленькие мечты вашей пары",
        placeholder: "/static/assets/pets/dream_placeholder.webp",
        icon: ICONS.sparkles,
        priorityBadge: "Главная мечта",
        doneBadge: "Сбылось",
        doneAction: "Отметить, что сбылось",
        undoneAction: "Вернуть в мечты",
        linkLabel: "Открыть ссылку",
        formCreateTitle: "Новая мечта",
        formEditTitle: "Редактировать мечту",
        titleLabel: "О чём вы мечтаете",
        titlePlaceholder: "Например, Встретить рассвет у океана",
        linkFieldLabel: "Ссылка (необязательно)",
        photoFieldLabel: "Фото для вдохновения (необязательно)",
        noteFieldLabel: "Подробности и описание",
        notePlaceholder: "Опишите детали, место, атмосферу вашей мечты...",
        priorityToggleLabel: "Отметить как «Главная мечта»",
        submitCreateLabel: "Сохранить мечту",
      };
    }
    return {
      id: "gifts",
      label: "Подарки",
      subtitle: "Подарки и сюрпризы друг для друга",
      placeholder: "/static/assets/pets/gift_placeholder.webp",
      icon: ICONS.gift,
      priorityBadge: "Очень хочу",
      doneBadge: "Подарено",
      doneAction: "Отметить как подаренное",
      undoneAction: "Вернуть в список желаний",
      linkLabel: "Открыть ссылку на товар",
      formCreateTitle: "Новый подарок",
      formEditTitle: "Редактировать подарок",
      titleLabel: "Название подарка",
      titlePlaceholder: "Например, Кожаный кошелёк",
      linkFieldLabel: "Ссылка на товар",
      photoFieldLabel: "Фото подарка",
      noteFieldLabel: "Комментарий (цвет, размер)",
      notePlaceholder: "Любые детали для партнёра...",
      priorityToggleLabel: "Пометить «Очень хочу»",
      submitCreateLabel: "Добавить в подарки",
    };
  }

  function renderWishlistCard(w) {
    const meta = getWishCategoryMeta(w.category);
    const done = Boolean(w.is_completed || w.is_gifted);
    const showAuthor = w.category !== "gifts" && w.author;

    return `
      <button type="button" class="wish-card ${done ? "gifted" : ""}" data-open-wish="${w.id}">
        <div class="wish-media ${w.category === "watch" ? "is-poster" : ""}">
          ${
            w.image_url
              ? `<img class="wish-photo" src="${esc(w.image_url)}" alt="${esc(w.title)}" loading="lazy" decoding="async"
                      onerror="this.className='wish-placeholder';this.src='${meta.placeholder}';" />`
              : `<img class="wish-placeholder" src="${meta.placeholder}" alt="${esc(w.title)}" decoding="async" />`
          }
          <div class="wish-badge-stack">
            ${
              w.priority === "high" && !done
                ? `<span class="wish-pill high">${ICONS.heartFilled}<span>${esc(meta.priorityBadge)}</span></span>`
                : ""
            }
            ${
              w.category === "gifts" && w.is_reserved && !done
                ? `<span class="wish-pill reserved">${ICONS.check}<span>Готовлю подарок</span></span>`
                : ""
            }
            ${done ? `<span class="wish-pill gifted">${esc(meta.doneBadge)}</span>` : ""}
          </div>
        </div>
        <div class="wish-body">
          <div class="wish-title">${esc(w.title)}</div>
          ${w.category === "gifts" && w.price_display ? `<div class="wish-price">${esc(w.price_display)}</div>` : ""}
          ${w.category !== "gifts" && w.note ? `<div class="wish-note-preview">${esc(w.note)}</div>` : ""}
          ${renderTagChipsHtml(w.tags)}
          ${
            showAuthor || (w.category !== "gifts" && w.link)
              ? `
                <div class="wish-meta-row">
                  ${
                    showAuthor
                      ? `<span class="wish-author-chip">
                          ${renderAvatar(w.author, "mini-dot-avatar" + (w.is_mine ? "" : " partner-tint"))}
                          <span>${esc(w.author.display_name)}</span>
                        </span>`
                      : "<span></span>"
                  }
                  ${w.link ? `<span class="wish-link-dot" aria-hidden="true">${ICONS.link}</span>` : ""}
                </div>`
              : ""
          }
        </div>
      </button>`;
  }

  function renderWishlistView() {
    const couple = state.couple;
    const isFriend = Boolean(couple && couple.space_type === "friend");
    const data = state.wishlistData;
    const partnerName = couple && couple.partner ? couple.partner.display_name : isFriend ? "друг" : "партнёр";
    if (isFriend && state.wishCategory === "dreams") {
      state.wishCategory = "gifts";
    }
    const cat = state.wishCategory || "gifts";
    const meta = getWishCategoryMeta(cat);

    let subControlsHtml = "";
    let items = null;

    if (cat === "gifts") {
      subControlsHtml = `
        <div class="filter-pills-row">
          <button type="button" class="filter-pill ${state.wishOwnerTab === "mine" ? "active" : ""}" data-wish-owner="mine">
            Хочу я
          </button>
          <button type="button" class="filter-pill ${state.wishOwnerTab === "partner" ? "active" : ""}" data-wish-owner="partner">
            Хочет ${esc(partnerName)}
          </button>
        </div>
        <div class="privacy-note-bar">
          ${ICONS.lock}
          <span>Подготовка подарка и бронь видны только дарителю</span>
        </div>`;
      items = data ? (state.wishOwnerTab === "mine" ? data.mine : data.partner) : null;
    } else if (cat === "watch") {
      const allWatch = data ? data.watch || [] : [];
      const activeCount = allWatch.filter((x) => !x.is_completed).length;
      const doneCount = allWatch.filter((x) => x.is_completed).length;
      subControlsHtml = `
        <div class="filter-pills-row">
          <button type="button" class="filter-pill ${state.wishWatchFilter === "active" ? "active" : ""}" data-watch-filter="active">
            К просмотру${data ? ` · ${activeCount}` : ""}
          </button>
          <button type="button" class="filter-pill ${state.wishWatchFilter === "done" ? "active" : ""}" data-watch-filter="done">
            Просмотрено${data ? ` · ${doneCount}` : ""}
          </button>
        </div>`;
      items = data
        ? allWatch.filter((x) => (state.wishWatchFilter === "done" ? x.is_completed : !x.is_completed))
        : null;
    } else {
      const allDreams = data ? data.dreams || [] : [];
      subControlsHtml = `
        <div class="filter-pills-row">
          <button type="button" class="filter-pill ${state.wishDreamFilter === "all" ? "active" : ""}" data-dream-filter="all">
            Все мечты
          </button>
          <button type="button" class="filter-pill ${state.wishDreamFilter === "mine" ? "active" : ""}" data-dream-filter="mine">
            Мои
          </button>
          <button type="button" class="filter-pill ${state.wishDreamFilter === "partner" ? "active" : ""}" data-dream-filter="partner">
            ${esc(partnerName)}
          </button>
        </div>`;
      items = data
        ? allDreams.filter((x) => {
            if (state.wishDreamFilter === "mine") return x.is_mine;
            if (state.wishDreamFilter === "partner") return !x.is_mine;
            return true;
          })
        : null;
    }

    let gridHtml = `<div class="card empty-state"><p class="empty-state-desc">Загружаем вишлист...</p></div>`;

    if (items) {
      if (items.length === 0) {
        let emptyTitle = "";
        let emptyDesc = "";
        let showEmptyAddBtn = true;
        let emptyBtnLabel = "Добавить";

        if (cat === "gifts") {
          emptyTitle =
            state.wishOwnerTab === "mine" ? "Ваш список подарков пуст" : `У ${esc(partnerName)} пока нет подарков`;
          emptyDesc =
            state.wishOwnerTab === "mine"
              ? "Добавляйте подарки с ценой, фото и ссылкой, чтобы партнёр знал, о чём вы мечтаете."
              : "Когда ваша половинка добавит подарки, вы сможете тайно забронировать сюрприз.";
          showEmptyAddBtn = state.wishOwnerTab === "mine";
          emptyBtnLabel = "Добавить подарок";
        } else if (cat === "watch") {
          emptyTitle = state.wishWatchFilter === "done" ? "Пока нет просмотренного" : "Список к просмотру пуст";
          emptyDesc =
            state.wishWatchFilter === "done"
              ? "Отмечайте фильмы и сериалы, которые уже посмотрели вместе."
              : "Сохраняйте фильмы и сериалы со ссылками, постерами и заметками для совместных вечеров.";
          showEmptyAddBtn = state.wishWatchFilter === "active";
          emptyBtnLabel = "Добавить фильм или сериал";
        } else {
          emptyTitle =
            state.wishDreamFilter === "partner"
              ? `У ${esc(partnerName)} пока нет сохранённых мечт`
              : "Здесь будут ваши мечты";
          emptyDesc =
            "Делитесь общими и личными мечтами, прикрепляйте фото для вдохновения, ссылки и подробное описание.";
          showEmptyAddBtn = state.wishDreamFilter !== "partner";
          emptyBtnLabel = "Добавить мечту";
        }

        gridHtml = `
          <div class="card empty-state">
            <div class="empty-state-icon">${meta.icon}</div>
            <h3 class="empty-state-title">${emptyTitle}</h3>
            <p class="empty-state-desc">${emptyDesc}</p>
            ${
              showEmptyAddBtn
                ? `<button type="button" class="btn btn-primary btn-sm" style="margin-top: 14px;" id="btn-empty-add-wish">${esc(emptyBtnLabel)}</button>`
                : ""
            }
          </div>`;
      } else {
        gridHtml = `<div class="wishlist-grid">${items.map((w) => renderWishlistCard(w)).join("")}</div>`;
      }
    }

    els.main.innerHTML = `
      <section class="${pageSectionClass("wishlist")}">
        <div class="section-heading">
          <div>
            <h1 class="page-title">Наш вишлист</h1>
            <p class="page-subtitle">${esc(meta.subtitle)}</p>
          </div>
          <button type="button" class="fab-add-btn" id="btn-add-wish" aria-label="Добавить">
            ${ICONS.plus}
          </button>
        </div>

        <div class="segmented-control ${isFriend ? "" : "segmented-control-3"}">
          <button type="button" class="seg-btn ${cat === "gifts" ? "active" : ""}" data-wish-cat="gifts">
            ${ICONS.gift}
            <span>Подарки</span>
          </button>
          <button type="button" class="seg-btn ${cat === "watch" ? "active" : ""}" data-wish-cat="watch">
            ${ICONS.eye}
            <span>Посмотреть</span>
          </button>
          ${
            isFriend
              ? ""
              : `
                <button type="button" class="seg-btn ${cat === "dreams" ? "active" : ""}" data-wish-cat="dreams">
                  ${ICONS.sparkles}
                  <span>Мечты</span>
                </button>`
          }
        </div>

        ${subControlsHtml}
        ${gridHtml}
      </section>
    `;

    document.getElementById("btn-add-wish").addEventListener("click", () => openWishFormSheet(null));
    const emptyAdd = document.getElementById("btn-empty-add-wish");
    if (emptyAdd) emptyAdd.addEventListener("click", () => openWishFormSheet(null));

    els.main.querySelectorAll("[data-wish-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        haptic("select");
        state.wishCategory = btn.getAttribute("data-wish-cat");
        renderWishlistView();
      });
    });

    els.main.querySelectorAll("[data-wish-owner]").forEach((btn) => {
      btn.addEventListener("click", () => {
        haptic("select");
        state.wishOwnerTab = btn.getAttribute("data-wish-owner");
        renderWishlistView();
      });
    });

    els.main.querySelectorAll("[data-watch-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        haptic("select");
        state.wishWatchFilter = btn.getAttribute("data-watch-filter");
        renderWishlistView();
      });
    });

    els.main.querySelectorAll("[data-dream-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        haptic("select");
        state.wishDreamFilter = btn.getAttribute("data-dream-filter");
        renderWishlistView();
      });
    });

    els.main.querySelectorAll("[data-open-wish]").forEach((card) => {
      card.addEventListener("click", () => {
        const id = Number(card.getAttribute("data-open-wish"));
        const all = [
          ...(data.mine || []),
          ...(data.partner || []),
          ...(data.watch || []),
          ...(data.dreams || []),
        ];
        const found = all.find((x) => x.id === id);
        if (found) openWishDetailSheet(found);
      });
    });
  }

  function openWishDetailSheet(wish) {
    const meta = getWishCategoryMeta(wish.category);
    const done = Boolean(wish.is_completed || wish.is_gifted);
    const canEdit = wish.is_mine || wish.category === "watch";

    openSheet(
      `
        <div class="sheet-header">
          <h3 class="sheet-title">${esc(wish.title)}</h3>
          <button type="button" class="sheet-close-btn" data-close-sheet>${ICONS.close}</button>
        </div>

        <div class="detail-cover ${wish.category === "watch" ? "is-poster" : "is-square"}">
          ${
            wish.image_url
              ? `<img class="photo" src="${esc(wish.image_url)}" alt="${esc(wish.title)}"
                      onerror="this.className='placeholder';this.src='${meta.placeholder}';" />`
              : `<img class="placeholder" src="${meta.placeholder}" alt="${esc(wish.title)}" />`
          }
        </div>

        ${
          wish.category !== "gifts" && wish.author
            ? `
              <div class="detail-author-bar">
                ${renderAvatar(wish.author, "mini-dot-avatar" + (wish.is_mine ? "" : " partner-tint"))}
                <span>Добавил(а): ${esc(wish.author.display_name)}</span>
              </div>`
            : ""
        }

        <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 12px; flex-wrap: wrap;">
          ${
            wish.category === "gifts" && wish.price_display
              ? `<span class="wish-price" style="font-size: 20px;">${esc(wish.price_display)}</span>`
              : "<span></span>"
          }
          <div style="display: flex; gap: 6px; flex-wrap: wrap;">
            ${
              wish.priority === "high"
                ? `<span class="wish-pill high">${ICONS.heartFilled}<span>${esc(meta.priorityBadge)}</span></span>`
                : ""
            }
            ${done ? `<span class="wish-pill gifted">${esc(meta.doneBadge)}</span>` : ""}
          </div>
        </div>

        ${
          Array.isArray(wish.tags) && wish.tags.length > 0
            ? `<div style="margin-bottom: 12px;">${renderTagChipsHtml(wish.tags)}</div>`
            : ""
        }

        ${
          wish.note
            ? `<p style="margin: 0 0 16px; font-size: 14.5px; color: var(--text-secondary); white-space: pre-line; line-height: 1.5;">${esc(wish.note)}</p>`
            : ""
        }

        <div class="btn-stack">
          ${
            wish.link
              ? `<button type="button" class="btn btn-soft btn-block" id="btn-wish-open-link">
                  ${ICONS.link}
                  <span>${esc(meta.linkLabel)}</span>
                </button>`
              : ""
          }
          ${
            wish.category === "gifts" && !wish.is_mine
              ? `
                <button type="button" class="btn ${wish.reserved_by_me ? "btn-sage" : "btn-primary"} btn-block" id="btn-wish-reserve">
                  ${wish.reserved_by_me ? ICONS.check : ICONS.gift}
                  <span>${wish.reserved_by_me ? "Снять секретную бронь" : "Тайно забронировать подарок"}</span>
                </button>`
              : ""
          }
          ${
            wish.category !== "gifts" || !wish.is_mine
              ? `
                <button type="button" class="btn ${done ? "btn-outline" : "btn-sage"} btn-block" id="btn-wish-gifted">
                  ${ICONS.check}
                  <span>${esc(done ? meta.undoneAction : meta.doneAction)}</span>
                </button>`
              : ""
          }
          ${
            canEdit
              ? `
                <div class="btn-row">
                  <button type="button" class="btn btn-outline" id="btn-wish-edit">${ICONS.edit}<span>Изменить</span></button>
                  <button type="button" class="btn btn-danger-soft" id="btn-wish-delete">${ICONS.trash}<span>Удалить</span></button>
                </div>`
              : ""
          }
        </div>
      `,
      (panel) => {
        const linkBtn = panel.querySelector("#btn-wish-open-link");
        if (linkBtn) linkBtn.addEventListener("click", () => openExternalLink(wish.link));

        const editBtn = panel.querySelector("#btn-wish-edit");
        if (editBtn) editBtn.addEventListener("click", () => openWishFormSheet(wish));

        const delBtn = panel.querySelector("#btn-wish-delete");
        if (delBtn) {
          delBtn.addEventListener("click", async () => {
            try {
              await API.deleteWish(wish.id);
              haptic("notify", "success");
              closeSheet();
              showToast("Запись удалена");
              await loadWishlistData();
            } catch (err) {
              showToast(err.message);
            }
          });
        }

        const resBtn = panel.querySelector("#btn-wish-reserve");
        if (resBtn) {
          resBtn.addEventListener("click", async () => {
            try {
              await API.reserveWish(wish.id, !wish.reserved_by_me);
              haptic("notify", "success");
              closeSheet();
              showToast(!wish.reserved_by_me ? "Подарок тайно забронирован (партнёр не увидит)" : "Бронь снята");
              await loadWishlistData();
            } catch (err) {
              showToast(err.message);
            }
          });
        }

        const giftedBtn = panel.querySelector("#btn-wish-gifted");
        if (giftedBtn) {
          giftedBtn.addEventListener("click", async () => {
            try {
              await API.updateWish(wish.id, { is_completed: !done, is_gifted: !done });
              haptic("notify", "success");
              closeSheet();
              if (!done && wish.category === "dreams") {
                showToast("Замечательно! Мечта отмечена как сбывшаяся", true);
              } else if (!done && wish.category === "watch") {
                showToast("Отмечено как просмотренное");
              }
              await loadWishlistData();
            } catch (err) {
              showToast(err.message);
            }
          });
        }
      }
    );
  }

  function openWishFormSheet(existing, forcedCategory) {
    const isEdit = Boolean(existing);
    const isFriend = Boolean(state.couple && state.couple.space_type === "friend");
    let activeCat = forcedCategory || (existing ? existing.category : state.wishCategory || "gifts");
    if (isFriend && activeCat === "dreams") activeCat = "gifts";
    const meta = getWishCategoryMeta(activeCat);
    const defaultCurr = (existing && existing.currency) || (state.couple && state.couple.currency) || "BYN";
    let uploadedImageUrl = existing ? existing.image_url || "" : "";
    let isHighPriority = existing ? existing.priority === "high" : false;

    const categorySwitcherHtml = !isEdit
      ? `
        <div class="field">
          <label class="field-label">Категория</label>
          <div class="segmented-control ${isFriend ? "" : "segmented-control-3"}" style="margin-bottom: 0;">
            <button type="button" class="seg-btn ${activeCat === "gifts" ? "active" : ""}" data-form-cat="gifts">
              ${ICONS.gift}<span>Подарки</span>
            </button>
            <button type="button" class="seg-btn ${activeCat === "watch" ? "active" : ""}" data-form-cat="watch">
              ${ICONS.eye}<span>Посмотреть</span>
            </button>
            ${
              isFriend
                ? ""
                : `
                  <button type="button" class="seg-btn ${activeCat === "dreams" ? "active" : ""}" data-form-cat="dreams">
                    ${ICONS.sparkles}<span>Мечты</span>
                  </button>`
            }
          </div>
        </div>`
      : "";

    const priceFieldHtml =
      activeCat === "gifts"
        ? `
          <div class="field">
            <label class="field-label">Примерная цена</label>
            <div class="field-row-2">
              <input name="price" class="field-input" type="number" step="0.01" min="0"
                     placeholder="0" value="${existing && existing.price !== null ? esc(existing.price) : ""}" />
              <select name="currency" class="field-select">
                ${CURRENCIES.map(
                  (c) => `<option value="${c.code}" ${defaultCurr === c.code ? "selected" : ""}>${c.code}</option>`
                ).join("")}
              </select>
            </div>
          </div>`
        : "";

    openSheet(
      `
        <div class="sheet-header">
          <h3 class="sheet-title">${esc(isEdit ? meta.formEditTitle : meta.formCreateTitle)}</h3>
          <button type="button" class="sheet-close-btn" data-close-sheet>${ICONS.close}</button>
        </div>

        <form id="wish-form">
          ${categorySwitcherHtml}

          <div class="field">
            <label class="field-label">${esc(meta.titleLabel)}</label>
            <input name="title" class="field-input" type="text" required maxlength="160"
                   placeholder="${esc(meta.titlePlaceholder)}" value="${esc(existing ? existing.title : "")}" />
          </div>

          ${priceFieldHtml}

          <div class="field">
            <label class="field-label">${esc(meta.noteFieldLabel)}</label>
            <textarea name="note" class="field-textarea" maxlength="600" placeholder="${esc(meta.notePlaceholder)}">${esc(
              existing && existing.note ? existing.note : ""
            )}</textarea>
          </div>

          <div class="field">
            <label class="field-label">${esc(meta.linkFieldLabel)}</label>
            <input name="link" class="field-input" type="url" maxlength="512"
                   placeholder="https://..." value="${esc(existing && existing.link ? existing.link : "")}" />
          </div>

          <div class="field">
            <label class="field-label">${esc(meta.photoFieldLabel)}</label>
            <label class="photo-upload-box">
              <div class="photo-upload-preview ${activeCat === "watch" ? "is-poster" : ""}" id="wish-photo-preview">
                ${uploadedImageUrl ? `<img src="${esc(uploadedImageUrl)}" alt="Превью" />` : ICONS.camera}
              </div>
              <div style="flex: 1; min-width: 0;">
                <div style="font-weight: 700; font-size: 13.5px;" id="wish-upload-label">
                  ${uploadedImageUrl ? "Заменить фото" : "Загрузить и кадрировать фото"}
                </div>
                <div style="font-size: 12px; color: var(--text-secondary);">Формат ${activeCat === "watch" ? "3:4 (постер)" : "1:1 (квадрат)"} · JPG/PNG до 15 МБ</div>
              </div>
              <input type="file" id="wish-file-input" accept="image/*" class="hidden" />
            </label>
            <div class="wish-photo-actions">
              <button
                type="button"
                id="wish-recrop-btn"
                class="btn btn-soft btn-sm ${uploadedImageUrl && uploadedImageUrl.startsWith("/uploads/") ? "" : "hidden"}"
              >
                ${ICONS.crop}
                <span>Изменить кадрирование</span>
              </button>
            </div>
            <input
              name="image_url_input"
              id="wish-image-url-input"
              class="field-input"
              type="url"
              maxlength="512"
              style="margin-top: 8px; font-size: 13.5px; padding: 10px 13px;"
              placeholder="Или вставьте прямую ссылку на фото..."
              value="${esc(uploadedImageUrl && uploadedImageUrl.startsWith("http") ? uploadedImageUrl : "")}"
            />
          </div>

          ${renderTagPickerHtml("wishlist", existing && Array.isArray(existing.tags) ? existing.tags : [])}

          <div class="toggle-row" id="wish-priority-toggle">
            <span class="toggle-row-text">${esc(meta.priorityToggleLabel)}</span>
            <span class="toggle-switch ${isHighPriority ? "on" : ""}" id="wish-priority-switch"></span>
          </div>

          <button type="submit" class="btn btn-primary btn-block" id="wish-submit-btn">
            ${esc(isEdit ? "Сохранить изменения" : meta.submitCreateLabel)}
          </button>
        </form>
      `,
      (panel) => {
        const tagPicker = mountTagPicker(
          panel,
          "wishlist",
          existing && Array.isArray(existing.tags) ? existing.tags : []
        );
        panel.querySelectorAll("[data-form-cat]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const nextCat = btn.getAttribute("data-form-cat");
            if (nextCat && nextCat !== activeCat) {
              haptic("select");
              openWishFormSheet(null, nextCat);
            }
          });
        });

        const sw = panel.querySelector("#wish-priority-switch");
        panel.querySelector("#wish-priority-toggle").addEventListener("click", () => {
          isHighPriority = !isHighPriority;
          sw.classList.toggle("on", isHighPriority);
        });

        const fileInput = panel.querySelector("#wish-file-input");
        const preview = panel.querySelector("#wish-photo-preview");
        const uploadLabel = panel.querySelector("#wish-upload-label");
        const urlInput = panel.querySelector("#wish-image-url-input");

        urlInput.addEventListener("input", () => {
          const val = urlInput.value.trim();
          if (val.startsWith("http://") || val.startsWith("https://")) {
            uploadedImageUrl = val;
            preview.innerHTML = `<img src="${esc(val)}" alt="Превью" onerror="this.remove();" />`;
          } else if (!val && uploadedImageUrl.startsWith("http")) {
            uploadedImageUrl = "";
            preview.innerHTML = ICONS.camera;
          }
        });

        fileInput.addEventListener("change", () => {
          const file = fileInput.files && fileInput.files[0];
          fileInput.value = "";
          if (!file) return;
          if (file.size > 15 * 1024 * 1024) {
            showToast("Фото слишком большое (максимум 15 МБ)");
            return;
          }
          const reader = new FileReader();
          reader.onload = () => {
            const presetKey = activeCat === "watch" ? "watch" : activeCat === "dreams" ? "dreams" : "gifts";
            openImageCropper(String(reader.result), presetKey, async (croppedDataUrl) => {
              uploadLabel.textContent = "Загружаем фото...";
              try {
                const res = await API.uploadWishImage(croppedDataUrl);
                uploadedImageUrl = res.image_url;
                urlInput.value = "";
                preview.innerHTML = `<img src="${esc(uploadedImageUrl)}" alt="Превью" />`;
                uploadLabel.textContent = "Фото загружено";
                const recropBtn = panel.querySelector("#wish-recrop-btn");
                if (recropBtn) recropBtn.classList.remove("hidden");
              } catch (err) {
                uploadLabel.textContent = "Не удалось загрузить";
                throw err;
              }
            });
          };
          reader.readAsDataURL(file);
        });

        const recropBtn = panel.querySelector("#wish-recrop-btn");
        if (recropBtn) {
          recropBtn.addEventListener("click", () => {
            if (!uploadedImageUrl || !uploadedImageUrl.startsWith("/uploads/")) return;
            const presetKey = activeCat === "watch" ? "watch" : activeCat === "dreams" ? "dreams" : "gifts";
            openImageCropper(uploadedImageUrl, presetKey, async (croppedDataUrl) => {
              const res = await API.uploadWishImage(croppedDataUrl);
              uploadedImageUrl = res.image_url;
              preview.innerHTML = `<img src="${esc(uploadedImageUrl)}" alt="Превью" />`;
              uploadLabel.textContent = "Фото обновлено";
            });
          });
        }

        panel.querySelector("#wish-form").addEventListener("submit", async (ev) => {
          ev.preventDefault();
          const btn = panel.querySelector("#wish-submit-btn");
          btn.disabled = true;
          const fd = new FormData(ev.target);
          const rawPrice = activeCat === "gifts" ? String(fd.get("price") || "").trim() : "";
          const typedImgUrl = String(fd.get("image_url_input") || "").trim();
          const finalImageUrl = uploadedImageUrl || typedImgUrl || null;

          const payload = {
            category: activeCat,
            title: String(fd.get("title") || "").trim(),
            price: rawPrice !== "" ? Number(rawPrice) : null,
            clear_price: isEdit && activeCat === "gifts" && rawPrice === "",
            currency: activeCat === "gifts" ? String(fd.get("currency") || defaultCurr) : null,
            link: String(fd.get("link") || "").trim() || null,
            image_url: finalImageUrl,
            note: String(fd.get("note") || "").trim() || null,
            priority: isHighPriority ? "high" : "normal",
            tags: tagPicker.getTags(),
          };
          try {
            if (isEdit) {
              await API.updateWish(existing.id, payload);
              showToast("Запись обновлена");
            } else {
              await API.createWish(payload);
              state.wishCategory = activeCat;
              if (activeCat === "gifts") state.wishOwnerTab = "mine";
              if (activeCat === "watch") state.wishWatchFilter = "active";
              showToast(`Добавлено в «${meta.label}»`);
            }
            haptic("notify", "success");
            closeSheet();
            await loadWishlistData();
          } catch (err) {
            showToast(err.message);
            btn.disabled = false;
          }
        });
      }
    );
  }

  // =========================================================================
  // 5. Important Dates Tab
  // =========================================================================
  function getDateBadgeClass(category) {
    const found = DATE_CATEGORIES.find((c) => c.id === category);
    return found ? found.badgeClass : "";
  }

  function renderDatesView() {
    const dates = state.datesData;
    let listHtml = `<div class="card empty-state"><p class="empty-state-desc">Загружаем даты...</p></div>`;

    if (dates) {
      if (dates.length === 0) {
        listHtml = `
          <div class="card empty-state">
            <div class="empty-state-icon">${ICONS.calendar}</div>
            <h3 class="empty-state-title">Пока нет важных дат</h3>
            <p class="empty-state-desc">Добавьте годовщину, дни рождения и памятные моменты вашей пары.</p>
            <button type="button" class="btn btn-primary btn-sm" style="margin-top: 14px;" id="btn-empty-add-date">
              Добавить первую дату
            </button>
          </div>`;
      } else {
        listHtml = dates
          .map(
            (d) => `
            <div class="date-card">
              <div class="date-badge ${getDateBadgeClass(d.category)}">
                <span class="date-badge-month">${esc(d.month_short)}</span>
                <span class="date-badge-day">${d.day}</span>
              </div>
              <div class="date-info" data-edit-date="${d.id}">
                <div class="date-title">${esc(d.title)}</div>
                <div class="date-sub">${esc(d.recurrence_label)}</div>
                ${renderTagChipsHtml(d.tags)}
              </div>
              <span class="date-countdown ${esc(d.status_kind)}">${esc(d.status_text)}</span>
              <button type="button" class="row-delete-btn" data-del-date="${d.id}" aria-label="Удалить">
                ${ICONS.trash}
              </button>
            </div>`
          )
          .join("");
      }
    }

    els.main.innerHTML = `
      <section class="${pageSectionClass("dates")}">
        <div class="section-heading">
          <div>
            <h1 class="page-title">Важные даты</h1>
            <p class="page-subtitle">Годовщины, дни рождения и планы</p>
          </div>
          <button type="button" class="fab-add-btn" id="btn-add-date" aria-label="Добавить дату">
            ${ICONS.plus}
          </button>
        </div>

        ${listHtml}
      </section>
    `;

    document.getElementById("btn-add-date").addEventListener("click", () => openDateFormSheet(null));
    const emptyBtn = document.getElementById("btn-empty-add-date");
    if (emptyBtn) emptyBtn.addEventListener("click", () => openDateFormSheet(null));

    els.main.querySelectorAll("[data-edit-date]").forEach((el) => {
      el.addEventListener("click", () => {
        const id = Number(el.getAttribute("data-edit-date"));
        const found = (state.datesData || []).find((x) => x.id === id);
        if (found) openDateFormSheet(found);
      });
    });

    els.main.querySelectorAll("[data-del-date]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = Number(btn.getAttribute("data-del-date"));
        try {
          await API.deleteDate(id);
          haptic("impact", "light");
          showToast("Дата удалена");
          await loadDatesData();
        } catch (err) {
          showToast(err.message);
        }
      });
    });
  }

  function openDateFormSheet(existing) {
    const isEdit = Boolean(existing);
    let isRecurring = existing ? existing.is_recurring : true;
    let selectedCat = existing ? existing.category : "anniversary";

    openSheet(
      `
        <div class="sheet-header">
          <h3 class="sheet-title">${isEdit ? "Редактировать дату" : "Новая важная дата"}</h3>
          <button type="button" class="sheet-close-btn" data-close-sheet>${ICONS.close}</button>
        </div>
        <form id="date-form">
          <div class="field">
            <label class="field-label">Название события</label>
            <input name="title" class="field-input" type="text" required maxlength="160"
                   placeholder="Например, Годовщина" value="${esc(existing ? existing.title : "")}" />
          </div>
          <div class="field">
            <label class="field-label">Дата</label>
            <input name="event_date" class="field-input" type="date" required
                   value="${esc(existing ? existing.event_date : "")}" />
          </div>
          <div class="field">
            <label class="field-label">Категория</label>
            <div class="filter-pills-row" style="margin-bottom: 0;">
              ${DATE_CATEGORIES.map(
                (c) => `
                <button type="button" class="filter-pill ${selectedCat === c.id ? "active" : ""}" data-pick-date-cat="${c.id}">
                  ${esc(c.label)}
                </button>`
              ).join("")}
            </div>
          </div>
          <div class="toggle-row" id="date-recur-toggle">
            <span class="toggle-row-text">Повторять каждый год</span>
            <span class="toggle-switch ${isRecurring ? "on" : ""}" id="date-recur-switch"></span>
          </div>
          <div class="field">
            <label class="field-label">Заметка</label>
            <textarea name="note" class="field-textarea" maxlength="300" placeholder="Тёплое напоминание...">${esc(
              existing && existing.note ? existing.note : ""
            )}</textarea>
          </div>
          ${renderTagPickerHtml("dates", existing && Array.isArray(existing.tags) ? existing.tags : [])}
          <button type="submit" class="btn btn-primary btn-block">Сохранить</button>
        </form>
      `,
      (panel) => {
        const tagPicker = mountTagPicker(
          panel,
          "dates",
          existing && Array.isArray(existing.tags) ? existing.tags : []
        );
        const sw = panel.querySelector("#date-recur-switch");
        panel.querySelector("#date-recur-toggle").addEventListener("click", () => {
          isRecurring = !isRecurring;
          sw.classList.toggle("on", isRecurring);
        });

        panel.querySelectorAll("[data-pick-date-cat]").forEach((btn) => {
          btn.addEventListener("click", () => {
            selectedCat = btn.getAttribute("data-pick-date-cat");
            panel.querySelectorAll("[data-pick-date-cat]").forEach((b) => {
              b.classList.toggle("active", b.getAttribute("data-pick-date-cat") === selectedCat);
            });
          });
        });

        panel.querySelector("#date-form").addEventListener("submit", async (ev) => {
          ev.preventDefault();
          const submitBtn = ev.target.querySelector('button[type="submit"]');
          if (submitBtn && submitBtn.disabled) return;
          if (submitBtn) submitBtn.disabled = true;
          const fd = new FormData(ev.target);
          const payload = {
            title: String(fd.get("title") || "").trim(),
            event_date: String(fd.get("event_date") || ""),
            is_recurring: isRecurring,
            category: selectedCat,
            note: String(fd.get("note") || "").trim() || null,
            tags: tagPicker.getTags(),
          };
          try {
            if (isEdit) {
              await API.updateDate(existing.id, payload);
              showToast("Дата обновлена");
            } else {
              await API.createDate(payload);
              showToast("Важная дата добавлена");
            }
            haptic("notify", "success");
            closeSheet();
            await loadDatesData();
          } catch (err) {
            showToast(err.message);
            if (submitBtn && submitBtn.isConnected) submitBtn.disabled = false;
          }
        });
      }
    );
  }

  // =========================================================================
  // 5b. Spaces Switcher & New Space Creation Sheets
  // =========================================================================
  function openSpacesSheet() {
    const spaces = state.spaces || [];
    openSheet(
      `
        <div class="sheet-header">
          <h3 class="sheet-title">Пространства</h3>
          <button type="button" class="sheet-close-btn" data-close-sheet>${ICONS.close}</button>
        </div>

        <div id="spaces-sheet-list">
          ${renderSpacesListHtml(spaces)}
        </div>

        <div class="space-sheet-actions">
          <button type="button" class="btn btn-primary btn-block" id="spaces-create-btn">
            ${ICONS.plus}
            <span>Создать новое пространство</span>
          </button>

          <div class="divider-label" style="margin: 8px 0 4px;">или войти по коду</div>

          <form id="spaces-join-form" class="code-input-row">
            <input
              id="spaces-join-code"
              type="text"
              class="code-input"
              placeholder="КОД ПРИГЛАШЕНИЯ"
              maxlength="12"
              autocomplete="off"
              required
            />
            <button type="submit" class="btn btn-outline">Войти</button>
          </form>
        </div>
      `,
      (panel) => {
        const bindListHandlers = () => {
          panel.querySelectorAll("[data-switch-space]").forEach((btn) => {
            btn.addEventListener("click", () => {
              const id = Number(btn.getAttribute("data-switch-space"));
              if (id) switchToSpace(id);
            });
          });
        };
        bindListHandlers();

        // Refresh spaces only when stale (>15s) and NEVER rewrite DOM unless data actually changed (zero avatar flicker!)
        if (Date.now() - state.lastSpacesFetchedAt > 15000) {
          const prevSig = JSON.stringify(state.spaces || []);
          API.getSpaces()
            .then((res) => {
              if (!res || !Array.isArray(res.spaces)) return;
              state.lastSpacesFetchedAt = Date.now();
              const nextSig = JSON.stringify(res.spaces);
              if (nextSig === prevSig) return;
              state.spaces = res.spaces;
              preloadSpaceAvatars(state.spaces, state.couple, state.pet);
              updateHeader();
              const listWrap = panel.querySelector("#spaces-sheet-list");
              if (listWrap && listWrap.isConnected) {
                listWrap.innerHTML = renderSpacesListHtml(state.spaces);
                bindListHandlers();
              }
            })
            .catch(() => {});
        }

        panel.querySelector("#spaces-create-btn").addEventListener("click", () => {
          haptic("select");
          openCreateSpaceSheet();
        });

        panel.querySelector("#spaces-join-form").addEventListener("submit", async (ev) => {
          ev.preventDefault();
          const input = panel.querySelector("#spaces-join-code");
          const submitBtn = ev.target.querySelector('button[type="submit"]');
          const code = (input.value || "").trim();
          if (!code || (submitBtn && submitBtn.disabled)) return;
          if (submitBtn) submitBtn.disabled = true;
          try {
            const res = await API.joinCouple(code);
            clearSpaceCaches();
            applyBootstrapData(res);
            closeSheet();
            state.activeTab = "us";
            document.querySelectorAll(".bottom-nav .nav-item").forEach((btn) => {
              btn.classList.toggle("active", btn.getAttribute("data-tab") === "us");
            });
            updateHeader();
            renderActiveTab();
            if (state.couple) prefetchTabDataQuietly(state.couple.id);
            haptic("notify", "success");
            showToast(`Вы присоединились: ${res.couple.name}`, true);
          } catch (err) {
            haptic("notify", "error");
            showToast(err.message);
            if (submitBtn && submitBtn.isConnected) submitBtn.disabled = false;
          }
        });
      }
    );
  }

  function openCreateSpaceSheet() {
    let pickedType = "couple";

    openSheet(
      `
        <div class="sheet-header">
          <h3 class="sheet-title">Новое пространство</h3>
          <button type="button" class="sheet-close-btn" data-close-sheet>${ICONS.close}</button>
        </div>

        <form id="create-space-form">
          <div class="field">
            <label class="field-label">Кто это для вас?</label>
            <div class="space-type-picker" style="margin-bottom: 0;">
              <button type="button" class="space-type-card selected" data-new-space-type="couple">
                <span class="space-type-card-icon">${ICONS.heartFilled}</span>
                <span class="space-type-card-title">Пара</span>
                <span class="space-type-card-sub">Для отношений</span>
              </button>
              <button type="button" class="space-type-card is-friend" data-new-space-type="friend">
                <span class="space-type-card-icon">${ICONS.users}</span>
                <span class="space-type-card-title">Друг</span>
                <span class="space-type-card-sub">Для близкого друга</span>
              </button>
            </div>
          </div>

          <div class="field">
            <label class="field-label">Название пространства (необязательно)</label>
            <input
              id="new-space-name"
              name="couple_name"
              class="field-input"
              type="text"
              maxlength="128"
              placeholder="Например, Мы вдвоём"
            />
          </div>

          <div class="field">
            <label class="field-label">Имя питомца</label>
            <input
              name="pet_name"
              class="field-input"
              type="text"
              maxlength="64"
              value="Пушистик"
              placeholder="Пушистик"
            />
            <div style="font-size: 11.5px; color: var(--text-secondary); margin-top: 6px;">
              По умолчанию поселится ёжик — внутри приложения его можно бесплатно сменить на медвежонка, котика, собачку или оленёнка и выбрать фон.
            </div>
          </div>

          <button type="submit" class="btn btn-primary btn-block" id="btn-submit-new-space">
            ${ICONS.plus}
            <span>Создать пространство</span>
          </button>
        </form>
      `,
      (panel) => {
        const nameInput = panel.querySelector("#new-space-name");
        panel.querySelectorAll("[data-new-space-type]").forEach((btn) => {
          btn.addEventListener("click", () => {
            haptic("select");
            pickedType = btn.getAttribute("data-new-space-type") || "couple";
            panel.querySelectorAll("[data-new-space-type]").forEach((b) => {
              b.classList.toggle("selected", b.getAttribute("data-new-space-type") === pickedType);
            });
            nameInput.placeholder =
              pickedType === "friend" ? "Например, Лучшие друзья" : "Например, Мы вдвоём";
          });
        });

        panel.querySelector("#create-space-form").addEventListener("submit", async (ev) => {
          ev.preventDefault();
          const submitBtn = panel.querySelector("#btn-submit-new-space");
          submitBtn.disabled = true;
          const fd = new FormData(ev.target);
          const coupleName = String(fd.get("couple_name") || "").trim();
          const petName = String(fd.get("pet_name") || "").trim() || "Пушистик";
          try {
            const res = await API.createCouple({
              space_type: pickedType,
              couple_name: coupleName || null,
              pet_species: "hedgehog",
              pet_name: petName,
            });
            clearSpaceCaches();
            applyBootstrapData(res);
            closeSheet();
            state.activeTab = "us";
            document.querySelectorAll(".bottom-nav .nav-item").forEach((btn) => {
              btn.classList.toggle("active", btn.getAttribute("data-tab") === "us");
            });
            updateHeader();
            renderActiveTab();
            if (state.couple) prefetchTabDataQuietly(state.couple.id);
            haptic("notify", "success");
            showToast(`Пространство создано! Код: ${res.couple.invite_code}`, true);
          } catch (err) {
            haptic("notify", "error");
            showToast(err.message);
            submitBtn.disabled = false;
          }
        });
      }
    );
  }

  // =========================================================================
  // 6. Settings Modal (Spaces, Current Space Profile, Pet, Themes, Currency)
  // =========================================================================
  function openSettingsSheet() {
    const couple = state.couple;
    const pet = state.pet;
    const user = state.user;
    if (!couple || !user) return;

    const currentTheme = couple.theme || user.theme || "pearl_rose";
    let selectedSpaceType = couple.space_type === "friend" ? "friend" : "couple";

    openSheet(
      `
        <div class="sheet-header">
          <h3 class="sheet-title">Настройки</h3>
          <button type="button" class="sheet-close-btn" data-close-sheet>${ICONS.close}</button>
        </div>

        <div class="settings-section">
          <div class="settings-section-title">Ваши пространства</div>
          <div id="settings-spaces-list">
            ${renderSpacesListHtml(state.spaces)}
          </div>
          <div class="space-settings-actions">
            <button type="button" class="btn btn-primary btn-sm" id="set-create-space">
              ${ICONS.plus}
              <span>Создать новое</span>
            </button>
            <button type="button" class="btn btn-soft btn-sm" id="set-toggle-join">
              ${ICONS.link}
              <span>Войти по коду</span>
            </button>
          </div>
          <form id="settings-join-form" class="code-input-row space-inline-join hidden">
            <input
              id="settings-join-code"
              type="text"
              class="code-input"
              placeholder="КОД ПРИГЛАШЕНИЯ"
              maxlength="12"
              autocomplete="off"
              required
            />
            <button type="submit" class="btn btn-outline">Войти</button>
          </form>
        </div>

        <form id="settings-couple-form" class="settings-section">
          <div class="settings-section-title">Текущее пространство</div>
          <div class="field">
            <label class="field-label">Кто это для вас?</label>
            <div class="space-type-seg">
              <button type="button" class="space-type-seg-btn is-couple ${selectedSpaceType === "couple" ? "active" : ""}" data-edit-space-type="couple">
                ${ICONS.heartFilled}
                <span>Пара</span>
              </button>
              <button type="button" class="space-type-seg-btn is-friend ${selectedSpaceType === "friend" ? "active" : ""}" data-edit-space-type="friend">
                ${ICONS.users}
                <span>Друг</span>
              </button>
            </div>
          </div>
          <div class="field">
            <label class="field-label">Название пространства</label>
            <input name="name" class="field-input" type="text" maxlength="128" value="${esc(couple.name)}" required />
          </div>
          <div class="field ${selectedSpaceType === "friend" ? "hidden" : ""}" id="set-start-date-field">
            <label class="field-label" id="set-start-date-label">Дата начала отношений</label>
            <input name="relationship_start_date" class="field-input" type="date"
                   value="${esc(couple.relationship_start_date || "")}" />
          </div>
          <button type="submit" class="btn btn-primary btn-block btn-sm" style="height: 42px;">Сохранить профиль пространства</button>
        </form>

        <div class="settings-section">
          <div class="settings-section-title">Код приглашения</div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <span class="invite-code-pill" style="flex: 1; text-align: center; font-size: 17px;">${esc(couple.invite_code)}</span>
            <button type="button" class="btn btn-soft btn-sm" id="set-copy-code">${ICONS.copy}</button>
            <button type="button" class="btn btn-primary btn-sm" id="set-share-code">${ICONS.share}</button>
          </div>
        </div>

        ${
          pet
            ? `
            <div class="settings-section">
              <div class="settings-section-title">Общий питомец</div>
              <button type="button" class="btn btn-outline btn-block" id="set-open-pet">
                ${ICONS.swap}
                <span>${esc(pet.name)} (${esc(pet.species_label)} · ур. ${pet.level}) — изменить</span>
              </button>
            </div>`
            : ""
        }

        <div class="settings-section">
          <div class="settings-section-title">Цветовая гамма пространства</div>
          <p style="margin: -4px 0 10px; font-size: 12px; color: var(--text-secondary);">
            У каждого пространства своя палитра — применяется сразу для обоих участников.
          </p>
          <div class="theme-grid">
            ${THEMES.map(
              (t) => `
              <button type="button" class="theme-swatch-btn ${currentTheme === t.id ? "active" : ""}" data-pick-theme="${t.id}">
                <span class="swatch-dots">
                  <span class="swatch-dot" style="background:${t.colors[0]};"></span>
                  <span class="swatch-dot" style="background:${t.colors[1]};"></span>
                </span>
                <span>${esc(t.label)}</span>
              </button>`
            ).join("")}
          </div>
        </div>

        <div class="settings-section">
          <div class="settings-section-title">Валюта по умолчанию</div>
          <div class="currency-grid">
            ${CURRENCIES.map(
              (c) => `
              <button type="button" class="currency-btn ${couple.currency === c.code ? "active" : ""}" data-pick-curr="${c.code}">
                ${c.code}
              </button>`
            ).join("")}
          </div>
        </div>

        <div class="settings-section" style="margin-bottom: 4px;">
          <button type="button" class="btn btn-danger-soft btn-block btn-sm" id="set-leave-couple">
            Покинуть текущее пространство
          </button>
        </div>
      `,
      (panel) => {
        const bindSettingsSpaceRows = () => {
          panel.querySelectorAll("#settings-spaces-list [data-switch-space]").forEach((btn) => {
            btn.addEventListener("click", () => {
              const id = Number(btn.getAttribute("data-switch-space"));
              if (id) switchToSpace(id);
            });
          });
        };
        bindSettingsSpaceRows();

        if (Date.now() - state.lastSpacesFetchedAt > 15000) {
          const prevSig = JSON.stringify(state.spaces || []);
          API.getSpaces()
            .then((res) => {
              if (!res || !Array.isArray(res.spaces)) return;
              state.lastSpacesFetchedAt = Date.now();
              const nextSig = JSON.stringify(res.spaces);
              if (nextSig === prevSig) return;
              state.spaces = res.spaces;
              preloadSpaceAvatars(state.spaces, state.couple, state.pet);
              updateHeader();
              const listWrap = panel.querySelector("#settings-spaces-list");
              if (listWrap && listWrap.isConnected) {
                listWrap.innerHTML = renderSpacesListHtml(state.spaces);
                bindSettingsSpaceRows();
              }
            })
            .catch(() => {});
        }

        panel.querySelector("#set-create-space").addEventListener("click", () => {
          haptic("select");
          openCreateSpaceSheet();
        });

        const joinToggleBtn = panel.querySelector("#set-toggle-join");
        const joinForm = panel.querySelector("#settings-join-form");
        joinToggleBtn.addEventListener("click", () => {
          haptic("select");
          joinForm.classList.toggle("hidden");
          if (!joinForm.classList.contains("hidden")) {
            const inp = panel.querySelector("#settings-join-code");
            if (inp) inp.focus();
          }
        });

        joinForm.addEventListener("submit", async (ev) => {
          ev.preventDefault();
          const inp = panel.querySelector("#settings-join-code");
          const submitBtn = joinForm.querySelector('button[type="submit"]');
          const code = (inp.value || "").trim();
          if (!code || (submitBtn && submitBtn.disabled)) return;
          if (submitBtn) submitBtn.disabled = true;
          try {
            const res = await API.joinCouple(code);
            clearSpaceCaches();
            applyBootstrapData(res);
            closeSheet();
            state.activeTab = "us";
            document.querySelectorAll(".bottom-nav .nav-item").forEach((btn) => {
              btn.classList.toggle("active", btn.getAttribute("data-tab") === "us");
            });
            updateHeader();
            renderActiveTab();
            if (state.couple) prefetchTabDataQuietly(state.couple.id);
            haptic("notify", "success");
            showToast(`Вы присоединились: ${res.couple.name}`, true);
          } catch (err) {
            haptic("notify", "error");
            showToast(err.message);
            if (submitBtn && submitBtn.isConnected) submitBtn.disabled = false;
          }
        });

        const startDateField = panel.querySelector("#set-start-date-field");
        panel.querySelectorAll("[data-edit-space-type]").forEach((btn) => {
          btn.addEventListener("click", () => {
            haptic("select");
            selectedSpaceType = btn.getAttribute("data-edit-space-type") || "couple";
            panel.querySelectorAll("[data-edit-space-type]").forEach((b) => {
              b.classList.toggle("active", b.getAttribute("data-edit-space-type") === selectedSpaceType);
            });
            if (startDateField) {
              startDateField.classList.toggle("hidden", selectedSpaceType === "friend");
            }
          });
        });

        panel.querySelector("#settings-couple-form").addEventListener("submit", async (ev) => {
          ev.preventDefault();
          const submitBtn = ev.target.querySelector('button[type="submit"]');
          if (submitBtn && submitBtn.disabled) return;
          const fd = new FormData(ev.target);
          const cleanName = String(fd.get("name") || "").trim();
          if (!cleanName) return;
          const startDate = String(fd.get("relationship_start_date") || "").trim();
          if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = "Сохраняем...";
          }
          try {
            const res = await API.updateCouple({
              name: cleanName,
              space_type: selectedSpaceType,
              relationship_start_date: startDate || null,
              clear_start_date: !startDate,
            });
            state.couple = res.couple;
            if (state.couple && state.couple.space_type === "friend") {
              if (state.activeTab === "checkins") state.activeTab = "us";
              if (state.homeSubTab === "shopping") state.homeSubTab = "todos";
              if (state.wishCategory === "dreams") state.wishCategory = "gifts";
            }
            if (Array.isArray(res.spaces)) {
              state.spaces = res.spaces;
              state.lastSpacesFetchedAt = Date.now();
              // Update active space card text/badge in-place without recreating avatar <img> nodes
              const activeRow = panel.querySelector(`#settings-spaces-list [data-switch-space="${res.couple.id}"]`);
              if (activeRow) {
                const nameEl = activeRow.querySelector(".space-list-name");
                if (nameEl) nameEl.textContent = res.couple.name;
                const oldBadge = activeRow.querySelector(".space-type-badge");
                if (oldBadge) oldBadge.outerHTML = renderSpaceTypeBadge(res.couple.space_type, true);
              }
            }
            haptic("notify", "success");
            showToast("Пространство обновлено");
            updateHeader();
            renderActiveTab();
          } catch (err) {
            haptic("notify", "error");
            showToast(err.message);
          } finally {
            if (submitBtn && submitBtn.isConnected) {
              submitBtn.disabled = false;
              submitBtn.textContent = "Сохранить профиль пространства";
            }
          }
        });

        panel.querySelector("#set-copy-code").addEventListener("click", () => {
          copyText(couple.invite_code, "Код приглашения скопирован");
        });

        panel.querySelector("#set-share-code").addEventListener("click", () => {
          shareInviteInTelegram(couple);
        });

        const openPetBtn = panel.querySelector("#set-open-pet");
        if (openPetBtn) {
          openPetBtn.addEventListener("click", () => openPetCustomizeSheet());
        }

        panel.querySelectorAll("[data-pick-theme]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const themeId = btn.getAttribute("data-pick-theme");
            haptic("select");
            applyTheme(themeId);
            if (state.couple) state.couple.theme = themeId;
            if (state.user) state.user.theme = themeId;
            panel.querySelectorAll("[data-pick-theme]").forEach((b) => {
              b.classList.toggle("active", b.getAttribute("data-pick-theme") === themeId);
            });
            // Update active space dot color in-place so avatars never blink
            if (state.couple) {
              const dot = panel.querySelector(`#settings-spaces-list [data-switch-space="${state.couple.id}"] .space-theme-dot`);
              if (dot) dot.style.background = getThemePrimaryColor(themeId);
            }
            try {
              const res = await API.updateCouple({ theme: themeId });
              if (res && res.couple) state.couple = res.couple;
              if (res && Array.isArray(res.spaces)) {
                state.spaces = res.spaces;
                state.lastSpacesFetchedAt = Date.now();
              }
              const themeObj = THEMES.find((t) => t.id === themeId);
              showToast(`Тема пространства: ${themeObj ? themeObj.label : themeId}`);
            } catch (err) {
              showToast(err.message || "Не удалось обновить тему");
            }
          });
        });

        panel.querySelectorAll("[data-pick-curr]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const curr = btn.getAttribute("data-pick-curr");
            haptic("select");
            try {
              const res = await API.updateCouple({ currency: curr });
              state.couple = res.couple;
            if (state.couple && state.couple.space_type === "friend") {
              if (state.activeTab === "checkins") state.activeTab = "us";
              if (state.homeSubTab === "shopping") state.homeSubTab = "todos";
              if (state.wishCategory === "dreams") state.wishCategory = "gifts";
            }
              if (Array.isArray(res.spaces)) state.spaces = res.spaces;
              panel.querySelectorAll("[data-pick-curr]").forEach((b) => {
                b.classList.toggle("active", b.getAttribute("data-pick-curr") === curr);
              });
              showToast(`Валюта: ${curr}`);
              if (state.activeTab === "wishlist") await loadWishlistData();
            } catch (err) {
              showToast(err.message);
            }
          });
        });

        let confirmLeave = false;
        const leaveBtn = panel.querySelector("#set-leave-couple");
        leaveBtn.addEventListener("click", async () => {
          if (!confirmLeave) {
            confirmLeave = true;
            leaveBtn.textContent = "Нажмите ещё раз для подтверждения";
            return;
          }
          try {
            const res = await API.leaveCouple();
            clearSpaceCaches();
            closeSheet();
            if (res && res.next_couple_id) {
              state.spaces = res.spaces || [];
              await loadBootstrap();
              showToast("Вы покинули пространство");
            } else {
              state.couple = null;
              state.pet = null;
              state.spaces = [];
              updateHeader();
              renderOnboardingView();
              showToast("Вы покинули пространство");
            }
          } catch (err) {
            showToast(err.message);
          }
        });
      }
    );
  }

  // =========================================================================
  // Boot
  // =========================================================================
  function syncTelegramSafeAreas() {
    if (!tg) return;
    try {
      const root = document.documentElement;
      const saTop = tg.safeAreaInset && typeof tg.safeAreaInset.top === "number" ? tg.safeAreaInset.top : 0;
      const csaTop =
        tg.contentSafeAreaInset && typeof tg.contentSafeAreaInset.top === "number"
          ? tg.contentSafeAreaInset.top
          : 0;
      const isFs = Boolean(tg.isFullscreen || csaTop > 0);
      document.body.classList.toggle("tg-fullscreen", isFs);
      if (saTop > 0) {
        root.style.setProperty("--tg-safe-area-inset-top", `${saTop}px`);
      } else {
        root.style.removeProperty("--tg-safe-area-inset-top");
      }
      if (csaTop > 0) {
        root.style.setProperty("--tg-content-safe-area-inset-top", `${csaTop}px`);
      } else if (isFs) {
        root.style.setProperty("--tg-content-safe-area-inset-top", "44px");
      } else {
        root.style.removeProperty("--tg-content-safe-area-inset-top");
      }
    } catch (_) {
      // Ignore on clients without safeAreaInset
    }
  }

  // =========================================================================
  // Global Winter Snowfall Overlay (Single Lightweight Canvas, 60fps Mobile)
  // =========================================================================
  function initGlobalSnowfall() {
    const canvas = document.getElementById("snow-canvas");
    if (!canvas) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = null;
    let lastTs = 0;

    function resize() {
      width = window.innerWidth || 390;
      height = window.innerHeight || 844;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();

    const flakeCount = width < 440 ? 28 : 36;
    const flakes = Array.from({ length: flakeCount }, (_, i) => {
      const isCrystal = i % 3 === 0;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: isCrystal ? 4.2 + Math.random() * 2.8 : 1.7 + Math.random() * 2.1,
        vy: isCrystal ? 22 + Math.random() * 18 : 16 + Math.random() * 22,
        vx: (Math.random() - 0.5) * 8,
        swayAmp: 10 + Math.random() * 14,
        swayFreq: 0.45 + Math.random() * 0.65,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI,
        rotSpeed: (Math.random() - 0.5) * 0.55,
        alpha: isCrystal ? 0.56 + Math.random() * 0.24 : 0.48 + Math.random() * 0.28,
        isCrystal,
      };
    });

    function drawCrystal(x, y, radius, rot, alpha) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      // Soft icy sky-blue outline so delicate snowflakes read clearly on pastel white cards
      ctx.strokeStyle = `rgba(148, 186, 224, ${(alpha * 0.72).toFixed(3)})`;
      ctx.lineWidth = 1.35;
      ctx.lineCap = "round";
      for (let k = 0; k < 3; k++) {
        const ang = (k * Math.PI) / 3;
        const dx = Math.cos(ang) * radius;
        const dy = Math.sin(ang) * radius;
        ctx.beginPath();
        ctx.moveTo(-dx, -dy);
        ctx.lineTo(dx, dy);
        ctx.stroke();
      }
      // Crisp bright snow highlight core
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.95, alpha + 0.18).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1.1, radius * 0.24), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function step(ts) {
      if (document.hidden) {
        rafId = null;
        return;
      }
      const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
      lastTs = ts;
      const tSec = ts * 0.001;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.vy * dt;
        f.x += (f.vx + Math.sin(tSec * f.swayFreq + f.phase) * f.swayAmp) * dt;
        f.rot += f.rotSpeed * dt;

        if (f.y > height + 14) {
          f.y = -12;
          f.x = Math.random() * width;
        }
        if (f.x < -14) f.x = width + 14;
        else if (f.x > width + 14) f.x = -14;

        if (f.isCrystal) {
          drawCrystal(f.x, f.y, f.r, f.rot, f.alpha);
        } else {
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r + 0.6, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(156, 192, 228, ${(f.alpha * 0.45).toFixed(3)})`;
          ctx.fill();

          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.92, f.alpha + 0.14).toFixed(3)})`;
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(step);
    }

    window.addEventListener("resize", resize, { passive: true });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
        lastTs = 0;
      } else if (!document.hidden && !rafId) {
        lastTs = 0;
        rafId = requestAnimationFrame(step);
      }
    });

    rafId = requestAnimationFrame(step);
  }

  function boot() {
    if (tg) {
      try {
        tg.ready();
        tg.expand();
        if (typeof tg.disableVerticalSwipes === "function") {
          tg.disableVerticalSwipes();
        }
        const platform = String(tg.platform || "").toLowerCase();
        const isMobileClient = platform === "ios" || platform === "android" || platform === "android_x";
        if (isMobileClient && typeof tg.requestFullscreen === "function" && !tg.isFullscreen) {
          tg.requestFullscreen();
        }
        syncTelegramSafeAreas();
        if (typeof tg.onEvent === "function") {
          tg.onEvent("safeAreaChanged", syncTelegramSafeAreas);
          tg.onEvent("contentSafeAreaChanged", syncTelegramSafeAreas);
          tg.onEvent("fullscreenChanged", syncTelegramSafeAreas);
        }
      } catch (_) {
        // Ignore on older clients
      }
    }
    initGlobalSnowfall();
    initChrome();
    const urlParams = new URLSearchParams(window.location.search);
    const rawSpace = urlParams.get("space");
    const requestedSpaceId = rawSpace && /^\d+$/.test(rawSpace) ? Number(rawSpace) : null;
    if (requestedSpaceId && window.history && window.history.replaceState) {
      urlParams.delete("space");
      const nextQs = urlParams.toString();
      const cleanUrl = window.location.pathname + (nextQs ? `?${nextQs}` : "") + window.location.hash;
      window.history.replaceState(null, "", cleanUrl);
    }
    loadBootstrap(requestedSpaceId);
  }

  document.addEventListener("DOMContentLoaded", boot);
})();

