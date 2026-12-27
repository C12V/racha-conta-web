(function (root) {
  "use strict";

  function buildWhatsAppSummary(eventData, balances, transfers, formatCents) {
    var byId = {};
    eventData.participants.forEach(function (p) {
      byId[p.id] = p;
    });

    var totalCents = eventData.expenses.reduce(function (sum, exp) {
      return sum + Math.trunc(exp.totalCents);
    }, 0);

    var lines = [
      "*" + eventData.name + "*",
      "Total gasto: " + formatCents(totalCents),
      "Participantes: " + eventData.participants.length,
      ""
    ];

    lines.push("*Saldos:*");
    eventData.participants.forEach(function (p) {
      var bal = balances[p.id] || 0;
      var status = bal > 0 ? "recebe " + formatCents(bal) : (bal < 0 ? "deve " + formatCents(-bal) : "quitado");
      lines.push("- " + p.name + ": " + status);
    });

    lines.push("");
    lines.push("*Acerto mínimo (PIX):*");
    if (!transfers.length) {
      lines.push("- Tudo quitado, ninguém deve nada.");
    } else {
      transfers.forEach(function (t) {
        var from = byId[t.from];
        var to = byId[t.to];
        var fromName = from ? from.name : t.from;
        var toName = to ? to.name : t.to;
        var pixNote = to && to.pixKey ? " (PIX: " + to.pixKey + ")" : "";
        lines.push("- " + fromName + " -> " + toName + ": " + formatCents(t.amountCents) + pixNote);
      });
    }

    return lines.join("\n");
  }

  root.RachaConta = root.RachaConta || {};
  root.RachaConta.buildWhatsAppSummary = buildWhatsAppSummary;
})(typeof window !== "undefined" ? window : globalThis);
