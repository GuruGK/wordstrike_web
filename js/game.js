/* =====================================================================
   WORD STRIKE — Core Game Engine & UI Controller
   5x5 Drop & Strike Word Game (Yellow & Violet Arcade Edition)
   ===================================================================== */

(() => {
  const PLAYER_COLORS = ['#ffdd2e', '#ff5ca8', '#3df5c1', '#60b8ff'];
  const DEFAULT_NAMES = ['Player 1', 'Player 2', 'Player 3', 'Player 4'];
  const POWERUP_COSTS = { hint: 4, bomb: 5, swap: 5 };
  const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const VOWEL_SET = new Set(['A', 'E', 'I', 'O', 'U']);

  // Persisted settings
  const settings = {
    sound: true,
    turnTimer: 0,
    minWordLen: 3,
    allowDuplicates: true,
    houseRules: false
  };

  // Lobby configuration
  const lobby = {
    opponentType: 'local', // 'local' | 'ai' | 'online'
    playerCount: 2,
    aiDifficulty: 'medium',
    gameRule: 'points', // 'points' | 'timed'
    targetPoints: 25,
    timedSeconds: 120,
    powerups: true,
    starterLetters: true,
    names: [...DEFAULT_NAMES]
  };

  // Active game state
  let state = null;
  let selectedIndices = []; // Ordered list of tile indices selected for STRIKE
  let hintIndices = [];
  let pickerTarget = null; // { mode: 'drop' | 'swap', index }
  let armedPowerup = null; // null | 'bomb' | 'swap'
  let gameTimerHandle = null;
  let turnTimerHandle = null;
  let aiTimerHandle = null;
  let paused = false;
  let isAnimating = false;
  let toastTimer = null;

  // Online room cache
  let onlineRoomPlayers = [];
  let onlineRoomConfig = null;
  let myOnlineId = null;

  // DOM helper
  const $ = (id) => document.getElementById(id);

  const els = {
    // Screens
    lobbyScreen: $('lobbyScreen'),
    waitingRoomScreen: $('waitingRoomScreen'),
    gameScreen: $('gameScreen'),

    // Lobby controls
    opponentTypeGroup: $('opponentTypeGroup'),
    playerCountGroup: $('playerCountGroup'),
    aiDiffGroup: $('aiDiffGroup'),
    gameRuleGroup: $('gameRuleGroup'),
    pointsOptionsRow: $('pointsOptionsRow'),
    timedOptionsRow: $('timedOptionsRow'),
    localSetupOptions: $('localSetupOptions'),
    aiSetupOptions: $('aiSetupOptions'),
    onlineSetupOptions: $('onlineSetupOptions'),
    playerNamesGrid: $('playerNamesGrid'),
    soloPlayerName: $('soloPlayerName'),
    onlinePlayerName: $('onlinePlayerName'),
    roomCodeInput: $('roomCodeInput'),
    onlineStatusBar: $('onlineStatusBar'),
    onlineStatusText: $('onlineStatusText'),
    createRoomBtn: $('createRoomBtn'),
    joinRoomBtn: $('joinRoomBtn'),
    powerupsToggle: $('powerupsToggle'),
    starterLettersToggle: $('starterLettersToggle'),
    startGameBtn: $('startGameBtn'),

    // Waiting room
    displayRoomCode: $('displayRoomCode'),
    copyCodeBtn: $('copyCodeBtn'),
    shareInviteBtn: $('shareInviteBtn'),
    waitingPlayersList: $('waitingPlayersList'),
    waitingRuleSummary: $('waitingRuleSummary'),
    leaveRoomBtn: $('leaveRoomBtn'),
    startOnlineGameBtn: $('startOnlineGameBtn'),
    waitingHint: $('waitingHint'),

    // Game HUD & Arena
    liveRoomBadge: $('liveRoomBadge'),
    liveRoomCodeText: $('liveRoomCodeText'),
    goalPill: $('goalPill'),
    goalIcon: $('goalIcon'),
    goalText: $('goalText'),
    turnTimerPill: $('turnTimerPill'),
    turnTimerValue: $('turnTimerValue'),
    hudCoinsValue: $('hudCoinsValue'),
    scoreboardList: $('scoreboardList'),
    turnBanner: $('turnBanner'),
    turnAvatar: $('turnAvatar'),
    turnHeadline: $('turnHeadline'),
    turnSub: $('turnSub'),
    lettersCountBadge: $('lettersCountBadge'),
    powerupActiveBanner: $('powerupActiveBanner'),
    powerupActiveText: $('powerupActiveText'),
    cancelPowerupBtn: $('cancelPowerupBtn'),
    boardShell: $('boardShell'),
    strikeSvg: $('strikeSvg'),
    gameGrid: $('gameGrid'),
    wordBar: $('wordBar'),
    wordLettersPreview: $('wordLettersPreview'),
    wordStatusChip: $('wordStatusChip'),
    clearSelectionBtn: $('clearSelectionBtn'),
    strikeBtn: $('strikeBtn'),
    passTurnBtn: $('passTurnBtn'),
    powerupsPanel: $('powerupsPanel'),
    puHintBtn: $('puHintBtn'),
    puBombBtn: $('puBombBtn'),
    puSwapBtn: $('puSwapBtn'),
    puHintCount: $('puHintCount'),
    puBombCount: $('puBombCount'),
    puSwapCount: $('puSwapCount'),
    logPanel: $('logPanel'),
    logToggleBtn: $('logToggleBtn'),
    logCountBadge: $('logCountBadge'),
    wordLog: $('wordLog'),
    shopBtnGame: $('shopBtnGame'),

    // Modals
    letterPickerModal: $('letterPickerModal'),
    letterPickerTitle: $('letterPickerTitle'),
    letterPickerSub: $('letterPickerSub'),
    letterKeyboard: $('letterKeyboard'),
    shopModal: $('shopModal'),
    shopCoinsValue: $('shopCoinsValue'),
    shopOwnerLabel: $('shopOwnerLabel'),
    victoryModal: $('victoryModal'),
    victoryStars: $('victoryStars'),
    winnerBanner: $('winnerBanner'),
    statBestWord: $('statBestWord'),
    statTotalStrikes: $('statTotalStrikes'),
    victoryStandings: $('victoryStandings'),
    victoryReplayBtn: $('victoryReplayBtn'),
    howToModal: $('howToModal'),
    settingsModal: $('settingsModal'),
    pauseModal: $('pauseModal'),

    // Settings inputs
    settingSound: $('settingSound'),
    settingTurnTimer: $('settingTurnTimer'),
    settingMinWordLen: $('settingMinWordLen'),
    settingAllowDuplicates: $('settingAllowDuplicates'),
    settingHouseRules: $('settingHouseRules'),

    toast: $('toast')
  };

  /* -------------------------------------------------------------------
     INITIALIZATION & STORAGE
     ------------------------------------------------------------------- */
  function loadSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem('word_strike_settings') || 'null');
      if (saved && typeof saved === 'object') {
        Object.assign(settings, saved);
      }
    } catch (_) {}
    SoundFX.setEnabled(settings.sound);
    syncSoundIcons();
    syncSettingsUI();
  }

  function saveSettings() {
    try {
      localStorage.setItem('word_strike_settings', JSON.stringify(settings));
    } catch (_) {}
  }

  function syncSettingsUI() {
    els.settingSound.checked = settings.sound;
    els.settingTurnTimer.value = String(settings.turnTimer);
    els.settingMinWordLen.value = String(settings.minWordLen);
    els.settingAllowDuplicates.checked = settings.allowDuplicates;
    els.settingHouseRules.checked = settings.houseRules;
  }

  function syncSoundIcons() {
    const glyph = settings.sound ? '🔊' : '🔇';
    ['soundToggleLobby', 'soundToggleGame'].forEach(id => {
      const btn = $(id);
      if (btn) btn.querySelector('.icon-glyph').textContent = glyph;
    });
  }

  function showToast(msg, duration = 2300) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), duration);
  }

  function showScreen(screenEl) {
    [els.lobbyScreen, els.waitingRoomScreen, els.gameScreen].forEach(s => s.classList.remove('active'));
    screenEl.classList.add('active');
  }

  function openModal(modal) {
    modal.classList.remove('hidden');
  }

  function closeModal(modal) {
    modal.classList.add('hidden');
  }

  function bindSegmented(groupEl, onSelect) {
    if (!groupEl) return;
    groupEl.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn || !groupEl.contains(btn)) return;
      SoundFX.unlock();
      SoundFX.click();
      groupEl.querySelectorAll('button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      onSelect(btn.dataset.value);
    });
  }

  function renderPlayerNameInputs() {
    els.playerNamesGrid.innerHTML = '';
    for (let i = 0; i < lobby.playerCount; i++) {
      const wrap = document.createElement('label');
      wrap.className = 'name-chip';
      const dot = document.createElement('span');
      dot.className = `chip-dot p${i + 1}`;
      const input = document.createElement('input');
      input.type = 'text';
      input.maxLength = 12;
      input.value = lobby.names[i] || DEFAULT_NAMES[i];
      input.placeholder = DEFAULT_NAMES[i];
      input.addEventListener('input', () => {
        lobby.names[i] = input.value.trim() || DEFAULT_NAMES[i];
      });
      wrap.append(dot, input);
      els.playerNamesGrid.appendChild(wrap);
    }
  }

  function buildLetterKeyboard() {
    els.letterKeyboard.innerHTML = '';
    ALPHABET.forEach(ch => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `key-btn${VOWEL_SET.has(ch) ? ' vowel' : ''}`;
      btn.textContent = ch;
      btn.addEventListener('click', () => handlePickerLetter(ch));
      els.letterKeyboard.appendChild(btn);
    });
  }

  function getOnlineConfig() {
    return {
      gameRule: lobby.gameRule,
      targetPoints: lobby.targetPoints,
      timedSeconds: lobby.timedSeconds,
      powerups: lobby.powerups,
      starterLetters: lobby.starterLetters,
      turnTimer: settings.turnTimer,
      minWordLen: settings.minWordLen,
      allowDuplicates: settings.allowDuplicates,
      houseRules: settings.houseRules
    };
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function initials(name) {
    const clean = (name || 'P').trim();
    const parts = clean.split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return clean.slice(0, 2).toUpperCase();
  }

  function currentPlayer() {
    return state ? state.players[state.currentIdx] : null;
  }

  function isMyTurn() {
    if (!state || state.gameOver || paused || isAnimating) return false;
    const p = currentPlayer();
    if (!p || p.isAI) return false;
    if (state.mode === 'online') {
      return p.id === myOnlineId;
    }
    return true;
  }

  /* -------------------------------------------------------------------
     GAME CREATION
     ------------------------------------------------------------------- */
  function createStarterGrid(enabled) {
    const grid = Array(25).fill(null);
    if (!enabled) return grid;
    // Place 2 vowels and 2 common consonants on random non-adjacent-ish tiles
    const letters = [
      WordDict.randomVowel(),
      WordDict.randomVowel(),
      ['R', 'S', 'T', 'L', 'N', 'C', 'P', 'D', 'M'][Math.floor(Math.random() * 9)],
      ['T', 'S', 'N', 'R', 'G', 'B', 'H', 'F', 'K'][Math.floor(Math.random() * 9)]
    ];
    const indices = Array.from({ length: 25 }, (_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    letters.forEach((ch, idx) => {
      grid[indices[idx]] = ch;
    });
    return grid;
  }

  function initGameState({ mode, players, config, initialGrid }) {
    stopAllTimers();
    selectedIndices = [];
    hintIndices = [];
    armedPowerup = null;
    pickerTarget = null;
    paused = false;
    isAnimating = false;

    state = {
      mode, // 'local' | 'ai' | 'online'
      gameRule: config.gameRule,
      targetPoints: config.targetPoints,
      timedSeconds: config.timedSeconds,
      remainingSeconds: config.timedSeconds,
      turnTimerMax: config.turnTimer,
      turnRemaining: config.turnTimer,
      minWordLen: config.minWordLen,
      allowDuplicates: config.allowDuplicates,
      houseRules: config.houseRules,
      powerupsEnabled: config.powerups,
      starterLetters: config.starterLetters,
      grid: initialGrid ? [...initialGrid] : createStarterGrid(config.starterLetters),
      players: players.map((p, i) => ({
        id: p.id || `p${i}`,
        name: p.name || DEFAULT_NAMES[i],
        color: PLAYER_COLORS[i % PLAYER_COLORS.length],
        isAI: Boolean(p.isAI),
        score: 0,
        coins: 0,
        strikes: 0,
        powerups: { hint: 1, bomb: 1, swap: 1 }
      })),
      currentIdx: 0,
      lastDropIndex: -1,
      lastDropColor: null,
      history: [],
      usedWords: new Set(),
      bestWord: '',
      totalStrikes: 0,
      gameOver: false
    };

    closeModal(els.victoryModal);
    closeModal(els.pauseModal);
    closeModal(els.shopModal);
    closeModal(els.letterPickerModal);
    showScreen(els.gameScreen);

    els.powerupsPanel.classList.toggle('hidden', !state.powerupsEnabled);
    els.shopBtnGame.classList.toggle('hidden', !state.powerupsEnabled);

    if (state.mode === 'online') {
      els.liveRoomBadge.classList.remove('hidden');
      els.liveRoomCodeText.textContent = WordNet.getRoomCode() || 'LIVE';
    } else {
      els.liveRoomBadge.classList.add('hidden');
    }

    // Auto-collapse word log on phone/tablet widths so the full game fits one app screen
    if (window.innerWidth <= 980) {
      els.logPanel.classList.add('collapsed');
      els.logToggleBtn.setAttribute('aria-expanded', 'false');
    } else {
      els.logPanel.classList.remove('collapsed');
      els.logToggleBtn.setAttribute('aria-expanded', 'true');
    }

    buildGridDOM();
    renderAll();
    startTimers();

    FX.callout(state.gameRule === 'timed' ? 'TIME ATTACK!' : 'GAME ON!');
    if (currentPlayer().isAI) {
      scheduleAITurn();
    }
  }

  function startLocalOrAI() {
    SoundFX.unlock();
    SoundFX.click();

    const config = {
      gameRule: lobby.gameRule,
      targetPoints: lobby.targetPoints,
      timedSeconds: lobby.timedSeconds,
      powerups: lobby.powerups,
      starterLetters: lobby.starterLetters,
      turnTimer: settings.turnTimer,
      minWordLen: settings.minWordLen,
      allowDuplicates: settings.allowDuplicates,
      houseRules: settings.houseRules
    };

    let players = [];
    if (lobby.opponentType === 'ai') {
      const pName = els.soloPlayerName.value.trim() || 'Player 1';
      const diffLabels = { easy: 'Bot Chill', medium: 'Bot Clever', hard: 'Bot Master' };
      players = [
        { id: 'human', name: pName, isAI: false },
        { id: 'ai', name: diffLabels[lobby.aiDifficulty] || 'WordBot', isAI: true }
      ];
    } else {
      for (let i = 0; i < lobby.playerCount; i++) {
        players.push({ id: `p${i}`, name: lobby.names[i] || DEFAULT_NAMES[i], isAI: false });
      }
    }

    initGameState({ mode: lobby.opponentType, players, config });
  }

  /* -------------------------------------------------------------------
     TIMERS
     ------------------------------------------------------------------- */
  function stopAllTimers() {
    clearInterval(gameTimerHandle);
    clearInterval(turnTimerHandle);
    clearTimeout(aiTimerHandle);
    gameTimerHandle = null;
    turnTimerHandle = null;
    aiTimerHandle = null;
  }

  function startTimers() {
    clearInterval(gameTimerHandle);
    clearInterval(turnTimerHandle);

    if (!state || state.gameOver) return;

    if (state.gameRule === 'timed') {
      gameTimerHandle = setInterval(() => {
        if (!state || state.gameOver || paused) return;
        state.remainingSeconds = Math.max(0, state.remainingSeconds - 1);
        updateGoalPill();
        if (state.remainingSeconds <= 5 && state.remainingSeconds > 0) {
          SoundFX.tick();
        }
        if (state.remainingSeconds <= 0) {
          endGame('TIME UP!');
        }
      }, 1000);
    }

    resetTurnTimer();
  }

  function resetTurnTimer() {
    clearInterval(turnTimerHandle);
    if (!state || state.gameOver || !state.turnTimerMax || state.turnTimerMax <= 0) {
      els.turnTimerPill.classList.add('hidden');
      return;
    }
    state.turnRemaining = state.turnTimerMax;
    els.turnTimerPill.classList.remove('hidden');
    updateTurnTimerPill();

    turnTimerHandle = setInterval(() => {
      if (!state || state.gameOver || paused || isAnimating) return;
      state.turnRemaining = Math.max(0, state.turnRemaining - 1);
      updateTurnTimerPill();
      if (state.turnRemaining <= 5 && state.turnRemaining > 0 && !currentPlayer().isAI) {
        SoundFX.tick();
      }
      if (state.turnRemaining <= 0) {
        if (state.mode !== 'online' || isMyTurn()) {
          showToast(`Time's up for ${currentPlayer().name}!`);
          performPass(true);
        }
      }
    }, 1000);
  }

  function updateGoalPill() {
    if (!state) return;
    if (state.gameRule === 'timed') {
      els.goalIcon.textContent = '⏱';
      els.goalText.textContent = formatTime(state.remainingSeconds);
      els.goalPill.classList.toggle('urgent', state.remainingSeconds <= 15);
    } else {
      els.goalIcon.textContent = '🏆';
      els.goalText.textContent = `Goal: ${state.targetPoints} pts`;
      els.goalPill.classList.remove('urgent');
    }
  }

  function updateTurnTimerPill() {
    if (!state || !state.turnTimerMax) return;
    els.turnTimerValue.textContent = `${state.turnRemaining}s`;
    els.turnTimerPill.classList.toggle('urgent', state.turnRemaining <= 5);
  }

  /* -------------------------------------------------------------------
     RENDERING
     ------------------------------------------------------------------- */
  function buildGridDOM() {
    els.gameGrid.innerHTML = '';
    for (let i = 0; i < 25; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'grid-cell empty';
      btn.dataset.index = String(i);
      btn.setAttribute('role', 'gridcell');
      btn.addEventListener('click', () => handleCellClick(i));
      els.gameGrid.appendChild(btn);
    }
  }

  function renderGrid(animateIndex = -1) {
    if (!state) return;
    const filledCount = state.grid.filter(Boolean).length;
    els.lettersCountBadge.textContent = `${filledCount}/25`;

    for (let i = 0; i < 25; i++) {
      const cell = els.gameGrid.children[i];
      const ch = state.grid[i];
      const selOrder = selectedIndices.indexOf(i);
      const isHint = hintIndices.includes(i);
      const isTargetable = Boolean(armedPowerup && ch);

      cell.className = 'grid-cell';
      cell.innerHTML = '';

      if (ch) {
        cell.classList.add('filled');
        const span = document.createElement('span');
        span.className = 'tile-letter';
        span.textContent = ch;
        cell.appendChild(span);
        cell.setAttribute('aria-label', `Tile ${i + 1}: ${ch}`);

        if (selOrder !== -1) {
          cell.classList.add('selected');
          const badge = document.createElement('span');
          badge.className = 'order-badge';
          badge.textContent = String(selOrder + 1);
          cell.appendChild(badge);
        }
        if (isHint) cell.classList.add('hint-glow');
        if (isTargetable) cell.classList.add('pu-target');
        if (i === animateIndex) cell.classList.add('drop-in');

        if (i === state.lastDropIndex && selOrder === -1) {
          const dot = document.createElement('span');
          dot.className = 'last-drop-dot';
          dot.style.background = state.lastDropColor || '#fff36b';
          cell.appendChild(dot);
        }
      } else {
        cell.classList.add('empty');
        cell.setAttribute('aria-label', `Empty tile ${i + 1}`);
      }

      cell.disabled = !isMyTurn() && state.mode !== 'local' && !(state.mode === 'online' && isMyTurn());
      if (state.mode === 'online' && !isMyTurn()) cell.disabled = true;
      if (state.mode === 'ai' && currentPlayer().isAI) cell.disabled = true;
    }

    requestAnimationFrame(() => {
      FX.drawStrikeLines(els.strikeSvg, els.gameGrid, selectedIndices, false);
    });
  }

  function renderScoreboard(popPlayerIdx = -1) {
    if (!state) return;
    els.scoreboardList.innerHTML = '';
    state.players.forEach((p, idx) => {
      const card = document.createElement('div');
      card.className = 'player-card';
      if (idx === state.currentIdx && !state.gameOver) card.classList.add('active-turn');
      if (idx === popPlayerIdx) card.classList.add('score-pop');

      const avatar = document.createElement('div');
      avatar.className = 'player-avatar';
      avatar.style.background = p.color;
      avatar.textContent = p.isAI ? '🤖' : initials(p.name);

      const meta = document.createElement('div');
      meta.className = 'player-meta';
      const name = document.createElement('div');
      name.className = 'player-name';
      name.textContent = p.name;
      const sub = document.createElement('div');
      sub.className = 'player-sub';
      sub.textContent = state.powerupsEnabled
        ? `🪙 ${p.coins} · ⚡ ${p.strikes}`
        : `⚡ ${p.strikes} strike${p.strikes === 1 ? '' : 's'}`;
      meta.append(name, sub);

      const scoreBox = document.createElement('div');
      scoreBox.className = 'player-score-box';
      scoreBox.textContent = String(p.score);

      card.append(avatar, meta, scoreBox);
      els.scoreboardList.appendChild(card);
    });
  }

  function renderTurnBanner() {
    if (!state) return;
    const p = currentPlayer();
    els.turnAvatar.style.background = p.color;
    els.turnAvatar.textContent = p.isAI ? '🤖' : initials(p.name);

    if (state.mode === 'online') {
      if (p.id === myOnlineId) {
        els.turnHeadline.textContent = 'Your Turn!';
        els.turnSub.textContent = 'Tap empty tile to drop or select letters to strike!';
      } else {
        els.turnHeadline.textContent = `${p.name}'s Turn`;
        els.turnSub.textContent = 'Waiting for their move...';
      }
    } else if (p.isAI) {
      els.turnHeadline.textContent = `${p.name} is thinking...`;
      els.turnSub.textContent = 'Scanning the 5×5 grid for scattered words...';
    } else {
      els.turnHeadline.textContent = `${p.name}'s Turn`;
      const full = state.grid.every(Boolean);
      els.turnSub.textContent = full
        ? 'Grid is full! Strike a word or pass/bomb!'
        : 'Drop a letter on any empty tile or strike a word!';
    }
  }

  function renderWordBar() {
    if (!state) return;
    els.wordLettersPreview.innerHTML = '';
    els.wordStatusChip.className = 'word-status-chip';
    els.wordStatusChip.textContent = '';

    const canAct = isMyTurn();

    if (selectedIndices.length === 0) {
      const ph = document.createElement('span');
      ph.className = 'word-placeholder';
      ph.textContent = 'Tap scattered letters to build a word...';
      els.wordLettersPreview.appendChild(ph);
      els.clearSelectionBtn.disabled = true;
      els.strikeBtn.disabled = true;
      els.strikeBtn.classList.remove('ready');
      els.strikeBtn.textContent = '⚡ STRIKE!';
      els.passTurnBtn.disabled = !canAct;
      return;
    }

    const word = selectedIndices.map(i => state.grid[i] || '').join('');
    word.split('').forEach(ch => {
      const chip = document.createElement('span');
      chip.className = 'preview-chip';
      chip.textContent = ch;
      els.wordLettersPreview.appendChild(chip);
    });

    const evalRes = evaluateWord(word);
    els.clearSelectionBtn.disabled = !canAct;
    els.passTurnBtn.disabled = !canAct;

    if (evalRes.ok) {
      els.wordStatusChip.classList.add('valid');
      els.wordStatusChip.textContent = `+${word.length} PTS!`;
      els.strikeBtn.disabled = !canAct;
      els.strikeBtn.classList.toggle('ready', canAct);
      els.strikeBtn.textContent = `⚡ STRIKE +${word.length}`;
    } else if (evalRes.reason === 'short') {
      els.wordStatusChip.classList.add('short');
      els.wordStatusChip.textContent = `Need ${state.minWordLen}+`;
      els.strikeBtn.disabled = true;
      els.strikeBtn.classList.remove('ready');
      els.strikeBtn.textContent = '⚡ STRIKE!';
    } else {
      els.wordStatusChip.classList.add('invalid');
      els.wordStatusChip.textContent = evalRes.reason === 'duplicate' ? 'Already used' : 'Not a word';
      // Keep enabled so clicking explains & shakes playfully
      els.strikeBtn.disabled = !canAct;
      els.strikeBtn.classList.remove('ready');
      els.strikeBtn.textContent = '⚡ STRIKE?';
    }
  }

  function renderPowerups() {
    if (!state || !state.powerupsEnabled) return;
    // In online mode, always display YOUR own coins/powerups
    const p = state.mode === 'online'
      ? (state.players.find(pl => pl.id === myOnlineId) || currentPlayer())
      : currentPlayer();
    const canAct = isMyTurn();

    els.hudCoinsValue.textContent = String(p.coins);
    els.puHintCount.textContent = String(p.powerups.hint);
    els.puBombCount.textContent = String(p.powerups.bomb);
    els.puSwapCount.textContent = String(p.powerups.swap);

    els.puHintBtn.disabled = !canAct || p.powerups.hint <= 0;
    els.puBombBtn.disabled = !canAct || p.powerups.bomb <= 0;
    els.puSwapBtn.disabled = !canAct || p.powerups.swap <= 0;

    els.puBombBtn.classList.toggle('armed', armedPowerup === 'bomb');
    els.puSwapBtn.classList.toggle('armed', armedPowerup === 'swap');

    if (armedPowerup) {
      els.powerupActiveBanner.classList.remove('hidden');
      els.powerupActiveText.textContent = armedPowerup === 'bomb'
        ? '💣 Tap any letter tile to BLAST it away!'
        : '🚀 Tap any letter tile to SWAP its letter!';
    } else {
      els.powerupActiveBanner.classList.add('hidden');
    }
  }

  function renderWordLog() {
    if (!state) return;
    if (els.logCountBadge) {
      els.logCountBadge.textContent = String(state.history.length);
    }
    if (state.history.length === 0) {
      els.wordLog.innerHTML = '<div class="log-empty">No strikes yet! Drop letters &amp; be the first!</div>';
      return;
    }
    els.wordLog.innerHTML = '';
    state.history.slice(0, 20).forEach(entry => {
      const row = document.createElement('div');
      row.className = 'log-item';
      const left = document.createElement('div');
      const w = document.createElement('div');
      w.className = 'log-word';
      w.textContent = entry.word;
      const pl = document.createElement('div');
      pl.className = 'log-player';
      pl.textContent = entry.playerName;
      left.append(w, pl);
      const pts = document.createElement('span');
      pts.className = 'log-pts';
      pts.textContent = `+${entry.points}`;
      row.append(left, pts);
      els.wordLog.appendChild(row);
    });
  }

  function renderAll(opts = {}) {
    updateGoalPill();
    renderScoreboard(opts.popPlayerIdx ?? -1);
    renderTurnBanner();
    renderGrid(opts.animateDropIdx ?? -1);
    renderWordBar();
    renderPowerups();
    renderWordLog();
    els.passTurnBtn.disabled = !isMyTurn();
  }

  /* -------------------------------------------------------------------
     WORD VALIDATION
     ------------------------------------------------------------------- */
  function evaluateWord(word) {
    const clean = (word || '').toUpperCase().trim();
    if (clean.length < state.minWordLen) {
      return { ok: false, reason: 'short' };
    }
    if (!state.allowDuplicates && state.usedWords.has(clean)) {
      return { ok: false, reason: 'duplicate' };
    }
    if (state.houseRules) {
      return { ok: true, word: clean };
    }
    if (!WordDict.isValid(clean, state.minWordLen)) {
      return { ok: false, reason: 'dict' };
    }
    return { ok: true, word: clean };
  }

  /* -------------------------------------------------------------------
     USER INTERACTIONS
     ------------------------------------------------------------------- */
  function handleCellClick(index) {
    if (!isMyTurn()) return;
    SoundFX.unlock();

    const ch = state.grid[index];

    // If a power-up is armed
    if (armedPowerup) {
      if (!ch) {
        showToast('Tap a filled letter tile!');
        return;
      }
      if (armedPowerup === 'bomb') {
        const action = { type: 'bomb', index };
        if (state.mode === 'online') WordNet.sendAction(action);
        executeBomb(index, state.currentIdx);
        return;
      }
      if (armedPowerup === 'swap') {
        openLetterPicker('swap', index);
        return;
      }
    }

    // Empty tile -> Open Letter Drop Picker
    if (!ch) {
      selectedIndices = [];
      openLetterPicker('drop', index);
      return;
    }

    // Filled tile -> Toggle into Strike Selection
    hintIndices = [];
    const pos = selectedIndices.indexOf(index);
    if (pos !== -1) {
      // Remove this tile (and keep clean order; clicking the last one pops, or clicking mid removes just that tile)
      selectedIndices.splice(pos, 1);
      SoundFX.deselect();
    } else {
      selectedIndices.push(index);
      SoundFX.select(selectedIndices.length - 1);
    }

    renderGrid();
    renderWordBar();
  }

  function openLetterPicker(mode, index) {
    SoundFX.click();
    pickerTarget = { mode, index };
    els.letterPickerTitle.textContent = mode === 'swap' ? 'SWAP LETTER' : 'DROP A LETTER';
    els.letterPickerSub.textContent = mode === 'swap'
      ? `Replacing "${state.grid[index]}" — pick any new letter!`
      : 'Tap a letter or press A–Z on your keyboard!';
    openModal(els.letterPickerModal);
  }

  function handlePickerLetter(letter) {
    if (!pickerTarget || !state) return;
    const { mode, index } = pickerTarget;
    closeModal(els.letterPickerModal);
    pickerTarget = null;

    if (mode === 'swap') {
      armedPowerup = null;
      const action = { type: 'swap', index, letter };
      if (state.mode === 'online') WordNet.sendAction(action);
      executeSwap(index, letter, state.currentIdx);
    } else {
      const action = { type: 'drop', index, letter };
      if (state.mode === 'online') WordNet.sendAction(action);
      executeDrop(index, letter, state.currentIdx);
    }
  }

  function handleStrikeClick() {
    if (!isMyTurn() || selectedIndices.length === 0) return;
    SoundFX.unlock();

    const word = selectedIndices.map(i => state.grid[i] || '').join('');
    const evalRes = evaluateWord(word);

    if (!evalRes.ok) {
      SoundFX.invalid();
      FX.shakeBoard(false);
      selectedIndices.forEach(idx => {
        const cell = els.gameGrid.children[idx];
        if (cell) {
          cell.classList.add('invalid-shake');
          setTimeout(() => cell.classList.remove('invalid-shake'), 380);
        }
      });
      if (evalRes.reason === 'short') {
        showToast(`Words need at least ${state.minWordLen} letters!`);
      } else if (evalRes.reason === 'duplicate') {
        showToast(`"${word}" was already struck!`);
      } else {
        showToast(`"${word}" isn't in the dictionary!`);
      }
      return;
    }

    const indices = [...selectedIndices];
    const action = { type: 'strike', indices, word: evalRes.word };
    if (state.mode === 'online') WordNet.sendAction(action);
    executeStrike(indices, evalRes.word, state.currentIdx);
  }

  function performPass(silent = false) {
    if (!state || state.gameOver) return;
    if (state.mode === 'online') {
      WordNet.sendAction({ type: 'pass' });
    }
    if (!silent) showToast(`${currentPlayer().name} passed their turn`);
    executePass(state.currentIdx);
  }

  /* -------------------------------------------------------------------
     CORE GAME ACTIONS (Shared by Local, AI, and Online!)
     ------------------------------------------------------------------- */
  function executeDrop(index, letter, playerIdx) {
    if (!state || state.gameOver) return;
    if (state.grid[index]) return;

    const p = state.players[playerIdx];
    state.grid[index] = letter;
    state.lastDropIndex = index;
    state.lastDropColor = p.color;
    selectedIndices = [];
    hintIndices = [];
    armedPowerup = null;

    SoundFX.drop();
    const cell = els.gameGrid.children[index];
    FX.burstElement(cell, 14, { speed: 4.2, size: 5.5, colors: ['#fff36b', '#cf63ff', '#ffffff'] });

    advanceTurn({ animateDropIdx: index });
  }

  function executeStrike(indices, word, playerIdx) {
    if (!state || state.gameOver) return;
    isAnimating = true;
    selectedIndices = [...indices];
    hintIndices = [];
    armedPowerup = null;

    const p = state.players[playerIdx];
    const pts = word.length;
    const coinGain = state.powerupsEnabled ? pts * 2 : 0;

    // Dramatic lightning blast + audio!
    renderGrid();
    FX.drawStrikeLines(els.strikeSvg, els.gameGrid, indices, true);
    SoundFX.strike(pts);
    FX.shakeBoard(pts >= 5);

    // Burst particles & shatter tiles
    let cx = 0;
    let cy = 0;
    indices.forEach(idx => {
      const cell = els.gameGrid.children[idx];
      if (!cell) return;
      cell.classList.add('strike-burst');
      const r = cell.getBoundingClientRect();
      cx += r.left + r.width / 2;
      cy += r.top + r.height / 2;
      FX.burstAt(r.left + r.width / 2, r.top + r.height / 2, 16, {
        speed: 6.2,
        size: 6.5,
        shapes: ['star', 'circle']
      });
    });

    if (indices.length > 0) {
      FX.floatScore(cx / indices.length, cy / indices.length, `+${pts}`, '#fff36b');
    }

    // Combo callouts
    if (pts >= 7) FX.callout('LEGENDARY!');
    else if (pts === 6) FX.callout('MEGA STRIKE!');
    else if (pts === 5) FX.callout('AWESOME!');
    else if (pts === 4) FX.callout('STRIKE!');
    else FX.callout('NICE!');

    setTimeout(() => {
      if (!state) return;
      indices.forEach(idx => {
        state.grid[idx] = null;
        if (state.lastDropIndex === idx) state.lastDropIndex = -1;
      });
      p.score += pts;
      p.coins += coinGain;
      p.strikes += 1;
      state.totalStrikes += 1;
      state.usedWords.add(word.toUpperCase());
      if (word.length > state.bestWord.length) {
        state.bestWord = word.toUpperCase();
      }
      state.history.unshift({
        word: word.toUpperCase(),
        points: pts,
        playerName: p.name,
        color: p.color
      });

      selectedIndices = [];
      isAnimating = false;

      if (pts >= 5) FX.confettiShower(45);

      if (state.gameRule === 'points' && p.score >= state.targetPoints) {
        renderAll({ popPlayerIdx: playerIdx });
        endGame(`${p.name} Reached ${state.targetPoints} pts!`);
        return;
      }

      renderAll({ popPlayerIdx: playerIdx });
      advanceTurn();
    }, 430);
  }

  function executePass() {
    if (!state || state.gameOver) return;
    selectedIndices = [];
    armedPowerup = null;
    hintIndices = [];
    advanceTurn();
  }

  function executeBomb(index, playerIdx) {
    if (!state || !state.grid[index]) return;
    const p = state.players[playerIdx];
    if (p.powerups.bomb <= 0) return;

    p.powerups.bomb -= 1;
    armedPowerup = null;
    selectedIndices = [];
    hintIndices = [];

    const cell = els.gameGrid.children[index];
    SoundFX.bomb();
    FX.shakeBoard(true);
    FX.burstElement(cell, 28, {
      speed: 7,
      size: 7.5,
      colors: ['#ff4d6d', '#ffdd2e', '#ffffff', '#cf63ff']
    });
    cell.classList.add('strike-burst');

    setTimeout(() => {
      if (!state) return;
      state.grid[index] = null;
      if (state.lastDropIndex === index) state.lastDropIndex = -1;
      showToast('💥 Boom! Tile cleared — still your turn!');
      renderAll();
    }, 340);
  }

  function executeSwap(index, letter, playerIdx) {
    if (!state || !state.grid[index]) return;
    const p = state.players[playerIdx];
    if (p.powerups.swap <= 0) return;

    p.powerups.swap -= 1;
    state.grid[index] = letter;
    state.lastDropIndex = index;
    state.lastDropColor = p.color;
    selectedIndices = [];
    hintIndices = [];

    SoundFX.swap();
    renderAll({ animateDropIdx: index });
    const cell = els.gameGrid.children[index];
    FX.burstElement(cell, 20, { speed: 5.5, size: 6, colors: ['#cf63ff', '#fff36b', '#ffffff'] });
    showToast(`🚀 Swapped tile to "${letter}" — still your turn!`);
  }

  function executeBuy(item, playerIdx) {
    if (!state || !state.powerupsEnabled) return;
    const p = state.players[playerIdx];
    const cost = POWERUP_COSTS[item];
    if (!p || !cost || p.coins < cost) return;

    p.coins -= cost;
    p.powerups[item] += 1;
    SoundFX.buy();
    showToast(`Bought +1 ${item.toUpperCase()}!`);
    renderPowerups();
    renderScoreboard();
    updateShopModal();
  }

  function advanceTurn(renderOpts = {}) {
    if (!state || state.gameOver) return;
    state.currentIdx = (state.currentIdx + 1) % state.players.length;
    renderAll(renderOpts);
    resetTurnTimer();

    if (currentPlayer().isAI) {
      scheduleAITurn();
    }
  }

  /* -------------------------------------------------------------------
     AI BOT TURN EXECUTION (With Animated Letter Selection!)
     ------------------------------------------------------------------- */
  function scheduleAITurn() {
    clearTimeout(aiTimerHandle);
    if (!state || state.gameOver || paused) return;

    aiTimerHandle = setTimeout(() => {
      if (!state || state.gameOver || paused || !currentPlayer().isAI) return;
      const move = WordAI.decideMove(
        state.grid,
        lobby.aiDifficulty,
        state.minWordLen,
        state.usedWords,
        state.allowDuplicates
      );

      if (move.type === 'drop') {
        executeDrop(move.index, move.letter, state.currentIdx);
      } else if (move.type === 'strike') {
        // Visually highlight letters one by one so the human can follow the AI's strike!
        selectedIndices = [];
        let step = 0;
        const pickNext = () => {
          if (!state || state.gameOver || paused) return;
          if (step < move.indices.length) {
            selectedIndices.push(move.indices[step]);
            SoundFX.select(step);
            renderGrid();
            renderWordBar();
            step++;
            aiTimerHandle = setTimeout(pickNext, 260);
          } else {
            aiTimerHandle = setTimeout(() => {
              if (!state || state.gameOver) return;
              executeStrike(move.indices, move.word, state.currentIdx);
            }, 340);
          }
        };
        pickNext();
      } else {
        showToast(`${currentPlayer().name} passed!`);
        executePass();
      }
    }, 850);
  }

  /* -------------------------------------------------------------------
     POWER-UPS & SHOP
     ------------------------------------------------------------------- */
  function handlePowerupClick(type) {
    if (!isMyTurn() || !state.powerupsEnabled) return;
    SoundFX.unlock();
    const p = currentPlayer();
    if (p.powerups[type] <= 0) {
      openShop();
      return;
    }

    if (type === 'hint') {
      const found = WordDict.findWordsOnGrid(
        state.grid,
        state.minWordLen,
        5,
        state.allowDuplicates ? null : state.usedWords
      );
      if (found.length === 0) {
        showToast('No words yet — drop a vowel or consonant!');
        SoundFX.invalid();
        return;
      }
      p.powerups.hint -= 1;
      const pick = found[0];
      hintIndices = pick.indices;
      SoundFX.hint();
      showToast(`🧲 Hint: "${pick.word}" is hiding on the board!`);
      renderGrid();
      renderPowerups();
      renderScoreboard();
      return;
    }

    // Bomb or Swap toggles armed mode
    if (armedPowerup === type) {
      armedPowerup = null;
      SoundFX.deselect();
    } else {
      const hasTiles = state.grid.some(Boolean);
      if (!hasTiles) {
        showToast('No tiles on the grid yet!');
        return;
      }
      armedPowerup = type;
      selectedIndices = [];
      SoundFX.click();
    }
    renderGrid();
    renderWordBar();
    renderPowerups();
  }

  function openShop() {
    if (!state || !state.powerupsEnabled) return;
    SoundFX.click();
    updateShopModal();
    openModal(els.shopModal);
  }

  function updateShopModal() {
    const p = state.mode === 'online'
      ? (state.players.find(pl => pl.id === myOnlineId) || currentPlayer())
      : currentPlayer();
    els.shopCoinsValue.textContent = String(p.coins);
    els.shopOwnerLabel.textContent = `${p.name}'s Coins`;
    document.querySelectorAll('.buy-btn').forEach(btn => {
      const item = btn.dataset.buy;
      const cost = POWERUP_COSTS[item];
      btn.disabled = p.coins < cost || (state.mode === 'online' && !isMyTurn());
    });
  }

  /* -------------------------------------------------------------------
     GAME OVER / VICTORY
     ------------------------------------------------------------------- */
  function endGame(reasonTitle) {
    if (!state || state.gameOver) return;
    state.gameOver = true;
    stopAllTimers();
    armedPowerup = null;
    selectedIndices = [];

    SoundFX.victory();
    FX.confettiShower(130);

    const sorted = [...state.players].sort((a, b) => b.score - a.score || b.strikes - a.strikes);
    const topScore = sorted[0].score;
    const winners = sorted.filter(p => p.score === topScore);

    els.winnerBanner.textContent = winners.length > 1
      ? `🤝 It's a Tie! (${topScore} pts)`
      : `🏆 ${winners[0].name} Wins!`;
    $('victoryTitle').textContent = reasonTitle || 'MATCH COMPLETE!';
    els.statBestWord.textContent = state.bestWord || '—';
    els.statTotalStrikes.textContent = String(state.totalStrikes);

    els.victoryStandings.innerHTML = '';
    sorted.forEach((p, idx) => {
      const row = document.createElement('div');
      row.className = `standing-row${p.score === topScore ? ' first' : ''}`;
      const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}.`;
      row.innerHTML = `<span>${medal} ${escapeHtml(p.name)}</span><span class="standing-score">${p.score} pts</span>`;
      els.victoryStandings.appendChild(row);
    });

    // Pop stars in sequence like reference Level Complete!
    const stars = els.victoryStars.querySelectorAll('.star-svg');
    stars.forEach(s => s.classList.remove('pop-in'));
    openModal(els.victoryModal);
    stars.forEach((s, i) => {
      setTimeout(() => s.classList.add('pop-in'), 140 + i * 190);
    });
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  /* -------------------------------------------------------------------
     ONLINE ROOM MULTIPLAYER EVENTS
     ------------------------------------------------------------------- */
  function setupOnlineHandlers() {
    WordNet.on('status', (data) => {
      const dot = els.onlineStatusBar.querySelector('.status-dot');
      dot.className = 'status-dot';
      if (data.connected) dot.classList.add('connected');
      else if (data.error) dot.classList.add('error');
      els.onlineStatusText.textContent = data.text;
    });

    WordNet.on('welcome', (msg) => {
      myOnlineId = msg.playerId;
    });

    WordNet.on('error_msg', (msg) => {
      showToast(msg.message || 'Server error');
      SoundFX.invalid();
    });

    WordNet.on('room_joined', (msg) => {
      onlineRoomPlayers = msg.players;
      onlineRoomConfig = msg.config;
      els.displayRoomCode.textContent = msg.code;
      renderWaitingRoom();
      showScreen(els.waitingRoomScreen);
      SoundFX.drop();
    });

    WordNet.on('room_update', (msg) => {
      onlineRoomPlayers = msg.players;
      onlineRoomConfig = msg.config;
      if (els.waitingRoomScreen.classList.contains('active')) {
        renderWaitingRoom();
      }
      if (state && state.mode === 'online' && !state.gameOver && msg.players.length < 2) {
        showToast('Opponent left the room');
      }
    });

    WordNet.on('game_started', (msg) => {
      initGameState({
        mode: 'online',
        players: msg.players,
        config: msg.config,
        initialGrid: msg.grid
      });
    });

    WordNet.on('game_action', (msg) => {
      if (!state || state.mode !== 'online') return;
      // Ignore echo of our own action since we already executed it locally
      if (msg.playerId === myOnlineId) return;
      const idx = state.players.findIndex(p => p.id === msg.playerId);
      const actIdx = idx !== -1 ? idx : state.currentIdx;
      const a = msg.action;
      const actorName = state.players[actIdx]?.name || 'Opponent';
      if (a.type === 'drop') {
        showToast(`${actorName} dropped "${a.letter}"`, 1700);
        executeDrop(a.index, a.letter, actIdx);
      } else if (a.type === 'strike') {
        showToast(`⚡ ${actorName} struck ${a.word} (+${a.word.length})!`, 2400);
        executeStrike(a.indices, a.word, actIdx);
      } else if (a.type === 'pass') {
        showToast(`${actorName} passed!`, 1800);
        executePass();
      } else if (a.type === 'bomb') {
        showToast(`💣 ${actorName} blasted a tile!`, 1900);
        executeBomb(a.index, actIdx);
      } else if (a.type === 'swap') {
        showToast(`🚀 ${actorName} swapped a tile to "${a.letter}"`, 1900);
        executeSwap(a.index, a.letter, actIdx);
      } else if (a.type === 'buy') {
        executeBuy(a.item, actIdx);
      }
    });
  }

  function renderWaitingRoom() {
    els.waitingPlayersList.innerHTML = '';
    onlineRoomPlayers.forEach((p, idx) => {
      const chip = document.createElement('div');
      chip.className = 'waiting-player-chip';
      const dotColor = PLAYER_COLORS[idx % PLAYER_COLORS.length];
      chip.innerHTML = `
        <span><span class="chip-dot" style="display:inline-block;background:${dotColor};margin-right:8px;vertical-align:middle;"></span>${escapeHtml(p.name)}${p.id === myOnlineId ? ' (You)' : ''}</span>
        <span>${p.isHost ? '👑 Host' : 'Ready'}</span>
      `;
      els.waitingPlayersList.appendChild(chip);
    });

    if (onlineRoomConfig) {
      els.waitingRuleSummary.textContent = onlineRoomConfig.gameRule === 'timed'
        ? `⏱ Timed Match: ${Math.round(onlineRoomConfig.timedSeconds / 60)} min · ${onlineRoomConfig.powerups ? 'Power-Ups ON' : 'Classic'}`
        : `🏆 First to ${onlineRoomConfig.targetPoints} pts · ${onlineRoomConfig.powerups ? 'Power-Ups ON' : 'Classic'}`;
    }

    const host = WordNet.getIsHost();
    els.startOnlineGameBtn.classList.toggle('hidden', !host);
    els.startOnlineGameBtn.disabled = onlineRoomPlayers.length < 2;
    els.waitingHint.textContent = host
      ? (onlineRoomPlayers.length < 2 ? 'Share the room code — need at least 2 players to start!' : 'Everyone ready? Click START MATCH!')
      : 'Waiting for the host to start the match...';
  }

  /* -------------------------------------------------------------------
     EVENT WIRING
     ------------------------------------------------------------------- */
  function bindEvents() {
    bindSegmented(els.opponentTypeGroup, (val) => {
      lobby.opponentType = val;
      els.localSetupOptions.classList.toggle('hidden', val !== 'local');
      els.aiSetupOptions.classList.toggle('hidden', val !== 'ai');
      els.onlineSetupOptions.classList.toggle('hidden', val !== 'online');
      els.startGameBtn.classList.toggle('hidden', val === 'online');

      if (val === 'online') {
        WordNet.connect().catch(err => showToast(err.message, 3400));
      }
    });

    bindSegmented(els.playerCountGroup, (val) => {
      lobby.playerCount = Number(val);
      renderPlayerNameInputs();
    });

    bindSegmented(els.aiDiffGroup, (val) => {
      lobby.aiDifficulty = val;
    });

    bindSegmented(els.gameRuleGroup, (val) => {
      lobby.gameRule = val;
      els.pointsOptionsRow.classList.toggle('hidden', val !== 'points');
      els.timedOptionsRow.classList.toggle('hidden', val !== 'timed');
    });

    bindSegmented(els.pointsOptionsRow, (val) => {
      lobby.targetPoints = Number(val);
    });

    bindSegmented(els.timedOptionsRow, (val) => {
      lobby.timedSeconds = Number(val);
    });

    els.powerupsToggle.addEventListener('change', () => {
      lobby.powerups = els.powerupsToggle.checked;
    });
    els.starterLettersToggle.addEventListener('change', () => {
      lobby.starterLetters = els.starterLettersToggle.checked;
    });

    els.startGameBtn.addEventListener('click', startLocalOrAI);

    // Online buttons
    els.createRoomBtn.addEventListener('click', async () => {
      SoundFX.unlock();
      try {
        await WordNet.connect();
        const name = els.onlinePlayerName.value.trim() || 'Player';
        WordNet.createRoom(name, getOnlineConfig());
      } catch (err) {
        showToast(err.message, 3400);
      }
    });

    els.joinRoomBtn.addEventListener('click', async () => {
      SoundFX.unlock();
      const code = els.roomCodeInput.value.trim().toUpperCase();
      if (code.length !== 4) {
        showToast('Enter a 4-letter room code!');
        return;
      }
      try {
        await WordNet.connect();
        const name = els.onlinePlayerName.value.trim() || 'Player';
        WordNet.joinRoom(code, name);
      } catch (err) {
        showToast(err.message, 3400);
      }
    });

    els.copyCodeBtn.addEventListener('click', () => {
      const code = els.displayRoomCode.textContent;
      navigator.clipboard?.writeText(code).catch(() => {});
      showToast(`Copied room code ${code}!`);
    });

    if (els.shareInviteBtn) {
      els.shareInviteBtn.addEventListener('click', () => {
        const code = els.displayRoomCode.textContent;
        const url = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(code)}`;
        if (navigator.share) {
          navigator.share({
            title: 'Join my Word Strike room!',
            text: `Join me on Word Strike! Room code: ${code}`,
            url
          }).catch(() => {
            navigator.clipboard?.writeText(url).catch(() => {});
            showToast(`Invite link copied! (${code})`);
          });
        } else {
          navigator.clipboard?.writeText(url).catch(() => {});
          showToast(`Invite link copied! (${code})`);
        }
      });
    }

    if (els.logToggleBtn) {
      els.logToggleBtn.addEventListener('click', () => {
        const collapsed = els.logPanel.classList.toggle('collapsed');
        els.logToggleBtn.setAttribute('aria-expanded', String(!collapsed));
      });
    }

    els.leaveRoomBtn.addEventListener('click', () => {
      WordNet.leaveRoom();
      showScreen(els.lobbyScreen);
    });

    els.startOnlineGameBtn.addEventListener('click', () => {
      WordNet.startGame();
    });

    // Sound toggles
    ['soundToggleLobby', 'soundToggleGame'].forEach(id => {
      $(id).addEventListener('click', () => {
        settings.sound = !settings.sound;
        SoundFX.setEnabled(settings.sound);
        syncSoundIcons();
        syncSettingsUI();
        saveSettings();
        if (settings.sound) SoundFX.click();
      });
    });

    // Modals: How To
    $('howToBtnLobby').addEventListener('click', () => { SoundFX.click(); openModal(els.howToModal); });
    $('pauseHowToBtn').addEventListener('click', () => { SoundFX.click(); openModal(els.howToModal); });
    $('closeHowToBtn').addEventListener('click', () => closeModal(els.howToModal));
    $('gotItBtn').addEventListener('click', () => closeModal(els.howToModal));

    // Modals: Settings
    $('settingsBtnLobby').addEventListener('click', () => { SoundFX.click(); syncSettingsUI(); openModal(els.settingsModal); });
    $('pauseSettingsBtn').addEventListener('click', () => { SoundFX.click(); syncSettingsUI(); openModal(els.settingsModal); });
    $('closeSettingsBtn').addEventListener('click', () => closeModal(els.settingsModal));
    $('saveSettingsBtn').addEventListener('click', () => {
      settings.sound = els.settingSound.checked;
      settings.turnTimer = Number(els.settingTurnTimer.value);
      settings.minWordLen = Number(els.settingMinWordLen.value);
      settings.allowDuplicates = els.settingAllowDuplicates.checked;
      settings.houseRules = els.settingHouseRules.checked;
      SoundFX.setEnabled(settings.sound);
      syncSoundIcons();
      saveSettings();

      if (state && !state.gameOver && state.mode !== 'online') {
        state.turnTimerMax = settings.turnTimer;
        state.minWordLen = settings.minWordLen;
        state.allowDuplicates = settings.allowDuplicates;
        state.houseRules = settings.houseRules;
        resetTurnTimer();
        renderWordBar();
      }
      closeModal(els.settingsModal);
      SoundFX.click();
      showToast('Settings saved!');
    });

    // Modals: Pause
    $('pauseBtnGame').addEventListener('click', () => {
      if (!state || state.gameOver) return;
      SoundFX.click();
      if (state.mode !== 'online') paused = true;
      openModal(els.pauseModal);
    });
    const resumeGame = () => {
      closeModal(els.pauseModal);
      paused = false;
      SoundFX.click();
      if (state && !state.gameOver && currentPlayer().isAI) scheduleAITurn();
    };
    $('closePauseBtn').addEventListener('click', resumeGame);
    $('resumeBtn').addEventListener('click', resumeGame);
    $('pauseRestartBtn').addEventListener('click', () => {
      closeModal(els.pauseModal);
      if (state && state.mode === 'online') {
        WordNet.sendRematch();
      } else {
        startLocalOrAI();
      }
    });
    const goHome = () => {
      stopAllTimers();
      if (state && state.mode === 'online') WordNet.leaveRoom();
      state = null;
      closeModal(els.pauseModal);
      closeModal(els.victoryModal);
      closeModal(els.shopModal);
      closeModal(els.letterPickerModal);
      showScreen(els.lobbyScreen);
    };
    $('pauseHomeBtn').addEventListener('click', goHome);
    $('homeBtnGame').addEventListener('click', goHome);
    $('victoryHomeBtn').addEventListener('click', goHome);

    // Victory Replay
    els.victoryReplayBtn.addEventListener('click', () => {
      if (state && state.mode === 'online') {
        WordNet.sendRematch();
      } else {
        startLocalOrAI();
      }
    });

    // Game action buttons
    els.clearSelectionBtn.addEventListener('click', () => {
      selectedIndices = [];
      SoundFX.deselect();
      renderGrid();
      renderWordBar();
    });
    els.strikeBtn.addEventListener('click', handleStrikeClick);
    els.passTurnBtn.addEventListener('click', () => {
      if (!isMyTurn()) return;
      SoundFX.click();
      performPass(false);
    });

    // Letter Picker modal
    $('closePickerBtn').addEventListener('click', () => {
      pickerTarget = null;
      closeModal(els.letterPickerModal);
    });
    $('randomLetterBtn').addEventListener('click', () => handlePickerLetter(WordDict.randomLetter()));
    $('vowelLetterBtn').addEventListener('click', () => handlePickerLetter(WordDict.randomVowel()));

    // Power-up buttons & Shop
    els.puHintBtn.addEventListener('click', () => handlePowerupClick('hint'));
    els.puBombBtn.addEventListener('click', () => handlePowerupClick('bomb'));
    els.puSwapBtn.addEventListener('click', () => handlePowerupClick('swap'));
    els.cancelPowerupBtn.addEventListener('click', () => {
      armedPowerup = null;
      SoundFX.deselect();
      renderGrid();
      renderPowerups();
    });

    els.shopBtnGame.addEventListener('click', openShop);
    $('closeShopBtn').addEventListener('click', () => closeModal(els.shopModal));
    $('shopDoneBtn').addEventListener('click', () => closeModal(els.shopModal));
    document.querySelectorAll('.buy-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!state) return;
        const item = btn.dataset.buy;
        if (state.mode === 'online') {
          if (!isMyTurn()) return;
          WordNet.sendAction({ type: 'buy', item });
        }
        executeBuy(item, state.currentIdx);
      });
    });

    // Keyboard shortcuts!
    document.addEventListener('keydown', (e) => {
      // Letter picker open -> instant A-Z drop!
      if (!els.letterPickerModal.classList.contains('hidden')) {
        if (e.key === 'Escape') {
          pickerTarget = null;
          closeModal(els.letterPickerModal);
          return;
        }
        if (/^[a-zA-Z]$/.test(e.key)) {
          e.preventDefault();
          handlePickerLetter(e.key.toUpperCase());
        }
        return;
      }

      if (!state || !els.gameScreen.classList.contains('active') || paused || state.gameOver) return;
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;

      if (e.key === 'Escape') {
        if (armedPowerup) {
          armedPowerup = null;
          renderGrid();
          renderPowerups();
        } else if (selectedIndices.length > 0) {
          selectedIndices = [];
          renderGrid();
          renderWordBar();
        }
      } else if (e.key === 'Backspace' && selectedIndices.length > 0 && isMyTurn()) {
        e.preventDefault();
        selectedIndices.pop();
        SoundFX.deselect();
        renderGrid();
        renderWordBar();
      } else if (e.key === 'Enter' && selectedIndices.length > 0 && isMyTurn()) {
        e.preventDefault();
        handleStrikeClick();
      }
    });

    // Keep lightning arcs aligned on window resize
    window.addEventListener('resize', () => {
      if (state && selectedIndices.length >= 2) {
        FX.drawStrikeLines(els.strikeSvg, els.gameGrid, selectedIndices, false);
      }
    });
  }

  function applyInviteFromUrl() {
    try {
      const params = new URLSearchParams(window.location.search);
      const code = (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
      if (code.length === 4) {
        lobby.opponentType = 'online';
        els.opponentTypeGroup.querySelectorAll('button').forEach(b => {
          b.classList.toggle('active', b.dataset.value === 'online');
        });
        els.localSetupOptions.classList.add('hidden');
        els.aiSetupOptions.classList.add('hidden');
        els.onlineSetupOptions.classList.remove('hidden');
        els.startGameBtn.classList.add('hidden');
        els.roomCodeInput.value = code;
        WordNet.connect()
          .then(() => showToast(`Ready to join room ${code}! Enter your name & tap JOIN.`))
          .catch(err => showToast(err.message, 3400));
      }
    } catch (_) {}
  }

  /* -------------------------------------------------------------------
     BOOT
     ------------------------------------------------------------------- */
  loadSettings();
  renderPlayerNameInputs();
  buildLetterKeyboard();
  setupOnlineHandlers();
  bindEvents();
  applyInviteFromUrl();
})();
