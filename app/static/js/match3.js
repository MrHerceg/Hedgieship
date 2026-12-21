/* Match-3 Mini-Game: 'Угощения для питомца' (100 Looping Levels, Smooth GPU Animations, Strictly Zero Emojis) */
(function () {
  const DEFAULT_TREATS = [
    { id: 0, key: "berry", label: "Клубничка", image_url: "/static/assets/treats/berry.webp", color: "#E26674" },
    { id: 1, key: "honey", label: "Печенье", image_url: "/static/assets/treats/honey.webp", color: "#E5A53D" },
    { id: 2, key: "apple", label: "Яблочко", image_url: "/static/assets/treats/apple.webp", color: "#5EAD72" },
    { id: 3, key: "milk", label: "Молочко", image_url: "/static/assets/treats/milk.webp", color: "#64A7D8" },
    { id: 4, key: "candy", label: "Конфетка", image_url: "/static/assets/treats/candy.webp", color: "#A77ED9" },
    { id: 5, key: "acorn", label: "Орешек", image_url: "/static/assets/treats/acorn.webp", color: "#B87E52" },
  ];

  const TOOL_ASSETS = {
    mallet: "/static/assets/treats/tool_mallet.webp",
    shuffle: "/static/assets/treats/tool_shuffle.webp",
    hint: "/static/assets/treats/tool_hint.webp",
    restart: "/static/assets/treats/tool_restart.webp",
    rules: "/static/assets/treats/tool_rules.webp",
  };

  let nextTileUid = 1;

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function preloadSprites(treats) {
    const urls = (treats || DEFAULT_TREATS).map((t) => t && t.image_url).concat(Object.values(TOOL_ASSETS));
    urls.forEach((u) => {
      if (!u) return;
      const img = new Image();
      img.decoding = "async";
      img.src = u;
    });
  }

  function openMatch3Overlay(opts) {
    const {
      overlayEl,
      api,
      icons,
      esc,
      haptic,
      showToast,
      getPet,
      onStateUpdated,
    } = opts;
    if (!overlayEl) return;

    preloadSprites(DEFAULT_TREATS);

    let closed = false;
    let gameData = null;
    let treats = DEFAULT_TREATS;
    let cfg = null;
    let size = 6;
    let mask = [];
    let ice = [];
    let locks = [];
    let grid = [];
    let movesLeft = 0;
    let score = 0;
    let goalsProgress = [];
    let busy = false;
    let levelEnded = false;
    let savingVictory = false;
    let selected = null;
    let hintPair = null;
    let pointerState = null;

    // Server-persisted daily helper quotas (reset at 00:00 local time)
    let toolsState = {
      mallet: { remaining: 1, limit: 1, used: 0 },
      shuffle: { remaining: 2, limit: 2, used: 0 },
      hint: { remaining: 3, limit: 3, used: 0 },
    };
    let malletMode = false;
    let rulesOpen = false;

    const TOOL_EMPTY_TOAST = {
      mallet: "Молоточек на сегодня потрачен — новый появится завтра в 00:00",
      shuffle: "Перемешивания на сегодня закончились — обновятся завтра в 00:00",
      hint: "Подсказки на сегодня закончились — обновятся завтра в 00:00",
    };

    function syncToolsState(toolsObj) {
      if (!toolsObj || typeof toolsObj !== "object") return;
      ["mallet", "shuffle", "hint"].forEach((k) => {
        if (toolsObj[k] && typeof toolsObj[k] === "object") {
          toolsState[k] = {
            remaining: Math.max(0, Number(toolsObj[k].remaining || 0)),
            limit: Math.max(1, Number(toolsObj[k].limit || toolsState[k].limit)),
            used: Math.max(0, Number(toolsObj[k].used || 0)),
          };
        }
      });
      if (gameData) {
        gameData.tools = {
          mallet: { ...toolsState.mallet },
          shuffle: { ...toolsState.shuffle },
          hint: { ...toolsState.hint },
        };
      }
    }

    function closeOverlay() {
      closed = true;
      overlayEl.classList.add("hidden");
      overlayEl.innerHTML = "";
      document.body.classList.remove("game-open");
    }

    overlayEl.classList.remove("hidden");
    document.body.classList.add("game-open");
    overlayEl.innerHTML = `
      <div class="m3-backdrop-art" aria-hidden="true"></div>
      <div class="m3-shell">
        <div class="m3-header-zone">
          <div class="m3-top-ribbon-slot"></div>
          <div class="m3-title-bar">
            <button type="button" class="m3-nav-circle" id="m3-close-loading" aria-label="Выйти">
              ${icons.chevronLeft}
            </button>
            <span class="m3-loading-title">Мини-игра</span>
            <span class="m3-nav-spacer"></span>
          </div>
        </div>
        <div class="m3-loading-box">
          <div class="m3-loading-spinner"></div>
          <span>Загружаем уровень...</span>
        </div>
      </div>`;
    const closeLoadingBtn = overlayEl.querySelector("#m3-close-loading");
    if (closeLoadingBtn) closeLoadingBtn.addEventListener("click", closeOverlay);

    function randomTreatType(treatCount) {
      return Math.floor(Math.random() * treatCount);
    }

    function makeTile(type, special = null, dropRows = 0) {
      return {
        uid: nextTileUid++,
        type,
        special,
        dropRows,
      };
    }

    function isPlayable(r, c) {
      return r >= 0 && r < size && c >= 0 && c < size && mask[r] && mask[r][c] === 1;
    }

    function isLocked(r, c) {
      return Boolean(locks[r] && locks[r][c] > 0);
    }

    function shakeLockedCell(r, c) {
      haptic("impact", "light");
      const cell = overlayEl.querySelector(`.m3-cell[data-r="${r}"][data-c="${c}"]`);
      if (!cell) return;
      cell.classList.remove("lock-shake");
      void cell.offsetWidth;
      cell.classList.add("lock-shake");
      setTimeout(() => {
        if (cell.isConnected) cell.classList.remove("lock-shake");
      }, 300);
    }

    function findMatchRuns(board) {
      const runs = [];
      for (let r = 0; r < size; r++) {
        let c = 0;
        while (c < size) {
          const tile = isPlayable(r, c) ? board[r][c] : null;
          if (!tile || tile.special === "color") {
            c++;
            continue;
          }
          let end = c + 1;
          while (
            end < size &&
            isPlayable(r, end) &&
            board[r][end] &&
            board[r][end].special !== "color" &&
            board[r][end].type === tile.type
          ) {
            end++;
          }
          if (end - c >= 3) {
            const cells = [];
            for (let k = c; k < end; k++) cells.push({ r, c: k });
            runs.push({ orient: "h", type: tile.type, cells });
          }
          c = end;
        }
      }
      for (let c = 0; c < size; c++) {
        let r = 0;
        while (r < size) {
          const tile = isPlayable(r, c) ? board[r][c] : null;
          if (!tile || tile.special === "color") {
            r++;
            continue;
          }
          let end = r + 1;
          while (
            end < size &&
            isPlayable(end, c) &&
            board[end][c] &&
            board[end][c].special !== "color" &&
            board[end][c].type === tile.type
          ) {
            end++;
          }
          if (end - r >= 3) {
            const cells = [];
            for (let k = r; k < end; k++) cells.push({ r: k, c });
            runs.push({ orient: "v", type: tile.type, cells });
          }
          r = end;
        }
      }
      return runs;
    }

    function groupRuns(runs) {
      const groups = [];
      const used = new Array(runs.length).fill(false);

      function runsTouch(a, b) {
        if (a.type !== b.type) return false;
        for (const ca of a.cells) {
          for (const cb of b.cells) {
            if (ca.r === cb.r && ca.c === cb.c) return true;
          }
        }
        return false;
      }

      for (let i = 0; i < runs.length; i++) {
        if (used[i]) continue;
        used[i] = true;
        const queue = [runs[i]];
        const collected = [runs[i]];
        while (queue.length > 0) {
          const cur = queue.shift();
          for (let j = 0; j < runs.length; j++) {
            if (!used[j] && runsTouch(cur, runs[j])) {
              used[j] = true;
              queue.push(runs[j]);
              collected.push(runs[j]);
            }
          }
        }
        const cellMap = new Map();
        let hasH = false;
        let hasV = false;
        let maxRunLen = 0;
        for (const rn of collected) {
          if (rn.orient === "h") hasH = true;
          else hasV = true;
          if (rn.cells.length > maxRunLen) maxRunLen = rn.cells.length;
          for (const cell of rn.cells) {
            cellMap.set(`${cell.r},${cell.c}`, cell);
          }
        }
        groups.push({
          type: runs[i].type,
          cells: Array.from(cellMap.values()),
          hasH,
          hasV,
          maxRunLen,
          orient: hasH && !hasV ? "h" : "v",
        });
      }
      return groups;
    }

    function findValidMoves(board) {
      const moves = [];
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!isPlayable(r, c) || !board[r][c] || isLocked(r, c)) continue;
          const dirs = [
            [0, 1],
            [1, 0],
          ];
          for (const [dr, dc] of dirs) {
            const nr = r + dr;
            const nc = c + dc;
            if (!isPlayable(nr, nc) || !board[nr][nc] || isLocked(nr, nc)) continue;
            const a = board[r][c];
            const b = board[nr][nc];
            if (a.special === "color" || b.special === "color" || (a.special && b.special)) {
              moves.push([{ r, c }, { r: nr, c: nc }]);
              continue;
            }
            if (a.type === b.type) continue;
            board[r][c] = b;
            board[nr][nc] = a;
            const hasMatch = findMatchRuns(board).length > 0;
            board[r][c] = a;
            board[nr][nc] = b;
            if (hasMatch) {
              moves.push([{ r, c }, { r: nr, c: nc }]);
            }
          }
        }
      }
      return moves;
    }

    function buildInitialBoard() {
      const treatCount = cfg.treat_count || 5;
      for (let attempt = 0; attempt < 60; attempt++) {
        const b = Array.from({ length: size }, () => Array(size).fill(null));
        for (let r = 0; r < size; r++) {
          for (let c = 0; c < size; c++) {
            if (!isPlayable(r, c)) continue;
            const forbidden = new Set();
            if (c >= 2 && b[r][c - 1] && b[r][c - 2] && b[r][c - 1].type === b[r][c - 2].type) {
              forbidden.add(b[r][c - 1].type);
            }
            if (r >= 2 && b[r - 1][c] && b[r - 2][c] && b[r - 1][c].type === b[r - 2][c].type) {
              forbidden.add(b[r - 1][c].type);
            }
            const choices = [];
            for (let t = 0; t < treatCount; t++) {
              if (!forbidden.has(t)) choices.push(t);
            }
            const picked =
              choices.length > 0
                ? choices[Math.floor(Math.random() * choices.length)]
                : randomTreatType(treatCount);
            b[r][c] = makeTile(picked, null, 0);
          }
        }
        if (findValidMoves(b).length > 0) {
          return b;
        }
      }
      const b = Array.from({ length: size }, () => Array(size).fill(null));
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (isPlayable(r, c)) b[r][c] = makeTile((r * 2 + c) % treatCount, null, 0);
        }
      }
      return b;
    }

    function shuffleBoardInPlace() {
      const treatCount = cfg.treat_count || 5;
      const coords = [];
      const normalTypes = [];
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (isPlayable(r, c) && grid[r][c] && !grid[r][c].special && !isLocked(r, c)) {
            coords.push([r, c]);
            normalTypes.push(grid[r][c].type);
          }
        }
      }
      for (let attempt = 0; attempt < 35; attempt++) {
        for (let i = normalTypes.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = normalTypes[i];
          normalTypes[i] = normalTypes[j];
          normalTypes[j] = tmp;
        }
        coords.forEach(([r, c], idx) => {
          grid[r][c].type = normalTypes[idx];
        });
        if (findMatchRuns(grid).length === 0 && findValidMoves(grid).length > 0) {
          return;
        }
      }
      for (let attempt = 0; attempt < 40; attempt++) {
        for (const [r, c] of coords) {
          const forbidden = new Set();
          if (
            c >= 2 &&
            grid[r][c - 1] &&
            grid[r][c - 2] &&
            grid[r][c - 1].special !== "color" &&
            grid[r][c - 2].special !== "color" &&
            grid[r][c - 1].type === grid[r][c - 2].type
          ) {
            forbidden.add(grid[r][c - 1].type);
          }
          if (
            r >= 2 &&
            grid[r - 1][c] &&
            grid[r - 2][c] &&
            grid[r - 1][c].special !== "color" &&
            grid[r - 2][c].special !== "color" &&
            grid[r - 1][c].type === grid[r - 2][c].type
          ) {
            forbidden.add(grid[r - 1][c].type);
          }
          const choices = [];
          for (let t = 0; t < treatCount; t++) {
            if (!forbidden.has(t)) choices.push(t);
          }
          grid[r][c].type =
            choices.length > 0
              ? choices[Math.floor(Math.random() * choices.length)]
              : randomTreatType(treatCount);
        }
        if (findMatchRuns(grid).length === 0 && findValidMoves(grid).length > 0) {
          return;
        }
      }
      if (findValidMoves(grid).length === 0) {
        for (let r = 0; r < size; r++) {
          for (let c = 0; c + 2 < size; c++) {
            const p0 = isPlayable(r, c) && grid[r][c] && !grid[r][c].special && !isLocked(r, c);
            const p1 = isPlayable(r, c + 1) && grid[r][c + 1] && !grid[r][c + 1].special && !isLocked(r, c + 1);
            const p2 = isPlayable(r, c + 2) && grid[r][c + 2] && !grid[r][c + 2].special && !isLocked(r, c + 2);
            const pUp = isPlayable(r - 1, c + 2) && grid[r - 1][c + 2] && !grid[r - 1][c + 2].special && !isLocked(r - 1, c + 2);
            const pDn = isPlayable(r + 1, c + 2) && grid[r + 1][c + 2] && !grid[r + 1][c + 2].special && !isLocked(r + 1, c + 2);
            if (p0 && p1 && p2 && (pUp || pDn)) {
              const targetT = grid[r][c].type;
              const altT = (targetT + 1) % treatCount;
              grid[r][c + 1].type = targetT;
              grid[r][c + 2].type = altT;
              if (pUp) grid[r - 1][c + 2].type = targetT;
              else grid[r + 1][c + 2].type = targetT;
              if (findMatchRuns(grid).length === 0 && findValidMoves(grid).length > 0) return;
            }
          }
        }
      }
    }

    function initLevelFromConfig(levelCfg) {
      cfg = levelCfg;
      size = cfg.size || 6;
      mask = cfg.mask.map((row) => row.slice());
      ice = cfg.ice.map((row) => row.slice());
      locks = Array.isArray(cfg.locks)
        ? cfg.locks.map((row) => row.slice())
        : Array.from({ length: size }, () => Array(size).fill(0));
      movesLeft = cfg.moves || 20;
      score = 0;
      busy = false;
      levelEnded = false;
      savingVictory = false;
      selected = null;
      hintPair = null;
      malletMode = false;
      rulesOpen = false;
      goalsProgress = (cfg.goals || []).map((g) => ({
        ...g,
        current: 0,
      }));
      grid = buildInitialBoard();
      renderFullShell();
    }

    function clearHintDOM() {
      hintPair = null;
      overlayEl.querySelectorAll(".m3-cell.hinted").forEach((el) => el.classList.remove("hinted"));
    }

    function applyHintDOM() {
      overlayEl.querySelectorAll(".m3-cell.hinted").forEach((el) => el.classList.remove("hinted"));
      if (!hintPair) return;
      hintPair.forEach((p) => {
        const cell = overlayEl.querySelector(`.m3-cell[data-r="${p.r}"][data-c="${p.c}"]`);
        if (cell) cell.classList.add("hinted");
      });
    }

    function areAllGoalsComplete() {
      return goalsProgress.every((g) => g.current >= g.target);
    }

    function recordCollectedTreat(typeId) {
      for (const g of goalsProgress) {
        if (g.type === "treat" && g.treat_id === typeId && g.current < g.target) {
          g.current += 1;
        }
      }
    }

    function recordIceMelted() {
      for (const g of goalsProgress) {
        if (g.type === "ice" && g.current < g.target) {
          g.current += 1;
        }
      }
    }

    function recordLockBroken() {
      for (const g of goalsProgress) {
        if (g.type === "lock" && g.current < g.target) {
          g.current += 1;
        }
      }
    }

    function getStarMeterPercent() {
      const targetScore = Math.max(300, (cfg && cfg.target_score) || 600);
      return Math.min(100, Math.round((score / targetScore) * 100));
    }

    function renderGoalsHtml() {
      return goalsProgress
        .map((g, idx) => {
          const done = g.current >= g.target;
          const rem = Math.max(0, g.target - g.current);
          if (g.type === "ice") {
            return `
              <div class="m3-goal-pill ${done ? "done" : ""}" data-goal-idx="${idx}">
                <span class="m3-goal-icon is-ice">${icons.snowflake}</span>
                <span class="m3-goal-num">${done ? icons.check : rem}</span>
              </div>`;
          }
          if (g.type === "lock") {
            return `
              <div class="m3-goal-pill ${done ? "done" : ""}" data-goal-idx="${idx}">
                <span class="m3-goal-icon is-lock">${icons.lock}</span>
                <span class="m3-goal-num">${done ? icons.check : rem}</span>
              </div>`;
          }
          const tr = treats[g.treat_id] || DEFAULT_TREATS[0];
          return `
            <div class="m3-goal-pill ${done ? "done" : ""}" data-goal-idx="${idx}">
              <img class="m3-goal-img" src="${esc(tr.image_url)}" alt="${esc(tr.label)}" />
              <span class="m3-goal-num">${done ? icons.check : rem}</span>
            </div>`;
        })
        .join("");
    }

    function renderTileInnerHtml(tile) {
      if (!tile) return "";
      if (tile.special === "color") {
        return `
          <div class="m3-tile is-color-bomb" data-uid="${tile.uid}">
            <span class="m3-color-orb">
              ${icons.sparkleFilled}
            </span>
          </div>`;
      }
      const tr = treats[tile.type] || DEFAULT_TREATS[0];
      let badgeHtml = "";
      let spClass = "";
      if (tile.special === "striped_h") {
        spClass = "is-striped-h";
        badgeHtml = `<span class="m3-special-tag">${icons.arrowsH}</span>`;
      } else if (tile.special === "striped_v") {
        spClass = "is-striped-v";
        badgeHtml = `<span class="m3-special-tag">${icons.arrowsV}</span>`;
      } else if (tile.special === "bomb") {
        spClass = "is-bomb";
        badgeHtml = `<span class="m3-special-tag is-bomb-tag">${icons.bolt}</span>`;
      }
      return `
        <div class="m3-tile ${spClass}" data-uid="${tile.uid}" style="--tile-tint: ${tr.color};">
          <img src="${esc(tr.image_url)}" alt="${esc(tr.label)}" draggable="false" />
          ${badgeHtml}
        </div>`;
    }

    function renderBoardCellsHtml(cellStridePx) {
      const stride = cellStridePx || 52;
      let html = "";
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!isPlayable(r, c)) {
            html += `<div class="m3-cell is-void" data-r="${r}" data-c="${c}"></div>`;
            continue;
          }
          const iceLvl = ice[r][c] || 0;
          const locked = isLocked(r, c);
          const tile = grid[r][c];
          const isSel = !locked && selected && selected.r === r && selected.c === c;
          const iceCls = iceLvl === 2 ? "ice-2" : iceLvl === 1 ? "ice-1" : "";
          const dropRows = !locked && tile && tile.dropRows > 0 ? Math.min(size + 1, tile.dropRows) : 0;
          const dropPx = Math.round(dropRows * stride);
          const dropMs = Math.min(340, 185 + dropRows * 28);
          const dropStyle =
            dropRows > 0
              ? `style="--drop-px: -${dropPx}px; --drop-ms: ${dropMs}ms;"`
              : "";
          html += `
            <div class="m3-cell ${iceCls} ${locked ? "is-locked" : ""} ${isSel ? "selected" : ""} ${dropRows > 0 ? "dropping" : ""}" data-r="${r}" data-c="${c}" ${dropStyle}>
              ${iceLvl > 0 ? `<span class="m3-ice-pane level-${iceLvl}" aria-hidden="true">${icons.snowflake}</span>` : ""}
              ${renderTileInnerHtml(tile)}
              ${
                locked
                  ? `<span class="m3-lock-overlay" aria-hidden="true"><span class="m3-lock-badge">${icons.lock}</span></span>`
                  : ""
              }
            </div>`;
        }
      }
      return html;
    }

    function updateHudDOM() {
      const movesEl = overlayEl.querySelector("#m3-moves-val");
      const scoreEl = overlayEl.querySelector("#m3-score-val");
      const goalsEl = overlayEl.querySelector("#m3-goals-row");
      const movesPill = overlayEl.querySelector(".m3-moves-box");
      if (movesEl) movesEl.textContent = String(movesLeft);
      if (movesPill) movesPill.classList.toggle("low", movesLeft <= 4 && !levelEnded);
      if (scoreEl) scoreEl.textContent = String(score);
      if (goalsEl) {
        goalsEl.classList.toggle("is-triple", goalsProgress.length >= 3);
        goalsEl.innerHTML = renderGoalsHtml();
      }

      const pct = getStarMeterPercent();
      const fill = overlayEl.querySelector("#m3-star-meter-fill");
      if (fill) fill.style.width = `${pct}%`;
      const thresholds = [34, 67, 100];
      overlayEl.querySelectorAll("[data-star-pip]").forEach((pip, idx) => {
        pip.classList.toggle("lit", pct >= thresholds[idx]);
      });

      updateToolsDockDOM();
    }

    function updateToolsDockDOM() {
      const mBtn = overlayEl.querySelector("#m3-tool-mallet");
      const mBadge = overlayEl.querySelector("#m3-mallet-count");
      const sBtn = overlayEl.querySelector("#m3-tool-shuffle");
      const sBadge = overlayEl.querySelector("#m3-shuffle-count");
      const hBtn = overlayEl.querySelector("#m3-tool-hint");
      const hBadge = overlayEl.querySelector("#m3-hint-count");
      const boardWrap = overlayEl.querySelector(".m3-board-wrap");
      const banner = overlayEl.querySelector("#m3-mallet-banner");

      const mRem = toolsState.mallet.remaining;
      const sRem = toolsState.shuffle.remaining;
      const hRem = toolsState.hint.remaining;

      if (mBtn) {
        mBtn.classList.toggle("is-armed", malletMode);
        mBtn.classList.toggle("is-depleted", mRem <= 0 && !malletMode);
      }
      if (mBadge) mBadge.textContent = `×${mRem}`;
      if (sBtn) sBtn.classList.toggle("is-depleted", sRem <= 0);
      if (sBadge) sBadge.textContent = `×${sRem}`;
      if (hBtn) hBtn.classList.toggle("is-depleted", hRem <= 0);
      if (hBadge) hBadge.textContent = `×${hRem}`;
      if (boardWrap) boardWrap.classList.toggle("mallet-targeting", malletMode);
      if (banner) banner.classList.toggle("hidden", !malletMode);
    }

    function refreshBoardDOM() {
      const boardEl = overlayEl.querySelector("#m3-board");
      if (!boardEl) return;
      const cellStride = boardEl.clientWidth ? boardEl.clientWidth / size : 52;
      boardEl.innerHTML = renderBoardCellsHtml(cellStride);
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (grid[r][c]) grid[r][c].dropRows = 0;
        }
      }
      updateHudDOM();
    }

    function syncSelectionDOM() {
      overlayEl.querySelectorAll(".m3-cell.selected").forEach((el) => el.classList.remove("selected"));
      if (selected) {
        const cell = overlayEl.querySelector(`.m3-cell[data-r="${selected.r}"][data-c="${selected.c}"]`);
        if (cell) cell.classList.add("selected");
      }
    }

    // =========================================================================
    // Smooth 60fps GPU Swap, Particle Burst, Beam & Shockwave Animations
    // =========================================================================
    async function animateTileSwap(r1, c1, r2, c2, isValid) {
      const cellA = overlayEl.querySelector(`.m3-cell[data-r="${r1}"][data-c="${c1}"]`);
      const cellB = overlayEl.querySelector(`.m3-cell[data-r="${r2}"][data-c="${c2}"]`);
      const tileA = cellA ? cellA.querySelector(".m3-tile") : null;
      const tileB = cellB ? cellB.querySelector(".m3-tile") : null;
      if (!cellA || !cellB || !tileA || !tileB) {
        await sleep(110);
        return;
      }

      const rectA = cellA.getBoundingClientRect();
      const rectB = cellB.getBoundingClientRect();
      const dx = rectB.left - rectA.left;
      const dy = rectB.top - rectA.top;

      // Lift cells above neighbors during glide
      cellA.style.zIndex = "12";
      cellB.style.zIndex = "10";

      if (isValid) {
        tileA.style.transition = "transform 195ms cubic-bezier(0.22, 1, 0.36, 1)";
        tileB.style.transition = "transform 195ms cubic-bezier(0.22, 1, 0.36, 1)";
        // Force style flush so transition starts cleanly from (0,0)
        void tileA.offsetWidth;
        tileA.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(1.07)`;
        tileB.style.transform = `translate3d(${-dx}px, ${-dy}px, 0) scale(0.95)`;
        await sleep(205);
      } else {
        // Elastic invalid swap: slide 68% toward each other then smoothly glide back!
        tileA.style.transition = "transform 140ms cubic-bezier(0.25, 0.85, 0.45, 1)";
        tileB.style.transition = "transform 140ms cubic-bezier(0.25, 0.85, 0.45, 1)";
        void tileA.offsetWidth;
        tileA.style.transform = `translate3d(${dx * 0.68}px, ${dy * 0.68}px, 0) scale(1.04)`;
        tileB.style.transform = `translate3d(${-dx * 0.68}px, ${-dy * 0.68}px, 0) scale(0.96)`;
        await sleep(145);
        if (closed) return;
        haptic("impact", "soft");
        tileA.style.transition = "transform 185ms cubic-bezier(0.34, 1.45, 0.64, 1)";
        tileB.style.transition = "transform 185ms cubic-bezier(0.34, 1.45, 0.64, 1)";
        tileA.style.transform = "translate3d(0, 0, 0) scale(1)";
        tileB.style.transform = "translate3d(0, 0, 0) scale(1)";
        await sleep(190);
      }

      cellA.style.zIndex = "";
      cellB.style.zIndex = "";
      tileA.style.transition = "";
      tileB.style.transition = "";
      tileA.style.transform = "";
      tileB.style.transform = "";
    }

    function getCellCenterInFx(r, c) {
      const fx = overlayEl.querySelector("#m3-board-fx");
      const cell = overlayEl.querySelector(`.m3-cell[data-r="${r}"][data-c="${c}"]`);
      if (!fx || !cell) return null;
      const fxR = fx.getBoundingClientRect();
      const cR = cell.getBoundingClientRect();
      return {
        x: cR.left - fxR.left + cR.width / 2,
        y: cR.top - fxR.top + cR.height / 2,
        w: cR.width,
        h: cR.height,
        fxW: fxR.width,
        fxH: fxR.height,
      };
    }

    function spawnClearBurstFX(clearKeys, boosterFxList) {
      const fx = overlayEl.querySelector("#m3-board-fx");
      if (!fx) return;

      // Spawn booster beams & shockwaves
      (boosterFxList || []).forEach((bf) => {
        const pt = getCellCenterInFx(bf.r, bf.c);
        if (!pt) return;
        if (bf.kind === "striped_h") {
          const beam = document.createElement("span");
          beam.className = "m3-fx-beam is-h";
          beam.style.top = `${pt.y}px`;
          beam.style.setProperty("--fx-col", bf.color || "var(--accent)");
          fx.appendChild(beam);
          setTimeout(() => beam.remove(), 360);
        } else if (bf.kind === "striped_v") {
          const beam = document.createElement("span");
          beam.className = "m3-fx-beam is-v";
          beam.style.left = `${pt.x}px`;
          beam.style.setProperty("--fx-col", bf.color || "var(--accent)");
          fx.appendChild(beam);
          setTimeout(() => beam.remove(), 360);
        } else if (bf.kind === "bomb" || bf.kind === "mallet") {
          const ring = document.createElement("span");
          ring.className = `m3-fx-ring ${bf.kind === "mallet" ? "is-mallet" : ""}`;
          ring.style.left = `${pt.x}px`;
          ring.style.top = `${pt.y}px`;
          ring.style.setProperty("--fx-col", bf.color || "var(--accent)");
          fx.appendChild(ring);
          setTimeout(() => ring.remove(), 400);
        }
      });

      // Spawn pastel burst dots per cleared cell (capped cleanly for 60fps mobile perf)
      const keysArr = Array.from(clearKeys);
      const dotsPerCell = keysArr.length > 10 ? 2 : 4;
      keysArr.forEach((k) => {
        const [r, c] = k.split(",").map(Number);
        const pt = getCellCenterInFx(r, c);
        if (!pt) return;
        const tile = grid[r] && grid[r][c];
        const col =
          tile && tile.special === "color"
            ? "#b486e8"
            : tile && treats[tile.type]
              ? treats[tile.type].color
              : "#d78ba8";
        for (let i = 0; i < dotsPerCell; i++) {
          const ang = (Math.PI * 2 * i) / dotsPerCell + Math.random() * 0.7;
          const dist = 16 + Math.random() * 18;
          const dot = document.createElement("span");
          dot.className = "m3-fx-spark";
          dot.style.left = `${pt.x}px`;
          dot.style.top = `${pt.y}px`;
          dot.style.background = col;
          dot.style.setProperty("--dx", `${Math.round(Math.cos(ang) * dist)}px`);
          dot.style.setProperty("--dy", `${Math.round(Math.sin(ang) * dist)}px`);
          fx.appendChild(dot);
          setTimeout(() => dot.remove(), 420);
        }
        if (ice[r] && ice[r][c] > 0) {
          const shard = document.createElement("span");
          shard.className = "m3-fx-ice-shard";
          shard.style.left = `${pt.x}px`;
          shard.style.top = `${pt.y}px`;
          fx.appendChild(shard);
          setTimeout(() => shard.remove(), 420);
        }
        if (isLocked(r, c)) {
          const snap = document.createElement("span");
          snap.className = "m3-fx-lock-pop";
          snap.style.left = `${pt.x}px`;
          snap.style.top = `${pt.y}px`;
          fx.appendChild(snap);
          setTimeout(() => snap.remove(), 420);
        }
      });
    }

    function spawnBoardFeedback(text, isCombo = false) {
      const fx = overlayEl.querySelector("#m3-board-fx");
      if (!fx) return;
      const el = document.createElement("div");
      el.className = `m3-float-banner${isCombo ? " combo" : ""}`;
      el.textContent = text;
      fx.appendChild(el);
      setTimeout(() => {
        if (el.isConnected) el.remove();
      }, 950);
    }

    // =========================================================================
    // Rules & XP Modal Sheet
    // =========================================================================
    function renderRulesModalHtml() {
      const g = gameData;
      const pet = getPet ? getPet() : null;
      const partnerName = g.partner_name || "Партнёр";
      const capDone = g.rewarded_today >= g.rewarded_cap;

      return `
        <div class="m3-rules-card">
          <div class="m3-rules-head">
            <div class="m3-rules-title-row">
              <img src="${esc(TOOL_ASSETS.rules)}" alt="" class="m3-rules-icon" />
              <div>
                <h3 class="m3-rules-title">Правила и опыт</h3>
                <p class="m3-rules-sub">Мини-игра · ${g.total_levels} уровней по кругу</p>
              </div>
            </div>
            <button type="button" class="sheet-close-btn" id="m3-close-rules" aria-label="Закрыть">${icons.close}</button>
          </div>

          <div class="m3-rules-scroll">
            <div class="m3-rules-section">
              <div class="m3-rules-sec-title">Начисление опыта сегодня</div>
              <div class="m3-rules-xp-card">
                <div class="m3-rules-xp-row">
                  <span>Уровни с опытом (${g.rewarded_cap} в день на пару)</span>
                  <span class="m3-rules-badge ${capDone ? "done" : ""}">${g.rewarded_today}/${g.rewarded_cap} · +${g.xp_per_level} XP</span>
                </div>
                <div class="m3-rules-xp-row">
                  <span>Бонус дуэта (оба прошли ≥ 1 ур.)</span>
                  <span class="m3-rules-badge ${g.duet_done ? "done" : ""}">${g.duet_done ? "Получен +15 XP" : "+15 XP"}</span>
                </div>
                <div class="m3-rules-duet-status">
                  <span class="m3-duet-chip ${g.my_played_today ? "ok" : ""}">
                    ${g.my_played_today ? icons.check : icons.clock}
                    <span>Ты: ${g.my_played_today ? "сыграно" : "ждём 1 ур."}</span>
                  </span>
                  ${g.has_partner
          ? `<span class="m3-duet-chip ${g.partner_played_today ? "ok" : ""}">
                          ${g.partner_played_today ? icons.check : icons.clock}
                          <span>${esc(partnerName)}: ${g.partner_played_today ? "сыграно" : "ждём 1 ур."}</span>
                        </span>`
          : `<span class="m3-duet-chip"><span>Пригласите партнёра</span></span>`
        }
                </div>
                <p class="m3-rules-note">
                  Опыт начисляется активному питомцу${pet ? ` (<strong>${esc(pet.name)}</strong>, ур. ${pet.level})` : ""}. После лимита 3/3 можно играть дальше без ограничений ради рекорда и нового круга.
                </p>
                <div class="m3-rules-progress-line">
                  <span>Твой прогресс: <strong>Круг ${g.cycle} · Ур. ${g.current_level}/${g.total_levels}</strong></span>
                  ${g.has_partner ? `<span>${esc(partnerName)}: <strong>Ур. ${g.partner_level || 1}</strong></span>` : ""}
                </div>
              </div>
            </div>

            <div class="m3-rules-section">
              <div class="m3-rules-sec-title">Комбо и бустеры на поле</div>
              <div class="m3-rules-list">
                <div class="m3-help-item">
                  <span class="m3-help-badge">${icons.arrowsH}</span>
                  <span><strong>4 в ряд</strong> — полосатое угощение (убирает весь ряд или столбец)</span>
                </div>
                <div class="m3-help-item">
                  <span class="m3-help-badge is-bomb">${icons.bolt}</span>
                  <span><strong>Угол (L / T)</strong> — бомбочка (взрыв области 3×3 и растапливание льда)</span>
                </div>
                <div class="m3-help-item">
                  <span class="m3-help-badge is-star">${icons.sparkleFilled}</span>
                  <span><strong>5 в ряд</strong> — радужная звёздочка (собирает все фишки выбранного вида)</span>
                </div>
                <div class="m3-help-item">
                  <span class="m3-help-badge">${icons.sparkles}</span>
                  <span><strong>Два бустера рядом</strong> — поменяй их местами для супер-комбо!</span>
                </div>
                <div class="m3-help-item">
                  <span class="m3-help-badge is-lock">${icons.lock}</span>
                  <span><strong>Замочек (с 16 ур.)</strong> — фишку нельзя сдвинуть, но можно открыть, собрав с ней комбо 3+ в ряд, бустером или молоточком.</span>
                </div>
              </div>
            </div>

            <div class="m3-rules-section">
              <div class="m3-rules-sec-title">Помощники (обновляются раз в сутки в 00:00)</div>
              <div class="m3-rules-list">
                <div class="m3-help-item">
                  <img src="${esc(TOOL_ASSETS.mallet)}" alt="" class="m3-help-mini-img" />
                  <span><strong>Молоточек (осталось ${toolsState.mallet.remaining}/${toolsState.mallet.limit} на сегодня)</strong> — разбивает любую фишку или слой льда без траты хода.</span>
                </div>
                <div class="m3-help-item">
                  <img src="${esc(TOOL_ASSETS.shuffle)}" alt="" class="m3-help-mini-img" />
                  <span><strong>Перемешать (осталось ${toolsState.shuffle.remaining}/${toolsState.shuffle.limit} на сегодня)</strong> — плавно перемешивает поле без траты хода.</span>
                </div>
                <div class="m3-help-item">
                  <img src="${esc(TOOL_ASSETS.hint)}" alt="" class="m3-help-mini-img" />
                  <span><strong>Подсказка (осталось ${toolsState.hint.remaining}/${toolsState.hint.limit} на сегодня)</strong> — подсвечивает доступный ход (автоподсказки отключены).</span>
                </div>
              </div>
            </div>
          </div>

          <button type="button" class="btn btn-primary btn-block" id="m3-rules-ok-btn" style="margin-top: 12px;">Понятно, к игре</button>
        </div>
      `;
    }

    function openRulesModal() {
      if (rulesOpen) return;
      rulesOpen = true;
      const modal = overlayEl.querySelector("#m3-rules-modal");
      if (!modal) return;
      modal.innerHTML = renderRulesModalHtml();
      modal.classList.remove("hidden");

      const closeFn = () => {
        haptic("select");
        rulesOpen = false;
        modal.classList.add("hidden");
        modal.innerHTML = "";
      };
      modal.querySelector("#m3-close-rules").addEventListener("click", closeFn);
      modal.querySelector("#m3-rules-ok-btn").addEventListener("click", closeFn);
      modal.onclick = (ev) => {
        if (ev.target === modal) closeFn();
      };
    }

    // =========================================================================
    // Full Storybook Layout Rendering
    // =========================================================================
    function renderFullShell() {
      const g = gameData;
      const lvlRibbonText =
        g.cycle > 1
          ? `КРУГ ${g.cycle} · ${cfg.level}/${g.total_levels}`
          : `УРОВЕНЬ ${cfg.level} / ${g.total_levels}`;
      const chapterPct = Math.min(100, Math.max(4, Math.round((cfg.level / Math.max(1, g.total_levels)) * 100)));
      const capReached = g.rewarded_today >= g.rewarded_cap;
      const duetShort = g.duet_done
        ? "Дуэт +15 XP"
        : !g.has_partner
          ? "Дуэт +15 XP"
          : g.partner_played_today && !g.my_played_today
            ? "Дуэт ждёт +15 XP"
            : g.my_played_today
              ? "Ждём партнёра"
              : "Дуэт +15 XP";

      overlayEl.innerHTML = `
        <div class="m3-backdrop-art" aria-hidden="true"></div>
        <div class="m3-shell">
          <!-- Symmetric Storybook Header (Ribbon aligns cleanly between Telegram Fullscreen pills) -->
          <div class="m3-header-zone">
            <div class="m3-top-ribbon-slot">
              <div class="m3-ribbon">
                <span class="m3-ribbon-medal" aria-hidden="true">${icons.starFilled}</span>
                <div class="m3-ribbon-body">
                  <span class="m3-ribbon-lvl">${esc(lvlRibbonText)}</span>
                  <span class="m3-ribbon-track"><span class="m3-ribbon-fill" style="width: ${chapterPct}%;"></span></span>
                </div>
              </div>
            </div>

            <div class="m3-title-bar">
              <button type="button" class="m3-nav-circle is-back" id="m3-close-btn" aria-label="Вернуться">
                ${icons.chevronLeft}
              </button>
              <h2 class="m3-chapter-heading">${esc(cfg.chapter)}</h2>
              <button type="button" class="m3-nav-circle" id="m3-rules-top-btn" aria-label="Правила и опыт">
                ${icons.info}
              </button>
            </div>

            <button type="button" class="m3-status-strip" id="m3-status-strip-btn" aria-label="Подробнее об опыте">
              <span class="m3-strip-pill ${capReached ? "done" : ""}">
                ${icons.sparkleFilled}
                <span>Опыт: ${g.rewarded_today}/${g.rewarded_cap} (+${g.xp_per_level} XP)</span>
              </span>
              <span class="m3-strip-pill ${g.duet_done ? "done" : g.partner_played_today && !g.my_played_today ? "alert" : ""}">
                ${icons.users}
                <span>${esc(duetShort)}</span>
                ${g.duet_done ? icons.check : ""}
              </span>
            </button>
          </div>

          <!-- Center Stage: HUD + Warm-Framed Board -->
          <div class="m3-play-zone">
            <div class="m3-hud">
              <div class="m3-moves-box">
                <span class="m3-hud-corner-badge is-moves" aria-hidden="true">${icons.clock}</span>
                <span class="m3-hud-label">Ходы</span>
                <span class="m3-hud-val" id="m3-moves-val">${movesLeft}</span>
              </div>
              <div class="m3-goals-box">
                <span class="m3-hud-label">Цели</span>
                <div class="m3-goals-row ${goalsProgress.length >= 3 ? "is-triple" : ""}" id="m3-goals-row">${renderGoalsHtml()}</div>
              </div>
              <div class="m3-score-box">
                <span class="m3-hud-corner-badge is-score" aria-hidden="true">${icons.starFilled}</span>
                <span class="m3-hud-label">Очки</span>
                <span class="m3-hud-val" id="m3-score-val">${score}</span>
              </div>
            </div>

            <div class="m3-board-frame">
              <div class="m3-mallet-banner hidden" id="m3-mallet-banner">
                <span>Нажмите на фишку, льдинку или замочек</span>
                <button type="button" class="m3-mallet-cancel" id="m3-mallet-cancel">Отмена</button>
              </div>
              <div class="m3-board-wrap">
                <div class="m3-board size-${size}" id="m3-board" style="--grid-size: ${size};">
                  ${renderBoardCellsHtml(52)}
                </div>
                <div class="m3-board-fx" id="m3-board-fx" aria-hidden="true"></div>
                <div class="m3-result-modal hidden" id="m3-result-modal"></div>
              </div>
              <div class="m3-star-meter" aria-hidden="true">
                <div class="m3-star-meter-track">
                  <div class="m3-star-meter-fill" id="m3-star-meter-fill" style="width: 0%;"></div>
                </div>
                <div class="m3-star-pips">
                  <span class="m3-star-pip" data-star-pip="1">${icons.starFilled}</span>
                  <span class="m3-star-pip" data-star-pip="2">${icons.starFilled}</span>
                  <span class="m3-star-pip" data-star-pip="3">${icons.starFilled}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Cozy Storybook Bottom Helper Dock -->
          <div class="m3-dock-wrap">
            <div class="m3-dock-tag">Помощники</div>
            <div class="m3-dock-grid">
              <button type="button" class="m3-tool-btn is-warm" id="m3-tool-mallet">
                <span class="m3-tool-orb">
                  <img src="${esc(TOOL_ASSETS.mallet)}" alt="Молоточек" />
                  <span class="m3-tool-count" id="m3-mallet-count">×${toolsState.mallet.remaining}</span>
                </span>
                <span class="m3-tool-label">Молоточек</span>
              </button>

              <button type="button" class="m3-tool-btn is-sky" id="m3-tool-shuffle">
                <span class="m3-tool-orb">
                  <img src="${esc(TOOL_ASSETS.shuffle)}" alt="Перемешать" />
                  <span class="m3-tool-count" id="m3-shuffle-count">×${toolsState.shuffle.remaining}</span>
                </span>
                <span class="m3-tool-label">Мешать</span>
              </button>

              <button type="button" class="m3-tool-btn is-sun" id="m3-tool-hint">
                <span class="m3-tool-orb">
                  <img src="${esc(TOOL_ASSETS.hint)}" alt="Подсказка" />
                  <span class="m3-tool-count" id="m3-hint-count">×${toolsState.hint.remaining}</span>
                </span>
                <span class="m3-tool-label">Подсказка</span>
              </button>

              <button type="button" class="m3-tool-btn is-mint" id="m3-tool-restart">
                <span class="m3-tool-orb">
                  <img src="${esc(TOOL_ASSETS.restart)}" alt="Заново" />
                </span>
                <span class="m3-tool-label">Заново</span>
              </button>

              <button type="button" class="m3-tool-btn is-lavender" id="m3-tool-rules">
                <span class="m3-tool-orb">
                  <img src="${esc(TOOL_ASSETS.rules)}" alt="Правила" />
                </span>
                <span class="m3-tool-label">Правила</span>
              </button>
            </div>
          </div>
        </div>

        <div class="m3-rules-modal hidden" id="m3-rules-modal" role="dialog" aria-modal="true"></div>
      `;

      overlayEl.querySelector("#m3-close-btn").addEventListener("click", () => {
        haptic("select");
        closeOverlay();
      });

      const openRulesHandler = () => {
        haptic("select");
        openRulesModal();
      };
      overlayEl.querySelector("#m3-rules-top-btn").addEventListener("click", openRulesHandler);
      overlayEl.querySelector("#m3-status-strip-btn").addEventListener("click", openRulesHandler);
      overlayEl.querySelector("#m3-tool-rules").addEventListener("click", openRulesHandler);

      overlayEl.querySelector("#m3-tool-restart").addEventListener("click", () => {
        if (busy || savingVictory) return;
        haptic("impact", "light");
        initLevelFromConfig(cfg);
      });

      async function consumeServerTool(toolKey) {
        try {
          const res = await api.useMatch3Tool(toolKey);
          if (closed) return false;
          if (res && res.tools) {
            syncToolsState(res.tools);
            updateToolsDockDOM();
          }
          return true;
        } catch (err) {
          if (closed) return false;
          haptic("notify", "warning");
          showToast((err && err.message) || TOOL_EMPTY_TOAST[toolKey]);
          // Re-sync authoritative daily tool counts in background
          api.getMatch3().then((fresh) => {
            if (!closed && fresh && fresh.game && fresh.game.tools) {
              syncToolsState(fresh.game.tools);
              updateToolsDockDOM();
            }
          }).catch(() => { });
          return false;
        }
      }

      overlayEl.querySelector("#m3-tool-hint").addEventListener("click", async () => {
        if (busy || levelEnded) return;
        if (hintPair) {
          haptic("select");
          showToast("Подсказка уже подсвечена на поле");
          return;
        }
        if (toolsState.hint.remaining <= 0) {
          haptic("notify", "warning");
          showToast(TOOL_EMPTY_TOAST.hint);
          return;
        }
        malletMode = false;
        updateToolsDockDOM();
        const valid = findValidMoves(grid);
        if (valid.length === 0) {
          // Board has zero valid moves — free deadlock reshuffle without wasting a Hint charge
          await triggerAnimatedShuffle(true);
          return;
        }
        busy = true;
        const ok = await consumeServerTool("hint");
        if (closed) return;
        if (!ok) {
          busy = false;
          return;
        }
        haptic("select");
        hintPair = valid[0];
        applyHintDOM();
        busy = false;
      });

      overlayEl.querySelector("#m3-tool-shuffle").addEventListener("click", async () => {
        if (busy || levelEnded) return;
        if (toolsState.shuffle.remaining <= 0) {
          haptic("notify", "warning");
          showToast(TOOL_EMPTY_TOAST.shuffle);
          return;
        }
        malletMode = false;
        updateToolsDockDOM();
        busy = true;
        const ok = await consumeServerTool("shuffle");
        if (closed) return;
        if (!ok) {
          busy = false;
          return;
        }
        haptic("impact", "light");
        await runAnimatedShuffle(true);
      });

      overlayEl.querySelector("#m3-tool-mallet").addEventListener("click", () => {
        if (busy || levelEnded) return;
        if (toolsState.mallet.remaining <= 0 && !malletMode) {
          haptic("notify", "warning");
          showToast(TOOL_EMPTY_TOAST.mallet);
          return;
        }
        haptic("select");
        malletMode = !malletMode;
        selected = null;
        clearHintDOM();
        syncSelectionDOM();
        updateToolsDockDOM();
      });

      overlayEl.querySelector("#m3-mallet-cancel").addEventListener("click", () => {
        haptic("select");
        malletMode = false;
        updateToolsDockDOM();
      });

      const boardEl = overlayEl.querySelector("#m3-board");
      bindBoardPointerEvents(boardEl);
      updateHudDOM();
    }

    async function runAnimatedShuffle(showBanner) {
      clearHintDOM();
      selected = null;
      const boardEl = overlayEl.querySelector("#m3-board");
      if (showBanner) spawnBoardFeedback("Перемешиваем...", false);
      if (boardEl) boardEl.classList.add("shuffling");
      await sleep(190);
      if (closed) return;
      shuffleBoardInPlace();
      refreshBoardDOM();
      if (boardEl) {
        boardEl.classList.remove("shuffling");
        boardEl.classList.add("shuffle-pop");
        await sleep(230);
        if (boardEl) boardEl.classList.remove("shuffle-pop");
      }
      busy = false;
    }

    async function triggerAnimatedShuffle(showBanner) {
      if (busy || levelEnded) return;
      busy = true;
      await runAnimatedShuffle(showBanner);
    }

    async function useMalletOnCell(r, c) {
      if (busy || levelEnded || !isPlayable(r, c) || !grid[r][c]) return;
      if (toolsState.mallet.remaining <= 0) {
        malletMode = false;
        updateToolsDockDOM();
        haptic("notify", "warning");
        showToast(TOOL_EMPTY_TOAST.mallet);
        return;
      }
      busy = true;
      malletMode = false;
      clearHintDOM();
      updateToolsDockDOM();

      try {
        const res = await api.useMatch3Tool("mallet");
        if (closed) return;
        if (res && res.tools) {
          syncToolsState(res.tools);
          updateToolsDockDOM();
        }
      } catch (err) {
        if (closed) return;
        haptic("notify", "warning");
        showToast((err && err.message) || TOOL_EMPTY_TOAST.mallet);
        busy = false;
        api.getMatch3().then((fresh) => {
          if (!closed && fresh && fresh.game && fresh.game.tools) {
            syncToolsState(fresh.game.tools);
            updateToolsDockDOM();
          }
        }).catch(() => { });
        return;
      }

      haptic("impact", "medium");

      const clearKeys = new Set([`${r},${c}`]);
      const tile = grid[r][c];
      const col = tile && treats[tile.type] ? treats[tile.type].color : "#E5A53D";
      spawnClearBurstFX(clearKeys, [{ r, c, kind: "mallet", color: col }]);
      await executeClearSet(clearKeys, [], 1, null, true);
      await resolveAllCascades(null, null);
      if (closed) return;

      if (areAllGoalsComplete()) {
        levelEnded = true;
        await finishLevelVictory();
        return;
      }
      if (findValidMoves(grid).length === 0) {
        busy = false;
        await triggerAnimatedShuffle(true);
        return;
      }
      busy = false;
    }

    function bindBoardPointerEvents(boardEl) {
      function getCellFromEl(target) {
        const cell = target && target.closest ? target.closest(".m3-cell") : null;
        if (!cell || cell.classList.contains("is-void")) return null;
        const r = Number(cell.getAttribute("data-r"));
        const c = Number(cell.getAttribute("data-c"));
        if (!isPlayable(r, c)) return null;
        return { r, c };
      }

      boardEl.addEventListener("pointerdown", (ev) => {
        if (busy || levelEnded || rulesOpen) return;
        const pos = getCellFromEl(ev.target);
        if (!pos) return;
        ev.preventDefault();
        clearHintDOM();
        if (malletMode) {
          useMalletOnCell(pos.r, pos.c);
          return;
        }
        if (isLocked(pos.r, pos.c)) {
          selected = null;
          syncSelectionDOM();
          shakeLockedCell(pos.r, pos.c);
          return;
        }
        pointerState = {
          r: pos.r,
          c: pos.c,
          x: ev.clientX,
          y: ev.clientY,
          swiped: false,
          pointerId: ev.pointerId,
        };
        try {
          boardEl.setPointerCapture(ev.pointerId);
        } catch (_) { }
      });

      boardEl.addEventListener("pointermove", (ev) => {
        if (!pointerState || pointerState.swiped || busy || levelEnded || malletMode) return;
        const dx = ev.clientX - pointerState.x;
        const dy = ev.clientY - pointerState.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 16) return;
        pointerState.swiped = true;
        let dr = 0;
        let dc = 0;
        if (Math.abs(dx) >= Math.abs(dy)) dc = dx > 0 ? 1 : -1;
        else dr = dy > 0 ? 1 : -1;
        const nr = pointerState.r + dr;
        const nc = pointerState.c + dc;
        const sr = pointerState.r;
        const sc = pointerState.c;
        pointerState = null;
        selected = null;
        syncSelectionDOM();
        if (isPlayable(nr, nc)) {
          attemptSwap(sr, sc, nr, nc);
        }
      });

      function onPointerDone() {
        if (!pointerState) return;
        const { r, c, swiped } = pointerState;
        pointerState = null;
        if (swiped || busy || levelEnded || malletMode) return;
        handleCellTap(r, c);
      }

      boardEl.addEventListener("pointerup", onPointerDone);
      boardEl.addEventListener("pointercancel", () => {
        pointerState = null;
      });
    }

    function handleCellTap(r, c) {
      if (isLocked(r, c)) {
        selected = null;
        syncSelectionDOM();
        shakeLockedCell(r, c);
        return;
      }
      if (!selected) {
        selected = { r, c };
        haptic("select");
        syncSelectionDOM();
        return;
      }
      if (selected.r === r && selected.c === c) {
        selected = null;
        syncSelectionDOM();
        return;
      }
      const manhattan = Math.abs(selected.r - r) + Math.abs(selected.c - c);
      if (manhattan === 1) {
        const sr = selected.r;
        const sc = selected.c;
        selected = null;
        syncSelectionDOM();
        attemptSwap(sr, sc, r, c);
      } else {
        selected = { r, c };
        haptic("select");
        syncSelectionDOM();
      }
    }

    function expandSpecialClear(r, c, toClearSet, detonatedSet, boosterFxList) {
      const key = `${r},${c}`;
      if (detonatedSet.has(key)) return;
      const tile = isPlayable(r, c) ? grid[r][c] : null;
      if (!tile || !tile.special) return;
      detonatedSet.add(key);

      const col = tile.special === "color" ? "#A77ED9" : (treats[tile.type] && treats[tile.type].color) || "#d78ba8";
      const added = [];
      if (tile.special === "striped_h") {
        boosterFxList.push({ r, c, kind: "striped_h", color: col });
        for (let cc = 0; cc < size; cc++) {
          if (isPlayable(r, cc)) added.push([r, cc]);
        }
      } else if (tile.special === "striped_v") {
        boosterFxList.push({ r, c, kind: "striped_v", color: col });
        for (let rr = 0; rr < size; rr++) {
          if (isPlayable(rr, c)) added.push([rr, c]);
        }
      } else if (tile.special === "bomb") {
        boosterFxList.push({ r, c, kind: "bomb", color: col });
        for (let rr = r - 1; rr <= r + 1; rr++) {
          for (let cc = c - 1; cc <= c + 1; cc++) {
            if (isPlayable(rr, cc)) added.push([rr, cc]);
          }
        }
      } else if (tile.special === "color") {
        const counts = new Array(6).fill(0);
        for (let rr = 0; rr < size; rr++) {
          for (let cc = 0; cc < size; cc++) {
            if (isPlayable(rr, cc) && grid[rr][cc] && grid[rr][cc].special !== "color") {
              counts[grid[rr][cc].type]++;
            }
          }
        }
        let bestType = 0;
        for (let t = 1; t < 6; t++) if (counts[t] > counts[bestType]) bestType = t;
        for (let rr = 0; rr < size; rr++) {
          for (let cc = 0; cc < size; cc++) {
            if (isPlayable(rr, cc) && grid[rr][cc] && grid[rr][cc].special !== "color" && grid[rr][cc].type === bestType) {
              added.push([rr, cc]);
            }
          }
        }
      }

      for (const [nr, nc] of added) {
        const nk = `${nr},${nc}`;
        toClearSet.add(nk);
        if (grid[nr][nc] && grid[nr][nc].special && !detonatedSet.has(nk)) {
          expandSpecialClear(nr, nc, toClearSet, detonatedSet, boosterFxList);
        }
      }
    }

    async function animateClearingCells(clearKeys) {
      clearKeys.forEach((k) => {
        const [r, c] = k.split(",").map(Number);
        const cell = overlayEl.querySelector(`.m3-cell[data-r="${r}"][data-c="${c}"]`);
        if (cell) cell.classList.add("clearing");
      });
      await sleep(215);
    }

    function applyGravityAndRefill() {
      const treatCount = cfg.treat_count || 5;
      let maxDrop = 0;
      for (let c = 0; c < size; c++) {
        const playableRows = [];
        for (let r = size - 1; r >= 0; r--) {
          if (isPlayable(r, c) && !isLocked(r, c)) playableRows.push(r);
        }
        const surviving = [];
        for (const r of playableRows) {
          if (grid[r][c] !== null) {
            surviving.push({ tile: grid[r][c], fromRow: r });
          }
        }
        for (let i = 0; i < playableRows.length; i++) {
          const targetRow = playableRows[i];
          if (i < surviving.length) {
            const { tile, fromRow } = surviving[i];
            tile.dropRows = Math.max(0, targetRow - fromRow);
            if (tile.dropRows > maxDrop) maxDrop = tile.dropRows;
            grid[targetRow][c] = tile;
          } else {
            const spawnIndex = i - surviving.length + 1;
            const dRows = spawnIndex + 1;
            if (dRows > maxDrop) maxDrop = dRows;
            const newTile = makeTile(randomTreatType(treatCount), null, dRows);
            grid[targetRow][c] = newTile;
          }
        }
      }
      return maxDrop;
    }

    async function executeClearSet(clearKeys, spawns, comboStep, preDetonated = null, skipOwnBurstFx = false, extraBoosterFx = null) {
      const detonated = new Set(preDetonated || []);
      const boosterFxList = extraBoosterFx ? extraBoosterFx.slice() : [];
      Array.from(clearKeys).forEach((k) => {
        if (detonated.has(k)) return;
        const [r, c] = k.split(",").map(Number);
        if (grid[r][c] && grid[r][c].special) {
          expandSpecialClear(r, c, clearKeys, detonated, boosterFxList);
        }
      });

      if (!skipOwnBurstFx || boosterFxList.length > 0) {
        spawnClearBurstFX(clearKeys, boosterFxList);
      }
      await animateClearingCells(clearKeys);
      if (closed) return;

      let clearedCount = 0;
      const spawnMap = new Map();
      (spawns || []).forEach((sp) => spawnMap.set(`${sp.r},${sp.c}`, sp));

      clearKeys.forEach((k) => {
        const [r, c] = k.split(",").map(Number);
        if (!isPlayable(r, c)) return;
        const tile = grid[r][c];
        if (tile) {
          if (tile.special !== "color") {
            recordCollectedTreat(tile.type);
          }
          clearedCount += 1;
        }
        if (ice[r][c] > 0) {
          ice[r][c] -= 1;
          if (ice[r][c] === 0) {
            recordIceMelted();
          }
        }
        if (isLocked(r, c)) {
          locks[r][c] = 0;
          recordLockBroken();
        }
        const sp = spawnMap.get(k);
        if (sp) {
          grid[r][c] = makeTile(sp.type, sp.special, 0);
        } else {
          grid[r][c] = null;
        }
      });

      const mult = 1 + (comboStep - 1) * 0.5;
      const pts = Math.round(clearedCount * 20 * mult);
      score += pts;

      if (comboStep >= 2) {
        haptic("impact", "medium");
        spawnBoardFeedback(`Комбо ×${comboStep}! +${pts}`, true);
      } else if (clearedCount >= 5) {
        haptic("impact", "medium");
        spawnBoardFeedback(`Супер! +${pts}`, true);
      } else {
        haptic("impact", "light");
      }

      const maxDrop = applyGravityAndRefill();
      refreshBoardDOM();
      await sleep(Math.min(340, 210 + maxDrop * 22));
    }

    async function resolveAllCascades(pivotA, pivotB) {
      let comboStep = 1;
      while (!closed) {
        const runs = findMatchRuns(grid);
        if (runs.length === 0) break;
        const groups = groupRuns(runs);
        const clearKeys = new Set();
        const spawns = [];

        for (const grp of groups) {
          grp.cells.forEach((cell) => clearKeys.add(`${cell.r},${cell.c}`));

          let newSpecial = null;
          if (grp.maxRunLen >= 5) {
            newSpecial = "color";
          } else if (grp.hasH && grp.hasV && grp.cells.length >= 5) {
            newSpecial = "bomb";
          } else if (grp.maxRunLen === 4) {
            newSpecial = grp.orient === "h" ? "striped_v" : "striped_h";
          }

          if (newSpecial) {
            let pivot = grp.cells[Math.floor(grp.cells.length / 2)];
            if (pivotA && grp.cells.some((x) => x.r === pivotA.r && x.c === pivotA.c)) {
              pivot = pivotA;
            } else if (pivotB && grp.cells.some((x) => x.r === pivotB.r && x.c === pivotB.c)) {
              pivot = pivotB;
            }
            spawns.push({ r: pivot.r, c: pivot.c, type: grp.type, special: newSpecial });
          }
        }

        await executeClearSet(clearKeys, spawns, comboStep);
        pivotA = null;
        pivotB = null;
        comboStep += 1;
      }
    }

    async function handleSpecialPairSwap(r1, c1, r2, c2) {
      const a = grid[r1][c1];
      const b = grid[r2][c2];
      const clearKeys = new Set();
      const extraFx = [];

      if (a.special === "color" && b.special === "color") {
        for (let r = 0; r < size; r++) {
          for (let c = 0; c < size; c++) {
            if (isPlayable(r, c) && grid[r][c]) clearKeys.add(`${r},${c}`);
          }
        }
        extraFx.push({ r: r2, c: c2, kind: "bomb", color: "#A77ED9" });
        spawnBoardFeedback("Радужный взрыв!", true);
        await executeClearSet(clearKeys, [], 2, new Set([`${r1},${c1}`, `${r2},${c2}`]), false, extraFx);
        return true;
      }

      if (a.special === "color" || b.special === "color") {
        const bombPos = a.special === "color" ? { r: r1, c: c1 } : { r: r2, c: c2 };
        const other = a.special === "color" ? b : a;
        const targetType = other.type;
        clearKeys.add(`${bombPos.r},${bombPos.c}`);
        clearKeys.add(`${r1},${c1}`);
        clearKeys.add(`${r2},${c2}`);
        for (let r = 0; r < size; r++) {
          for (let c = 0; c < size; c++) {
            if (
              isPlayable(r, c) &&
              grid[r][c] &&
              grid[r][c].special !== "color" &&
              grid[r][c].type === targetType
            ) {
              if (other.special && other.special !== "color") {
                grid[r][c].special = other.special;
              }
              clearKeys.add(`${r},${c}`);
            }
          }
        }
        extraFx.push({ r: bombPos.r, c: bombPos.c, kind: "bomb", color: "#A77ED9" });
        spawnBoardFeedback("Звёздный сбор!", true);
        await executeClearSet(clearKeys, [], 2, new Set([`${bombPos.r},${bombPos.c}`]), false, extraFx);
        return true;
      }

      if (a.special && b.special) {
        const isAStriped = a.special === "striped_h" || a.special === "striped_v";
        const isBStriped = b.special === "striped_h" || b.special === "striped_v";
        if (isAStriped && isBStriped) {
          for (let k = 0; k < size; k++) {
            if (isPlayable(r2, k)) clearKeys.add(`${r2},${k}`);
            if (isPlayable(k, c2)) clearKeys.add(`${k},${c2}`);
          }
          extraFx.push({ r: r2, c: c2, kind: "striped_h", color: "#E26674" });
          extraFx.push({ r: r2, c: c2, kind: "striped_v", color: "#E26674" });
          spawnBoardFeedback("Крестовой луч!", true);
        } else if (a.special === "bomb" && b.special === "bomb") {
          for (let rr = r2 - 2; rr <= r2 + 2; rr++) {
            for (let cc = c2 - 2; cc <= c2 + 2; cc++) {
              if (isPlayable(rr, cc)) clearKeys.add(`${rr},${cc}`);
            }
          }
          extraFx.push({ r: r2, c: c2, kind: "bomb", color: "#E5A53D" });
          spawnBoardFeedback("Мега-бомба!", true);
        } else {
          for (let d = -1; d <= 1; d++) {
            if (r2 + d >= 0 && r2 + d < size) extraFx.push({ r: r2 + d, c: c2, kind: "striped_h", color: "#E5A53D" });
            if (c2 + d >= 0 && c2 + d < size) extraFx.push({ r: r2, c: c2 + d, kind: "striped_v", color: "#E5A53D" });
            for (let k = 0; k < size; k++) {
              if (isPlayable(r2 + d, k)) clearKeys.add(`${r2 + d},${k}`);
              if (isPlayable(k, c2 + d)) clearKeys.add(`${k},${c2 + d}`);
            }
          }
          spawnBoardFeedback("Тройной луч!", true);
        }
        clearKeys.add(`${r1},${c1}`);
        clearKeys.add(`${r2},${c2}`);
        await executeClearSet(clearKeys, [], 2, new Set([`${r1},${c1}`, `${r2},${c2}`]), false, extraFx);
        return true;
      }

      return false;
    }

    async function attemptSwap(r1, c1, r2, c2) {
      if (busy || levelEnded) return;
      if (!isPlayable(r1, c1) || !isPlayable(r2, c2)) return;
      if (!grid[r1][c1] || !grid[r2][c2]) return;
      if (isLocked(r1, c1) || isLocked(r2, c2)) {
        if (isLocked(r1, c1)) shakeLockedCell(r1, c1);
        if (isLocked(r2, c2)) shakeLockedCell(r2, c2);
        return;
      }

      busy = true;
      clearHintDOM();

      const t1 = grid[r1][c1];
      const t2 = grid[r2][c2];
      const isSpecialCombo =
        t1.special === "color" || t2.special === "color" || (t1.special && t2.special);

      // Test validity BEFORE mutating visible DOM so we play the exact right GPU glide animation!
      grid[r1][c1] = t2;
      grid[r2][c2] = t1;
      const runs = isSpecialCombo ? [] : findMatchRuns(grid);
      const isValid = isSpecialCombo || runs.length > 0;

      if (!isValid) {
        // Restore model immediately, play silky elastic slide-and-bounce-back animation
        grid[r1][c1] = t1;
        grid[r2][c2] = t2;
        await animateTileSwap(r1, c1, r2, c2, false);
        if (closed) return;
        busy = false;
        return;
      }

      // Valid move: play smooth 200ms glide of both tiles past each other, THEN swap DOM seamlessly
      haptic("impact", "light");
      await animateTileSwap(r1, c1, r2, c2, true);
      if (closed) return;

      movesLeft = Math.max(0, movesLeft - 1);
      refreshBoardDOM();

      if (isSpecialCombo) {
        await handleSpecialPairSwap(r1, c1, r2, c2);
        await resolveAllCascades(null, null);
      } else {
        await resolveAllCascades({ r: r1, c: c1 }, { r: r2, c: c2 });
      }

      if (closed) return;

      if (areAllGoalsComplete()) {
        levelEnded = true;
        await finishLevelVictory();
        return;
      }

      if (movesLeft <= 0) {
        levelEnded = true;
        busy = false;
        showDefeatModal();
        return;
      }

      if (findValidMoves(grid).length === 0) {
        busy = false;
        await triggerAnimatedShuffle(true);
        return;
      }

      busy = false;
    }

    async function finishLevelVictory() {
      savingVictory = true;
      busy = true;
      malletMode = false;
      updateToolsDockDOM();
      haptic("notify", "success");
      const bonusScore = movesLeft * 60;
      score += bonusScore;
      updateHudDOM();

      const stars = movesLeft >= 5 ? 3 : movesLeft >= 2 ? 2 : 1;
      const modal = overlayEl.querySelector("#m3-result-modal");
      if (!modal) {
        savingVictory = false;
        busy = false;
        return;
      }

      const wonLevel = cfg.level;
      const wonCycle = cfg.cycle;

      function renderVictoryModalSuccess(rw, pet) {
        const xpLines = [];
        if (rw && rw.level_xp > 0) {
          xpLines.push(`<span class="m3-xp-chip accent">+${rw.level_xp} XP за уровень</span>`);
        }
        if (rw && rw.duet_xp > 0) {
          xpLines.push(`<span class="m3-xp-chip duet">+${rw.duet_xp} XP Бонус дуэта</span>`);
        }
        if (xpLines.length === 0 && rw && !rw._recovered) {
          xpLines.push(`<span class="m3-xp-chip muted">Дневной лимит опыта 3/3 собран — играем ради рекорда</span>`);
        } else if (rw && rw._recovered) {
          xpLines.push(`<span class="m3-xp-chip accent">Результат уже сохранён на сервере</span>`);
        }

        const petPct = pet ? Math.min(100, Math.round((pet.xp / Math.max(1, pet.xp_needed)) * 100)) : 0;
        const petProgressHtml = pet
          ? `
            <div class="m3-pet-xp-box">
              <div class="m3-pet-xp-head">
                <span>${esc(pet.name)} · ур. ${pet.level}</span>
                <span>${pet.xp} / ${pet.xp_needed} XP</span>
              </div>
              <div class="xp-track"><div class="xp-fill" style="width: ${petPct}%;"></div></div>
              ${rw && rw.evolved
            ? `<div class="m3-evolved-note">Питомец повзрослел: ${esc(rw.new_stage_label)}!</div>`
            : rw && rw.leveled_up
              ? `<div class="m3-evolved-note">Новый уровень: ${rw.new_level}!</div>`
              : ""
          }
            </div>`
          : "";

        const cycleNote =
          rw && rw.cycle_completed
            ? `<div class="m3-cycle-banner">Все ${gameData.total_levels} уровней пройдены! Открыт Круг ${gameData.cycle}</div>`
            : "";

        modal.innerHTML = `
          <div class="m3-result-card">
            <div class="m3-stars-row">
              ${[1, 2, 3]
            .map((s) => `<span class="m3-star ${s <= stars ? "lit" : ""}">${icons.starFilled}</span>`)
            .join("")}
            </div>
            <h3 class="m3-result-title">Уровень ${wonLevel} пройден!</h3>
            <p class="m3-result-sub">Очки: <strong>${score}</strong></p>
            ${cycleNote}
            <div class="m3-xp-chips">${xpLines.join("")}</div>
            ${petProgressHtml}
            <div class="m3-result-actions">
              <button type="button" class="btn btn-primary btn-block" id="m3-next-level-btn">
                <span>Уровень ${gameData.level_config.level}${gameData.cycle > 1 ? ` (Круг ${gameData.cycle})` : ""}</span>
              </button>
              <button type="button" class="btn btn-soft btn-block" id="m3-finish-close-btn">Вернуться к питомцу</button>
            </div>
          </div>`;

        modal.querySelector("#m3-next-level-btn").addEventListener("click", () => {
          haptic("impact", "light");
          initLevelFromConfig(gameData.level_config);
        });
        modal.querySelector("#m3-finish-close-btn").addEventListener("click", () => {
          haptic("select");
          closeOverlay();
        });
      }

      async function submitVictoryOnce() {
        savingVictory = true;
        modal.classList.remove("hidden");
        modal.innerHTML = `
          <div class="m3-result-card">
            <div class="m3-stars-row">
              ${[1, 2, 3]
            .map((s) => `<span class="m3-star ${s <= stars ? "lit" : ""}">${icons.starFilled}</span>`)
            .join("")}
            </div>
            <h3 class="m3-result-title">Уровень ${wonLevel} пройден!</h3>
            <p class="m3-result-sub">Очки: <strong>${score}</strong>${bonusScore > 0 ? ` (+${bonusScore} за ходы)` : ""}</p>
            <div class="m3-result-saving">Начисляем награду питомцу...</div>
          </div>`;

        try {
          const res = await api.completeMatch3Level({
            level: wonLevel,
            cycle: wonCycle,
            score,
            moves_left: movesLeft,
            stars,
          });
          if (closed) return;
          gameData = res.game;
          syncToolsState(gameData && gameData.tools);
          if (onStateUpdated) onStateUpdated(res);
          savingVictory = false;
          busy = false;
          renderVictoryModalSuccess(res.reward || {}, res.pet || (getPet ? getPet() : null));
        } catch (err) {
          if (closed) return;
          try {
            const [freshGame, freshPet] = await Promise.all([api.getMatch3(), api.getPet()]);
            if (closed) return;
            if (
              freshGame &&
              freshGame.game &&
              (freshGame.game.current_level !== wonLevel || freshGame.game.cycle !== wonCycle)
            ) {
              gameData = freshGame.game;
              const syncedPet = freshPet && freshPet.pet ? freshPet.pet : getPet ? getPet() : null;
              if (onStateUpdated) onStateUpdated({ game: gameData, pet: syncedPet });
              savingVictory = false;
              busy = false;
              renderVictoryModalSuccess({ _recovered: true }, syncedPet);
              return;
            }
          } catch (_) {
            // Still offline / transient error
          }

          savingVictory = false;
          busy = false;
          showToast(err.message || "Не удалось сохранить результат");
          modal.innerHTML = `
            <div class="m3-result-card">
              <div class="m3-stars-row">
                ${[1, 2, 3]
              .map((s) => `<span class="m3-star ${s <= stars ? "lit" : ""}">${icons.starFilled}</span>`)
              .join("")}
              </div>
              <h3 class="m3-result-title">Уровень ${wonLevel} пройден!</h3>
              <p class="m3-result-sub">Связь прервалась при сохранении. Победа не пропала — нажмите «Повторить».</p>
              <div class="m3-result-actions">
                <button type="button" class="btn btn-primary btn-block" id="m3-retry-save-btn">Повторить сохранение</button>
                <button type="button" class="btn btn-soft btn-block" id="m3-retry-save-close">Выйти</button>
              </div>
            </div>`;
          modal.querySelector("#m3-retry-save-btn").addEventListener("click", () => {
            haptic("select");
            submitVictoryOnce();
          });
          modal.querySelector("#m3-retry-save-close").addEventListener("click", () => {
            haptic("select");
            closeOverlay();
          });
        }
      }

      await submitVictoryOnce();
    }

    function showDefeatModal() {
      haptic("notify", "warning");
      malletMode = false;
      updateToolsDockDOM();
      const modal = overlayEl.querySelector("#m3-result-modal");
      if (!modal) return;
      modal.classList.remove("hidden");
      modal.innerHTML = `
        <div class="m3-result-card">
          <h3 class="m3-result-title">Ходы закончились</h3>
          <p class="m3-result-sub">Почти получилось! Попробуем ещё раз — попытки бесконечные.</p>
          <div class="m3-result-actions">
            <button type="button" class="btn btn-primary btn-block" id="m3-retry-btn">Попробовать снова</button>
            <button type="button" class="btn btn-soft btn-block" id="m3-defeat-close-btn">Выйти</button>
          </div>
        </div>`;
      modal.querySelector("#m3-retry-btn").addEventListener("click", () => {
        haptic("impact", "light");
        initLevelFromConfig(cfg);
      });
      modal.querySelector("#m3-defeat-close-btn").addEventListener("click", () => {
        haptic("select");
        closeOverlay();
      });
    }

    api
      .getMatch3()
      .then((res) => {
        if (closed) return;
        gameData = res.game;
        syncToolsState(gameData && gameData.tools);
        treats = Array.isArray(gameData.treats) && gameData.treats.length >= 6 ? gameData.treats : DEFAULT_TREATS;
        preloadSprites(treats);
        initLevelFromConfig(gameData.level_config);
      })
      .catch((err) => {
        if (closed) return;
        showToast(err.message || "Не удалось открыть игру");
        closeOverlay();
      });
  }

  window.HedgeMatch3 = {
    open: openMatch3Overlay,
  };
})();
