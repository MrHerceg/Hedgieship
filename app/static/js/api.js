/* REST API client with Telegram WebApp initData auth and local dev preview support */
(function () {
  const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;

  function getAuthHeaders() {
    const headers = { "Content-Type": "application/json" };
    if (tg && tg.initData) {
      headers["X-Telegram-Init-Data"] = tg.initData;
    } else {
      const params = new URLSearchParams(window.location.search);
      const devUser = params.get("dev_user") || localStorage.getItem("hedgieship_dev_user");
      if (devUser) {
        headers["X-Dev-User-Id"] = devUser;
      }
    }
    return headers;
  }

  const RETRYABLE_METHODS = new Set(["GET", "PATCH", "PUT", "DELETE"]);
  const RETRYABLE_POST_RE =
    /^\/(couple\/switch|mood|checkins\/current|tags|quests\/claim|quests\/claim-all|.*\/upload-image|wishlist\/\d+\/reserve|places\/\d+\/reveal|home\/shopping\/clear-bought|home\/cravings\/clear-fulfilled)(\?|$)/;

  function isIdempotentRequest(method, path) {
    if (RETRYABLE_METHODS.has(method)) return true;
    return method === "POST" && RETRYABLE_POST_RE.test(path);
  }

  function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function request(method, path, body) {
    const isUpload = path.includes("/upload-image");
    const timeoutMs = isUpload ? 45000 : 15000;
    const idempotent = isIdempotentRequest(method, path);
    const maxRetries = idempotent ? 2 : 1;
    const serializedBody = body !== undefined ? JSON.stringify(body) : undefined;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
      const startedAt = Date.now();

      try {
        const opts = {
          method,
          headers: getAuthHeaders(),
          credentials: "same-origin",
        };
        if (serializedBody !== undefined) {
          opts.body = serializedBody;
        }
        if (controller) {
          opts.signal = controller.signal;
        }

        const resp = await fetch(`/api${path}`, opts);
        if (timer) clearTimeout(timer);

        // Retry transient proxy/gateway blips on idempotent calls
        if (idempotent && (resp.status === 502 || resp.status === 503 || resp.status === 504) && attempt < maxRetries) {
          await delay(240 * (attempt + 1));
          continue;
        }

        let data = null;
        try {
          data = await resp.json();
        } catch (_) {
          data = null;
        }

        if (!resp.ok) {
          if (resp.status === 502 || resp.status === 503 || resp.status === 504) {
            throw new Error("Сервер временно недоступен — попробуйте ещё раз");
          }
          const detail = (data && data.detail) || `Ошибка сервера (${resp.status})`;
          throw new Error(detail);
        }
        return data;
      } catch (err) {
        if (timer) clearTimeout(timer);

        const isAbort = err && err.name === "AbortError";
        const isNetworkDrop = err && (err.name === "TypeError" || /load failed|failed to fetch|network/i.test(String(err.message || "")));
        const elapsed = Date.now() - startedAt;

        // Automatically recover from iOS WKWebView dropped idle keep-alive sockets ("TypeError: Load failed")
        if (isNetworkDrop && attempt < maxRetries && (idempotent || elapsed < 1200)) {
          await delay(220 * (attempt + 1));
          continue;
        }
        if (isAbort && idempotent && attempt < maxRetries) {
          await delay(260);
          continue;
        }

        if (isAbort) {
          throw new Error("Сервер отвечает слишком долго — попробуйте ещё раз");
        }
        if (isNetworkDrop) {
          throw new Error("Пропала связь с сервером — попробуйте ещё раз");
        }
        throw err;
      }
    }
  }

  window.HedgeAPI = {
    tg,
    getMe: (spaceId) =>
      request("GET", spaceId ? `/me?space_id=${encodeURIComponent(spaceId)}` : "/me"),
    setTheme: (theme) => request("PATCH", "/me/theme", { theme }),

    getSpaces: () => request("GET", "/couple/spaces"),
    switchSpace: (coupleId) => request("POST", "/couple/switch", { couple_id: coupleId }),
    createCouple: (payload) => request("POST", "/couple/create", payload),
    joinCouple: (code) => request("POST", "/couple/join", { code }),
    updateCouple: (payload) => request("PATCH", "/couple", payload),
    leaveCouple: () => request("POST", "/couple/leave"),

    getPet: () => request("GET", "/pet"),
    getStreakCalendar: (year, month) => {
      const qs = year && month ? `?year=${encodeURIComponent(year)}&month=${encodeURIComponent(month)}` : "";
      return request("GET", `/pet/streak-calendar${qs}`);
    },
    tapPet: (count) => request("POST", "/pet/tap", { count }),
    updatePet: (payload) => request("PATCH", "/pet", payload),
    getPetWardrobe: () => request("GET", "/pet/wardrobe"),
    updatePetWardrobe: (payload) => request("PATCH", "/pet/wardrobe", payload),
    interactWithPet: (actionType, message) =>
      request("POST", "/pet/interact", { action_type: actionType, message: message || null }),

    getCoupons: () => request("GET", "/coupons"),
    createCoupon: (payload) => request("POST", "/coupons", payload),
    useCoupon: (id) => request("POST", `/coupons/${id}/use`),
    deleteCoupon: (id) => request("DELETE", `/coupons/${id}`),

    getLetters: () => request("GET", "/letters"),
    createLetter: (payload) => request("POST", "/letters", payload),
    openLetter: (id) => request("POST", `/letters/${id}/open`),
    deleteLetter: (id) => request("DELETE", `/letters/${id}`),

    getPiggyBanks: () => request("GET", "/piggy"),
    createPiggyBank: (payload) => request("POST", "/piggy", payload),
    contributePiggyBank: (id, payload) => request("POST", `/piggy/${id}/contribute`, payload),
    smashPiggyBank: (id) => request("POST", `/piggy/${id}/smash`),
    updatePiggyBank: (id, payload) => request("PATCH", `/piggy/${id}`, payload),
    deletePiggyBank: (id) => request("DELETE", `/piggy/${id}`),

    setMood: (mood, note) => request("POST", "/mood", { mood, note }),

    getDates: () => request("GET", "/dates"),
    createDate: (payload) => request("POST", "/dates", payload),
    updateDate: (id, payload) => request("PATCH", `/dates/${id}`, payload),
    deleteDate: (id) => request("DELETE", `/dates/${id}`),

    getHome: () => request("GET", "/home"),
    addShopping: (payload) => request("POST", "/home/shopping", payload),
    updateShopping: (id, payload) => request("PATCH", `/home/shopping/${id}`, payload),
    deleteShopping: (id) => request("DELETE", `/home/shopping/${id}`),
    clearBoughtShopping: (listType) =>
      request("POST", `/home/shopping/clear-bought${listType ? `?list_type=${encodeURIComponent(listType)}` : ""}`),

    addTodo: (payload) => request("POST", "/home/todos", payload),
    updateTodo: (id, payload) => request("PATCH", `/home/todos/${id}`, payload),
    deleteTodo: (id) => request("DELETE", `/home/todos/${id}`),

    addCraving: (payload) => request("POST", "/home/cravings", payload),
    updateCraving: (id, payload) => request("PATCH", `/home/cravings/${id}`, payload),
    deleteCraving: (id) => request("DELETE", `/home/cravings/${id}`),
    clearFulfilledCravings: () => request("POST", "/home/cravings/clear-fulfilled"),

    getWishlist: () => request("GET", "/wishlist"),
    uploadWishImage: (dataUrl) => request("POST", "/wishlist/upload-image", { data_url: dataUrl }),
    createWish: (payload) => request("POST", "/wishlist", payload),
    updateWish: (id, payload) => request("PATCH", `/wishlist/${id}`, payload),
    reserveWish: (id, reserved) => request("POST", `/wishlist/${id}/reserve`, { reserved }),
    deleteWish: (id) => request("DELETE", `/wishlist/${id}`),

    getCheckins: () => request("GET", "/checkins"),
    submitCheckin: (payload) => request("POST", "/checkins/current", payload),

    getPlaces: () => request("GET", "/places"),
    uploadPlaceImage: (dataUrl) => request("POST", "/places/upload-image", { data_url: dataUrl }),
    createPlace: (payload) => request("POST", "/places", payload),
    updatePlace: (id, payload) => request("PATCH", `/places/${id}`, payload),
    revealPlace: (id) => request("POST", `/places/${id}/reveal`),
    deletePlace: (id) => request("DELETE", `/places/${id}`),
    randomPlace: (payload) => request("POST", "/places/random", payload),

    getTags: () => request("GET", "/tags"),
    createTag: (scope, name) => request("POST", "/tags", { scope, name }),

    getQuests: () => request("GET", "/quests"),
    claimQuest: (questKey) => request("POST", "/quests/claim", { quest_key: questKey }),
    claimAllQuests: () => request("POST", "/quests/claim-all"),

    getMatch3: () => request("GET", "/game/match3"),
    useMatch3Tool: (tool) => request("POST", "/game/match3/use-tool", { tool }),
    completeMatch3Level: (payload) => request("POST", "/game/match3/complete", payload),
  };
})();

