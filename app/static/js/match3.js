/* Match-3 Mini-Game: 'Угощения для питомца' (60 Looping Levels, Strictly Zero Emojis) */
(function () {
  const DEFAULT_TREATS = [
    { id: 0, key: "berry", label: "Клубничка", image_url: "/static/assets/treats/berry.webp", color: "#E26674" },
    { id: 1, key: "honey", label: "Печенье", image_url: "/static/assets/treats/honey.webp", color: "#E5A53D" },
    { id: 2, key: "apple", label: "Яблочко", image_url: "/static/assets/treats/apple.webp", color: "#5EAD72" },
    { id: 3, key: "milk", label: "Молочко", image_url: "/static/assets/treats/milk.webp", color: "#64A7D8" },
    { id: 4, key: "candy", label: "Конфетка", image_url: "/static/assets/treats/candy.webp", color: "#A77ED9" },
    { id: 5, key: "acorn", label: "Орешек", image_url: "/static/assets/treats/acorn.webp", color: "#B87E52" },
  ];

  let nextTileUid = 1;

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function preloadTreatSprites(treats) {
    (treats || DEFAULT_TREATS).forEach((t) => {
      if (t && t.image_url) {
        const img = new Image();
        img.decoding = "async";
        img.src = t.image_url;
      }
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

    preloadTreatSprites(DEFAULT_TREATS);

    let closed = false;
    let gameData = null;
    let treats = DEFAULT_TREATS;
    let cfg = null;
    let size = 6;
    let mask = [];
    let ice = [];
    let grid = [];
    let movesLeft = 0;
    let score = 0;
    let goalsProgress = [];
    let busy = false;
    let levelEnded = false;
    let savingVictory = false;
    let selected = null;
    let hintPair = null;
    let hintTimer = null;
    let helpOpen = false;
    let pointerState = null;

    function clearHintTimer() {
      if (hintTimer) {
        clearTimeout(hintTimer);
        hintTimer = null;
      }
    }

    function closeOverlay() {
      closed = true;
      clearHintTimer();
      overlayEl.classList.add("hidden");
      overlayEl.innerHTML = "";
      document.body.classList.remove("game-open");
    }

    overlayEl.classList.remove("hidden");
    document.body.classList.add("game-open");
    overlayEl.innerHTML = `
      <div class="m3-shell">
        <div class="m3-topbar">
          <div class="m3-title-col">
            <span class="m3-title">Угощения для питомца</span>
            <span class="m3-subtitle">Загружаем уровень...</span>
          </div>
          <button type="button" class="m3-icon-btn" id="m3-close-loading" aria-label="Закрыть">${icons.close}</button>
        </div>
        <div class="m3-loading-box">
          <div class="m3-loading-spinner"></div>
          <span>Готовим угощения...</span>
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
      return r >= 0 && r < size && c >= 0 && c < size && mask[r][c] === 1;
    }

    function findMatchRuns(board) {
      const runs = [];
      // Horizontal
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
      // Vertical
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
      // Merge intersecting runs of same treat type into connected groups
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
          if (!isPlayable(r, c) || !board[r][c]) continue;
          const dirs = [
            [0, 1],
            [1, 0],
          ];
          for (const [dr, dc] of dirs) {
            const nr = r + dr;
            const nc = c + dc;
            if (!isPlayable(nr, nc) || !board[nr][nc]) continue;
            const a = board[r][c];
            const b = board[nr][nc];
            // Any swap involving a color bomb or two specials is always valid!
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
      // Fallback: build simple non-matching board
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
          if (isPlayable(r, c) && grid[r][c] && !grid[r][c].special) {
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
      // Match-free regeneration fallback (preserving existing special boosters on the board)
      for (let attempt = 0; attempt < 40; attempt++) {
        for (const [r, c] of coords) {
          const forbidden = new Set();
          if (c >= 2 && grid[r][c - 1] && grid[r][c - 2] && grid[r][c - 1].special !== "color" && grid[r][c - 2].special !== "color" && grid[r][c - 1].type === grid[r][c - 2].type) {
            forbidden.add(grid[r][c - 1].type);
          }
          if (r >= 2 && grid[r - 1][c] && grid[r - 2][c] && grid[r - 1][c].special !== "color" && grid[r - 2][c].special !== "color" && grid[r - 1][c].type === grid[r - 2][c].type) {
            forbidden.add(grid[r - 1][c].type);
          }
          const choices = [];
          for (let t = 0; t < treatCount; t++) {
            if (!forbidden.has(t)) choices.push(t);
          }
          grid[r][c].type = choices.length > 0
            ? choices[Math.floor(Math.random() * choices.length)]
            : randomTreatType(treatCount);
        }
        if (findMatchRuns(grid).length === 0 && findValidMoves(grid).length > 0) {
          return;
        }
      }
      // Absolute last-resort guarantee: inject a valid 1-swap match on normal cells if still no moves
      if (findValidMoves(grid).length === 0) {
        for (let r = 0; r < size; r++) {
          for (let c = 0; c + 2 < size; c++) {
            const p0 = isPlayable(r, c) && grid[r][c] && !grid[r][c].special;
            const p1 = isPlayable(r, c + 1) && grid[r][c + 1] && !grid[r][c + 1].special;
            const p2 = isPlayable(r, c + 2) && grid[r][c + 2] && !grid[r][c + 2].special;
            const pUp = isPlayable(r - 1, c + 2) && grid[r - 1][c + 2] && !grid[r - 1][c + 2].special;
            const pDn = isPlayable(r + 1, c + 2) && grid[r + 1][c + 2] && !grid[r + 1][c + 2].special;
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
      movesLeft = cfg.moves || 20;
      score = 0;
      busy = false;
      levelEnded = false;
      savingVictory = false;
      selected = null;
      hintPair = null;
      goalsProgress = (cfg.goals || []).map((g) => ({
        ...g,
        current: 0,
      }));
      grid = buildInitialBoard();
      renderFullShell();
      scheduleHint();
    }

    function scheduleHint() {
      clearHintTimer();
      hintPair = null;
      if (closed || levelEnded || busy) return;
      hintTimer = setTimeout(() => {
        if (closed || levelEnded || busy) return;
        const valid = findValidMoves(grid);
        if (valid.length > 0) {
          hintPair = valid[0];
          applyHintDOM();
        }
      }, 4600);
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

    function renderBoardCellsHtml() {
      let html = "";
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!isPlayable(r, c)) {
            html += `<div class="m3-cell is-void" data-r="${r}" data-c="${c}"></div>`;
            continue;
          }
          const iceLvl = ice[r][c] || 0;
          const tile = grid[r][c];
          const isSel = selected && selected.r === r && selected.c === c;
          const iceCls = iceLvl === 2 ? "ice-2" : iceLvl === 1 ? "ice-1" : "";
          const dropStyle =
            tile && tile.dropRows > 0
              ? `style="--drop-rows: ${Math.min(size, tile.dropRows)};"`
              : "";
          html += `
            <div class="m3-cell ${iceCls} ${isSel ? "selected" : ""} ${tile && tile.dropRows > 0 ? "dropping" : ""}" data-r="${r}" data-c="${c}" ${dropStyle}>
              ${iceLvl > 0 ? `<span class="m3-ice-pane level-${iceLvl}" aria-hidden="true">${icons.snowflake}</span>` : ""}
              ${renderTileInnerHtml(tile)}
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
      if (goalsEl) goalsEl.innerHTML = renderGoalsHtml();
    }

    function refreshBoardDOM() {
      const boardEl = overlayEl.querySelector("#m3-board");
      if (!boardEl) return;
      boardEl.innerHTML = renderBoardCellsHtml();
      // Reset dropRows flags after render
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (grid[r][c]) grid[r][c].dropRows = 0;
        }
      }
      updateHudDOM();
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

    function renderFullShell() {
      const g = gameData;
      const cycleText = g.cycle > 1 ? `Круг ${g.cycle} · ` : "";
      const capReached = g.rewarded_today >= g.rewarded_cap;
      const duetText = g.duet_done
        ? "Бонус дуэта +15 XP получен"
        : !g.has_partner
          ? "Пригласите партнёра для бонуса дуэта"
          : g.my_played_today && !g.partner_played_today
            ? `Ждём 1 уровень от ${g.partner_name || "партнёра"} (+15 XP)`
            : !g.my_played_today && g.partner_played_today
              ? `${g.partner_name || "Партнёр"} уже сыграл(а) — пройди уровень (+15 XP)`
              : "Бонус дуэта +15 XP: пройдите по 1 уровню оба";

      overlayEl.innerHTML = `
        <div class="m3-shell">
          <div class="m3-topbar">
            <div class="m3-title-col">
              <div class="m3-level-badge">
                <span>${esc(cycleText)}Уровень ${cfg.level} / ${g.total_levels}</span>
                <span class="m3-chapter-dot"></span>
                <span>${esc(cfg.chapter)}</span>
              </div>
              <div class="m3-daily-bar">
                <span class="m3-daily-pill ${capReached ? "done" : ""}">
                  ${icons.sparkleFilled}
                  <span>Опыт сегодня: ${g.rewarded_today}/${g.rewarded_cap} (+${g.xp_per_level} XP)</span>
                </span>
                <span class="m3-daily-pill ${g.duet_done ? "done" : ""}">
                  ${icons.users}
                  <span>${esc(duetText)}</span>
                </span>
              </div>
            </div>
            <div class="m3-top-actions">
              <button type="button" class="m3-icon-btn" id="m3-help-btn" aria-label="Правила бустеров">${icons.sparkles}</button>
              <button type="button" class="m3-icon-btn" id="m3-restart-btn" aria-label="Начать уровень заново">${icons.rotateCw}</button>
              <button type="button" class="m3-icon-btn" id="m3-close-btn" aria-label="Закрыть">${icons.close}</button>
            </div>
          </div>

          <div class="m3-help-drawer ${helpOpen ? "" : "hidden"}" id="m3-help-drawer">
            <div class="m3-help-item">
              <span class="m3-help-badge">${icons.arrowsH}</span>
              <span><strong>4 в ряд</strong> — полосатое угощение (убирает ряд или столбец)</span>
            </div>
            <div class="m3-help-item">
              <span class="m3-help-badge is-bomb">${icons.bolt}</span>
              <span><strong>Угол (L / T)</strong> — бомбочка (взрывает область 3×3)</span>
            </div>
            <div class="m3-help-item">
              <span class="m3-help-badge is-star">${icons.sparkleFilled}</span>
              <span><strong>5 в ряд</strong> — звёздочка (собирает все угощения выбранного вида)</span>
            </div>
          </div>

          <div class="m3-hud">
            <div class="m3-moves-box">
              <span class="m3-hud-label">Ходы</span>
              <span class="m3-hud-val" id="m3-moves-val">${movesLeft}</span>
            </div>
            <div class="m3-goals-box">
              <span class="m3-hud-label">Цели</span>
              <div class="m3-goals-row" id="m3-goals-row">${renderGoalsHtml()}</div>
            </div>
            <div class="m3-score-box">
              <span class="m3-hud-label">Очки</span>
              <span class="m3-hud-val" id="m3-score-val">${score}</span>
            </div>
          </div>

          <div class="m3-board-wrap">
            <div class="m3-board size-${size}" id="m3-board" style="--grid-size: ${size};">
              ${renderBoardCellsHtml()}
            </div>
            <div class="m3-board-fx" id="m3-board-fx" aria-hidden="true"></div>
            <div class="m3-result-modal hidden" id="m3-result-modal"></div>
          </div>
        </div>
      `;

      overlayEl.querySelector("#m3-close-btn").addEventListener("click", () => {
        haptic("select");
        closeOverlay();
      });

      overlayEl.querySelector("#m3-restart-btn").addEventListener("click", () => {
        if (busy || savingVictory) return;
        haptic("impact", "light");
        initLevelFromConfig(cfg);
      });

      overlayEl.querySelector("#m3-help-btn").addEventListener("click", () => {
        haptic("select");
        helpOpen = !helpOpen;
        const dr = overlayEl.querySelector("#m3-help-drawer");
        if (dr) dr.classList.toggle("hidden", !helpOpen);
      });

      const boardEl = overlayEl.querySelector("#m3-board");
      bindBoardPointerEvents(boardEl);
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
        if (busy || levelEnded) return;
        const pos = getCellFromEl(ev.target);
        if (!pos) return;
        ev.preventDefault();
        clearHintTimer();
        clearHintDOM();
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
        } catch (_) {}
      });

      boardEl.addEventListener("pointermove", (ev) => {
        if (!pointerState || pointerState.swiped || busy || levelEnded) return;
        const dx = ev.clientX - pointerState.x;
        const dy = ev.clientY - pointerState.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 18) return;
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
        if (isPlayable(nr, nc)) {
          attemptSwap(sr, sc, nr, nc);
        } else {
          scheduleHint();
        }
      });

      function onPointerDone() {
        if (!pointerState) return;
        const { r, c, swiped } = pointerState;
        pointerState = null;
        if (swiped || busy || levelEnded) return;
        handleCellTap(r, c);
      }

      boardEl.addEventListener("pointerup", onPointerDone);
      boardEl.addEventListener("pointercancel", () => {
        pointerState = null;
        scheduleHint();
      });
    }

    function handleCellTap(r, c) {
      if (!selected) {
        selected = { r, c };
        haptic("select");
        refreshBoardDOM();
        scheduleHint();
        return;
      }
      if (selected.r === r && selected.c === c) {
        selected = null;
        refreshBoardDOM();
        scheduleHint();
        return;
      }
      const manhattan = Math.abs(selected.r - r) + Math.abs(selected.c - c);
      if (manhattan === 1) {
        const sr = selected.r;
        const sc = selected.c;
        selected = null;
        attemptSwap(sr, sc, r, c);
      } else {
        selected = { r, c };
        haptic("select");
        refreshBoardDOM();
        scheduleHint();
      }
    }

    function expandSpecialClear(r, c, toClearSet, detonatedSet) {
      const key = `${r},${c}`;
      if (detonatedSet.has(key)) return;
      const tile = isPlayable(r, c) ? grid[r][c] : null;
      if (!tile || !tile.special) return;
      detonatedSet.add(key);

      const added = [];
      if (tile.special === "striped_h") {
        for (let cc = 0; cc < size; cc++) {
          if (isPlayable(r, cc)) added.push([r, cc]);
        }
      } else if (tile.special === "striped_v") {
        for (let rr = 0; rr < size; rr++) {
          if (isPlayable(rr, c)) added.push([rr, c]);
        }
      } else if (tile.special === "bomb") {
        for (let rr = r - 1; rr <= r + 1; rr++) {
          for (let cc = c - 1; cc <= c + 1; cc++) {
            if (isPlayable(rr, cc)) added.push([rr, cc]);
          }
        }
      } else if (tile.special === "color") {
        // Pick most frequent treat color currently on board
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
          expandSpecialClear(nr, nc, toClearSet, detonatedSet);
        }
      }
    }

    async function animateClearingCells(clearKeys) {
      clearKeys.forEach((k) => {
        const [r, c] = k.split(",").map(Number);
        const cell = overlayEl.querySelector(`.m3-cell[data-r="${r}"][data-c="${c}"]`);
        if (cell) cell.classList.add("clearing");
      });
      await sleep(175);
    }

    function applyGravityAndRefill() {
      const treatCount = cfg.treat_count || 5;
      for (let c = 0; c < size; c++) {
        // Collect playable rows from bottom to top
        const playableRows = [];
        for (let r = size - 1; r >= 0; r--) {
          if (isPlayable(r, c)) playableRows.push(r);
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
            grid[targetRow][c] = tile;
          } else {
            const spawnIndex = i - surviving.length + 1;
            const newTile = makeTile(randomTreatType(treatCount), null, spawnIndex + 1);
            grid[targetRow][c] = newTile;
          }
        }
      }
    }

    async function executeClearSet(clearKeys, spawns, comboStep, preDetonated = null) {
      const detonated = new Set(preDetonated || []);
      // Chain-trigger any specials caught inside clearKeys (excluding already-handled swap sources)
      Array.from(clearKeys).forEach((k) => {
        if (detonated.has(k)) return;
        const [r, c] = k.split(",").map(Number);
        if (grid[r][c] && grid[r][c].special) {
          expandSpecialClear(r, c, clearKeys, detonated);
        }
      });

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

      applyGravityAndRefill();
      refreshBoardDOM();
      await sleep(210);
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

          // Decide whether this group creates a special booster
          let newSpecial = null;
          if (grp.maxRunLen >= 5) {
            newSpecial = "color";
          } else if (grp.hasH && grp.hasV && grp.cells.length >= 5) {
            newSpecial = "bomb";
          } else if (grp.maxRunLen === 4) {
            newSpecial = grp.orient === "h" ? "striped_v" : "striped_h";
          }

          if (newSpecial) {
            // Prefer the cell the user actually swapped into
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

      // Color bomb + Color bomb -> clear entire board!
      if (a.special === "color" && b.special === "color") {
        for (let r = 0; r < size; r++) {
          for (let c = 0; c < size; c++) {
            if (isPlayable(r, c) && grid[r][c]) clearKeys.add(`${r},${c}`);
          }
        }
        spawnBoardFeedback("Радужный взрыв!", true);
        await executeClearSet(clearKeys, [], 2, new Set([`${r1},${c1}`, `${r2},${c2}`]));
        return true;
      }

      // Color bomb + any tile (normal or special)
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
        spawnBoardFeedback("Звёздный сбор!", true);
        // Mark bombPos as already detonated so executeClearSet does NOT wipe a second unrelated color
        await executeClearSet(clearKeys, [], 2, new Set([`${bombPos.r},${bombPos.c}`]));
        return true;
      }

      // Two boosters swapped (striped/bomb combos)
      if (a.special && b.special) {
        const isAStriped = a.special === "striped_h" || a.special === "striped_v";
        const isBStriped = b.special === "striped_h" || b.special === "striped_v";
        if (isAStriped && isBStriped) {
          for (let k = 0; k < size; k++) {
            if (isPlayable(r2, k)) clearKeys.add(`${r2},${k}`);
            if (isPlayable(k, c2)) clearKeys.add(`${k},${c2}`);
          }
          spawnBoardFeedback("Крестовой луч!", true);
        } else if (a.special === "bomb" && b.special === "bomb") {
          for (let rr = r2 - 2; rr <= r2 + 2; rr++) {
            for (let cc = c2 - 2; cc <= c2 + 2; cc++) {
              if (isPlayable(rr, cc)) clearKeys.add(`${rr},${cc}`);
            }
          }
          spawnBoardFeedback("Мега-бомба!", true);
        } else {
          // Striped + Bomb -> 3 rows & 3 columns!
          for (let d = -1; d <= 1; d++) {
            for (let k = 0; k < size; k++) {
              if (isPlayable(r2 + d, k)) clearKeys.add(`${r2 + d},${k}`);
              if (isPlayable(k, c2 + d)) clearKeys.add(`${k},${c2 + d}`);
            }
          }
          spawnBoardFeedback("Тройной луч!", true);
        }
        clearKeys.add(`${r1},${c1}`);
        clearKeys.add(`${r2},${c2}`);
        await executeClearSet(clearKeys, [], 2, new Set([`${r1},${c1}`, `${r2},${c2}`]));
        return true;
      }

      return false;
    }

    async function attemptSwap(r1, c1, r2, c2) {
      if (busy || levelEnded) return;
      if (!isPlayable(r1, c1) || !isPlayable(r2, c2)) return;
      if (!grid[r1][c1] || !grid[r2][c2]) return;

      busy = true;
      clearHintTimer();
      clearHintDOM();

      // Swap tiles in model
      const t1 = grid[r1][c1];
      const t2 = grid[r2][c2];
      grid[r1][c1] = t2;
      grid[r2][c2] = t1;
      refreshBoardDOM();
      await sleep(110);
      if (closed) return;

      const isSpecialCombo =
        t1.special === "color" || t2.special === "color" || (t1.special && t2.special);
      const runs = isSpecialCombo ? [] : findMatchRuns(grid);

      if (!isSpecialCombo && runs.length === 0) {
        // Invalid swap — bounce back cleanly without spending a move
        haptic("impact", "soft");
        const cA = overlayEl.querySelector(`.m3-cell[data-r="${r1}"][data-c="${c1}"]`);
        const cB = overlayEl.querySelector(`.m3-cell[data-r="${r2}"][data-c="${c2}"]`);
        if (cA) cA.classList.add("shake");
        if (cB) cB.classList.add("shake");
        await sleep(160);
        grid[r1][c1] = t1;
        grid[r2][c2] = t2;
        refreshBoardDOM();
        busy = false;
        scheduleHint();
        return;
      }

      movesLeft = Math.max(0, movesLeft - 1);
      updateHudDOM();

      if (isSpecialCombo) {
        await handleSpecialPairSwap(r1, c1, r2, c2);
        await resolveAllCascades(null, null);
      } else {
        await resolveAllCascades({ r: r1, c: c1 }, { r: r2, c: c2 });
      }

      if (closed) return;

      // Check victory / defeat / dead-end shuffle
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
        spawnBoardFeedback("Перемешиваем...", false);
        await sleep(320);
        shuffleBoardInPlace();
        refreshBoardDOM();
      }

      busy = false;
      scheduleHint();
    }

    async function finishLevelVictory() {
      savingVictory = true;
      busy = true;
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
              ${
                rw && rw.evolved
                  ? `<div class="m3-evolved-note">Питомец повзрослел: ${esc(rw.new_stage_label)}!</div>`
                  : rw && rw.leveled_up
                    ? `<div class="m3-evolved-note">Новый уровень: ${rw.new_level}!</div>`
                    : ""
              }
            </div>`
          : "";

        const cycleNote =
          rw && rw.cycle_completed
            ? `<div class="m3-cycle-banner">Все 60 уровней пройдены! Открыт Круг ${gameData.cycle}</div>`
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
          if (onStateUpdated) onStateUpdated(res);
          savingVictory = false;
          busy = false;
          renderVictoryModalSuccess(res.reward || {}, res.pet || (getPet ? getPet() : null));
        } catch (err) {
          if (closed) return;
          // Check whether the request actually committed on server before response dropped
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
            // Still offline / transient error — keep the win and let user retry saving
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

    // Load initial server state
    api
      .getMatch3()
      .then((res) => {
        if (closed) return;
        gameData = res.game;
        treats = Array.isArray(gameData.treats) && gameData.treats.length >= 6 ? gameData.treats : DEFAULT_TREATS;
        preloadTreatSprites(treats);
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

