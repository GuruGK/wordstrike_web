/**
 * WORD STRIKE — Zero-Dependency Node.js Static + WebSocket Server
 * Serves the browser game AND powers real-time Online Multiplayer Rooms!
 *
 * Run:  node server.js
 * Open: http://localhost:3000
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const ROOT = __dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

// Track connected WebSocket clients for heartbeat keepalive
const clients = new Set();

// In-memory rooms: Map<code, { code, hostId, config, started, players: Array<{id, token, name, score, disconnected, disconnectTimer, client}>, gameState }>
const rooms = new Map();
let nextClientId = 1;
const RECONNECT_GRACE_MS = 45000;
const POWERUP_COSTS = { hint: 4, bomb: 5, swap: 5 };
const PLAYER_COLORS = [
  '#ffdd2e', '#ff5ca8', '#3df5c1', '#60b8ff', '#ff9b42',
  '#c77dff', '#7ae582', '#ff6b6b', '#4cc9f0', '#f7b267'
];

function makeRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? makeRoomCode() : code;
}

function createStarterGrid(enabled, language = 'en') {
  const grid = Array(25).fill(null);
  if (!enabled) return grid;
  let letters;
  if (language === 'ta') {
    const taV = ['அ', 'இ', 'உ', 'ஆ', 'ஓ'];
    const taC = ['க', 'ம', 'ப', 'த', 'ந', 'ல', 'வ', 'ர', 'ச', 'ல்', 'ம்', 'ன்'];
    letters = [
      taV[Math.floor(Math.random() * taV.length)],
      taC[Math.floor(Math.random() * taC.length)],
      taC[Math.floor(Math.random() * taC.length)],
      taC[Math.floor(Math.random() * taC.length)]
    ];
  } else {
    const vowels = 'AEIOU';
    const consA = 'RSTLNCDPM';
    const consB = 'TSNRGBHFK';
    letters = [
      vowels[Math.floor(Math.random() * vowels.length)],
      vowels[Math.floor(Math.random() * vowels.length)],
      consA[Math.floor(Math.random() * consA.length)],
      consB[Math.floor(Math.random() * consB.length)]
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

/* ---------------- Minimal RFC 6455 WebSocket Helpers ---------------- */
function encodeWsText(str) {
  const payload = Buffer.from(str, 'utf8');
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x81; // FIN + text frame
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function sendJson(client, obj) {
  if (!client || client.closed || !client.socket.writable) return;
  try {
    client.socket.write(encodeWsText(JSON.stringify(obj)));
  } catch (_) {}
}

function broadcastRoom(room, obj) {
  room.players.forEach(p => sendJson(p.client, obj));
}

function roomPlayerList(room) {
  return room.players.map(p => ({
    id: p.id,
    name: p.name,
    isHost: p.id === room.hostId,
    disconnected: Boolean(p.disconnected)
  }));
}

function clearPlayerDisconnectTimer(player) {
  if (player && player.disconnectTimer) {
    clearTimeout(player.disconnectTimer);
    player.disconnectTimer = null;
  }
}

function clearRoomTimers(room) {
  if (!room) return;
  if (room.mixTimer) {
    clearTimeout(room.mixTimer);
    room.mixTimer = null;
  }
  if (room.mixNextTimer) {
    clearTimeout(room.mixNextTimer);
    room.mixNextTimer = null;
  }
}

function initRoomGameState(room, grid) {
  const cfg = room.config || {};
  const lang = cfg.language || 'en';
  const gameRule = cfg.gameRule || 'points';
  const timedSeconds = Number(cfg.timedSeconds || 120);
  room.gameState = {
    language: lang,
    gameRule,
    targetPoints: Number(cfg.targetPoints || 25),
    timedSeconds,
    mixitRounds: Number(cfg.mixitRounds || 10),
    endsAt: gameRule === 'timed' ? Date.now() + timedSeconds * 1000 : null,
    turnTimerMax: Number(cfg.turnTimer || 0),
    minWordLen: Number(cfg.minWordLen || (lang === 'ta' ? 2 : 3)),
    allowDuplicates: cfg.allowDuplicates !== undefined ? Boolean(cfg.allowDuplicates) : true,
    houseRules: Boolean(cfg.houseRules),
    strikeAfterDrop: cfg.strikeAfterDrop !== undefined ? Boolean(cfg.strikeAfterDrop) : true,
    powerupsEnabled: gameRule === 'mixit' ? false : Boolean(cfg.powerups),
    starterLetters: Boolean(cfg.starterLetters),
    grid: [...grid],
    currentIdx: 0,
    bonusDropIndex: -1,
    lastDropIndex: -1,
    lastDropColor: null,
    history: [],
    usedWords: [],
    bestWord: '',
    bestWordLen: 0,
    totalStrikes: 0,
    gameOver: false,
    mixRound: 0,
    mixPhase: null,
    mixSetterId: null,
    mixSetterName: '',
    mixWordLen: 0,
    mixHintChar: null,
    mixRoundWinnerId: null,
    mixRoundWinnerName: null,
    mixRoundReason: null,
    mixRoundIndices: [],
    players: room.players.map((p, i) => ({
      id: p.id,
      name: p.name,
      color: PLAYER_COLORS[i % PLAYER_COLORS.length],
      isAI: false,
      score: 0,
      coins: 0,
      strikes: 0,
      powerups: { hint: 1, bomb: 1, swap: 1 }
    }))
  };
}

function buildRoomGameSnapshot(room) {
  if (!room.started || !room.gameState) return null;
  const gs = room.gameState;
  const remainingSeconds = gs.gameRule === 'timed' && gs.endsAt
    ? Math.max(0, Math.ceil((gs.endsAt - Date.now()) / 1000))
    : gs.timedSeconds;
  const mixRoundTimer = gs.gameRule === 'mixit' && room.mixPhase === 'guess' && room.mixRoundEndsAt
    ? Math.max(0, Math.ceil((room.mixRoundEndsAt - Date.now()) / 1000))
    : 60;
  // Never expose the secret word during guessing phase
  const mixSecretWord = (gs.gameRule === 'mixit' && room.mixPhase === 'result')
    ? room.mixSecretWord
    : null;
  return {
    ...gs,
    grid: [...(room.mixPhase === 'guess' && room.mixGrid ? room.mixGrid : gs.grid)],
    currentIdx: room.currentTurnIdx,
    remainingSeconds,
    mixRoundTimer,
    mixSecretWord,
    mixHintChar: room.mixHintRevealed ? room.mixFirstTile : null,
    players: gs.players.map(p => ({
      ...p,
      powerups: { ...p.powerups }
    })),
    history: [...gs.history],
    usedWords: [...gs.usedWords]
  };
}

function applyGameActionToRoomState(room, actorIdx, action) {
  const gs = room.gameState;
  if (!gs || gs.gameOver) return;
  const p = gs.players[actorIdx];
  if (!p) return;
  const actionType = action.type;

  if (actionType === 'drop') {
    const idx = Number(action.index);
    if (Number.isInteger(idx) && idx >= 0 && idx < 25 && !gs.grid[idx]) {
      gs.grid[idx] = action.letter;
      gs.lastDropIndex = idx;
      gs.lastDropColor = p.color;
      gs.bonusDropIndex = action.holdTurn ? idx : -1;
    }
  } else if (actionType === 'strike') {
    const indices = Array.isArray(action.indices) ? action.indices : [];
    const word = String(action.word || '');
    const pts = indices.length;
    indices.forEach(idx => {
      if (idx >= 0 && idx < 25) gs.grid[idx] = null;
      if (gs.lastDropIndex === idx) gs.lastDropIndex = -1;
    });
    gs.bonusDropIndex = -1;
    p.score += pts;
    p.coins += gs.powerupsEnabled ? pts * 2 : 0;
    p.strikes += 1;
    gs.totalStrikes += 1;
    const storeWord = gs.language === 'ta' ? word : word.toUpperCase();
    if (storeWord && !gs.usedWords.includes(storeWord)) {
      gs.usedWords.push(storeWord);
    }
    if (pts > gs.bestWordLen) {
      gs.bestWord = storeWord;
      gs.bestWordLen = pts;
    }
    gs.history.unshift({
      word: storeWord,
      points: pts,
      playerName: p.name,
      color: p.color
    });
    if (gs.gameRule === 'points' && p.score >= gs.targetPoints) {
      gs.gameOver = true;
    }
  } else if (actionType === 'pass' || actionType === 'end_turn') {
    gs.bonusDropIndex = -1;
  } else if (actionType === 'bomb') {
    const idx = Number(action.index);
    if (p.powerups.bomb > 0 && Number.isInteger(idx) && idx >= 0 && idx < 25 && gs.grid[idx]) {
      p.powerups.bomb -= 1;
      gs.grid[idx] = null;
      if (gs.lastDropIndex === idx) gs.lastDropIndex = -1;
      if (gs.bonusDropIndex === idx) gs.bonusDropIndex = -1;
    }
  } else if (actionType === 'swap') {
    const idx = Number(action.index);
    if (p.powerups.swap > 0 && Number.isInteger(idx) && idx >= 0 && idx < 25 && gs.grid[idx]) {
      p.powerups.swap -= 1;
      gs.grid[idx] = action.letter;
      gs.lastDropIndex = idx;
      gs.lastDropColor = p.color;
    }
  } else if (actionType === 'buy') {
    const cost = POWERUP_COSTS[action.item];
    if (gs.powerupsEnabled && cost && p.coins >= cost) {
      p.coins -= cost;
      p.powerups[action.item] = (p.powerups[action.item] || 0) + 1;
    }
  } else if (actionType === 'hint') {
    if (p.powerups.hint > 0) {
      p.powerups.hint -= 1;
    }
  }
}

function startMixRoundServer(room, roundNum) {
  clearRoomTimers(room);
  const totalRounds = Number(room.config.mixitRounds || 10);
  if (roundNum > totalRounds || room.players.length < 2) {
    room.mixPhase = 'over';
    if (room.gameState) {
      room.gameState.mixPhase = 'over';
      room.gameState.gameOver = true;
    }
    broadcastRoom(room, {
      type: 'mix_game_over',
      scores: room.players.map(p => ({ id: p.id, name: p.name, score: p.score || 0 }))
    });
    return;
  }
  room.mixRound = roundNum;
  room.mixPhase = 'pick';
  room.mixSetterIdx = (roundNum - 1) % room.players.length;
  room.mixSecretWord = null;
  room.mixFirstTile = null;
  room.mixHintRevealed = false;
  room.mixGrid = null;
  room.mixRoundEndsAt = null;
  const setter = room.players[room.mixSetterIdx];
  if (room.gameState) {
    room.gameState.mixRound = room.mixRound;
    room.gameState.mixPhase = 'pick';
    room.gameState.mixSetterId = setter.id;
    room.gameState.mixSetterName = setter.name;
    room.gameState.mixWordLen = 0;
    room.gameState.mixHintChar = null;
    room.gameState.mixRoundWinnerId = null;
    room.gameState.mixRoundWinnerName = null;
    room.gameState.mixRoundReason = null;
    room.gameState.mixRoundIndices = [];
    room.gameState.currentIdx = room.mixSetterIdx;
  }
  broadcastRoom(room, {
    type: 'mix_round_pick',
    round: room.mixRound,
    totalRounds,
    setterId: setter.id,
    setterName: setter.name
  });
}

function finishMixRoundServer(room, payload) {
  if (!room || room.mixPhase !== 'guess') return;
  clearRoomTimers(room);
  room.mixPhase = 'result';
  room.mixRoundEndsAt = null;
  if (room.gameState) {
    room.gameState.mixPhase = 'result';
    room.gameState.mixRoundWinnerId = payload.winnerId || null;
    room.gameState.mixRoundWinnerName = payload.winnerName || null;
    room.gameState.mixRoundReason = payload.reason || 'timeout';
    room.gameState.mixRoundIndices = payload.indices || [];
    if (payload.reason === 'found' && payload.winnerId) {
      const gp = room.gameState.players.find(pl => pl.id === payload.winnerId);
      if (gp) {
        gp.score = (gp.score || 0) + 1;
        gp.strikes = (gp.strikes || 0) + 1;
      }
      if (room.mixSecretWord) {
        room.gameState.history.unshift({
          word: room.mixSecretWord,
          points: 1,
          playerName: payload.winnerName || ''
        });
        const wLen = [...room.mixSecretWord].length;
        if (wLen > room.gameState.bestWordLen) {
          room.gameState.bestWord = room.mixSecretWord;
          room.gameState.bestWordLen = wLen;
        }
      }
      room.gameState.totalStrikes += 1;
    }
  }
  broadcastRoom(room, {
    type: 'mix_round_end',
    round: room.mixRound,
    totalRounds: Number(room.config.mixitRounds || 10),
    secretWord: room.mixSecretWord,
    winnerId: payload.winnerId || null,
    winnerName: payload.winnerName || null,
    indices: payload.indices || [],
    reason: payload.reason || 'timeout',
    scores: room.players.map(p => ({ id: p.id, name: p.name, score: p.score || 0 }))
  });
  room.mixNextTimer = setTimeout(() => {
    startMixRoundServer(room, room.mixRound + 1);
  }, 3400);
}

function removePlayerRecord(room, playerId) {
  const target = room.players.find(p => p.id === playerId);
  if (target) clearPlayerDisconnectTimer(target);
  room.players = room.players.filter(p => p.id !== playerId);
  if (room.gameState) {
    room.gameState.players = room.gameState.players.filter(p => p.id !== playerId);
  }
  if (room.players.length === 0) {
    clearRoomTimers(room);
    rooms.delete(room.code);
    return;
  }
  if (room.hostId === playerId) {
    room.hostId = room.players[0].id;
  }
  if (room.currentTurnIdx >= room.players.length) {
    room.currentTurnIdx = 0;
  }
  if (room.mixSetterIdx >= room.players.length) {
    room.mixSetterIdx = 0;
  }
  broadcastRoom(room, {
    type: 'room_update',
    code: room.code,
    hostId: room.hostId,
    config: room.config,
    players: roomPlayerList(room)
  });
}

function removeClientFromRoom(client, immediate = true) {
  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  client.roomCode = null;
  if (!room) return;
  const player = room.players.find(p => p.id === client.id);
  if (!player || player.client !== client) return;

  if (immediate) {
    removePlayerRecord(room, player.id);
    return;
  }

  // Soft disconnect: hold the player's slot briefly so a page refresh seamlessly reconnects
  player.disconnected = true;
  player.client = null;
  clearPlayerDisconnectTimer(player);
  player.disconnectTimer = setTimeout(() => {
    if (player.disconnected && rooms.get(room.code) === room) {
      removePlayerRecord(room, player.id);
    }
  }, RECONNECT_GRACE_MS);

  broadcastRoom(room, {
    type: 'room_update',
    code: room.code,
    hostId: room.hostId,
    config: room.config,
    players: roomPlayerList(room)
  });
}

function handleMessage(client, rawText) {
  let msg;
  try {
    msg = JSON.parse(rawText);
  } catch (_) {
    return;
  }

  switch (msg.type) {
    case 'create_room': {
      removeClientFromRoom(client, true);
      const code = makeRoomCode();
      const name = String(msg.name || 'Player').slice(0, 12);
      const token = msg.token ? String(msg.token).slice(0, 128) : null;
      const room = {
        code,
        hostId: client.id,
        config: msg.config || {
          language: 'en',
          gameRule: 'points',
          targetPoints: 25,
          timedSeconds: 120,
          mixitRounds: 10,
          powerups: true,
          starterLetters: true,
          strikeAfterDrop: true,
          turnTimer: 0,
          minWordLen: 3,
          allowDuplicates: true,
          houseRules: false
        },
        started: false,
        currentTurnIdx: 0,
        gameState: null,
        mixRound: 0,
        mixPhase: null,
        mixSetterIdx: 0,
        mixSecretWord: null,
        mixFirstTile: null,
        mixHintRevealed: false,
        mixRoundEndsAt: null,
        mixTimer: null,
        mixNextTimer: null,
        players: [{ id: client.id, token, name, score: 0, disconnected: false, disconnectTimer: null, client }]
      };
      rooms.set(code, room);
      client.roomCode = code;
      sendJson(client, {
        type: 'room_joined',
        code,
        hostId: room.hostId,
        config: room.config,
        players: roomPlayerList(room)
      });
      break;
    }

    case 'join_room': {
      const code = String(msg.code || '').toUpperCase().trim();
      const room = rooms.get(code);
      if (!room) {
        sendJson(client, { type: 'error_msg', message: `Room "${code}" not found!` });
        return;
      }
      if (room.started) {
        sendJson(client, { type: 'error_msg', message: 'Match already in progress!' });
        return;
      }
      const maxPlayers = 10;
      if (room.players.length >= maxPlayers) {
        sendJson(client, { type: 'error_msg', message: `Room is full (max ${maxPlayers} players)!` });
        return;
      }
      removeClientFromRoom(client, true);
      const name = String(msg.name || 'Player').slice(0, 12);
      const token = msg.token ? String(msg.token).slice(0, 128) : null;
      room.players.push({ id: client.id, token, name, score: 0, disconnected: false, disconnectTimer: null, client });
      client.roomCode = code;

      sendJson(client, {
        type: 'room_joined',
        code,
        hostId: room.hostId,
        config: room.config,
        players: roomPlayerList(room)
      });
      room.players.forEach(p => {
        if (p.id !== client.id) {
          sendJson(p.client, {
            type: 'room_update',
            code,
            hostId: room.hostId,
            config: room.config,
            players: roomPlayerList(room)
          });
        }
      });
      break;
    }

    case 'rejoin_room': {
      const code = String(msg.code || '').toUpperCase().trim();
      const token = msg.token ? String(msg.token).slice(0, 128) : null;
      const room = rooms.get(code);
      const player = room && token ? room.players.find(p => p.token && p.token === token) : null;
      if (!room || !player) {
        sendJson(client, { type: 'rejoin_failed', code });
        return;
      }

      if (client.roomCode && client.roomCode !== room.code) {
        removeClientFromRoom(client, true);
      }

      const prevClient = player.client;
      if (prevClient && prevClient !== client) {
        prevClient.roomCode = null;
        prevClient.closed = true;
        clients.delete(prevClient);
        try { prevClient.socket.destroy(); } catch (_) {}
      }

      clearPlayerDisconnectTimer(player);
      player.disconnected = false;
      player.client = client;
      client.id = player.id;
      client.roomCode = room.code;

      sendJson(client, {
        type: 'room_rejoined',
        playerId: player.id,
        code: room.code,
        hostId: room.hostId,
        config: room.config,
        players: roomPlayerList(room),
        started: room.started,
        gameState: buildRoomGameSnapshot(room)
      });

      room.players.forEach(p => {
        if (p.id !== player.id) {
          sendJson(p.client, {
            type: 'room_update',
            code: room.code,
            hostId: room.hostId,
            config: room.config,
            players: roomPlayerList(room)
          });
        }
      });
      break;
    }

    case 'leave_room': {
      removeClientFromRoom(client, true);
      break;
    }

    case 'start_game':
    case 'rematch': {
      const room = rooms.get(client.roomCode);
      if (!room) return;
      if (msg.type === 'start_game' && room.hostId !== client.id) return;
      if (room.players.length < 2) {
        sendJson(client, { type: 'error_msg', message: 'Need at least 2 players to start!' });
        return;
      }
      room.started = true;
      room.currentTurnIdx = 0;
      clearRoomTimers(room);
      room.players.forEach(p => { p.score = 0; });

      if (room.config.gameRule === 'mixit') {
        const emptyGrid = Array(25).fill(null);
        initRoomGameState(room, emptyGrid);
        broadcastRoom(room, {
          type: 'game_started',
          code: room.code,
          config: room.config,
          players: roomPlayerList(room),
          grid: emptyGrid
        });
        startMixRoundServer(room, 1);
        break;
      }

      const grid = createStarterGrid(Boolean(room.config.starterLetters), room.config.language || 'en');
      initRoomGameState(room, grid);
      broadcastRoom(room, {
        type: 'game_started',
        code: room.code,
        config: room.config,
        players: roomPlayerList(room),
        grid
      });
      break;
    }

    case 'mix_submit': {
      const room = rooms.get(client.roomCode);
      if (!room || !room.started || room.config.gameRule !== 'mixit') return;
      if (room.mixPhase !== 'pick') return;
      const setter = room.players[room.mixSetterIdx];
      if (!setter || setter.id !== client.id) return;

      const lang = room.config.language || 'en';
      const secretWord = lang === 'ta' ? String(msg.word || '').trim() : String(msg.word || '').toUpperCase().trim();
      const grid = Array.isArray(msg.grid) && msg.grid.length === 25 ? msg.grid : null;
      const wordLen = Number(msg.wordLen) || secretWord.length;
      if (!secretWord || !grid) return;

      room.mixSecretWord = secretWord;
      room.mixFirstTile = msg.firstTile || secretWord[0];
      room.mixGrid = grid;
      room.mixPhase = 'guess';
      room.mixHintRevealed = false;
      room.mixRoundEndsAt = Date.now() + 60000;
      if (room.gameState) {
        room.gameState.mixPhase = 'guess';
        room.gameState.mixWordLen = wordLen;
        room.gameState.mixHintChar = null;
        room.gameState.grid = [...grid];
      }

      // Broadcast mixed grid to all WITHOUT exposing the secret word!
      broadcastRoom(room, {
        type: 'mix_round_start',
        round: room.mixRound,
        totalRounds: Number(room.config.mixitRounds || 10),
        setterId: setter.id,
        setterName: setter.name,
        grid,
        wordLen,
        duration: 60
      });

      clearRoomTimers(room);
      room.mixTimer = setTimeout(() => {
        finishMixRoundServer(room, { reason: 'timeout' });
      }, 60500);
      break;
    }

    case 'mix_guess': {
      const room = rooms.get(client.roomCode);
      if (!room || !room.started || room.config.gameRule !== 'mixit') return;
      if (room.mixPhase !== 'guess') return;
      const setter = room.players[room.mixSetterIdx];
      if (setter && setter.id === client.id) return; // Setter cannot guess own word!
      const guesser = room.players.find(p => p.id === client.id);
      if (!guesser) return;

      const lang = room.config.language || 'en';
      const guess = lang === 'ta' ? String(msg.word || '').trim() : String(msg.word || '').toUpperCase().trim();
      if (guess && guess === room.mixSecretWord) {
        guesser.score = (guesser.score || 0) + 1;
        finishMixRoundServer(room, {
          winnerId: guesser.id,
          winnerName: guesser.name,
          indices: Array.isArray(msg.indices) ? msg.indices : [],
          reason: 'found'
        });
      } else {
        sendJson(client, { type: 'mix_wrong', word: guess });
      }
      break;
    }

    case 'mix_hint': {
      const room = rooms.get(client.roomCode);
      if (!room || !room.started || room.config.gameRule !== 'mixit') return;
      if (room.mixPhase !== 'guess' || room.mixHintRevealed) return;
      const setter = room.players[room.mixSetterIdx];
      if (!setter || setter.id !== client.id) return;
      room.mixHintRevealed = true;
      if (room.gameState) room.gameState.mixHintChar = room.mixFirstTile;
      broadcastRoom(room, { type: 'mix_hint', firstTile: room.mixFirstTile });
      break;
    }

    case 'game_action': {
      const room = rooms.get(client.roomCode);
      if (!room || !room.started || !msg.action) return;
      const actorIdx = room.players.findIndex(p => p.id === client.id);
      if (actorIdx === -1) return;

      // Guard turn-based actions so players cannot accidentally desync turn order
      const actionType = msg.action.type;
      if (actorIdx !== room.currentTurnIdx) {
        sendJson(client, { type: 'error_msg', message: 'Not your turn!' });
        return;
      }

      applyGameActionToRoomState(room, actorIdx, msg.action);

      // Hint is private/local UI highlight; update server count only, don't broadcast or advance turn
      if (actionType === 'hint') {
        break;
      }

      // Drop with holdTurn=true keeps the turn on the same player so they can Strike After Drop!
      if (
        (actionType === 'drop' && !msg.action.holdTurn) ||
        actionType === 'strike' ||
        actionType === 'pass' ||
        actionType === 'end_turn'
      ) {
        room.currentTurnIdx = (room.currentTurnIdx + 1) % room.players.length;
        if (room.gameState) room.gameState.currentIdx = room.currentTurnIdx;
      }

      broadcastRoom(room, {
        type: 'game_action',
        playerId: client.id,
        action: msg.action
      });
      break;
    }
  }
}

/* ---------------- HTTP Server (Static Files + Health Check) ---------------- */
const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      status: 'ok',
      rooms: rooms.size,
      players: clients.size,
      uptime: Math.floor(process.uptime())
    }));
    return;
  }

  let filePath = path.join(ROOT, urlPath === '/' ? 'index.html' : urlPath);
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(resolved, (err, content) => {
    if (err) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  });
});

/* ---------------- WebSocket Upgrade Handler ---------------- */
server.on('upgrade', (req, socket) => {
  const urlPath = (req.url || '').split('?')[0];
  if (urlPath !== '/ws') {
    socket.destroy();
    return;
  }
  const key = req.headers['sec-websocket-key'];
  if (!key) {
    socket.destroy();
    return;
  }
  const accept = crypto
    .createHash('sha1')
    .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
    .digest('base64');

  socket.write([
    'HTTP/1.1 101 Switching Protocols',
    'Upgrade: websocket',
    'Connection: Upgrade',
    `Sec-WebSocket-Accept: ${accept}`,
    '', ''
  ].join('\r\n'));

  const client = {
    id: `u${nextClientId++}`,
    socket,
    roomCode: null,
    closed: false,
    alive: true
  };
  clients.add(client);

  sendJson(client, { type: 'welcome', playerId: client.id });

  let buf = Buffer.alloc(0);
  socket.on('data', (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      const b0 = buf[0];
      const b1 = buf[1];
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (buf.length < 4) return;
        payloadLen = buf.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (buf.length < 10) return;
        payloadLen = Number(buf.readBigUInt64BE(2));
        offset = 10;
      }

      const maskLen = masked ? 4 : 0;
      if (buf.length < offset + maskLen + payloadLen) return;

      const mask = masked ? buf.subarray(offset, offset + 4) : null;
      offset += maskLen;
      const payload = Buffer.from(buf.subarray(offset, offset + payloadLen));
      buf = buf.subarray(offset + payloadLen);

      if (masked && mask) {
        for (let i = 0; i < payload.length; i++) {
          payload[i] ^= mask[i % 4];
        }
      }

      if (opcode === 0x08) {
        // Close frame (use grace period so a browser refresh can seamlessly rejoin)
        client.closed = true;
        clients.delete(client);
        removeClientFromRoom(client, false);
        socket.end();
        return;
      } else if (opcode === 0x09) {
        // Ping -> Pong
        client.alive = true;
        const pong = Buffer.concat([Buffer.from([0x8a, payload.length]), payload]);
        if (socket.writable) socket.write(pong);
      } else if (opcode === 0x0a) {
        // Pong response
        client.alive = true;
      } else if (opcode === 0x01) {
        client.alive = true;
        handleMessage(client, payload.toString('utf8'));
      }
    }
  });

  const onClose = () => {
    if (client.closed) return;
    client.closed = true;
    clients.delete(client);
    removeClientFromRoom(client, false);
  };
  socket.on('close', onClose);
  socket.on('error', onClose);
});

// Keep WebSocket connections alive across cloud proxies (Render, Railway, Fly, Nginx)
const heartbeat = setInterval(() => {
  for (const client of clients) {
    if (!client.alive) {
      client.closed = true;
      clients.delete(client);
      removeClientFromRoom(client, false);
      try { client.socket.destroy(); } catch (_) {}
      continue;
    }
    client.alive = false;
    try {
      if (client.socket.writable) {
        client.socket.write(Buffer.from([0x89, 0x00])); // Ping frame
      }
    } catch (_) {}
  }
}, 25000);
heartbeat.unref();

server.listen(PORT, HOST, () => {
  console.log(`\n⚡ Word Strike server running at http://${HOST}:${PORT}`);
  console.log(`   Health check: /health | WebSocket: /ws\n`);
});
