/* =====================================================================
   GAME LAUNCHER DRAWER + DOTS & BOXES (Blue vs Red)
   Zero-dependency SVG board • Pass & Play + Smart AI • Refresh Safe!
   ===================================================================== */

(() => {
  const ACTIVE_GAME_KEY = 'word_strike_active_game';
  const DB_SESSION_KEY = 'dots_boxes_session';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const PLAYER_META = [
    {
      id: 0,
      key: 'blue',
      emoji: '🔵',
      line: '#2563eb',
      lineGlow: '#60a5fa',
      fill: 'rgba(59, 130, 246, 0.24)',
      text: '#1d4ed8',
      border: '#3b82f6'
    },
    {
      id: 1,
      key: 'red',
      emoji: '🔴',
      line: '#dc2626',
      lineGlow: '#f87171',
      fill: 'rgba(239, 68, 68, 0.22)',
      text: '#b91c1c',
      border: '#ef4444'
    }
  ];

  const $ = (id) => document.getElementById(id);

  const els = {
    // Drawer
    strap: $('gamesMenuStrap'),
    backdrop: $('gamesDrawerBackdrop'),
    drawer: $('gamesDrawer'),
    closeDrawerBtn: $('closeGamesDrawerBtn'),
    navCards: () => document.querySelectorAll('.game-nav-card'),

    // Word Strike screens (to hide/restore cleanly)
    wsScreens: () => [
      $('lobbyScreen'),
      $('waitingRoomScreen'),
      $('gameScreen')
    ].filter(Boolean),

    // Dots & Boxes screens & controls
    lobbyScreen: $('dbLobbyScreen'),
    gameScreen: $('dbGameScreen'),
    modeGroup: $('dbModeGroup'),
    sizeGroup: $('dbSizeGroup'),
    aiDiffRow: $('dbAiDiffRow'),
    aiDiffGroup: $('dbAiDiffGroup'),
    nameP1: $('dbNameP1'),
    nameP2: $('dbNameP2'),
    nameP2Wrap: $('dbNameP2Wrap'),
    startBtn: $('dbStartBtn'),

    homeBtn: $('dbHomeBtn'),
    cardP1: $('dbCardP1'),
    cardP2: $('dbCardP2'),
    labelP1: $('dbLabelP1'),
    labelP2: $('dbLabelP2'),
    scoreP1: $('dbScoreP1'),
    scoreP2: $('dbScoreP2'),
    statusStrip: $('dbStatusStrip'),
    statusText: $('dbStatusText'),
    remainingChip: $('dbRemainingChip'),
    boardShell: $('dbBoardShell'),
    boardSvg: $('dbBoardSvg'),
    restartBtn: $('dbRestartBtn'),
    newMatchBtn: $('dbNewMatchBtn'),

    howToModal: $('dbHowToModal'),
    howToBtnLobby: $('dbHowToBtnLobby'),
    howToBtnGame: $('dbHowToBtnGame'),
    closeHowToBtn: $('closeDbHowToBtn'),
    gotItBtn: $('dbGotItBtn'),

    victoryModal: $('dbVictoryModal'),
    victoryTitle: $('dbVictoryTitle'),
    victoryStars: $('dbVictoryStars'),
    winnerBanner: $('dbWinnerBanner'),
    victoryStandings: $('dbVictoryStandings'),
    victoryHomeBtn: $('dbVictoryHomeBtn'),
    victoryReplayBtn: $('dbVictoryReplayBtn'),

    soundLobby: $('soundToggleDbLobby'),
    soundGame: $('soundToggleDbGame')
  };

  let activeGame = 'word_strike';
  let lastWordStrikeScreenId = 'lobbyScreen';
  let aiTimer = null;

  // Lobby configuration
  const config = {
    mode: 'local', // 'local' | 'ai'
    gridSize: 4,   // boxes per side (3..6)
    aiDifficulty: 'medium', // 'easy' | 'medium' | 'hard'
    names: ['Player 1', 'Player 2']
  };

  // Active match state
  let state = null;

  /* -------------------------------------------------------------------
     DRAWER & GAME SWITCHER
     ------------------------------------------------------------------- */
  function openDrawer() {
    els.drawer?.classList.add('open');
    els.drawer?.setAttribute('aria-hidden', 'false');
    els.strap?.classList.add('open');
    els.strap?.setAttribute('aria-expanded', 'true');
    if (els.backdrop) {
      els.backdrop.classList.remove('hidden');
      requestAnimationFrame(() => els.backdrop.classList.add('visible'));
    }
  }

  function closeDrawer() {
    els.drawer?.classList.remove('open');
    els.drawer?.setAttribute('aria-hidden', 'true');
    els.strap?.classList.remove('open');
    els.strap?.setAttribute('aria-expanded', 'false');
    if (els.backdrop) {
      els.backdrop.classList.remove('visible');
      setTimeout(() => {
        if (!els.drawer?.classList.contains('open')) {
          els.backdrop.classList.add('hidden');
        }
      }, 260);
    }
  }

  function updateDrawerActiveCard(gameId) {
    els.navCards().forEach((card) => {
      const isCurrent = card.dataset.game === gameId;
      card.classList.toggle('active', isCurrent);
      const badge = card.querySelector('.game-nav-badge');
      if (badge) {
        if (isCurrent) badge.textContent = 'PLAYING';
        else badge.textContent = card.dataset.game === 'dots_boxes' ? 'NEW' : 'OPEN';
      }
    });
  }

  function getSavedActiveGame() {
    try {
      const val = sessionStorage.getItem(ACTIVE_GAME_KEY);
      return val === 'dots_boxes' ? 'dots_boxes' : 'word_strike';
    } catch (_) {
      return 'word_strike';
    }
  }

  function saveActiveGame(gameId) {
    try {
      sessionStorage.setItem(ACTIVE_GAME_KEY, gameId);
    } catch (_) {}
  }

  function switchGame(gameId, opts = {}) {
    if (gameId !== 'word_strike' && gameId !== 'dots_boxes') return;
    activeGame = gameId;
    saveActiveGame(gameId);
    updateDrawerActiveCard(gameId);
    if (!opts.skipCloseDrawer) closeDrawer();

    if (gameId === 'dots_boxes') {
      // Remember which Word Strike screen was visible so we can restore it on switch back
      const currentWs = els.wsScreens().find(s => s.classList.contains('active'));
      if (currentWs) lastWordStrikeScreenId = currentWs.id;
      els.wsScreens().forEach(s => s.classList.remove('active'));
      document.title = 'Dots & Boxes — Connect & Claim';

      // Close any open Word Strike modals
      ['customGameModal', 'onlineGameModal', 'toolsModal', 'letterPickerModal', 'shopModal', 'victoryModal', 'howToModal', 'settingsModal']
        .forEach(id => $(id)?.classList.add('hidden'));

      syncSoundUI();
      if (state && !state.gameOver && !opts.forceLobby) {
        showDbScreen(els.gameScreen);
        renderBoard();
        renderHud();
        scheduleAiIfNeeded();
      } else {
        showDbScreen(els.lobbyScreen);
      }
      saveDbSession();
    } else {
      // Switch back to Word Strike
      clearAiTimer();
      els.lobbyScreen?.classList.remove('active');
      els.gameScreen?.classList.remove('active');
      els.howToModal?.classList.add('hidden');
      els.victoryModal?.classList.add('hidden');
      document.title = 'Word Strike — 5×5 Drop & Strike Word Game';

      const targetScreen = $(lastWordStrikeScreenId) || $('lobbyScreen');
      els.wsScreens().forEach(s => s.classList.toggle('active', s === targetScreen));
    }
  }

  function showDbScreen(screenEl) {
    [els.lobbyScreen, els.gameScreen].forEach(s => s?.classList.remove('active'));
    screenEl?.classList.add('active');
  }

  function syncSoundUI() {
    if (!window.SoundFX) return;
    const glyph = SoundFX.isEnabled() ? '🔊' : '🔇';
    if (els.soundLobby) {
      const g = els.soundLobby.querySelector('.icon-glyph');
      if (g) g.textContent = glyph;
    }
    if (els.soundGame) {
      const g = els.soundGame.querySelector('.icon-glyph');
      if (g) g.textContent = glyph;
    }
  }

  function toggleSound() {
    if (!window.SoundFX) return;
    const next = !SoundFX.isEnabled();
    SoundFX.setEnabled(next);
    try {
      const saved = JSON.parse(localStorage.getItem('word_strike_settings') || '{}');
      saved.sound = next;
      localStorage.setItem('word_strike_settings', JSON.stringify(saved));
    } catch (_) {}
    // Keep Word Strike icons synced too
    ['soundToggleLobby', 'soundToggleGame'].forEach(id => {
      const btn = $(id);
      const glyph = btn?.querySelector('.icon-glyph');
      if (glyph) glyph.textContent = next ? '🔊' : '🔇';
    });
    const settingSound = $('settingSound');
    if (settingSound) settingSound.checked = next;
    syncSoundUI();
    if (next) SoundFX.click();
  }

  /* -------------------------------------------------------------------
     SESSION PERSISTENCE (Refresh Safe!)
     ------------------------------------------------------------------- */
  function saveDbSession() {
    try {
      const screen = (state && els.gameScreen?.classList.contains('active') && !state.gameOver)
        ? 'game'
        : 'lobby';
      sessionStorage.setItem(DB_SESSION_KEY, JSON.stringify({
        screen,
        config: {
          ...config,
          names: [...config.names]
        },
        state: screen === 'game' ? state : null
      }));
    } catch (_) {}
  }

  function loadDbSession() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(DB_SESSION_KEY) || 'null');
      if (!saved || typeof saved !== 'object') return false;

      if (saved.config) {
        config.mode = saved.config.mode === 'ai' ? 'ai' : 'local';
        config.gridSize = Math.max(3, Math.min(6, Number(saved.config.gridSize) || 4));
        config.aiDifficulty = ['easy', 'medium', 'hard'].includes(saved.config.aiDifficulty)
          ? saved.config.aiDifficulty
          : 'medium';
        if (Array.isArray(saved.config.names)) {
          config.names = [
            String(saved.config.names[0] || 'Player 1').slice(0, 12),
            String(saved.config.names[1] || 'Player 2').slice(0, 12)
          ];
        }
        syncSetupUI();
      }

      if (saved.screen === 'game' && saved.state && Array.isArray(saved.state.hLines) && Array.isArray(saved.state.vLines) && Array.isArray(saved.state.boxes)) {
        state = saved.state;
        return true;
      }
      return false;
    } catch (_) {
      return false;
    }
  }

  /* -------------------------------------------------------------------
     SETUP UI HELPERS
     ------------------------------------------------------------------- */
  function syncSetupUI() {
    els.modeGroup?.querySelectorAll('button').forEach(b => {
      b.classList.toggle('active', b.dataset.value === config.mode);
    });
    els.sizeGroup?.querySelectorAll('button').forEach(b => {
      b.classList.toggle('active', Number(b.dataset.value) === config.gridSize);
    });
    els.aiDiffGroup?.querySelectorAll('button').forEach(b => {
      b.classList.toggle('active', b.dataset.value === config.aiDifficulty);
    });
    els.aiDiffRow?.classList.toggle('hidden', config.mode !== 'ai');
    els.nameP2Wrap?.classList.toggle('hidden', config.mode === 'ai');
    if (els.nameP1) els.nameP1.value = config.names[0] || 'Player 1';
    if (els.nameP2) els.nameP2.value = config.names[1] || 'Player 2';
  }

  function aiLabel(diff) {
    if (diff === 'easy') return 'Bot Chill';
    if (diff === 'hard') return 'Bot Master';
    return 'Bot Clever';
  }

  /* -------------------------------------------------------------------
     GAME ENGINE
     ------------------------------------------------------------------- */
  function clearAiTimer() {
    if (aiTimer) {
      clearTimeout(aiTimer);
      aiTimer = null;
    }
  }

  function make2D(rows, cols, fillVal = null) {
    return Array.from({ length: rows }, () => Array(cols).fill(fillVal));
  }

  function createGame() {
    clearAiTimer();
    const n = config.gridSize;
    const p1Name = (els.nameP1?.value || config.names[0] || 'Player 1').trim() || 'Player 1';
    const p2Name = config.mode === 'ai'
      ? aiLabel(config.aiDifficulty)
      : ((els.nameP2?.value || config.names[1] || 'Player 2').trim() || 'Player 2');

    config.names[0] = p1Name;
    if (config.mode !== 'ai') config.names[1] = p2Name;

    state = {
      mode: config.mode,
      aiDifficulty: config.aiDifficulty,
      size: n,
      players: [
        { name: p1Name, isAI: false },
        { name: p2Name, isAI: config.mode === 'ai' }
      ],
      // hLines: (n+1) rows x n cols; value = -1 (empty) or 0/1 (owner)
      hLines: make2D(n + 1, n, -1),
      // vLines: n rows x (n+1) cols; value = -1 (empty) or 0/1 (owner)
      vLines: make2D(n, n + 1, -1),
      // boxes: n rows x n cols; value = -1 (empty) or 0/1 (owner)
      boxes: make2D(n, n, -1),
      currentPlayer: 0,
      lastLine: null, // { type: 'h'|'v', r, c }
      justClaimed: [], // [{ r, c }]
      bonusTurn: false,
      bonusTurnsCount: [0, 0],
      gameOver: false
    };

    els.victoryModal?.classList.add('hidden');
    showDbScreen(els.gameScreen);
    renderHud();
    renderBoard();
    saveDbSession();
    SoundFX?.click();
  }

  function countSidesForBox(hLines, vLines, r, c) {
    let sides = 0;
    if (hLines[r][c] !== -1) sides++;
    if (hLines[r + 1][c] !== -1) sides++;
    if (vLines[r][c] !== -1) sides++;
    if (vLines[r][c + 1] !== -1) sides++;
    return sides;
  }

  function getScores() {
    let s0 = 0;
    let s1 = 0;
    if (!state) return [0, 0];
    for (let r = 0; r < state.size; r++) {
      for (let c = 0; c < state.size; c++) {
        if (state.boxes[r][c] === 0) s0++;
        else if (state.boxes[r][c] === 1) s1++;
      }
    }
    return [s0, s1];
  }

  function isHumanTurn() {
    if (!state || state.gameOver) return false;
    return !state.players[state.currentPlayer].isAI;
  }

  function makeMove(type, r, c) {
    if (!state || state.gameOver) return false;
    const arr = type === 'h' ? state.hLines : state.vLines;
    if (!arr[r] || arr[r][c] !== -1) return false;

    const pIdx = state.currentPlayer;
    arr[r][c] = pIdx;
    state.lastLine = { type, r, c };

    // Check adjacent boxes for completion
    const n = state.size;
    const candidates = type === 'h'
      ? [[r - 1, c], [r, c]]
      : [[r, c - 1], [r, c]];

    const claimed = [];
    for (const [br, bc] of candidates) {
      if (br >= 0 && br < n && bc >= 0 && bc < n && state.boxes[br][bc] === -1) {
        if (countSidesForBox(state.hLines, state.vLines, br, bc) === 4) {
          state.boxes[br][bc] = pIdx;
          claimed.push({ r: br, c: bc });
        }
      }
    }

    state.justClaimed = claimed;

    if (claimed.length > 0) {
      state.bonusTurn = true;
      state.bonusTurnsCount[pIdx] = (state.bonusTurnsCount[pIdx] || 0) + 1;
      SoundFX?.strike(claimed.length + 2);
    } else {
      state.bonusTurn = false;
      state.currentPlayer = 1 - pIdx;
      SoundFX?.drop();
    }

    const [s0, s1] = getScores();
    const totalBoxes = n * n;
    const finished = (s0 + s1) >= totalBoxes;

    renderBoard();
    renderHud();

    // Celebrate claimed boxes with particles + floating score
    if (claimed.length > 0) {
      const meta = PLAYER_META[pIdx];
      claimed.forEach(({ r: br, c: bc }) => {
        const boxEl = els.boardSvg?.querySelector(`[data-box="${br}-${bc}"]`);
        if (boxEl && window.FX) {
          FX.burstElement(boxEl, 14, {
            speed: 4.8,
            size: 5.5,
            colors: [meta.line, meta.lineGlow, '#fff36b', '#ffffff']
          });
          const rect = boxEl.getBoundingClientRect();
          FX.floatScore(rect.left + rect.width / 2, rect.top + rect.height / 2, '+1', meta.lineGlow);
        }
      });
      if (!finished) {
        els.statusStrip?.classList.remove('bonus-pop');
        void els.statusStrip?.offsetWidth;
        els.statusStrip?.classList.add('bonus-pop');
        FX?.callout(claimed.length >= 2 ? `DOUBLE BOX! +${claimed.length}` : 'BONUS TURN!');
      }
    }

    if (finished) {
      finishGame(s0, s1);
      return true;
    }

    saveDbSession();
    scheduleAiIfNeeded();
    return true;
  }

  function finishGame(s0, s1) {
    state.gameOver = true;
    clearAiTimer();
    saveDbSession(); // switches saved screen back to lobby so next refresh starts fresh

    SoundFX?.victory();
    FX?.confettiShower(120);

    const p1 = state.players[0];
    const p2 = state.players[1];

    if (s0 > s1) {
      els.winnerBanner.textContent = `🔵 ${p1.name} Wins!`;
    } else if (s1 > s0) {
      els.winnerBanner.textContent = `🔴 ${p2.name} Wins!`;
    } else {
      els.winnerBanner.textContent = `🤝 It's a Tie! (${s0}–${s1})`;
    }

    els.victoryTitle.textContent = 'MATCH COMPLETE!';
    const rows = [
      { idx: 0, name: p1.name, score: s0, emoji: '🔵', cls: 'db-standing-blue' },
      { idx: 1, name: p2.name, score: s1, emoji: '🔴', cls: 'db-standing-red' }
    ].sort((a, b) => b.score - a.score);

    els.victoryStandings.innerHTML = rows.map((p, i) => `
      <div class="standing-row ${p.cls}${i === 0 && s0 !== s1 ? ' first' : ''}">
        <span>${p.emoji} ${escapeHtml(p.name)}</span>
        <span class="standing-score">${p.score} ${p.score === 1 ? 'box' : 'boxes'}</span>
      </div>
    `).join('');

    const stars = els.victoryStars?.querySelectorAll('.star-svg') || [];
    stars.forEach(s => s.classList.remove('pop-in'));
    els.victoryModal?.classList.remove('hidden');
    stars.forEach((s, i) => {
      setTimeout(() => s.classList.add('pop-in'), 140 + i * 190);
    });
  }

  /* -------------------------------------------------------------------
     SMART DOTS & BOXES AI
     ------------------------------------------------------------------- */
  function getAvailableMoves(hLines, vLines, n) {
    const moves = [];
    for (let r = 0; r <= n; r++) {
      for (let c = 0; c < n; c++) {
        if (hLines[r][c] === -1) moves.push({ type: 'h', r, c });
      }
    }
    for (let r = 0; r < n; r++) {
      for (let c = 0; c <= n; c++) {
        if (vLines[r][c] === -1) moves.push({ type: 'v', r, c });
      }
    }
    return moves;
  }

  function adjacentBoxes(type, r, c, n) {
    const list = type === 'h'
      ? [[r - 1, c], [r, c]]
      : [[r, c - 1], [r, c]];
    return list.filter(([br, bc]) => br >= 0 && br < n && bc >= 0 && bc < n);
  }

  function simulateChainGift(move) {
    const n = state.size;
    const h = state.hLines.map(row => [...row]);
    const v = state.vLines.map(row => [...row]);
    if (move.type === 'h') h[move.r][move.c] = 1;
    else v[move.r][move.c] = 1;

    let given = 0;
    let progress = true;
    while (progress) {
      progress = false;
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (state.boxes[r][c] !== -1) continue;
          if (countSidesForBox(h, v, r, c) === 3) {
            // Find the single missing edge and fill it
            if (h[r][c] === -1) h[r][c] = 0;
            else if (h[r + 1][c] === -1) h[r + 1][c] = 0;
            else if (v[r][c] === -1) v[r][c] = 0;
            else if (v[r][c + 1] === -1) v[r][c + 1] = 0;
            given++;
            progress = true;
          }
        }
      }
    }
    return given;
  }

  function pickAiMove() {
    const n = state.size;
    const moves = getAvailableMoves(state.hLines, state.vLines, n);
    if (!moves.length) return null;

    const diff = state.aiDifficulty || 'medium';
    const randomOf = (arr) => arr[Math.floor(Math.random() * arr.length)];

    const scoringMoves = [];
    const safeMoves = [];
    const riskyMoves = [];

    for (const m of moves) {
      const adj = adjacentBoxes(m.type, m.r, m.c, n);
      let completes = 0;
      let createsThree = false;
      for (const [br, bc] of adj) {
        const sides = countSidesForBox(state.hLines, state.vLines, br, bc);
        if (sides === 3) completes++;
        else if (sides === 2) createsThree = true;
      }
      if (completes > 0) scoringMoves.push({ m, completes });
      else if (!createsThree) safeMoves.push(m);
      else riskyMoves.push(m);
    }

    if (diff === 'easy') {
      if (scoringMoves.length && Math.random() < 0.72) {
        return randomOf(scoringMoves).m;
      }
      return randomOf(moves);
    }

    // Clever & Master always take completed boxes (preferring double-box moves!)
    if (scoringMoves.length) {
      scoringMoves.sort((a, b) => b.completes - a.completes);
      const best = scoringMoves[0].completes;
      return randomOf(scoringMoves.filter(x => x.completes === best)).m;
    }

    // Prefer safe moves that don't hand opponent a 3-sided box
    if (safeMoves.length) {
      return randomOf(safeMoves);
    }

    // Forced to sacrifice: Master picks the shortest chain giveaway!
    if (diff === 'hard') {
      let bestGift = Infinity;
      let bestChoices = [];
      for (const m of riskyMoves) {
        const gift = simulateChainGift(m);
        if (gift < bestGift) {
          bestGift = gift;
          bestChoices = [m];
        } else if (gift === bestGift) {
          bestChoices.push(m);
        }
      }
      return randomOf(bestChoices);
    }

    return randomOf(riskyMoves);
  }

  function scheduleAiIfNeeded() {
    clearAiTimer();
    if (activeGame !== 'dots_boxes' || !state || state.gameOver) return;
    if (!state.players[state.currentPlayer].isAI) return;
    const delay = state.bonusTurn ? 460 : 560;
    aiTimer = setTimeout(() => {
      if (activeGame !== 'dots_boxes' || !state || state.gameOver) return;
      if (!state.players[state.currentPlayer].isAI) return;
      const move = pickAiMove();
      if (move) makeMove(move.type, move.r, move.c);
    }, delay);
  }

  /* -------------------------------------------------------------------
     RENDERING (Crisp Responsive SVG Board)
     ------------------------------------------------------------------- */
  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    return el;
  }

  function renderHud() {
    if (!state) return;
    const [s0, s1] = getScores();
    const total = state.size * state.size;
    const left = total - (s0 + s1);
    const pIdx = state.currentPlayer;
    const p = state.players[pIdx];
    const meta = PLAYER_META[pIdx];

    if (els.labelP1) els.labelP1.textContent = state.players[0].name;
    if (els.labelP2) els.labelP2.textContent = state.players[1].name;
    if (els.scoreP1) els.scoreP1.textContent = String(s0);
    if (els.scoreP2) els.scoreP2.textContent = String(s1);

    els.cardP1?.classList.toggle('active-turn', pIdx === 0 && !state.gameOver);
    els.cardP2?.classList.toggle('active-turn', pIdx === 1 && !state.gameOver);

    if (els.statusStrip) {
      els.statusStrip.classList.toggle('p-blue', pIdx === 0);
      els.statusStrip.classList.toggle('p-red', pIdx === 1);
    }

    if (els.statusText) {
      if (state.gameOver) {
        els.statusText.textContent = s0 === s1
          ? `🤝 Tie game! ${s0}–${s1}`
          : `${s0 > s1 ? '🔵 ' + state.players[0].name : '🔴 ' + state.players[1].name} wins!`;
      } else if (state.bonusTurn) {
        els.statusText.textContent = `${meta.emoji} ${p.name} claimed a box — BONUS TURN!`;
      } else if (p.isAI) {
        els.statusText.textContent = `${meta.emoji} ${p.name} is thinking...`;
      } else {
        els.statusText.textContent = `${meta.emoji} ${p.name}'s Turn — Draw a line!`;
      }
    }

    if (els.remainingChip) {
      els.remainingChip.textContent = `${left} left`;
    }
  }

  function renderBoard() {
    if (!state || !els.boardSvg) return;
    const n = state.size;
    const pad = 28;
    const cell = 82;
    const total = pad * 2 + n * cell;
    const lineW = n >= 6 ? 9 : 11;
    const dotR = n >= 6 ? 8 : 9.5;
    const hitThickness = n >= 6 ? 28 : 34;

    const svg = els.boardSvg;
    svg.setAttribute('viewBox', `0 0 ${total} ${total}`);
    svg.innerHTML = '';

    const activeMeta = PLAYER_META[state.currentPlayer];
    const canInteract = isHumanTurn();

    const boxesLayer = svgEl('g');
    const guidesLayer = svgEl('g');
    const drawnLayer = svgEl('g');
    const hitLayer = svgEl('g');
    const dotsLayer = svgEl('g');

    // 1. Boxes layer
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const owner = state.boxes[r][c];
        if (owner === -1) continue;
        const meta = PLAYER_META[owner];
        const x = pad + c * cell;
        const y = pad + r * cell;
        const isNew = state.justClaimed.some(b => b.r === r && b.c === c);

        const g = svgEl('g', {
          'data-box': `${r}-${c}`,
          class: isNew ? 'db-box-fill' : ''
        });
        g.appendChild(svgEl('rect', {
          x: x + 6,
          y: y + 6,
          width: cell - 12,
          height: cell - 12,
          rx: 12,
          fill: meta.fill
        }));

        const initial = initials(state.players[owner].name);
        const label = svgEl('text', {
          x: x + cell / 2,
          y: y + cell / 2 + (cell * 0.11),
          'text-anchor': 'middle',
          'font-family': 'Fredoka, sans-serif',
          'font-weight': '700',
          'font-size': n >= 6 ? '22' : '26',
          fill: meta.text
        });
        label.textContent = initial;
        g.appendChild(label);
        boxesLayer.appendChild(g);
      }
    }

    // 2. Guide lines + 3. Drawn lines + 4. Interactive hit areas
    const buildEdge = (type, r, c) => {
      const x1 = pad + c * cell;
      const y1 = pad + r * cell;
      const x2 = type === 'h' ? x1 + cell : x1;
      const y2 = type === 'v' ? y1 + cell : y1;
      const owner = type === 'h' ? state.hLines[r][c] : state.vLines[r][c];

      // Subtle dashed guide so all connections are obvious
      guidesLayer.appendChild(svgEl('line', {
        x1, y1, x2, y2,
        stroke: 'rgba(111, 29, 214, 0.18)',
        'stroke-width': 3.5,
        'stroke-dasharray': '5 8',
        'stroke-linecap': 'round'
      }));

      if (owner !== -1) {
        const meta = PLAYER_META[owner];
        const isNewest = state.lastLine && state.lastLine.type === type && state.lastLine.r === r && state.lastLine.c === c;
        drawnLayer.appendChild(svgEl('line', {
          x1, y1, x2, y2,
          stroke: meta.line,
          'stroke-width': lineW,
          class: `db-line-drawn${isNewest ? ' db-line-newest' : ''}`
        }));
        return;
      }

      const group = svgEl('g', {
        class: `db-hit-group${canInteract ? '' : ' disabled'}`,
        role: 'button',
        tabindex: canInteract ? '0' : '-1',
        'aria-label': `${type === 'h' ? 'Horizontal' : 'Vertical'} line row ${r + 1} column ${c + 1}`
      });

      // Hover preview in current player's color
      group.appendChild(svgEl('line', {
        x1, y1, x2, y2,
        stroke: activeMeta.line,
        'stroke-width': lineW,
        class: 'db-preview-edge'
      }));

      // Generous invisible touch/click target
      const hitRect = type === 'h'
        ? svgEl('rect', {
            x: x1 + 6,
            y: y1 - hitThickness / 2,
            width: cell - 12,
            height: hitThickness,
            rx: 8,
            class: 'db-hit-edge'
          })
        : svgEl('rect', {
            x: x1 - hitThickness / 2,
            y: y1 + 6,
            width: hitThickness,
            height: cell - 12,
            rx: 8,
            class: 'db-hit-edge'
          });

      if (canInteract) {
        group.addEventListener('click', () => {
          SoundFX?.unlock();
          makeMove(type, r, c);
        });
        group.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            SoundFX?.unlock();
            makeMove(type, r, c);
          }
        });
      }

      group.appendChild(hitRect);
      hitLayer.appendChild(group);
    };

    for (let r = 0; r <= n; r++) {
      for (let c = 0; c < n; c++) buildEdge('h', r, c);
    }
    for (let r = 0; r < n; r++) {
      for (let c = 0; c <= n; c++) buildEdge('v', r, c);
    }

    // 5. Dots layer on top
    for (let r = 0; r <= n; r++) {
      for (let c = 0; c <= n; c++) {
        const cx = pad + c * cell;
        const cy = pad + r * cell;
        dotsLayer.appendChild(svgEl('circle', {
          cx, cy, r: dotR + 2,
          fill: '#ffffff'
        }));
        dotsLayer.appendChild(svgEl('circle', {
          cx, cy, r: dotR,
          fill: '#29045c'
        }));
        dotsLayer.appendChild(svgEl('circle', {
          cx: cx - dotR * 0.3,
          cy: cy - dotR * 0.3,
          r: dotR * 0.28,
          fill: 'rgba(255,255,255,0.6)'
        }));
      }
    }

    svg.append(boxesLayer, guidesLayer, drawnLayer, hitLayer, dotsLayer);
  }

  function initials(name) {
    const clean = (name || 'P').trim();
    return clean.slice(0, 2).toUpperCase();
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  /* -------------------------------------------------------------------
     EVENT WIRING
     ------------------------------------------------------------------- */
  function bindSegmented(groupEl, onSelect) {
    if (!groupEl) return;
    groupEl.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn || !groupEl.contains(btn)) return;
      SoundFX?.unlock();
      SoundFX?.click();
      groupEl.querySelectorAll('button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      onSelect(btn.dataset.value);
    });
  }

  function bindEvents() {
    // Drawer controls
    els.strap?.addEventListener('click', () => {
      SoundFX?.unlock();
      SoundFX?.click();
      openDrawer();
    });
    els.closeDrawerBtn?.addEventListener('click', closeDrawer);
    els.backdrop?.addEventListener('click', closeDrawer);
    els.navCards().forEach((card) => {
      card.addEventListener('click', () => {
        SoundFX?.unlock();
        SoundFX?.click();
        switchGame(card.dataset.game);
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && els.drawer?.classList.contains('open')) {
        closeDrawer();
      }
    });

    // Setup controls
    bindSegmented(els.modeGroup, (val) => {
      config.mode = val === 'ai' ? 'ai' : 'local';
      els.aiDiffRow?.classList.toggle('hidden', config.mode !== 'ai');
      els.nameP2Wrap?.classList.toggle('hidden', config.mode === 'ai');
      saveDbSession();
    });

    bindSegmented(els.sizeGroup, (val) => {
      config.gridSize = Math.max(3, Math.min(6, Number(val) || 4));
      saveDbSession();
    });

    bindSegmented(els.aiDiffGroup, (val) => {
      config.aiDifficulty = val;
      saveDbSession();
    });

    els.nameP1?.addEventListener('input', () => {
      config.names[0] = els.nameP1.value.trim() || 'Player 1';
      saveDbSession();
    });
    els.nameP2?.addEventListener('input', () => {
      config.names[1] = els.nameP2.value.trim() || 'Player 2';
      saveDbSession();
    });

    els.startBtn?.addEventListener('click', () => {
      SoundFX?.unlock();
      createGame();
    });

    const goDbSetup = () => {
      clearAiTimer();
      state = null;
      els.victoryModal?.classList.add('hidden');
      showDbScreen(els.lobbyScreen);
      saveDbSession();
      SoundFX?.click();
    };

    els.homeBtn?.addEventListener('click', goDbSetup);
    els.victoryHomeBtn?.addEventListener('click', goDbSetup);
    els.restartBtn?.addEventListener('click', createGame);
    els.newMatchBtn?.addEventListener('click', createGame);
    els.victoryReplayBtn?.addEventListener('click', createGame);

    els.howToBtnLobby?.addEventListener('click', () => {
      SoundFX?.click();
      els.howToModal?.classList.remove('hidden');
    });
    els.howToBtnGame?.addEventListener('click', () => {
      SoundFX?.click();
      els.howToModal?.classList.remove('hidden');
    });
    els.closeHowToBtn?.addEventListener('click', () => els.howToModal?.classList.add('hidden'));
    els.gotItBtn?.addEventListener('click', () => els.howToModal?.classList.add('hidden'));

    els.soundLobby?.addEventListener('click', toggleSound);
    els.soundGame?.addEventListener('click', toggleSound);

    window.addEventListener('pagehide', () => {
      if (activeGame === 'dots_boxes') saveDbSession();
    });
    window.addEventListener('beforeunload', () => {
      if (activeGame === 'dots_boxes') saveDbSession();
    });
  }

  /* -------------------------------------------------------------------
     BOOT
     ------------------------------------------------------------------- */
  bindEvents();
  const hasSavedGame = loadDbSession();
  syncSoundUI();

  // Default landing is ALWAYS Word Strike unless user refreshed while inside Dots & Boxes
  const savedActive = getSavedActiveGame();
  if (savedActive === 'dots_boxes') {
    switchGame('dots_boxes', { skipCloseDrawer: true, forceLobby: !hasSavedGame });
  } else {
    updateDrawerActiveCard('word_strike');
  }
})();
