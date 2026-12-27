(function (root) {
  "use strict";

  var STORAGE_KEY = "racha_conta_state_v1";
  var MAX_IMPORT_BYTES = 512 * 1024;
  var SCHEMA_VERSION = 1;

  function createSeedState() {
    var eventId = "evt-churrasco";
    return {
      version: SCHEMA_VERSION,
      activeEventId: eventId,
      events: [
        {
          id: eventId,
          name: "Churrasco de sábado",
          participants: [
            { id: "p-ana", name: "Ana", pixKey: "ana@exemplo.com" },
            { id: "p-bruno", name: "Bruno", pixKey: "11999990001" },
            { id: "p-clara", name: "Clara", pixKey: "" }
          ],
          expenses: [
            {
              id: "exp-1",
              description: "Carne e carvão",
              totalCents: 18000,
              splitMode: "equal",
              payers: { "p-ana": 18000 },
              shares: { "p-ana": 6000, "p-bruno": 6000, "p-clara": 6000 }
            },
            {
              id: "exp-2",
              description: "Cerveja e gelo",
              totalCents: 9000,
              splitMode: "weights",
              payers: { "p-bruno": 9000 },
              shares: { "p-ana": 4500, "p-bruno": 4500 }
            }
          ]
        }
      ]
    };
  }

  function isSafeString(val, maxLen) {
    return typeof val === "string" && val.length <= maxLen;
  }

  function isCentMap(obj) {
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
      return false;
    }
    return Object.keys(obj).every(function (key) {
      var val = obj[key];
      return isSafeString(key, 80) && Number.isInteger(val) && val >= 0 && Number.isSafeInteger(val);
    });
  }

  function validateState(data) {
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return { ok: false, error: "Formato inválido: esperado objeto JSON." };
    }
    if (data.version !== SCHEMA_VERSION) {
      return { ok: false, error: "Versão de backup não suportada." };
    }
    if (!Array.isArray(data.events) || data.events.length === 0 || data.events.length > 50) {
      return { ok: false, error: "Lista de eventos inválida." };
    }

    for (var i = 0; i < data.events.length; i += 1) {
      var ev = data.events[i];
      if (!ev || !isSafeString(ev.id, 80) || !isSafeString(ev.name, 100) || !ev.name.trim()) {
        return { ok: false, error: "Evento com nome ou identificador inválido." };
      }
      if (!Array.isArray(ev.participants) || ev.participants.length > 100) {
        return { ok: false, error: "Lista de participantes inválida." };
      }
      for (var p = 0; p < ev.participants.length; p += 1) {
        var person = ev.participants[p];
        if (!person || !isSafeString(person.id, 80) || !isSafeString(person.name, 60) || !person.name.trim()) {
          return { ok: false, error: "Participante inválido no backup." };
        }
        if (person.pixKey !== undefined && !isSafeString(person.pixKey, 120)) {
          return { ok: false, error: "Chave PIX excede o tamanho permitido." };
        }
      }
      if (!Array.isArray(ev.expenses) || ev.expenses.length > 500) {
        return { ok: false, error: "Lista de gastos inválida." };
      }
      for (var e = 0; e < ev.expenses.length; e += 1) {
        var exp = ev.expenses[e];
        if (!exp || !isSafeString(exp.id, 80) || !isSafeString(exp.description, 80)) {
          return { ok: false, error: "Gasto inválido no backup." };
        }
        if (!Number.isInteger(exp.totalCents) || exp.totalCents <= 0 || !Number.isSafeInteger(exp.totalCents)) {
          return { ok: false, error: "Valor de gasto inválido no backup." };
        }
        if (!isCentMap(exp.payers) || !isCentMap(exp.shares)) {
          return { ok: false, error: "Mapa de pagamentos ou rateio inválido." };
        }
      }
    }

    var activeId = isSafeString(data.activeEventId, 80) ? data.activeEventId : data.events[0].id;
    var hasActive = data.events.some(function (ev) { return ev.id === activeId; });
    if (!hasActive) {
      activeId = data.events[0].id;
    }

    return {
      ok: true,
      state: {
        version: SCHEMA_VERSION,
        activeEventId: activeId,
        events: data.events
      }
    };
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return createSeedState();
      }
      var parsed = JSON.parse(raw);
      var checked = validateState(parsed);
      return checked.ok ? checked.state : createSeedState();
    } catch (_err) {
      return createSeedState();
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (_err) {
      return false;
    }
  }

  function parseImportJson(rawText) {
    if (typeof rawText !== "string") {
      return { ok: false, error: "Arquivo inválido." };
    }
    if (new Blob([rawText]).size > MAX_IMPORT_BYTES) {
      return { ok: false, error: "Backup excede o limite de 512 KB." };
    }
    try {
      var parsed = JSON.parse(rawText);
      return validateState(parsed);
    } catch (_err) {
      return { ok: false, error: "Arquivo JSON malformado." };
    }
  }

  root.RachaConta = root.RachaConta || {};
  root.RachaConta.MAX_IMPORT_BYTES = MAX_IMPORT_BYTES;
  root.RachaConta.createSeedState = createSeedState;
  root.RachaConta.validateState = validateState;
  root.RachaConta.loadState = loadState;
  root.RachaConta.saveState = saveState;
  root.RachaConta.parseImportJson = parseImportJson;
})(typeof window !== "undefined" ? window : globalThis);
