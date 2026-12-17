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

  async function request(method, path, body) {
    const opts = {
      method,
      headers: getAuthHeaders(),
    };
    if (body !== undefined) {
      opts.body = JSON.stringify(body);
    }
    const resp = await fetch(`/api${path}`, opts);
    let data = null;
    try {
      data = await resp.json();
    } catch (_) {
      data = null;
    }
    if (!resp.ok) {
      const detail = (data && data.detail) || `Ошибка сервера (${resp.status})`;
      throw new Error(detail);
    }
    return data;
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
    freezeStreakDay: (freezeDate) => request("POST", "/pet/freeze", { freeze_date: freezeDate }),
    tapPet: (count) => request("POST", "/pet/tap", { count }),
    updatePet: (payload) => request("PATCH", "/pet", payload),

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
  };
})();

