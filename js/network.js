/* =====================================================================
   WORD STRIKE — Lightweight WebSocket Client for Online Room Multiplayer
   Connects to server.js when hosted over http/https (or localhost:3000)
   ===================================================================== */

window.WordNet = (() => {
  const TOKEN_KEY = 'word_strike_reconnect_token';
  let ws = null;
  let handlers = {};
  let connected = false;
  let playerId = null;
  let roomCode = null;
  let isHost = false;

  function getReconnectToken() {
    try {
      let token = sessionStorage.getItem(TOKEN_KEY);
      if (!token) {
        if (window.crypto && typeof window.crypto.randomUUID === 'function') {
          token = window.crypto.randomUUID();
        } else {
          token = `t_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
        }
        sessionStorage.setItem(TOKEN_KEY, token);
      }
      return token;
    } catch (_) {
      return null;
    }
  }

  function getWsUrl() {
    if (window.location.protocol === 'file:') {
      return null;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }

  function emit(event, data) {
    if (handlers[event]) {
      handlers[event].forEach(fn => fn(data));
    }
  }

  function on(event, fn) {
    if (!handlers[event]) handlers[event] = [];
    handlers[event].push(fn);
  }

  function connect() {
    return new Promise((resolve, reject) => {
      const url = getWsUrl();
      if (!url) {
        reject(new Error('Open via http://localhost:3000 (run "node server.js") to play online rooms.'));
        return;
      }
      if (ws && connected) {
        resolve(true);
        return;
      }
      try {
        ws = new WebSocket(url);
      } catch (err) {
        reject(new Error('Unable to open WebSocket connection.'));
        return;
      }

      const timeout = setTimeout(() => {
        if (!connected) {
          try { ws.close(); } catch (_) {}
          reject(new Error('Server not responding. Is "node server.js" running?'));
        }
      }, 4500);

      ws.onopen = () => {
        clearTimeout(timeout);
        connected = true;
        emit('status', { connected: true, text: 'Connected to Word Strike Server!' });
        resolve(true);
      };

      ws.onmessage = (evt) => {
        let msg;
        try {
          msg = JSON.parse(evt.data);
        } catch (_) {
          return;
        }
        if (msg.type === 'welcome') {
          playerId = msg.playerId;
        }
        if (msg.type === 'room_joined') {
          roomCode = msg.code;
          isHost = msg.hostId === playerId;
        }
        if (msg.type === 'room_rejoined') {
          playerId = msg.playerId;
          roomCode = msg.code;
          isHost = msg.hostId === playerId;
        }
        if (msg.type === 'room_update') {
          isHost = msg.hostId === playerId;
        }
        emit(msg.type, msg);
      };

      ws.onclose = () => {
        connected = false;
        emit('status', { connected: false, text: 'Disconnected from server' });
      };

      ws.onerror = () => {
        clearTimeout(timeout);
        connected = false;
        emit('status', { connected: false, error: true, text: 'Server offline — run node server.js' });
        reject(new Error('Could not connect to server. Run "node server.js" first.'));
      };
    });
  }

  function send(payload) {
    if (ws && connected && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  function disconnect() {
    if (ws) {
      try { ws.close(); } catch (_) {}
    }
    ws = null;
    connected = false;
    roomCode = null;
    isHost = false;
  }

  return {
    on,
    connect,
    send,
    disconnect,
    isConnected: () => connected,
    getPlayerId: () => playerId,
    getRoomCode: () => roomCode,
    getIsHost: () => isHost,
    getReconnectToken,
    createRoom: (name, config) => send({ type: 'create_room', name, config, token: getReconnectToken() }),
    joinRoom: (code, name) => send({ type: 'join_room', code: code.toUpperCase(), name, token: getReconnectToken() }),
    rejoinRoom: (code) => send({ type: 'rejoin_room', code: String(code || '').toUpperCase(), token: getReconnectToken() }),
    leaveRoom: () => {
      send({ type: 'leave_room' });
      roomCode = null;
      isHost = false;
    },
    startGame: () => send({ type: 'start_game' }),
    sendAction: (action) => send({ type: 'game_action', action }),
    sendRematch: () => send({ type: 'rematch' })
  };
})();
