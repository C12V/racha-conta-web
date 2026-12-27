(function (root) {
  "use strict";

  function parseCurrencyToCents(raw) {
    var cleaned = String(raw || "").trim().replace(/\s+/g, "").replace(/^R\$\s*/i, "");
    if (!cleaned) {
      return null;
    }
    var normalized = cleaned;
    if (cleaned.indexOf(",") !== -1 && cleaned.indexOf(".") !== -1) {
      normalized = cleaned.replace(/\./g, "").replace(",", ".");
    } else if (cleaned.indexOf(",") !== -1) {
      normalized = cleaned.replace(",", ".");
    }
    if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) {
      return null;
    }
    var parts = normalized.split(".");
    var reais = parseInt(parts[0], 10);
    var frac = (parts[1] || "").padEnd(2, "0");
    var cents = reais * 100 + parseInt(frac, 10);
    return Number.isSafeInteger(cents) ? cents : null;
  }

  function formatCents(cents) {
    var value = Math.trunc(Number(cents) || 0);
    var sign = value < 0 ? "-" : "";
    var abs = Math.abs(value);
    var reais = Math.floor(abs / 100);
    var rem = abs % 100;
    var reaisStr = String(reais).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return sign + "R$ " + reaisStr + "," + String(rem).padStart(2, "0");
  }

  function distributeEqualCents(totalCents, participantIds) {
    var out = {};
    var count = participantIds.length;
    if (count === 0) {
      return out;
    }
    var base = Math.floor(totalCents / count);
    var remainder = totalCents - base * count;
    participantIds.forEach(function (id, idx) {
      out[id] = base + (idx < remainder ? 1 : 0);
    });
    return out;
  }

  function distributeWeightedCents(totalCents, weightMap) {
    var entries = Object.keys(weightMap)
      .map(function (id) {
        return { id: id, weight: Math.max(0, Math.round(Number(weightMap[id]) || 0)) };
      })
      .filter(function (e) { return e.weight > 0; });

    var out = {};
    var totalWeight = entries.reduce(function (sum, e) { return sum + e.weight; }, 0);
    if (totalWeight === 0) {
      return out;
    }

    var allocated = 0;
    var fractions = entries.map(function (e, idx) {
      var numerator = totalCents * e.weight;
      var floorShare = Math.floor(numerator / totalWeight);
      var rem = numerator - floorShare * totalWeight;
      out[e.id] = floorShare;
      allocated += floorShare;
      return { id: e.id, rem: rem, idx: idx };
    });

    // Largest-remainder method keeps integer cents summing exactly to totalCents.
    fractions.sort(function (a, b) {
      if (b.rem !== a.rem) {
        return b.rem - a.rem;
      }
      return a.idx - b.idx;
    });

    var left = totalCents - allocated;
    for (var i = 0; i < left; i += 1) {
      out[fractions[i % fractions.length].id] += 1;
    }
    return out;
  }

  function computeBalances(participants, expenses) {
    var balances = {};
    participants.forEach(function (p) {
      balances[p.id] = 0;
    });

    expenses.forEach(function (exp) {
      Object.keys(exp.payers || {}).forEach(function (id) {
        if (Object.prototype.hasOwnProperty.call(balances, id)) {
          balances[id] += Math.trunc(exp.payers[id]);
        }
      });
      Object.keys(exp.shares || {}).forEach(function (id) {
        if (Object.prototype.hasOwnProperty.call(balances, id)) {
          balances[id] -= Math.trunc(exp.shares[id]);
        }
      });
    });

    return balances;
  }

  function computeMinimumTransfers(balances) {
    var creditors = [];
    var debtors = [];

    Object.keys(balances).forEach(function (id) {
      var amt = Math.trunc(balances[id]);
      if (amt > 0) {
        creditors.push({ id: id, amount: amt });
      } else if (amt < 0) {
        debtors.push({ id: id, amount: -amt });
      }
    });

    creditors.sort(function (a, b) { return b.amount - a.amount; });
    debtors.sort(function (a, b) { return b.amount - a.amount; });

    var transfers = [];
    var ci = 0;
    var di = 0;

    while (ci < creditors.length && di < debtors.length) {
      var cred = creditors[ci];
      var debt = debtors[di];
      var settled = Math.min(cred.amount, debt.amount);

      if (settled > 0) {
        transfers.push({
          from: debt.id,
          to: cred.id,
          amountCents: settled
        });
      }

      cred.amount -= settled;
      debt.amount -= settled;

      if (cred.amount === 0) {
        ci += 1;
      }
      if (debt.amount === 0) {
        di += 1;
      }
    }

    return transfers;
  }

  root.RachaConta = root.RachaConta || {};
  root.RachaConta.parseCurrencyToCents = parseCurrencyToCents;
  root.RachaConta.formatCents = formatCents;
  root.RachaConta.distributeEqualCents = distributeEqualCents;
  root.RachaConta.distributeWeightedCents = distributeWeightedCents;
  root.RachaConta.computeBalances = computeBalances;
  root.RachaConta.computeMinimumTransfers = computeMinimumTransfers;
})(typeof window !== "undefined" ? window : globalThis);
