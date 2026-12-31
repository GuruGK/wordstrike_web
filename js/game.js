/* =====================================================================
   WORD STRIKE — Core Game Engine & UI Controller
   Bilingual (English + தமிழ் Tamil) • 5x5 Drop & Strike • Strike-After-Drop!
   ===================================================================== */

(() => {
  const PLAYER_COLORS = [
    '#ffdd2e', '#ff5ca8', '#3df5c1', '#60b8ff', '#ff9b42',
    '#c77dff', '#7ae582', '#ff6b6b', '#4cc9f0', '#f7b267'
  ];
  const DEFAULT_NAMES = [
    'Player 1', 'Player 2', 'Player 3', 'Player 4', 'Player 5',
    'Player 6', 'Player 7', 'Player 8', 'Player 9', 'Player 10'
  ];
  const POWERUP_COSTS = { hint: 4, bomb: 5, swap: 5 };
  const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const VOWEL_SET = new Set(['A', 'E', 'I', 'O', 'U']);
  const SESSION_KEY = 'word_strike_session';

  // Persisted settings
  const settings = {
    language: 'en', // 'en' | 'ta'
    sound: true,
    strikeAfterDrop: true,
    turnTimer: 0,
    minWordLen: 3,
    allowDuplicates: true,
    houseRules: false
  };

  // Lobby configuration
  const lobby = {
    language: 'en',
    opponentType: 'local', // 'local' | 'ai' | 'online'
    playerCount: 2,
    aiDifficulty: 'medium',
    gameRule: 'points', // 'points' | 'timed' | 'mixit'
    targetPoints: 25,
    timedSeconds: 120,
    mixitRounds: 10,
    powerups: true,
    starterLetters: true,
    names: [...DEFAULT_NAMES]
  };

  // Active game state
  let state = null;
  let selectedIndices = [];
  let hintIndices = [];
  let pickerTarget = null; // { mode: 'drop' | 'swap', index }
  let armedPowerup = null; // null | 'bomb' | 'swap'
  let activeTaConsonant = 'க';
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

  const $ = (id) => document.getElementById(id);

  const els = {
    lobbyScreen: $('lobbyScreen'),
    waitingRoomScreen: $('waitingRoomScreen'),
    gameScreen: $('gameScreen'),

    lobbyLangQuick: $('lobbyLangQuick'),
    quickPlayBtn: $('quickPlayBtn'),
    customGameBtn: $('customGameBtn'),
    onlineGameBtn: $('onlineGameBtn'),
    customGameModal: $('customGameModal'),
    onlineGameModal: $('onlineGameModal'),
    toolsModal: $('toolsModal'),
    toolsBtnGame: $('toolsBtnGame'),
    toolsLiveDot: $('toolsLiveDot'),
    currentPlayerScore: $('currentPlayerScore'),
    playersMinusBtn: $('playersMinusBtn'),
    playersPlusBtn: $('playersPlusBtn'),
    playersCountValue: $('playersCountValue'),
    onlineLangGroup: $('onlineLangGroup'),
    onlineRuleGroup: $('onlineRuleGroup'),
    mixitTimerChip: $('mixitTimerChip'),
    languageGroup: $('languageGroup'),
    opponentTypeGroup: $('opponentTypeGroup'),
    playerCountGroup: $('playerCountGroup'),
    aiDiffGroup: $('aiDiffGroup'),
    gameRuleGroup: $('gameRuleGroup'),
    pointsOptionsRow: $('pointsOptionsRow'),
    timedOptionsRow: $('timedOptionsRow'),
    mixitOptionsRow: $('mixitOptionsRow'),
    pointsChoices: $('pointsChoices'),
    timedChoices: $('timedChoices'),
    mixitChoices: $('mixitChoices'),
    mixitModeNote: $('mixitModeNote'),
    mixitOverlay: $('mixitOverlay'),
    mixitSetterPanel: $('mixitSetterPanel'),
    mixitRoundBadge: $('mixitRoundBadge'),
    mixitSetterTitle: $('mixitSetterTitle'),
    mixitSetterSub: $('mixitSetterSub'),
    mixitSecretInput: $('mixitSecretInput'),
    mixitEyeBtn: $('mixitEyeBtn'),
    mixitTilesPreview: $('mixitTilesPreview'),
    mixitRandomWordBtn: $('mixitRandomWordBtn'),
    mixitSubmitBtn: $('mixitSubmitBtn'),
    mixitWaitPanel: $('mixitWaitPanel'),
    mixitWaitBadge: $('mixitWaitBadge'),
    mixitWaitTitle: $('mixitWaitTitle'),
    mixitWaitSub: $('mixitWaitSub'),
    mixitResultPanel: $('mixitResultPanel'),
    mixitResultBadge: $('mixitResultBadge'),
    mixitResultTitle: $('mixitResultTitle'),
    mixitRevealedWord: $('mixitRevealedWord'),
    mixitResultSub: $('mixitResultSub'),
    mixitClueBar: $('mixitClueBar'),
    mixitClueText: $('mixitClueText'),
    mixitHintBtn: $('mixitHintBtn'),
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

    displayRoomCode: $('displayRoomCode'),
    copyCodeBtn: $('copyCodeBtn'),
    shareInviteBtn: $('shareInviteBtn'),
    waitingPlayersList: $('waitingPlayersList'),
    waitingRuleSummary: $('waitingRuleSummary'),
    leaveRoomBtn: $('leaveRoomBtn'),
    startOnlineGameBtn: $('startOnlineGameBtn'),
    waitingHint: $('waitingHint'),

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

    letterPickerModal: $('letterPickerModal'),
    letterPickerTitle: $('letterPickerTitle'),
    letterPickerSub: $('letterPickerSub'),
    letterKeyboard: $('letterKeyboard'),
    tamilKeyboard: $('tamilKeyboard'),
    taFormsLabel: $('taFormsLabel'),
    taFormsBar: $('taFormsBar'),
    taVowelsLabel: $('taVowelsLabel'),
    taVowelsGrid: $('taVowelsGrid'),
    taConsLabel: $('taConsLabel'),
    taConsGrid: $('taConsGrid'),
    randomLetterBtn: $('randomLetterBtn'),
    vowelLetterBtn: $('vowelLetterBtn'),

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

    settingLanguage: $('settingLanguage'),
    settingSound: $('settingSound'),
    settingStrikeAfterDrop: $('settingStrikeAfterDrop'),
    settingTurnTimer: $('settingTurnTimer'),
    settingMinWordLen: $('settingMinWordLen'),
    settingAllowDuplicates: $('settingAllowDuplicates'),
    settingHouseRules: $('settingHouseRules'),

    toast: $('toast')
  };

  function activeLang() {
    return (state && state.language) || I18N.getLang() || 'en';
  }

  /* -------------------------------------------------------------------
     LANGUAGE APPLICATION (Instant English <-> தமிழ்!)
     ------------------------------------------------------------------- */
  function setText(el, val) {
    if (el) el.textContent = val;
  }
  function setHtml(el, val) {
    if (el) el.innerHTML = val;
  }

  function applyLanguage(lang) {
    I18N.setLang(lang);
    const t = I18N.t;

    // Home menu 3-button copy
    setText($('quickPlayLabel'), lang === 'ta' ? 'விரைவு ஆட்டம்' : 'QUICK PLAY');
    setText($('quickPlaySub'), lang === 'ta' ? 'English · 25 புள்ளி · 2 பேர் · 4 எழுத்து' : 'English · 25 pts · 2 Players · 4 Starter Letters');
    setText($('customGameLabel'), lang === 'ta' ? 'தனிப்பயன் ஆட்டம்' : 'CUSTOM GAME');
    setText($('customGameSub'), lang === 'ta' ? 'மொழி · முறை · 10 பேர் வரை · மிக்ஸ் இட்!' : 'Language · Mode · Up to 10 Players · Mix It!');
    setText($('onlineGameLabel'), lang === 'ta' ? 'ஆன்லைன் ஆட்டம்' : 'PLAY ONLINE');
    setText($('onlineGameSub'), lang === 'ta' ? 'அறை உருவாக்கு / நண்பருடன் சேர்' : 'Create Room or Join Friends Live');
    els.lobbyLangQuick?.querySelectorAll('button').forEach(b => {
      b.classList.toggle('active', b.dataset.value === lang);
    });
    els.onlineLangGroup?.querySelectorAll('button').forEach(b => {
      b.classList.toggle('active', b.dataset.value === lang);
    });

    // Tools Modal labels
    setText($('toolsTitle'), lang === 'ta' ? 'கருவிகள் & தகவல்' : 'TOOLS & INFO');
    setText($('toolsPowerupsTitle'), `🚀 ${t('powerupsHeading')}`);
    setText($('toolsPlayersTitle'), `👑 ${t('playersHeading')}`);
    const wordsTitleEl = $('toolsWordsTitle');
    if (wordsTitleEl) {
      const cnt = state ? state.history.length : 0;
      wordsTitleEl.innerHTML = `📜 ${t('struckWordsHeading')} <span id="logCountBadge" class="log-count-badge">${cnt}</span>`;
      els.logCountBadge = $('logCountBadge');
    }
    setText($('toolsHowToBtn'), lang === 'ta' ? '? விதி' : '? Rules');
    setText($('toolsSettingsBtn'), lang === 'ta' ? '⚙ அமைப்பு' : '⚙ Settings');
    setText($('toolsRestartBtn'), lang === 'ta' ? '🔄 மீண்டும்' : '🔄 Restart');
    setText($('customGameTitle'), lang === 'ta' ? 'தனிப்பயன் ஆட்டம்' : 'CUSTOM GAME');
    setText($('onlineGameTitle'), lang === 'ta' ? 'ஆன்லைன் ஆட்டம்' : 'PLAY ONLINE');
    setText(els.createRoomBtn, t('createRoom'));
    setText(els.joinRoomBtn, lang === 'ta' ? 'சேர்' : 'JOIN ROOM');
    setText(els.startGameBtn, lang === 'ta' ? '⚡ ஆட்டம் தொடங்கு' : '⚡ START GAME');

    // Lobby labels (if present)
    const lobbyRibbon = document.querySelector('.lobby-ribbon .ribbon-text');
    setText(lobbyRibbon, t('appTitle'));
    setText($('lobbyTagline'), t('tagline'));
    setText($('labelLanguage'), lang === 'ta' ? 'மொழி' : 'Language');
    setText($('labelPlayMode'), lang === 'ta' ? 'முறை' : 'Mode');
    setText($('labelPlayersCount'), lang === 'ta' ? 'ஆட்டக்காரர்' : 'Players');
    setText($('labelAiDiff'), lang === 'ta' ? 'AI நிலை' : 'AI Level');
    setText($('labelGameRule'), lang === 'ta' ? 'விதி' : 'Rule');
    setText($('labelGoal'), lang === 'ta' ? 'இலக்கு' : 'Goal');
    setText($('labelTime'), lang === 'ta' ? 'நேரம்' : 'Time');
    setText($('labelRounds'), lang === 'ta' ? 'சுற்று' : 'Rounds');
    setText($('labelPowerupsToggle'), lang === 'ta' ? 'பவர்-அப்' : 'Power-Ups');
    setText($('labelStarterToggle'), lang === 'ta' ? '4 ஆரம்ப எழுத்து' : '4 Starter Letters');
    setText($('namesDetailsSummary'), lang === 'ta' ? 'பெயர்களை மாற்று' : 'Edit Player Names');
    setText($('modeLocalBtn'), lang === 'ta' ? 'நேருக்கு நேர்' : 'Pass & Play');
    setText($('modeAiBtn'), lang === 'ta' ? 'vs AI' : 'vs AI');

    els.languageGroup?.querySelectorAll('button').forEach(b => {
      b.classList.toggle('active', b.dataset.value === lang);
    });

    const localLabel = els.localSetupOptions?.querySelector('.setup-label');
    setText(localLabel, t('players'));
    els.playerCountGroup?.querySelectorAll('button').forEach(b => {
      b.textContent = t('playersN', Number(b.dataset.value));
    });

    const aiLabel = els.aiSetupOptions?.querySelector('.setup-label');
    setText(aiLabel, t('aiDifficulty'));
    els.aiDiffGroup?.querySelectorAll('button').forEach(b => {
      const map = { easy: 'aiEasy', medium: 'aiMedium', hard: 'aiHard' };
      b.textContent = t(map[b.dataset.value]);
    });

    const ruleLabel = els.gameRuleGroup?.previousElementSibling;
    setText(ruleLabel, t('gameRule'));
    els.gameRuleGroup?.querySelectorAll('button').forEach(b => {
      if (b.dataset.value === 'points') b.textContent = t('rulePoints');
      else if (b.dataset.value === 'timed') b.textContent = t('ruleTimed');
      else if (b.dataset.value === 'mixit') b.textContent = t('ruleMixit');
    });
    setText(els.pointsOptionsRow?.querySelector('.lr-label'), lang === 'ta' ? 'இலக்கு' : 'Goal');
    setText(els.timedOptionsRow?.querySelector('.lr-label'), lang === 'ta' ? 'நேரம்' : 'Time');
    setText(els.mixitOptionsRow?.querySelector('.lr-label'), lang === 'ta' ? 'சுற்று' : 'Rounds');
    setText(els.mixitModeNote, t('mixitModeNote'));
    setText(els.mixitSetterTitle, t('mixitHideTitle'));
    setText(els.mixitSetterSub, t('mixitHideSub'));
    if (els.mixitSecretInput) els.mixitSecretInput.placeholder = t('mixitPlaceholder');
    setText(els.mixitRandomWordBtn, t('mixitRandomBtn'));
    setText(els.mixitSubmitBtn, t('mixitSubmitBtn'));
    setText(els.mixitHintBtn, t('mixitHintBtn'));

    setText(els.createRoomBtn, t('createRoom'));
    setText(els.joinRoomBtn, t('join'));
    if (els.roomCodeInput) els.roomCodeInput.placeholder = t('roomCodePlaceholder');
    if (els.soloPlayerName) els.soloPlayerName.placeholder = t('yourName');
    if (els.onlinePlayerName) els.onlinePlayerName.placeholder = t('yourNickname');

    // Waiting Room
    setText(document.querySelector('#waitingRoomScreen .ribbon-text'), t('roomReady'));
    setText(document.querySelector('.room-code-label'), t('shareRoomCode'));
    setText(els.copyCodeBtn, t('copy'));
    setText(els.shareInviteBtn, t('copyInviteLink'));
    setText(els.leaveRoomBtn, t('leave'));
    setText(els.startOnlineGameBtn, t('startMatch'));

    // HUD & Side rails
    const homeLabel = document.querySelector('#homeBtnGame .hud-label');
    setText(homeLabel, ` ${t('home')}`);
    const shopLabel = document.querySelector('#shopBtnGame .hud-label');
    setText(shopLabel, ` ${t('shop')}`);
    setText(document.querySelector('.players-panel .panel-mini-title'), `👑 ${t('playersHeading')}`);
    setText(document.querySelector('.hint-panel .panel-mini-title'), `💡 ${t('howToHeading')}`);
    setText(document.querySelector('.powerups-panel .panel-mini-title'), `🚀 ${t('powerupsHeading')}`);

    const quickTips = document.querySelector('.quick-tips');
    if (quickTips) {
      quickTips.innerHTML = `<li>${t('tip1')}</li><li>${t('tip2')}</li><li>${t('tip3')}</li>`;
    }

    const logTitle = els.logToggleBtn;
    if (logTitle) {
      const count = state ? state.history.length : 0;
      logTitle.innerHTML = `<span>📜</span> ${t('struckWordsHeading')} <span id="logCountBadge" class="log-count-badge">${count}</span><span class="log-chevron" aria-hidden="true">▾</span>`;
      els.logCountBadge = $('logCountBadge');
    }

    setText(els.puHintBtn?.querySelector('.pu-name'), t('hintName'));
    setText(els.puBombBtn?.querySelector('.pu-name'), t('bombName'));
    setText(els.puSwapBtn?.querySelector('.pu-name'), t('swapName'));
    setText(els.clearSelectionBtn, t('clearBtn'));
    setText(els.cancelPowerupBtn, t('cancelBtn'));

    // Picker modal
    setText(els.randomLetterBtn, t('randomBtn'));
    setText(els.vowelLetterBtn, t('vowelBtn'));
    setText(els.taFormsLabel, t('taFormsTitle'));
    setText(els.taVowelsLabel, t('taVowelsTitle'));
    setText(els.taConsLabel, t('taConsTitle'));

    // Shop modal
    setText($('shopTitle'), t('shopTitle'));
    const shopItems = document.querySelectorAll('.shop-item');
    if (shopItems.length >= 3) {
      setText(shopItems[0].querySelector('.shop-item-name'), t('hintShopName'));
      setText(shopItems[0].querySelector('.shop-item-desc'), t('hintShopDesc'));
      setText(shopItems[1].querySelector('.shop-item-name'), t('bombShopName'));
      setText(shopItems[1].querySelector('.shop-item-desc'), t('bombShopDesc'));
      setText(shopItems[2].querySelector('.shop-item-name'), t('swapShopName'));
      setText(shopItems[2].querySelector('.shop-item-desc'), t('swapShopDesc'));
    }
    setHtml(document.querySelector('.shop-tip'), t('shopTip'));
    setText($('shopDoneBtn'), t('backToGame'));

    // How to play modal
    setText($('howToTitle'), t('howToHeading'));
    const rulesList = document.querySelector('.rules-list');
    if (rulesList) {
      const rules = t('rules');
      rulesList.innerHTML = rules.map((r, i) => `
        <div class="rule-row"><span class="rule-num">${i + 1}</span><div>${r}</div></div>
      `).join('');
    }
    setText($('gotItBtn'), t('gotItBtn'));

    // Settings modal
    setText($('settingsTitle'), t('settingsTitle'));
    setText($('labelSettingSound'), t('soundLabel'));
    setText($('descSettingSound'), t('soundDesc'));
    setText($('labelSettingStrikeAfterDrop'), t('strikeAfterDropLabel'));
    setText($('descSettingStrikeAfterDrop'), t('strikeAfterDropDesc'));
    setText($('saveSettingsBtn'), t('saveBtn'));

    // Pause & Victory
    setText($('pauseTitle'), t('pausedTitle'));
    setText($('resumeBtn'), t('resumeBtn'));
    setText($('pauseHowToBtn'), `? ${t('howToHeading')}`);
    setText($('pauseSettingsBtn'), `⚙ ${t('settingsTitle')}`);
    setText($('pauseRestartBtn'), t('restartBtn'));
    setText($('pauseHomeBtn'), `🏠 ${t('home')}`);
    setText($('victoryHomeBtn'), t('home'));
    setText(els.victoryReplayBtn, t('replayBtn'));
    const statLabels = document.querySelectorAll('.stat-pill .stat-label');
    if (statLabels.length >= 2) {
      setText(statLabels[0], t('bestWord'));
      setText(statLabels[1], t('totalStrikes'));
    }

    if (state) renderAll();
  }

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
    lobby.language = settings.language || 'en';
    SoundFX.setEnabled(settings.sound);
    syncSoundIcons();
    syncSettingsUI();
    applyLanguage(lobby.language);
  }

  function saveSettings() {
    try {
      localStorage.setItem('word_strike_settings', JSON.stringify(settings));
    } catch (_) {}
  }

  function clearSessionState() {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch (_) {}
  }

  function saveSessionState() {
    try {
      // Do not overwrite/clear Word Strike session while another game is active in the drawer
      if (sessionStorage.getItem('word_strike_active_game') === 'dots_boxes') {
        return;
      }
      if (els.waitingRoomScreen?.classList.contains('active')) {
        const roomCode = WordNet.getRoomCode() || els.displayRoomCode?.textContent?.trim();
        if (roomCode && roomCode !== '----') {
          sessionStorage.setItem(SESSION_KEY, JSON.stringify({
            screen: 'waiting',
            roomCode,
            language: activeLang(),
            savedAt: Date.now()
          }));
          return;
        }
      }

      if (state && els.gameScreen?.classList.contains('active') && !state.gameOver) {
        if (state.mode === 'online') {
          const roomCode = WordNet.getRoomCode() || state.roomCode;
          if (roomCode) {
            sessionStorage.setItem(SESSION_KEY, JSON.stringify({
              screen: 'online_game',
              roomCode,
              language: state.language,
              savedAt: Date.now()
            }));
          }
          return;
        }

        const serializedState = {
          ...state,
          usedWords: Array.from(state.usedWords || [])
        };
        sessionStorage.setItem(SESSION_KEY, JSON.stringify({
          screen: 'game',
          savedAt: Date.now(),
          lobby: {
            ...lobby,
            names: [...lobby.names]
          },
          state: serializedState
        }));
        return;
      }

      clearSessionState();
    } catch (_) {}
  }

  function mountGameScreenUI(lang) {
    closeModal(els.victoryModal);
    closeModal(els.pauseModal);
    closeModal(els.shopModal);
    closeModal(els.letterPickerModal);
    closeModal(els.customGameModal);
    closeModal(els.onlineGameModal);
    closeModal(els.toolsModal);
    showScreen(els.gameScreen);

    // Build 5x5 grid DOM BEFORE applyLanguage() triggers renderAll()! (Fixes Tamil invisible grid bug)
    buildGridDOM();
    applyLanguage(lang);

    els.powerupsPanel.classList.toggle('hidden', !state.powerupsEnabled);
    els.shopBtnGame.classList.toggle('hidden', !state.powerupsEnabled);
    els.mixitOverlay?.classList.add('hidden');
    els.mixitClueBar?.classList.add('hidden');

    if (state.mode === 'online') {
      els.liveRoomBadge.classList.remove('hidden');
      els.liveRoomCodeText.textContent = WordNet.getRoomCode() || state.roomCode || 'LIVE';
    } else {
      els.liveRoomBadge.classList.add('hidden');
    }
    els.toolsLiveDot?.classList.toggle('hidden', state.mode !== 'online');
  }

  function restoreLocalGameState(saved) {
    if (!saved || !saved.state || saved.state.gameOver) return false;
    stopAllTimers();
    selectedIndices = [];
    hintIndices = [];
    armedPowerup = null;
    pickerTarget = null;
    paused = false;
    isAnimating = false;

    if (saved.lobby && typeof saved.lobby === 'object') {
      Object.assign(lobby, saved.lobby);
      if (Array.isArray(saved.lobby.names)) {
        lobby.names = [...saved.lobby.names];
      }
      renderPlayerNameInputs();
    }

    const s = saved.state;
    const lang = s.language || lobby.language || 'en';
    I18N.setLang(lang);

    state = {
      ...s,
      language: lang,
      grid: Array.isArray(s.grid) && s.grid.length === 25 ? [...s.grid] : Array(25).fill(null),
      players: Array.isArray(s.players) ? s.players.map(p => ({
        ...p,
        powerups: { hint: 1, bomb: 1, swap: 1, ...(p.powerups || {}) }
      })) : [],
      history: Array.isArray(s.history) ? [...s.history] : [],
      usedWords: new Set(Array.isArray(s.usedWords) ? s.usedWords : [])
    };

    if (!state.players.length) {
      state = null;
      return false;
    }

    mountGameScreenUI(lang);
    renderAll();

    if (state.gameRule === 'mixit') {
      if (state.mixPhase === 'pick') {
        applyMixItRoundPick({
          round: Math.max(1, state.mixRound),
          totalRounds: state.mixitRounds,
          setterId: state.mixSetterId,
          setterName: state.mixSetterName
        });
      } else if (state.mixPhase === 'guess') {
        const savedHint = state.mixHintChar;
        const savedTimer = Math.max(1, Number(state.mixRoundTimer || 60));
        els.mixitOverlay.classList.add('hidden');
        state.mixHintChar = savedHint;
        updateMixItClueBar();
        startMixItCountdown(savedTimer, () => {
          if (state.mode !== 'online') {
            finishMixItLocalRound({ reason: 'timeout' });
          }
        });
        if (state.mode === 'ai') {
          const setter = state.players.find(p => p.id === state.mixSetterId);
          if (setter && !setter.isAI) {
            const delay = lobby.aiDifficulty === 'hard' ? 10000 : lobby.aiDifficulty === 'medium' ? 18000 : 28000;
            mixitNextTimer = setTimeout(() => {
              if (!state || state.gameOver || state.mixPhase !== 'guess') return;
              const aiPlayer = state.players.find(p => p.isAI);
              if (aiPlayer) {
                aiPlayer.score += 1;
                aiPlayer.strikes += 1;
                finishMixItLocalRound({
                  winnerId: aiPlayer.id,
                  winnerName: aiPlayer.name,
                  reason: 'found'
                });
              }
            }, Math.min(delay, savedTimer * 1000));
          }
        }
      } else if (state.mixPhase === 'result') {
        setText(els.mixitResultBadge, I18N.t('mixitRoundBadge', Math.max(1, state.mixRound), state.mixitRounds));
        setText(els.mixitResultTitle, state.mixRoundReason === 'found' && state.mixRoundWinnerName
          ? I18N.t('mixitFound', state.mixRoundWinnerName)
          : I18N.t('mixitTimeUp'));
        setText(els.mixitRevealedWord, state.mixSecretWord || '—');
        setText(els.mixitResultSub, I18N.t('mixitNextRound'));
        showMixItPanel(els.mixitResultPanel);
        mixitNextTimer = setTimeout(() => {
          if (!state || state.gameOver) return;
          startMixItLocalRound(state.mixRound + 1);
        }, 1600);
      } else {
        startMixItLocalRound(1);
      }
      saveSessionState();
      return true;
    }

    startTimers(true);
    if (state.gameRule === 'timed' && state.remainingSeconds <= 0) {
      endGame(I18N.t('timeUp'));
      return true;
    }
    if (currentPlayer()?.isAI) {
      if (state.bonusDropIndex >= 0) scheduleAIBonusStrike(state.bonusDropIndex);
      else scheduleAITurn();
    }
    saveSessionState();
    return true;
  }

  function restoreOnlineGameState(msg) {
    const gs = msg.gameState;
    if (!gs) return;
    stopAllTimers();
    selectedIndices = [];
    hintIndices = [];
    armedPowerup = null;
    pickerTarget = null;
    paused = false;
    isAnimating = false;

    const lang = gs.language || msg.config?.language || 'en';
    I18N.setLang(lang);

    state = {
      mode: 'online',
      roomCode: msg.code,
      language: lang,
      gameRule: gs.gameRule,
      targetPoints: gs.targetPoints,
      timedSeconds: gs.timedSeconds,
      mixitRounds: Number(gs.mixitRounds || 10),
      remainingSeconds: gs.remainingSeconds !== undefined ? gs.remainingSeconds : gs.timedSeconds,
      turnTimerMax: gs.turnTimerMax || 0,
      turnRemaining: gs.turnTimerMax || 0,
      minWordLen: gs.minWordLen || (lang === 'ta' ? 2 : 3),
      allowDuplicates: gs.allowDuplicates !== undefined ? gs.allowDuplicates : true,
      houseRules: Boolean(gs.houseRules),
      strikeAfterDrop: gs.strikeAfterDrop !== undefined ? Boolean(gs.strikeAfterDrop) : true,
      powerupsEnabled: Boolean(gs.powerupsEnabled),
      starterLetters: Boolean(gs.starterLetters),
      grid: Array.isArray(gs.grid) && gs.grid.length === 25 ? [...gs.grid] : Array(25).fill(null),
      mixRound: gs.mixRound || 0,
      mixPhase: gs.mixPhase || null,
      mixSetterId: gs.mixSetterId || null,
      mixSetterName: gs.mixSetterName || '',
      mixWordLen: gs.mixWordLen || 0,
      mixSecretWord: gs.mixSecretWord || null,
      mixHintChar: gs.mixHintChar || null,
      mixRoundTimer: gs.mixRoundTimer !== undefined ? gs.mixRoundTimer : 60,
      players: (gs.players || msg.players || []).map((p, i) => ({
        id: p.id,
        name: p.name || DEFAULT_NAMES[i],
        color: p.color || PLAYER_COLORS[i % PLAYER_COLORS.length],
        isAI: false,
        score: p.score || 0,
        coins: p.coins || 0,
        strikes: p.strikes || 0,
        powerups: { hint: 1, bomb: 1, swap: 1, ...(p.powerups || {}) }
      })),
      currentIdx: Math.max(0, Math.min(gs.currentIdx || 0, (gs.players || msg.players || []).length - 1)),
      bonusDropIndex: gs.bonusDropIndex !== undefined ? gs.bonusDropIndex : -1,
      lastDropIndex: gs.lastDropIndex !== undefined ? gs.lastDropIndex : -1,
      lastDropColor: gs.lastDropColor || null,
      history: Array.isArray(gs.history) ? [...gs.history] : [],
      usedWords: new Set(Array.isArray(gs.usedWords) ? gs.usedWords : []),
      bestWord: gs.bestWord || '',
      bestWordLen: gs.bestWordLen || 0,
      totalStrikes: gs.totalStrikes || 0,
      gameOver: Boolean(gs.gameOver)
    };

    mountGameScreenUI(lang);
    renderAll();

    if (state.gameOver) {
      endGame(I18N.t('matchComplete'));
      return;
    }

    if (state.gameRule === 'mixit') {
      if (state.mixPhase === 'pick') {
        applyMixItRoundPick({
          round: state.mixRound,
          totalRounds: state.mixitRounds,
          setterId: state.mixSetterId,
          setterName: state.mixSetterName
        });
      } else if (state.mixPhase === 'guess') {
        const hintChar = state.mixHintChar;
        const remaining = Math.max(1, Number(state.mixRoundTimer || 60));
        els.mixitOverlay.classList.add('hidden');
        state.mixHintChar = hintChar;
        updateMixItClueBar();
        startMixItCountdown(remaining, null);
      } else if (state.mixPhase === 'result') {
        setText(els.mixitResultBadge, I18N.t('mixitRoundBadge', state.mixRound, state.mixitRounds));
        setText(els.mixitResultTitle, gs.mixRoundReason === 'found' && gs.mixRoundWinnerName
          ? I18N.t('mixitFound', gs.mixRoundWinnerName)
          : I18N.t('mixitTimeUp'));
        setText(els.mixitRevealedWord, gs.mixSecretWord || '—');
        setText(els.mixitResultSub, I18N.t('mixitNextRound'));
        showMixItPanel(els.mixitResultPanel);
      }
      saveSessionState();
      return;
    }

    startTimers();
    if (state.gameRule === 'timed' && state.remainingSeconds <= 0) {
      endGame(I18N.t('timeUp'));
      return;
    }
    saveSessionState();
  }

  function restoreSessionState() {
    try {
      if (sessionStorage.getItem('word_strike_active_game') === 'dots_boxes') {
        return true;
      }
    } catch (_) {}
    let saved = null;
    try {
      saved = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
    } catch (_) {
      return false;
    }
    if (!saved || typeof saved !== 'object') return false;

    if (saved.screen === 'game') {
      const ok = restoreLocalGameState(saved);
      if (!ok) clearSessionState();
      return ok;
    }

    if ((saved.screen === 'waiting' || saved.screen === 'online_game') && saved.roomCode) {
      if (saved.language) applyLanguage(saved.language);
      showToast(`Reconnecting to room ${saved.roomCode}...`, 2600);
      WordNet.connect()
        .then(() => {
          if (!WordNet.rejoinRoom(saved.roomCode)) {
            clearSessionState();
            showToast('Could not reconnect to room.');
          }
        })
        .catch(() => {
          clearSessionState();
          showToast('Could not reconnect to server.');
        });
      return true;
    }

    clearSessionState();
    return false;
  }

  function syncSettingsUI() {
    if (els.settingLanguage) els.settingLanguage.value = settings.language;
    els.settingSound.checked = settings.sound;
    if (els.settingStrikeAfterDrop) els.settingStrikeAfterDrop.checked = settings.strikeAfterDrop;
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
    if (modal) modal.classList.remove('hidden');
  }

  function closeModal(modal) {
    if (modal) modal.classList.add('hidden');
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

  /* -------------------------------------------------------------------
     KEYBOARDS: ENGLISH A-Z & TAMIL UYIRMEI PICKER
     ------------------------------------------------------------------- */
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

  function renderTamilForms(consonant) {
    activeTaConsonant = consonant;
    els.taFormsBar.innerHTML = '';
    WordDict.TA_SIGNS.forEach(sign => {
      const ch = consonant + sign.mark;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ta-key form';
      btn.textContent = ch;
      btn.addEventListener('click', () => handlePickerLetter(ch));
      els.taFormsBar.appendChild(btn);
    });
    els.taConsGrid.querySelectorAll('.ta-key').forEach(b => {
      b.classList.toggle('active', b.dataset.base === consonant);
    });
  }

  function buildTamilKeyboard() {
    els.taVowelsGrid.innerHTML = '';
    WordDict.TA_VOWELS.forEach(ch => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ta-key vowel';
      btn.textContent = ch;
      btn.addEventListener('click', () => handlePickerLetter(ch));
      els.taVowelsGrid.appendChild(btn);
    });

    els.taConsGrid.innerHTML = '';
    WordDict.TA_CONSONANTS.forEach(ch => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ta-key cons${ch === activeTaConsonant ? ' active' : ''}`;
      btn.dataset.base = ch;
      btn.textContent = ch;
      btn.addEventListener('click', () => {
        SoundFX.click();
        renderTamilForms(ch);
      });
      els.taConsGrid.appendChild(btn);
    });

    renderTamilForms(activeTaConsonant);
  }

  function getOnlineConfig() {
    return {
      language: lobby.language,
      gameRule: lobby.gameRule,
      targetPoints: lobby.targetPoints,
      timedSeconds: lobby.timedSeconds,
      mixitRounds: lobby.mixitRounds,
      powerups: lobby.gameRule === 'mixit' ? false : lobby.powerups,
      starterLetters: lobby.starterLetters,
      strikeAfterDrop: settings.strikeAfterDrop,
      turnTimer: settings.turnTimer,
      minWordLen: lobby.language === 'ta' ? Math.min(settings.minWordLen, 2) : settings.minWordLen,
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
    return WordDict.splitGraphemes(clean).slice(0, 2).join('').toUpperCase();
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
  function createStarterGrid(enabled, lang = 'en') {
    const grid = Array(25).fill(null);
    if (!enabled) return grid;
    let letters;
    if (lang === 'ta') {
      const taV = ['அ', 'இ', 'உ', 'ஆ', 'ஓ'];
      const taC = ['க', 'ம', 'ப', 'த', 'ந', 'ல', 'வ', 'ர', 'ச', 'ல்', 'ம்', 'ன்'];
      letters = [
        taV[Math.floor(Math.random() * taV.length)],
        taC[Math.floor(Math.random() * taC.length)],
        taC[Math.floor(Math.random() * taC.length)],
        taC[Math.floor(Math.random() * taC.length)]
      ];
    } else {
      letters = [
        WordDict.randomVowel('en'),
        WordDict.randomVowel('en'),
        ['R', 'S', 'T', 'L', 'N', 'C', 'P', 'D', 'M'][Math.floor(Math.random() * 9)],
        ['T', 'S', 'N', 'R', 'G', 'B', 'H', 'F', 'K'][Math.floor(Math.random() * 9)]
      ];
    }
    const indices = Array.from({ length: 25 }, (_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    letters.forEach((ch, idx) => { grid[indices[idx]] = ch; });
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

    const lang = config.language || lobby.language || 'en';
    I18N.setLang(lang);

    state = {
      mode,
      roomCode: mode === 'online' ? (WordNet.getRoomCode() || null) : null,
      language: lang,
      gameRule: config.gameRule,
      targetPoints: config.targetPoints,
      timedSeconds: config.timedSeconds,
      mixitRounds: Number(config.mixitRounds || 10),
      remainingSeconds: config.timedSeconds,
      turnTimerMax: config.turnTimer || 0,
      turnRemaining: config.turnTimer || 0,
      minWordLen: config.minWordLen || (lang === 'ta' ? 2 : 3),
      allowDuplicates: config.allowDuplicates !== undefined ? config.allowDuplicates : true,
      houseRules: Boolean(config.houseRules),
      strikeAfterDrop: config.strikeAfterDrop !== undefined ? Boolean(config.strikeAfterDrop) : true,
      powerupsEnabled: config.gameRule === 'mixit' ? false : Boolean(config.powerups),
      starterLetters: Boolean(config.starterLetters),
      grid: initialGrid ? [...initialGrid] : (config.gameRule === 'mixit' ? Array(25).fill(null) : createStarterGrid(config.starterLetters, lang)),
      // Mix It! state
      mixRound: 0,
      mixPhase: null, // 'pick' | 'guess' | 'result'
      mixSetterId: null,
      mixSetterName: '',
      mixWordLen: 0,
      mixSecretWord: null,
      mixHintChar: null,
      mixRoundTimer: 60,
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
      bonusDropIndex: -1, // >= 0 when current player just dropped a letter & has Strike-After-Drop window!
      lastDropIndex: -1,
      lastDropColor: null,
      history: [],
      usedWords: new Set(),
      bestWord: '',
      bestWordLen: 0,
      totalStrikes: 0,
      gameOver: false
    };

    mountGameScreenUI(lang);
    renderAll();

    if (state.gameRule === 'mixit') {
      if (state.mode !== 'online') {
        startMixItLocalRound(1);
      }
      saveSessionState();
      return;
    }

    startTimers();
    saveSessionState();

    FX.callout(state.gameRule === 'timed' ? I18N.callout('startTimed') : I18N.callout('startPoints'));
    if (currentPlayer().isAI) {
      scheduleAITurn();
    }
  }

  function startLocalOrAI() {
    SoundFX.unlock();
    SoundFX.click();

    const config = {
      language: lobby.language,
      gameRule: lobby.gameRule,
      targetPoints: lobby.targetPoints,
      timedSeconds: lobby.timedSeconds,
      mixitRounds: lobby.mixitRounds,
      powerups: lobby.gameRule === 'mixit' ? false : lobby.powerups,
      starterLetters: lobby.starterLetters,
      strikeAfterDrop: settings.strikeAfterDrop,
      turnTimer: settings.turnTimer,
      minWordLen: settings.minWordLen,
      allowDuplicates: settings.allowDuplicates,
      houseRules: settings.houseRules
    };

    let players = [];
    if (lobby.opponentType === 'ai') {
      const pName = (els.soloPlayerName?.value || lobby.names[0] || 'Player 1').trim() || 'Player 1';
      const diffLabels = {
        easy: lobby.language === 'ta' ? 'AI எளிது' : 'Bot Chill',
        medium: lobby.language === 'ta' ? 'AI நடுத்தரம்' : 'Bot Clever',
        hard: lobby.language === 'ta' ? 'AI கடினம்' : 'Bot Master'
      };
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
    stopMixItTimers();
    gameTimerHandle = null;
    turnTimerHandle = null;
    aiTimerHandle = null;
  }

  function startTimers(preserveTurnTimer = false) {
    clearInterval(gameTimerHandle);
    clearInterval(turnTimerHandle);
    if (!state || state.gameOver) return;

    if (state.gameRule === 'timed') {
      gameTimerHandle = setInterval(() => {
        if (!state || state.gameOver || paused) return;
        state.remainingSeconds = Math.max(0, state.remainingSeconds - 1);
        updateGoalPill();
        if (state.remainingSeconds <= 5 && state.remainingSeconds > 0) SoundFX.tick();
        if (state.remainingSeconds <= 0) endGame(I18N.t('timeUp'));
      }, 1000);
    }

    resetTurnTimer(preserveTurnTimer);
  }

  function resetTurnTimer(preserveRemaining = false) {
    clearInterval(turnTimerHandle);
    if (!state || state.gameOver || !state.turnTimerMax || state.turnTimerMax <= 0) {
      els.turnTimerPill.classList.add('hidden');
      return;
    }
    if (!preserveRemaining || !state.turnRemaining || state.turnRemaining <= 0) {
      state.turnRemaining = state.turnTimerMax;
    }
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
          performPass(true);
        }
      }
    }, 1000);
  }

  function updateGoalPill() {
    if (!state) return;
    if (state.gameRule === 'mixit') {
      els.goalIcon.textContent = state.mixPhase === 'guess' ? '⏱' : '🔀';
      els.goalText.textContent = state.mixPhase === 'guess'
        ? `${formatTime(state.mixRoundTimer)} · R${state.mixRound}/${state.mixitRounds}`
        : `R${Math.max(1, state.mixRound)}/${state.mixitRounds}`;
      els.goalPill.classList.toggle('urgent', state.mixPhase === 'guess' && state.mixRoundTimer <= 10);
      if (els.mixitTimerChip) els.mixitTimerChip.textContent = formatTime(state.mixRoundTimer);
    } else if (state.gameRule === 'timed') {
      els.goalIcon.textContent = '⏱';
      els.goalText.textContent = formatTime(state.remainingSeconds);
      els.goalPill.classList.toggle('urgent', state.remainingSeconds <= 15);
    } else {
      els.goalIcon.textContent = '🏆';
      els.goalText.textContent = I18N.t('goalPrefix', state.targetPoints);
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

  function isMixItGuesser() {
    if (!state || state.gameRule !== 'mixit' || state.mixPhase !== 'guess' || state.gameOver || paused) return false;
    if (state.mode === 'online') {
      return state.mixSetterId !== myOnlineId;
    }
    if (state.mode === 'ai') {
      const setter = state.players.find(p => p.id === state.mixSetterId);
      return Boolean(setter && setter.isAI);
    }
    // Local pass & play: anyone except setter can tap to guess!
    return true;
  }

  function renderGrid(animateIndex = -1) {
    if (!state) return;
    const filledCount = state.grid.filter(Boolean).length;
    els.lettersCountBadge.textContent = `${filledCount}/25`;
    const canClickGrid = state.gameRule === 'mixit' ? isMixItGuesser() : isMyTurn();

    for (let i = 0; i < 25; i++) {
      const cell = els.gameGrid.children[i];
      if (!cell) continue;
      const ch = state.grid[i];
      const selOrder = selectedIndices.indexOf(i);
      const isHint = hintIndices.includes(i);
      const isBonusTile = i === state.bonusDropIndex;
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
        if (isBonusTile && selOrder === -1) cell.classList.add('bonus-ready-tile');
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

      cell.disabled = !canClickGrid;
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
        : `⚡ ${p.strikes}`;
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
    const activeP = currentPlayer();
    if (els.currentPlayerScore && activeP) {
      els.currentPlayerScore.textContent = String(activeP.score);
    }
    if (state.gameRule === 'mixit') {
      els.turnBanner.classList.toggle('bonus-mode', state.mixPhase === 'guess');
      const setter = state.players.find(p => p.id === state.mixSetterId) || currentPlayer();
      els.turnAvatar.style.background = setter.color;
      els.turnAvatar.textContent = setter.isAI ? '🤖' : initials(setter.name);
      els.turnHeadline.textContent = I18N.t('mixitRoundBadge', Math.max(1, state.mixRound), state.mixitRounds);
      if (state.mixPhase === 'pick') {
        els.turnSub.textContent = I18N.t('mixitWaitTitle', setter.name);
      } else if (state.mixPhase === 'guess') {
        els.turnSub.textContent = (state.mode === 'online' && state.mixSetterId === myOnlineId)
          ? I18N.t('mixitWatching')
          : I18N.t('mixitClueLen', state.mixWordLen);
      } else {
        els.turnSub.textContent = I18N.t('mixitNextRound');
      }
      return;
    }

    const p = currentPlayer();
    const inBonus = state.bonusDropIndex >= 0;
    els.turnAvatar.style.background = p.color;
    els.turnAvatar.textContent = p.isAI ? '🤖' : initials(p.name);
    els.turnBanner.classList.toggle('bonus-mode', inBonus);

    if (inBonus && (state.mode !== 'online' || p.id === myOnlineId) && !p.isAI) {
      els.turnHeadline.textContent = `${p.name} — ⚡`;
      els.turnSub.textContent = state.houseRules ? I18N.t('subBonusHouse') : I18N.t('subBonusReady');
      return;
    }

    if (state.mode === 'online') {
      if (p.id === myOnlineId) {
        els.turnHeadline.textContent = I18N.t('yourTurn');
        els.turnSub.textContent = I18N.t('subYourTurn');
      } else {
        els.turnHeadline.textContent = I18N.t('turnOf', p.name);
        els.turnSub.textContent = inBonus ? I18N.t('subBonusReady') : I18N.t('subWaiting');
      }
    } else if (p.isAI) {
      els.turnHeadline.textContent = I18N.t('subThinking', p.name);
      els.turnSub.textContent = I18N.t('subScanning');
    } else {
      els.turnHeadline.textContent = I18N.t('turnOf', p.name);
      els.turnSub.textContent = state.grid.every(Boolean)
        ? I18N.t('subGridFull')
        : I18N.t('subDropOrStrike');
    }
  }

  function renderWordBar() {
    if (!state) return;
    els.wordLettersPreview.innerHTML = '';
    els.wordStatusChip.className = 'word-status-chip';
    els.wordStatusChip.textContent = '';

    if (state.gameRule === 'mixit') {
      const canGuess = isMixItGuesser();
      els.passTurnBtn.classList.remove('btn-end-turn');
      els.passTurnBtn.disabled = true;
      els.passTurnBtn.textContent = I18N.t('passBtn');

      if (selectedIndices.length === 0) {
        const ph = document.createElement('span');
        ph.className = 'word-placeholder';
        ph.textContent = canGuess
          ? I18N.t('mixitClueLen', state.mixWordLen)
          : I18N.t('mixitWatching');
        els.wordLettersPreview.appendChild(ph);
        els.clearSelectionBtn.disabled = true;
        els.strikeBtn.disabled = true;
        els.strikeBtn.classList.remove('ready');
        els.strikeBtn.textContent = I18N.t('mixitGuessBtn');
        return;
      }

      const tiles = selectedIndices.map(i => state.grid[i] || '');
      tiles.forEach(ch => {
        const chip = document.createElement('span');
        chip.className = 'preview-chip';
        chip.textContent = ch;
        els.wordLettersPreview.appendChild(chip);
      });
      els.clearSelectionBtn.disabled = !canGuess;
      if (tiles.length === state.mixWordLen) {
        els.wordStatusChip.classList.add('valid');
        els.wordStatusChip.textContent = `${tiles.length}/${state.mixWordLen}`;
        els.strikeBtn.disabled = !canGuess;
        els.strikeBtn.classList.toggle('ready', canGuess);
        els.strikeBtn.textContent = I18N.t('mixitGuessPts');
      } else {
        els.wordStatusChip.classList.add('short');
        els.wordStatusChip.textContent = `${tiles.length}/${state.mixWordLen}`;
        els.strikeBtn.disabled = !canGuess || tiles.length < 2;
        els.strikeBtn.classList.remove('ready');
        els.strikeBtn.textContent = I18N.t('mixitGuessBtn');
      }
      return;
    }

    const canAct = isMyTurn();
    const inBonus = state.bonusDropIndex >= 0;

    // Toggle PASS -> END TURN during Strike-After-Drop!
    els.passTurnBtn.textContent = inBonus ? I18N.t('endTurnBtn') : I18N.t('passBtn');
    els.passTurnBtn.classList.toggle('btn-end-turn', inBonus);
    els.passTurnBtn.disabled = !canAct;

    if (selectedIndices.length === 0) {
      const ph = document.createElement('span');
      ph.className = 'word-placeholder';
      ph.textContent = inBonus ? I18N.t('bonusPlaceholder') : I18N.t('wordPlaceholder');
      els.wordLettersPreview.appendChild(ph);
      els.clearSelectionBtn.disabled = true;
      els.strikeBtn.disabled = true;
      els.strikeBtn.classList.remove('ready');
      els.strikeBtn.textContent = I18N.t('strikeBtn');
      return;
    }

    const tiles = selectedIndices.map(i => state.grid[i] || '');
    const word = tiles.join('');
    tiles.forEach(ch => {
      const chip = document.createElement('span');
      chip.className = 'preview-chip';
      chip.textContent = ch;
      els.wordLettersPreview.appendChild(chip);
    });

    const evalRes = evaluateWord(word, tiles.length);
    els.clearSelectionBtn.disabled = !canAct;

    if (evalRes.ok) {
      els.wordStatusChip.classList.add('valid');
      els.wordStatusChip.textContent = I18N.t('validPts', tiles.length);
      els.strikeBtn.disabled = !canAct;
      els.strikeBtn.classList.toggle('ready', canAct);
      els.strikeBtn.textContent = I18N.t('strikePts', tiles.length);
    } else if (evalRes.reason === 'short') {
      els.wordStatusChip.classList.add('short');
      els.wordStatusChip.textContent = I18N.t('needMore', state.minWordLen);
      els.strikeBtn.disabled = true;
      els.strikeBtn.classList.remove('ready');
      els.strikeBtn.textContent = I18N.t('strikeBtn');
    } else {
      els.wordStatusChip.classList.add('invalid');
      els.wordStatusChip.textContent = evalRes.reason === 'duplicate' ? I18N.t('alreadyUsed') : I18N.t('notAWord');
      els.strikeBtn.disabled = !canAct;
      els.strikeBtn.classList.remove('ready');
      els.strikeBtn.textContent = I18N.t('strikeInvalid');
    }
  }

  function renderPowerups() {
    if (!state || !state.powerupsEnabled) return;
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
        ? I18N.t('puBombBanner')
        : I18N.t('puSwapBanner');
    } else {
      els.powerupActiveBanner.classList.add('hidden');
    }
  }

  function renderWordLog() {
    if (!state) return;
    if (els.logCountBadge) els.logCountBadge.textContent = String(state.history.length);
    if (state.history.length === 0) {
      els.wordLog.innerHTML = `<div class="log-empty">${I18N.t('noStrikesYet')}</div>`;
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
  }

  /* -------------------------------------------------------------------
     WORD VALIDATION (Grapheme/tile-count accurate for Tamil & English!)
     ------------------------------------------------------------------- */
  function evaluateWord(word, tileCount) {
    const lang = state.language || 'en';
    const clean = lang === 'ta' ? (word || '').trim() : (word || '').toUpperCase().trim();
    const count = tileCount !== undefined ? tileCount : WordDict.splitGraphemes(clean).length;

    if (count < state.minWordLen) {
      return { ok: false, reason: 'short' };
    }
    if (!state.allowDuplicates && state.usedWords.has(clean)) {
      return { ok: false, reason: 'duplicate' };
    }
    if (state.houseRules) {
      return { ok: true, word: clean, count };
    }
    if (!WordDict.isValid(clean, state.minWordLen, lang)) {
      return { ok: false, reason: 'dict' };
    }
    return { ok: true, word: clean, count };
  }

  /* -------------------------------------------------------------------
     USER INTERACTIONS
     ------------------------------------------------------------------- */
  function handleCellClick(index) {
    if (state && state.gameRule === 'mixit') {
      if (!isMixItGuesser()) return;
      SoundFX.unlock();
      if (!state.grid[index]) return;
      const pos = selectedIndices.indexOf(index);
      if (pos !== -1) {
        selectedIndices.splice(pos, 1);
        SoundFX.deselect();
      } else if (selectedIndices.length < state.mixWordLen) {
        selectedIndices.push(index);
        SoundFX.select(selectedIndices.length - 1);
      } else {
        showToast(`${state.mixWordLen}/${state.mixWordLen}`);
      }
      renderGrid();
      renderWordBar();
      return;
    }

    if (!isMyTurn()) return;
    SoundFX.unlock();

    const ch = state.grid[index];

    if (armedPowerup) {
      if (!ch) {
        showToast(I18N.t('subYourTurn'));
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

    // Empty tile -> Open Letter Drop Picker (blocked if player already dropped during Strike-After-Drop!)
    if (!ch) {
      if (state.bonusDropIndex >= 0) {
        SoundFX.invalid();
        showToast(I18N.t('toastAlreadyDropped'), 2600);
        return;
      }
      selectedIndices = [];
      openLetterPicker('drop', index);
      return;
    }

    // Filled tile -> Toggle into Strike Selection
    hintIndices = [];
    const pos = selectedIndices.indexOf(index);
    if (pos !== -1) {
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
    const isTamil = activeLang() === 'ta';
    els.letterKeyboard.classList.toggle('hidden', isTamil);
    els.tamilKeyboard.classList.toggle('hidden', !isTamil);

    els.letterPickerTitle.textContent = mode === 'swap' ? I18N.t('swapLetterTitle') : I18N.t('dropLetterTitle');
    els.letterPickerSub.textContent = mode === 'swap'
      ? I18N.t('pickerSubSwap', state.grid[index])
      : (isTamil ? I18N.t('pickerSubTa') : I18N.t('pickerSubEn'));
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
      const holdTurn = shouldHoldAfterDrop(index, letter);
      const action = { type: 'drop', index, letter, holdTurn };
      if (state.mode === 'online') WordNet.sendAction(action);
      executeDrop(index, letter, state.currentIdx, holdTurn);
    }
  }

  function shouldHoldAfterDrop(index, letter) {
    if (!state || !state.strikeAfterDrop) return false;
    if (state.houseRules) return true;
    const testGrid = [...state.grid];
    testGrid[index] = letter;
    const excluded = state.allowDuplicates ? null : state.usedWords;
    const found = WordDict.findWordsOnGrid(testGrid, state.minWordLen, 1, excluded, state.language, index);
    return found.length > 0;
  }

  function handleStrikeClick() {
    if (state && state.gameRule === 'mixit') {
      handleMixItGuessClick();
      return;
    }
    if (!isMyTurn() || selectedIndices.length === 0) return;
    SoundFX.unlock();

    const tiles = selectedIndices.map(i => state.grid[i] || '');
    const word = tiles.join('');
    const evalRes = evaluateWord(word, tiles.length);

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
        showToast(I18N.t('toastShort', state.minWordLen));
      } else if (evalRes.reason === 'duplicate') {
        showToast(I18N.t('toastDuplicate', word));
      } else {
        showToast(I18N.t('toastNotInDict', word));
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
    const wasBonus = state.bonusDropIndex >= 0;
    const actionType = wasBonus ? 'end_turn' : 'pass';
    if (state.mode === 'online') {
      WordNet.sendAction({ type: actionType });
    }
    if (!silent && !wasBonus) showToast(I18N.t('toastPassed', currentPlayer().name));
    executePass();
  }

  /* -------------------------------------------------------------------
     CORE GAME ACTIONS
     ------------------------------------------------------------------- */
  function executeDrop(index, letter, playerIdx, holdTurnOverride = null) {
    if (!state || state.gameOver || state.grid[index]) return;

    const p = state.players[playerIdx];
    const holdTurn = holdTurnOverride !== null
      ? Boolean(holdTurnOverride)
      : shouldHoldAfterDrop(index, letter);

    state.grid[index] = letter;
    state.lastDropIndex = index;
    state.lastDropColor = p.color;
    selectedIndices = [];
    hintIndices = [];
    armedPowerup = null;

    SoundFX.drop();
    const cell = els.gameGrid.children[index];
    FX.burstElement(cell, 14, { speed: 4.2, size: 5.5, colors: ['#fff36b', '#cf63ff', '#ffffff'] });

    if (holdTurn) {
      // Bonus Strike-After-Drop window! Keep turn on the player who just dropped!
      state.bonusDropIndex = index;
      renderAll({ animateDropIdx: index });
      resetTurnTimer();
      saveSessionState();
      SoundFX.hint();
      if (!p.isAI && (state.mode !== 'online' || p.id === myOnlineId)) {
        showToast(I18N.t('toastWordReady'), 2800);
      }
      if (p.isAI) {
        scheduleAIBonusStrike(index);
      }
      return;
    }

    state.bonusDropIndex = -1;
    advanceTurn({ animateDropIdx: index });
  }

  function executeStrike(indices, word, playerIdx) {
    if (!state || state.gameOver) return;
    isAnimating = true;
    selectedIndices = [...indices];
    hintIndices = [];
    armedPowerup = null;
    state.bonusDropIndex = -1;

    const p = state.players[playerIdx];
    const pts = indices.length; // 1 point per tile (works cleanly for Tamil uyirmei too!)
    const coinGain = state.powerupsEnabled ? pts * 2 : 0;

    renderGrid();
    FX.drawStrikeLines(els.strikeSvg, els.gameGrid, indices, true);
    SoundFX.strike(pts);
    FX.shakeBoard(pts >= 5);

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

    if (pts >= 7) FX.callout(I18N.callout('legendary'));
    else if (pts === 6) FX.callout(I18N.callout('mega'));
    else if (pts === 5) FX.callout(I18N.callout('awesome'));
    else if (pts === 4) FX.callout(I18N.callout('strike'));
    else FX.callout(I18N.callout('nice'));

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
      const storeWord = state.language === 'ta' ? word : word.toUpperCase();
      state.usedWords.add(storeWord);
      if (pts > state.bestWordLen) {
        state.bestWord = storeWord;
        state.bestWordLen = pts;
      }
      state.history.unshift({
        word: storeWord,
        points: pts,
        playerName: p.name,
        color: p.color
      });

      selectedIndices = [];
      isAnimating = false;

      if (pts >= 5) FX.confettiShower(45);

      if (state.gameRule === 'points' && p.score >= state.targetPoints) {
        renderAll({ popPlayerIdx: playerIdx });
        endGame(I18N.t('winsTitle', p.name));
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
    state.bonusDropIndex = -1;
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
      if (state.bonusDropIndex === index) state.bonusDropIndex = -1;
      showToast(I18N.t('toastBombed'));
      renderAll();
      saveSessionState();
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
    saveSessionState();
    const cell = els.gameGrid.children[index];
    FX.burstElement(cell, 20, { speed: 5.5, size: 6, colors: ['#cf63ff', '#fff36b', '#ffffff'] });
    showToast(I18N.t('toastSwapped', letter));
  }

  function executeBuy(item, playerIdx) {
    if (!state || !state.powerupsEnabled) return;
    const p = state.players[playerIdx];
    const cost = POWERUP_COSTS[item];
    if (!p || !cost || p.coins < cost) return;

    p.coins -= cost;
    p.powerups[item] += 1;
    SoundFX.buy();
    showToast(I18N.t('toastBought', item));
    renderPowerups();
    renderScoreboard();
    updateShopModal();
    saveSessionState();
  }

  function advanceTurn(renderOpts = {}) {
    if (!state || state.gameOver) return;
    state.bonusDropIndex = -1;
    state.currentIdx = (state.currentIdx + 1) % state.players.length;
    renderAll(renderOpts);
    resetTurnTimer();
    saveSessionState();

    if (currentPlayer().isAI) {
      scheduleAITurn();
    }
  }

  /* -------------------------------------------------------------------
     AI BOT (Supports Tamil + Strike-After-Drop!)
     ------------------------------------------------------------------- */
  function animateAIStrike(move) {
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
  }

  function scheduleAIBonusStrike(droppedIndex) {
    clearTimeout(aiTimerHandle);
    aiTimerHandle = setTimeout(() => {
      if (!state || state.gameOver || paused || !currentPlayer().isAI) return;
      const bonus = WordAI.decideBonusStrike(
        state.grid,
        droppedIndex,
        lobby.aiDifficulty,
        state.minWordLen,
        state.usedWords,
        state.allowDuplicates,
        state.language
      );
      if (bonus) {
        animateAIStrike(bonus);
      } else {
        executePass();
      }
    }, 650);
  }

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
        state.allowDuplicates,
        state.language
      );

      if (move.type === 'drop') {
        executeDrop(move.index, move.letter, state.currentIdx);
      } else if (move.type === 'strike') {
        animateAIStrike(move);
      } else {
        showToast(I18N.t('toastPassed', currentPlayer().name));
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
        state.allowDuplicates ? null : state.usedWords,
        state.language,
        state.bonusDropIndex >= 0 ? state.bonusDropIndex : -1
      );
      if (found.length === 0) {
        showToast(I18N.t('toastNoWords'));
        SoundFX.invalid();
        return;
      }
      p.powerups.hint -= 1;
      if (state.mode === 'online') WordNet.sendAction({ type: 'hint' });
      const pick = found[0];
      hintIndices = pick.indices;
      closeModal(els.toolsModal);
      SoundFX.hint();
      showToast(I18N.t('toastHint', pick.word));
      renderGrid();
      renderPowerups();
      renderScoreboard();
      saveSessionState();
      return;
    }

    if (armedPowerup === type) {
      armedPowerup = null;
      SoundFX.deselect();
    } else {
      if (!state.grid.some(Boolean)) {
        showToast(I18N.t('toastNoWords'));
        return;
      }
      armedPowerup = type;
      selectedIndices = [];
      closeModal(els.toolsModal);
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
    els.shopOwnerLabel.textContent = I18N.t('shopOwner', p.name);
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
    clearSessionState();
    stopAllTimers();
    armedPowerup = null;
    selectedIndices = [];
    state.bonusDropIndex = -1;

    SoundFX.victory();
    FX.confettiShower(130);

    const sorted = [...state.players].sort((a, b) => b.score - a.score || b.strikes - a.strikes);
    const topScore = sorted[0].score;
    const winners = sorted.filter(p => p.score === topScore);

    els.winnerBanner.textContent = winners.length > 1
      ? I18N.t('tieTitle', topScore)
      : I18N.t('winsTitle', winners[0].name);
    $('victoryTitle').textContent = reasonTitle || I18N.t('matchComplete');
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
     MIX IT! MODE — Hide a secret word in 25 mixed letters (60s race!)
     ------------------------------------------------------------------- */
  let mixitInterval = null;
  let mixitNextTimer = null;

  function stopMixItTimers() {
    clearInterval(mixitInterval);
    clearTimeout(mixitNextTimer);
    mixitInterval = null;
    mixitNextTimer = null;
  }

  function showMixItPanel(panel) {
    if (!els.mixitOverlay) return;
    els.mixitOverlay.classList.remove('hidden');
    [els.mixitSetterPanel, els.mixitWaitPanel, els.mixitResultPanel].forEach(p => {
      if (p) p.classList.toggle('hidden', p !== panel);
    });
  }

  function updateMixItPreview() {
    if (!els.mixitSecretInput || !els.mixitTilesPreview) return;
    const raw = activeLang() === 'ta'
      ? els.mixitSecretInput.value.trim()
      : els.mixitSecretInput.value.toUpperCase().replace(/[^A-Z]/g, '');
    if (activeLang() === 'en') els.mixitSecretInput.value = raw;
    const tokens = WordDict.splitGraphemes(raw);
    els.mixitTilesPreview.innerHTML = '';
    tokens.slice(0, 10).forEach(ch => {
      const chip = document.createElement('span');
      chip.className = 'preview-chip';
      chip.textContent = ch;
      els.mixitTilesPreview.appendChild(chip);
    });
  }

  function startMixItCountdown(seconds = 60, onExpire = null) {
    clearInterval(mixitInterval);
    state.mixRoundTimer = seconds;
    updateGoalPill();
    mixitInterval = setInterval(() => {
      if (!state || state.gameOver || paused || state.mixPhase !== 'guess') return;
      state.mixRoundTimer = Math.max(0, state.mixRoundTimer - 1);
      updateGoalPill();
      if (state.mixRoundTimer <= 5 && state.mixRoundTimer > 0) SoundFX.tick();
      if (state.mixRoundTimer <= 0) {
        clearInterval(mixitInterval);
        if (onExpire) onExpire();
      }
    }, 1000);
  }

  function updateMixItClueBar() {
    if (!state || state.gameRule !== 'mixit' || state.mixPhase !== 'guess') {
      els.mixitClueBar?.classList.add('hidden');
      return;
    }
    els.mixitClueBar.classList.remove('hidden');
    if (state.mixHintChar) {
      els.mixitClueText.textContent = I18N.t('mixitClueHint', state.mixWordLen, state.mixHintChar);
    } else {
      els.mixitClueText.textContent = I18N.t('mixitClueLen', state.mixWordLen);
    }
    const amSetter = (state.mode === 'online' && state.mixSetterId === myOnlineId) ||
      (state.mode === 'local') ||
      (state.mode === 'ai' && state.players.find(p => p.id === state.mixSetterId)?.isAI === false);
    els.mixitHintBtn.classList.toggle('hidden', !amSetter || Boolean(state.mixHintChar));
  }

  function applyMixItRoundPick({ round, totalRounds, setterId, setterName }) {
    if (!state) return;
    stopMixItTimers();
    selectedIndices = [];
    hintIndices = [];
    state.mixRound = round;
    state.mixitRounds = totalRounds || state.mixitRounds;
    state.mixPhase = 'pick';
    state.mixSetterId = setterId;
    state.mixSetterName = setterName;
    state.mixSecretWord = null;
    state.mixHintChar = null;
    state.mixWordLen = 0;
    state.mixRoundWinnerId = null;
    state.mixRoundWinnerName = null;
    state.mixRoundReason = null;
    state.currentIdx = Math.max(0, state.players.findIndex(p => p.id === setterId));
    els.mixitClueBar?.classList.add('hidden');

    const badgeText = I18N.t('mixitRoundBadge', round, state.mixitRounds);
    setText(els.mixitRoundBadge, badgeText);
    setText(els.mixitWaitBadge, badgeText);

    const setter = state.players.find(p => p.id === setterId);
    const isMeSetter = state.mode === 'online'
      ? setterId === myOnlineId
      : !(setter && setter.isAI);

    renderAll();
    saveSessionState();

    if (isMeSetter) {
      els.mixitSecretInput.value = '';
      els.mixitSecretInput.type = state.mode === 'local' ? 'password' : 'text';
      els.mixitTilesPreview.innerHTML = '';
      showMixItPanel(els.mixitSetterPanel);
      setText(els.mixitSetterTitle, `${setterName}: ${I18N.t('mixitHideTitle')}`);
      setTimeout(() => els.mixitSecretInput.focus(), 120);
    } else {
      setText(els.mixitWaitTitle, I18N.t('mixitWaitTitle', setterName));
      setText(els.mixitWaitSub, I18N.t('mixitWaitSub'));
      showMixItPanel(els.mixitWaitPanel);
      if (setter && setter.isAI) {
        mixitNextTimer = setTimeout(() => {
          if (!state || state.gameOver || state.mixPhase !== 'pick') return;
          const rw = WordDict.randomWord(state.language, 3, state.language === 'ta' ? 4 : 5);
          const { grid } = WordDict.buildMixItGrid(rw.tokens, state.language);
          state.mixSecretWord = rw.word;
          applyMixItRoundStart({
            round: state.mixRound,
            totalRounds: state.mixitRounds,
            setterId,
            setterName,
            grid,
            wordLen: rw.tokens.length,
            duration: 60,
            firstTile: rw.tokens[0]
          });
        }, 1200);
      }
    }
  }

  function applyMixItRoundStart({ round, totalRounds, setterId, setterName, grid, wordLen, duration, firstTile }) {
    if (!state) return;
    selectedIndices = [];
    hintIndices = [];
    state.mixRound = round;
    state.mixitRounds = totalRounds || state.mixitRounds;
    state.mixPhase = 'guess';
    state.mixSetterId = setterId;
    state.mixSetterName = setterName;
    state.mixWordLen = wordLen;
    state.mixHintChar = null;
    if (firstTile) state.mixFirstTileCache = firstTile;
    state.grid = [...grid];
    els.mixitOverlay.classList.add('hidden');

    SoundFX.strike(4);
    FX.callout(I18N.t('mixitRoundBadge', round, state.mixitRounds));
    renderAll();
    updateMixItClueBar();

    startMixItCountdown(duration || 60, () => {
      if (state.mode !== 'online') {
        finishMixItLocalRound({ reason: 'timeout' });
      }
    });
    saveSessionState();

    // If AI is a guesser (human hid the word in vs AI mode!), AI hunts the word!
    if (state.mode === 'ai') {
      const setter = state.players.find(p => p.id === setterId);
      if (setter && !setter.isAI) {
        const delay = lobby.aiDifficulty === 'hard' ? 12000 : lobby.aiDifficulty === 'medium' ? 22000 : 34000;
        mixitNextTimer = setTimeout(() => {
          if (!state || state.gameOver || state.mixPhase !== 'guess') return;
          const aiPlayer = state.players.find(p => p.isAI);
          if (aiPlayer) {
            aiPlayer.score += 1;
            aiPlayer.strikes += 1;
            finishMixItLocalRound({
              winnerId: aiPlayer.id,
              winnerName: aiPlayer.name,
              reason: 'found'
            });
          }
        }, delay);
      }
    }
  }

  function applyMixItRoundEnd({ round, totalRounds, secretWord, winnerId, winnerName, indices, reason, scores }) {
    if (!state) return;
    stopMixItTimers();
    state.mixPhase = 'result';
    state.mixSecretWord = secretWord || state.mixSecretWord || null;
    state.mixRoundWinnerId = winnerId || null;
    state.mixRoundWinnerName = winnerName || null;
    state.mixRoundReason = reason || 'timeout';
    selectedIndices = [];
    els.mixitClueBar?.classList.add('hidden');

    if (Array.isArray(scores)) {
      scores.forEach(s => {
        const p = state.players.find(pl => pl.id === s.id);
        if (p) p.score = s.score;
      });
    }

    if (reason === 'found' && winnerName) {
      SoundFX.strike(5);
      FX.confettiShower(55);
      if (indices && indices.length >= 2) {
        FX.drawStrikeLines(els.strikeSvg, els.gameGrid, indices, true);
      }
      setText(els.mixitResultTitle, I18N.t('mixitFound', winnerName));
      state.history.unshift({
        word: secretWord,
        points: 1,
        playerName: winnerName
      });
      if (WordDict.splitGraphemes(secretWord).length > state.bestWordLen) {
        state.bestWord = secretWord;
        state.bestWordLen = WordDict.splitGraphemes(secretWord).length;
      }
      state.totalStrikes += 1;
    } else {
      SoundFX.invalid();
      setText(els.mixitResultTitle, I18N.t('mixitTimeUp'));
    }

    setText(els.mixitResultBadge, I18N.t('mixitRoundBadge', round, totalRounds));
    setText(els.mixitRevealedWord, secretWord || '—');
    setText(els.mixitResultSub, I18N.t('mixitNextRound'));
    renderAll();
    showMixItPanel(els.mixitResultPanel);
    saveSessionState();
  }

  function startMixItLocalRound(roundNum) {
    if (!state) return;
    if (roundNum > state.mixitRounds) {
      endGame(I18N.t('matchComplete'));
      return;
    }
    const setterIdx = (roundNum - 1) % state.players.length;
    const setter = state.players[setterIdx];
    applyMixItRoundPick({
      round: roundNum,
      totalRounds: state.mixitRounds,
      setterId: setter.id,
      setterName: setter.name
    });
  }

  function finishMixItLocalRound({ winnerId = null, winnerName = null, indices = [], reason = 'timeout' }) {
    if (!state || state.mixPhase !== 'guess') return;
    applyMixItRoundEnd({
      round: state.mixRound,
      totalRounds: state.mixitRounds,
      secretWord: state.mixSecretWord,
      winnerId,
      winnerName,
      indices,
      reason,
      scores: state.players.map(p => ({ id: p.id, score: p.score }))
    });
    mixitNextTimer = setTimeout(() => {
      if (!state || state.gameOver) return;
      startMixItLocalRound(state.mixRound + 1);
    }, 3200);
  }

  function handleMixItSubmit() {
    if (!state || state.gameRule !== 'mixit' || state.mixPhase !== 'pick') return;
    const lang = state.language || 'en';
    const raw = lang === 'ta'
      ? els.mixitSecretInput.value.trim()
      : els.mixitSecretInput.value.toUpperCase().replace(/[^A-Z]/g, '').trim();
    const tokens = WordDict.splitGraphemes(raw);

    if (tokens.length < 2 || tokens.length > 8) {
      SoundFX.invalid();
      showToast(I18N.t('mixitNeedWord'));
      return;
    }

    const { grid } = WordDict.buildMixItGrid(tokens, lang);

    if (state.mode === 'online') {
      WordNet.send({
        type: 'mix_submit',
        word: raw,
        wordLen: tokens.length,
        firstTile: tokens[0],
        grid
      });
    } else {
      state.mixSecretWord = raw;
      applyMixItRoundStart({
        round: state.mixRound,
        totalRounds: state.mixitRounds,
        setterId: state.mixSetterId,
        setterName: state.mixSetterName,
        grid,
        wordLen: tokens.length,
        duration: 60,
        firstTile: tokens[0]
      });
    }
  }

  function handleMixItGuessClick() {
    if (!isMixItGuesser() || selectedIndices.length === 0) return;
    SoundFX.unlock();
    const tiles = selectedIndices.map(i => state.grid[i] || '');
    const guess = state.language === 'ta' ? tiles.join('') : tiles.join('').toUpperCase();

    if (state.mode === 'online') {
      WordNet.send({ type: 'mix_guess', word: guess, indices: [...selectedIndices] });
      return;
    }

    if (guess === state.mixSecretWord) {
      // Award +1 pt to guesser (in 2P local, the non-setter!)
      const setterIdx = state.players.findIndex(p => p.id === state.mixSetterId);
      const winnerIdx = (setterIdx + 1) % state.players.length;
      const winner = state.players[winnerIdx];
      winner.score += 1;
      winner.strikes += 1;
      finishMixItLocalRound({
        winnerId: winner.id,
        winnerName: winner.name,
        indices: [...selectedIndices],
        reason: 'found'
      });
    } else {
      SoundFX.invalid();
      FX.shakeBoard(false);
      showToast(I18N.t('mixitWrong'));
    }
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

    WordNet.on('welcome', (msg) => { myOnlineId = msg.playerId; });
    WordNet.on('error_msg', (msg) => {
      showToast(msg.message || 'Server error');
      SoundFX.invalid();
    });

    WordNet.on('room_joined', (msg) => {
      onlineRoomPlayers = msg.players;
      onlineRoomConfig = msg.config;
      if (msg.config && msg.config.language) {
        applyLanguage(msg.config.language);
      }
      els.displayRoomCode.textContent = msg.code;
      renderWaitingRoom();
      showScreen(els.waitingRoomScreen);
      saveSessionState();
      SoundFX.drop();
    });

    WordNet.on('room_rejoined', (msg) => {
      myOnlineId = msg.playerId;
      onlineRoomPlayers = msg.players;
      onlineRoomConfig = msg.config;
      if (msg.config && msg.config.language) {
        applyLanguage(msg.config.language);
      }
      if (msg.started && msg.gameState) {
        restoreOnlineGameState(msg);
        showToast(`Reconnected to room ${msg.code}!`);
      } else {
        els.displayRoomCode.textContent = msg.code;
        renderWaitingRoom();
        showScreen(els.waitingRoomScreen);
        saveSessionState();
        showToast(`Back in room ${msg.code}!`);
      }
    });

    WordNet.on('rejoin_failed', (msg) => {
      clearSessionState();
      showScreen(els.lobbyScreen);
      showToast(`Room ${msg.code || ''} is no longer available.`);
    });

    WordNet.on('room_update', (msg) => {
      onlineRoomPlayers = msg.players;
      onlineRoomConfig = msg.config;
      if (els.waitingRoomScreen.classList.contains('active')) {
        renderWaitingRoom();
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
      if (msg.playerId === myOnlineId) return;
      const idx = state.players.findIndex(p => p.id === msg.playerId);
      const actIdx = idx !== -1 ? idx : state.currentIdx;
      const a = msg.action;
      const actorName = state.players[actIdx]?.name || 'Opponent';

      if (a.type === 'drop') {
        showToast(I18N.t('toastDropped', actorName, a.letter), 1700);
        executeDrop(a.index, a.letter, actIdx, Boolean(a.holdTurn));
      } else if (a.type === 'strike') {
        showToast(I18N.t('toastStruck', actorName, a.word, a.indices.length), 2400);
        executeStrike(a.indices, a.word, actIdx);
      } else if (a.type === 'pass' || a.type === 'end_turn') {
        if (a.type === 'pass') showToast(I18N.t('toastPassed', actorName), 1800);
        executePass();
      } else if (a.type === 'bomb') {
        showToast(`💣 ${actorName}`, 1700);
        executeBomb(a.index, actIdx);
      } else if (a.type === 'swap') {
        showToast(`🚀 ${actorName} → "${a.letter}"`, 1800);
        executeSwap(a.index, a.letter, actIdx);
      } else if (a.type === 'buy') {
        executeBuy(a.item, actIdx);
      }
    });

    // Mix It! Online Room Events
    WordNet.on('mix_round_pick', (msg) => {
      if (!state || state.gameRule !== 'mixit') return;
      applyMixItRoundPick(msg);
    });
    WordNet.on('mix_round_start', (msg) => {
      if (!state || state.gameRule !== 'mixit') return;
      applyMixItRoundStart(msg);
    });
    WordNet.on('mix_round_end', (msg) => {
      if (!state || state.gameRule !== 'mixit') return;
      applyMixItRoundEnd(msg);
    });
    WordNet.on('mix_wrong', () => {
      SoundFX.invalid();
      FX.shakeBoard(false);
      showToast(I18N.t('mixitWrong'));
    });
    WordNet.on('mix_hint', (msg) => {
      if (!state) return;
      state.mixHintChar = msg.firstTile;
      SoundFX.hint();
      showToast(I18N.t('mixitHintSent', msg.firstTile), 2800);
      updateMixItClueBar();
      saveSessionState();
    });
    WordNet.on('mix_game_over', (msg) => {
      if (!state) return;
      if (Array.isArray(msg.scores)) {
        msg.scores.forEach(s => {
          const p = state.players.find(pl => pl.id === s.id);
          if (p) p.score = s.score;
        });
      }
      endGame(I18N.t('matchComplete'));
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
        <span>${p.isHost ? I18N.t('hostBadge') : I18N.t('readyBadge')}</span>
      `;
      els.waitingPlayersList.appendChild(chip);
    });

    if (onlineRoomConfig) {
      const langBadge = onlineRoomConfig.language === 'ta' ? 'தமிழ்' : 'English';
      if (onlineRoomConfig.gameRule === 'mixit') {
        els.waitingRuleSummary.textContent = `${langBadge} · 🔀 ${I18N.t('roundsUnit', onlineRoomConfig.mixitRounds || 10)}`;
      } else if (onlineRoomConfig.gameRule === 'timed') {
        els.waitingRuleSummary.textContent = `${langBadge} · ⏱ ${I18N.t('minUnit', Math.round(onlineRoomConfig.timedSeconds / 60))}`;
      } else {
        els.waitingRuleSummary.textContent = `${langBadge} · 🏆 ${I18N.t('goalPrefix', onlineRoomConfig.targetPoints)}`;
      }
    }

    const host = WordNet.getIsHost();
    els.startOnlineGameBtn.classList.toggle('hidden', !host);
    els.startOnlineGameBtn.disabled = onlineRoomPlayers.length < 2;
    els.waitingHint.textContent = host
      ? (onlineRoomPlayers.length < 2 ? I18N.t('waitingForPlayers') : I18N.t('waitingReady'))
      : I18N.t('waitingForHost');
  }

  /* -------------------------------------------------------------------
     EVENT WIRING
     ------------------------------------------------------------------- */
  function bindEvents() {
    // Quick Play — 1-tap instant game (English, 25 pts, 4 starter letters, 2 players!)
    els.quickPlayBtn?.addEventListener('click', () => {
      SoundFX.unlock();
      SoundFX.click();
      lobby.language = 'en';
      lobby.opponentType = 'local';
      lobby.playerCount = 2;
      lobby.gameRule = 'points';
      lobby.targetPoints = 25;
      lobby.starterLetters = true;
      lobby.powerups = true;
      settings.language = 'en';
      settings.minWordLen = 3;
      I18N.setLang('en');
      initGameState({
        mode: 'local',
        players: [
          { id: 'p0', name: lobby.names[0] || 'Player 1', isAI: false },
          { id: 'p1', name: lobby.names[1] || 'Player 2', isAI: false }
        ],
        config: {
          language: 'en',
          gameRule: 'points',
          targetPoints: 25,
          timedSeconds: 120,
          mixitRounds: 10,
          powerups: true,
          starterLetters: true,
          strikeAfterDrop: settings.strikeAfterDrop,
          turnTimer: settings.turnTimer,
          minWordLen: 3,
          allowDuplicates: settings.allowDuplicates,
          houseRules: settings.houseRules
        }
      });
    });

    // Custom Game modal open/close
    els.customGameBtn?.addEventListener('click', () => {
      SoundFX.unlock();
      SoundFX.click();
      if (els.playersCountValue) els.playersCountValue.textContent = String(lobby.playerCount);
      renderPlayerNameInputs();
      openModal(els.customGameModal);
    });
    $('closeCustomBtn')?.addEventListener('click', () => closeModal(els.customGameModal));

    // Online Game modal open/close
    els.onlineGameBtn?.addEventListener('click', () => {
      SoundFX.unlock();
      SoundFX.click();
      lobby.opponentType = 'online';
      openModal(els.onlineGameModal);
      WordNet.connect().catch(err => showToast(err.message, 3400));
    });
    $('closeOnlineBtn')?.addEventListener('click', () => closeModal(els.onlineGameModal));

    // Tools Drawer open/close
    els.toolsBtnGame?.addEventListener('click', () => {
      if (!state) return;
      SoundFX.click();
      renderAll();
      openModal(els.toolsModal);
    });
    $('closeToolsBtn')?.addEventListener('click', () => closeModal(els.toolsModal));

    // Quick Language Toggle in Lobby Top Bar
    const setLangEverywhere = (val) => {
      lobby.language = val;
      settings.language = val;
      settings.minWordLen = val === 'ta' ? 2 : 3;
      syncSettingsUI();
      saveSettings();
      applyLanguage(val);
    };
    bindSegmented(els.lobbyLangQuick, setLangEverywhere);
    bindSegmented(els.languageGroup, setLangEverywhere);
    bindSegmented(els.onlineLangGroup, setLangEverywhere);

    bindSegmented(els.onlineRuleGroup, (val) => {
      lobby.gameRule = val;
      if (val === 'points') lobby.targetPoints = 25;
      if (val === 'timed') lobby.timedSeconds = 120;
      if (val === 'mixit') lobby.mixitRounds = 10;
    });

    bindSegmented(els.opponentTypeGroup, (val) => {
      lobby.opponentType = val;
      els.localSetupOptions?.classList.toggle('hidden', val !== 'local');
      els.aiSetupOptions?.classList.toggle('hidden', val !== 'ai');
    });

    // Players stepper (2 to 10 players!)
    const updatePlayerStepper = (delta) => {
      const next = Math.max(2, Math.min(10, lobby.playerCount + delta));
      if (next === lobby.playerCount) return;
      SoundFX.click();
      lobby.playerCount = next;
      if (els.playersCountValue) els.playersCountValue.textContent = String(next);
      renderPlayerNameInputs();
    };
    els.playersMinusBtn?.addEventListener('click', () => updatePlayerStepper(-1));
    els.playersPlusBtn?.addEventListener('click', () => updatePlayerStepper(1));

    bindSegmented(els.aiDiffGroup, (val) => { lobby.aiDifficulty = val; });

    bindSegmented(els.gameRuleGroup, (val) => {
      lobby.gameRule = val;
      els.pointsOptionsRow?.classList.toggle('hidden', val !== 'points');
      els.timedOptionsRow?.classList.toggle('hidden', val !== 'timed');
      els.mixitOptionsRow?.classList.toggle('hidden', val !== 'mixit');
    });

    bindSegmented(els.pointsChoices, (val) => { lobby.targetPoints = Number(val); });
    bindSegmented(els.timedChoices, (val) => { lobby.timedSeconds = Number(val); });
    bindSegmented(els.mixitChoices, (val) => { lobby.mixitRounds = Number(val); });

    // Mix It! Secret Word Panel Controls
    els.mixitSecretInput?.addEventListener('input', updateMixItPreview);
    els.mixitSecretInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleMixItSubmit();
      }
    });
    els.mixitEyeBtn?.addEventListener('click', () => {
      const isPwd = els.mixitSecretInput.type === 'password';
      els.mixitSecretInput.type = isPwd ? 'text' : 'password';
    });
    els.mixitRandomWordBtn?.addEventListener('click', () => {
      const rw = WordDict.randomWord(activeLang(), 3, activeLang() === 'ta' ? 4 : 5);
      els.mixitSecretInput.value = rw.word;
      updateMixItPreview();
      SoundFX.click();
    });
    els.mixitSubmitBtn?.addEventListener('click', handleMixItSubmit);
    els.mixitHintBtn?.addEventListener('click', () => {
      if (!state || state.gameRule !== 'mixit' || state.mixPhase !== 'guess') return;
      if (state.mode === 'online') {
        WordNet.send({ type: 'mix_hint' });
      } else {
        const first = state.mixFirstTileCache || WordDict.splitGraphemes(state.mixSecretWord)[0];
        state.mixHintChar = first;
        SoundFX.hint();
        showToast(I18N.t('mixitHintSent', first), 2800);
        updateMixItClueBar();
        saveSessionState();
      }
    });

    els.powerupsToggle?.addEventListener('change', () => { lobby.powerups = els.powerupsToggle.checked; });
    els.starterLettersToggle?.addEventListener('change', () => { lobby.starterLetters = els.starterLettersToggle.checked; });
    els.startGameBtn?.addEventListener('click', () => {
      if (lobby.opponentType === 'online') lobby.opponentType = 'local';
      closeModal(els.customGameModal);
      startLocalOrAI();
    });

    // Online buttons
    els.createRoomBtn?.addEventListener('click', async () => {
      SoundFX.unlock();
      try {
        await WordNet.connect();
        closeModal(els.onlineGameModal);
        WordNet.createRoom(els.onlinePlayerName.value.trim() || 'Player', getOnlineConfig());
      } catch (err) {
        showToast(err.message, 3400);
      }
    });

    els.joinRoomBtn?.addEventListener('click', async () => {
      SoundFX.unlock();
      const code = els.roomCodeInput.value.trim().toUpperCase();
      if (code.length !== 4) {
        showToast('Enter a 4-letter room code!');
        return;
      }
      try {
        await WordNet.connect();
        closeModal(els.onlineGameModal);
        WordNet.joinRoom(code, els.onlinePlayerName.value.trim() || 'Player');
      } catch (err) {
        showToast(err.message, 3400);
      }
    });

    els.copyCodeBtn?.addEventListener('click', () => {
      const code = els.displayRoomCode.textContent;
      navigator.clipboard?.writeText(code).catch(() => {});
      showToast(`Copied room code ${code}!`);
    });

    els.shareInviteBtn?.addEventListener('click', () => {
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

    els.leaveRoomBtn?.addEventListener('click', () => {
      WordNet.leaveRoom();
      clearSessionState();
      showScreen(els.lobbyScreen);
    });
    els.startOnlineGameBtn?.addEventListener('click', () => WordNet.startGame());

    ['soundToggleLobby', 'soundToggleGame'].forEach(id => {
      $(id)?.addEventListener('click', () => {
        settings.sound = !settings.sound;
        SoundFX.setEnabled(settings.sound);
        syncSoundIcons();
        syncSettingsUI();
        saveSettings();
        if (settings.sound) SoundFX.click();
      });
    });

    $('howToBtnLobby')?.addEventListener('click', () => { SoundFX.click(); openModal(els.howToModal); });
    $('toolsHowToBtn')?.addEventListener('click', () => { SoundFX.click(); closeModal(els.toolsModal); openModal(els.howToModal); });
    $('closeHowToBtn')?.addEventListener('click', () => closeModal(els.howToModal));
    $('gotItBtn')?.addEventListener('click', () => closeModal(els.howToModal));

    $('settingsBtnLobby')?.addEventListener('click', () => { SoundFX.click(); syncSettingsUI(); openModal(els.settingsModal); });
    $('toolsSettingsBtn')?.addEventListener('click', () => { SoundFX.click(); closeModal(els.toolsModal); syncSettingsUI(); openModal(els.settingsModal); });
    $('closeSettingsBtn')?.addEventListener('click', () => closeModal(els.settingsModal));
    $('saveSettingsBtn')?.addEventListener('click', () => {
      const newLang = els.settingLanguage ? els.settingLanguage.value : settings.language;
      const langChanged = newLang !== settings.language;
      settings.language = newLang;
      lobby.language = newLang;
      settings.sound = els.settingSound.checked;
      settings.strikeAfterDrop = els.settingStrikeAfterDrop ? els.settingStrikeAfterDrop.checked : true;
      settings.turnTimer = Number(els.settingTurnTimer.value);
      settings.minWordLen = Number(els.settingMinWordLen.value);
      settings.allowDuplicates = els.settingAllowDuplicates.checked;
      settings.houseRules = els.settingHouseRules.checked;
      if (langChanged && !state) {
        settings.minWordLen = newLang === 'ta' ? 2 : 3;
      }
      SoundFX.setEnabled(settings.sound);
      syncSoundIcons();
      saveSettings();
      applyLanguage(newLang);

      if (state && !state.gameOver && state.mode !== 'online') {
        state.strikeAfterDrop = settings.strikeAfterDrop;
        state.turnTimerMax = settings.turnTimer;
        state.minWordLen = settings.minWordLen;
        state.allowDuplicates = settings.allowDuplicates;
        state.houseRules = settings.houseRules;
        resetTurnTimer();
        renderAll();
        saveSessionState();
      }
      closeModal(els.settingsModal);
      SoundFX.click();
      showToast(I18N.t('toastSettingsSaved'));
    });

    $('toolsRestartBtn')?.addEventListener('click', () => {
      closeModal(els.toolsModal);
      if (state && state.mode === 'online') WordNet.sendRematch();
      else startLocalOrAI();
    });

    const goHome = () => {
      stopAllTimers();
      if (state && state.mode === 'online') WordNet.leaveRoom();
      state = null;
      clearSessionState();
      els.mixitOverlay?.classList.add('hidden');
      els.mixitClueBar?.classList.add('hidden');
      closeModal(els.toolsModal);
      closeModal(els.victoryModal);
      closeModal(els.shopModal);
      closeModal(els.letterPickerModal);
      closeModal(els.customGameModal);
      closeModal(els.onlineGameModal);
      showScreen(els.lobbyScreen);
    };
    $('homeBtnGame')?.addEventListener('click', goHome);
    $('victoryHomeBtn')?.addEventListener('click', goHome);
    els.victoryReplayBtn?.addEventListener('click', () => {
      if (state && state.mode === 'online') WordNet.sendRematch();
      else startLocalOrAI();
    });

    els.clearSelectionBtn?.addEventListener('click', () => {
      selectedIndices = [];
      SoundFX.deselect();
      renderGrid();
      renderWordBar();
    });
    els.strikeBtn?.addEventListener('click', handleStrikeClick);
    els.passTurnBtn?.addEventListener('click', () => {
      if (!isMyTurn()) return;
      SoundFX.click();
      performPass(false);
    });

    $('closePickerBtn')?.addEventListener('click', () => {
      pickerTarget = null;
      closeModal(els.letterPickerModal);
    });
    $('randomLetterBtn')?.addEventListener('click', () => handlePickerLetter(WordDict.randomLetter(activeLang())));
    $('vowelLetterBtn')?.addEventListener('click', () => handlePickerLetter(WordDict.randomVowel(activeLang())));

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

    document.addEventListener('keydown', (e) => {
      if (!els.letterPickerModal.classList.contains('hidden')) {
        if (e.key === 'Escape') {
          pickerTarget = null;
          closeModal(els.letterPickerModal);
          return;
        }
        if (activeLang() === 'en' && /^[a-zA-Z]$/.test(e.key)) {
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

    window.addEventListener('resize', () => {
      if (state && selectedIndices.length >= 2) {
        FX.drawStrikeLines(els.strikeSvg, els.gameGrid, selectedIndices, false);
      }
    });

    window.addEventListener('pagehide', saveSessionState);
    window.addEventListener('beforeunload', saveSessionState);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) saveSessionState();
    });
  }

  function applyInviteFromUrl() {
    try {
      const params = new URLSearchParams(window.location.search);
      const code = (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
      if (code.length === 4) {
        lobby.opponentType = 'online';
        els.roomCodeInput.value = code;
        openModal(els.onlineGameModal);
        WordNet.connect()
          .then(() => showToast(`Ready to join room ${code}! Enter your name & tap JOIN ROOM.`))
          .catch(err => showToast(err.message, 3400));
      }
    } catch (_) {}
  }

  /* -------------------------------------------------------------------
     BOOT
     ------------------------------------------------------------------- */
  buildLetterKeyboard();
  buildTamilKeyboard();
  loadSettings();
  renderPlayerNameInputs();
  setupOnlineHandlers();
  bindEvents();
  const didRestore = restoreSessionState();
  if (!didRestore) {
    applyInviteFromUrl();
  }
})();
