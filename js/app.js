(function () {
  "use strict";

  var rc = window.RachaConta;
  var eventSelect = document.getElementById("event-select");
  var newEventBtn = document.getElementById("new-event-btn");
  var deleteEventBtn = document.getElementById("delete-event-btn");
  var statusBanner = document.getElementById("status-banner");
  var kpiTotal = document.getElementById("kpi-total");
  var kpiPeople = document.getElementById("kpi-people");
  var kpiExpenses = document.getElementById("kpi-expenses");
  var kpiTransfers = document.getElementById("kpi-transfers");
  var personForm = document.getElementById("person-form");
  var personNameInput = document.getElementById("person-name");
  var personPixInput = document.getElementById("person-pix");
  var peopleList = document.getElementById("people-list");
  var expenseForm = document.getElementById("expense-form");
  var expDescInput = document.getElementById("exp-desc");
  var expAmountInput = document.getElementById("exp-amount");
  var payerModeSelect = document.getElementById("payer-mode");
  var splitModeSelect = document.getElementById("split-mode");
  var payerContainer = document.getElementById("payer-container");
  var splitContainer = document.getElementById("split-container");
  var expenseList = document.getElementById("expense-list");
  var balanceList = document.getElementById("balance-list");
  var transferList = document.getElementById("transfer-list");
  var whatsappPreview = document.getElementById("whatsapp-preview");
  var copyWhatsappBtn = document.getElementById("copy-whatsapp-btn");
  var exportJsonBtn = document.getElementById("export-json-btn");
  var importJsonInput = document.getElementById("import-json-input");

  var state = rc.loadState();

  function makeId(prefix) {
    return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
  }

  function showStatus(msg, isError) {
    statusBanner.hidden = false;
    statusBanner.className = "banner " + (isError ? "banner-error" : "banner-ok");
    statusBanner.textContent = msg;
  }

  function getActiveEvent() {
    var found = state.events.find(function (ev) { return ev.id === state.activeEventId; });
    if (!found) {
      found = state.events[0];
      state.activeEventId = found.id;
    }
    return found;
  }

  function persist() {
    rc.saveState(state);
  }

  function renderEventSelect() {
    eventSelect.replaceChildren();
    state.events.forEach(function (ev) {
      var opt = document.createElement("option");
      opt.value = ev.id;
      opt.textContent = ev.name;
      if (ev.id === state.activeEventId) {
        opt.selected = true;
      }
      eventSelect.appendChild(opt);
    });
  }

  function renderPayerAndSplitInputs(ev) {
    payerContainer.replaceChildren();
    splitContainer.replaceChildren();

    if (!ev.participants.length) {
      var hint = document.createElement("p");
      hint.className = "muted";
      hint.textContent = "Adicione pelo menos uma pessoa para lançar gastos.";
      payerContainer.appendChild(hint);
      return;
    }

    if (payerModeSelect.value === "single") {
      var lbl = document.createElement("label");
      lbl.textContent = "Pagador";
      var sel = document.createElement("select");
      sel.id = "single-payer-select";
      ev.participants.forEach(function (p) {
        var opt = document.createElement("option");
        opt.value = p.id;
        opt.textContent = p.name;
        sel.appendChild(opt);
      });
      lbl.appendChild(sel);
      payerContainer.appendChild(lbl);
    } else {
      ev.participants.forEach(function (p) {
        var row = document.createElement("div");
        row.className = "subpanel-row";
        var nameSpan = document.createElement("span");
        nameSpan.textContent = p.name + " pagou (R$)";
        var inp = document.createElement("input");
        inp.type = "text";
        inp.inputMode = "decimal";
        inp.placeholder = "0,00";
        inp.dataset.payerId = p.id;
        row.appendChild(nameSpan);
        row.appendChild(inp);
        payerContainer.appendChild(row);
      });
    }

    var splitMode = splitModeSelect.value;
    ev.participants.forEach(function (p) {
      var row = document.createElement("div");
      row.className = "subpanel-row";

      if (splitMode === "equal") {
        var checkLabel = document.createElement("label");
        var cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = true;
        cb.dataset.splitId = p.id;
        checkLabel.appendChild(cb);
        checkLabel.appendChild(document.createTextNode(p.name));
        row.appendChild(checkLabel);
      } else if (splitMode === "weights") {
        var wLabel = document.createElement("span");
        wLabel.textContent = p.name + " (cotas)";
        var wInput = document.createElement("input");
        wInput.type = "number";
        wInput.min = "0";
        wInput.step = "1";
        wInput.value = "1";
        wInput.dataset.weightId = p.id;
        row.appendChild(wLabel);
        row.appendChild(wInput);
      } else {
        var eLabel = document.createElement("span");
        eLabel.textContent = p.name + " (R$)";
        var eInput = document.createElement("input");
        eInput.type = "text";
        eInput.inputMode = "decimal";
        eInput.placeholder = "0,00";
        eInput.dataset.exactId = p.id;
        row.appendChild(eLabel);
        row.appendChild(eInput);
      }

      splitContainer.appendChild(row);
    });
  }

  function render() {
    var ev = getActiveEvent();
    renderEventSelect();
    renderPayerAndSplitInputs(ev);

    var byId = {};
    ev.participants.forEach(function (p) { byId[p.id] = p; });

    peopleList.replaceChildren();
    if (!ev.participants.length) {
      var emptyP = document.createElement("li");
      emptyP.className = "muted";
      emptyP.textContent = "Nenhuma pessoa cadastrada ainda.";
      peopleList.appendChild(emptyP);
    } else {
      ev.participants.forEach(function (p) {
        var li = document.createElement("li");
        li.className = "list-item";
        var main = document.createElement("div");
        main.className = "item-main";
        var title = document.createElement("strong");
        title.textContent = p.name;
        var sub = document.createElement("span");
        sub.className = "item-sub";
        sub.textContent = p.pixKey ? "PIX: " + p.pixKey : "Sem chave PIX";
        main.appendChild(title);
        main.appendChild(sub);

        var rm = document.createElement("button");
        rm.type = "button";
        rm.className = "btn btn-sm";
        rm.textContent = "Remover";
        rm.addEventListener("click", function () {
          ev.participants = ev.participants.filter(function (x) { return x.id !== p.id; });
          persist();
          render();
        });

        li.appendChild(main);
        li.appendChild(rm);
        peopleList.appendChild(li);
      });
    }

    expenseList.replaceChildren();
    var totalCents = 0;
    if (!ev.expenses.length) {
      var emptyE = document.createElement("li");
      emptyE.className = "muted";
      emptyE.textContent = "Nenhum gasto lançado neste evento.";
      expenseList.appendChild(emptyE);
    } else {
      ev.expenses.forEach(function (exp) {
        totalCents += exp.totalCents;
        var li = document.createElement("li");
        li.className = "list-item";
        var main = document.createElement("div");
        main.className = "item-main";
        var title = document.createElement("strong");
        title.textContent = exp.description + " — " + rc.formatCents(exp.totalCents);

        var payerNames = Object.keys(exp.payers)
          .filter(function (id) { return exp.payers[id] > 0; })
          .map(function (id) {
            var name = byId[id] ? byId[id].name : id;
            return name + " (" + rc.formatCents(exp.payers[id]) + ")";
          })
          .join(", ");

        var shareNames = Object.keys(exp.shares)
          .filter(function (id) { return exp.shares[id] > 0; })
          .map(function (id) {
            var name = byId[id] ? byId[id].name : id;
            return name + ": " + rc.formatCents(exp.shares[id]);
          })
          .join(" | ");

        var sub = document.createElement("span");
        sub.className = "item-sub";
        sub.textContent = "Pago por: " + payerNames + " — Rateio: " + shareNames;

        main.appendChild(title);
        main.appendChild(sub);

        var rm = document.createElement("button");
        rm.type = "button";
        rm.className = "btn btn-sm";
        rm.textContent = "Excluir";
        rm.addEventListener("click", function () {
          ev.expenses = ev.expenses.filter(function (x) { return x.id !== exp.id; });
          persist();
          render();
        });

        li.appendChild(main);
        li.appendChild(rm);
        expenseList.appendChild(li);
      });
    }

    var balances = rc.computeBalances(ev.participants, ev.expenses);
    var transfers = rc.computeMinimumTransfers(balances);

    kpiTotal.textContent = rc.formatCents(totalCents);
    kpiPeople.textContent = String(ev.participants.length);
    kpiExpenses.textContent = String(ev.expenses.length);
    kpiTransfers.textContent = String(transfers.length);

    balanceList.replaceChildren();
    ev.participants.forEach(function (p) {
      var bal = balances[p.id] || 0;
      var li = document.createElement("li");
      li.className = "list-item";
      var name = document.createElement("strong");
      name.textContent = p.name;
      var val = document.createElement("span");
      if (bal > 0) {
        val.className = "pos";
        val.textContent = "Recebe " + rc.formatCents(bal);
      } else if (bal < 0) {
        val.className = "neg";
        val.textContent = "Deve " + rc.formatCents(-bal);
      } else {
        val.className = "muted";
        val.textContent = "Quitado";
      }
      li.appendChild(name);
      li.appendChild(val);
      balanceList.appendChild(li);
    });

    transferList.replaceChildren();
    if (!transfers.length) {
      var okItem = document.createElement("li");
      okItem.className = "muted";
      okItem.textContent = "Nenhuma transferência pendente.";
      transferList.appendChild(okItem);
    } else {
      transfers.forEach(function (t) {
        var from = byId[t.from];
        var to = byId[t.to];
        var li = document.createElement("li");
        li.className = "list-item";
        var main = document.createElement("div");
        main.className = "item-main";
        var line = document.createElement("strong");
        line.textContent = (from ? from.name : t.from) + " paga " + (to ? to.name : t.to);
        var sub = document.createElement("span");
        sub.className = "item-sub";
        sub.textContent = to && to.pixKey ? "PIX: " + to.pixKey : "Combine a chave PIX";
        main.appendChild(line);
        main.appendChild(sub);

        var amt = document.createElement("strong");
        amt.className = "pos";
        amt.textContent = rc.formatCents(t.amountCents);
        li.appendChild(main);
        li.appendChild(amt);
        transferList.appendChild(li);
      });
    }

    whatsappPreview.value = rc.buildWhatsAppSummary(ev, balances, transfers, rc.formatCents);
  }

  eventSelect.addEventListener("change", function () {
    state.activeEventId = eventSelect.value;
    persist();
    render();
  });

  newEventBtn.addEventListener("click", function () {
    var name = window.prompt("Nome do novo evento (ex.: Viagem à praia):");
    if (!name || !name.trim()) {
      return;
    }
    var ev = {
      id: makeId("evt"),
      name: name.trim().slice(0, 100),
      participants: [],
      expenses: []
    };
    state.events.push(ev);
    state.activeEventId = ev.id;
    persist();
    render();
    showStatus("Evento criado: " + ev.name, false);
  });

  deleteEventBtn.addEventListener("click", function () {
    if (state.events.length <= 1) {
      showStatus("Mantenha pelo menos um evento ativo.", true);
      return;
    }
    var ev = getActiveEvent();
    state.events = state.events.filter(function (x) { return x.id !== ev.id; });
    state.activeEventId = state.events[0].id;
    persist();
    render();
    showStatus("Evento removido.", false);
  });

  personForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var ev = getActiveEvent();
    var name = personNameInput.value.trim();
    if (!name) {
      return;
    }
    ev.participants.push({
      id: makeId("p"),
      name: name.slice(0, 60),
      pixKey: personPixInput.value.trim().slice(0, 120)
    });
    personNameInput.value = "";
    personPixInput.value = "";
    persist();
    render();
    showStatus(name + " adicionado ao grupo.", false);
  });

  payerModeSelect.addEventListener("change", function () {
    renderPayerAndSplitInputs(getActiveEvent());
  });

  splitModeSelect.addEventListener("change", function () {
    renderPayerAndSplitInputs(getActiveEvent());
  });

  expenseForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var ev = getActiveEvent();
    if (!ev.participants.length) {
      showStatus("Adicione pessoas antes de lançar gastos.", true);
      return;
    }

    var desc = expDescInput.value.trim();
    var totalCents = rc.parseCurrencyToCents(expAmountInput.value);
    if (!desc || totalCents === null || totalCents <= 0) {
      showStatus("Informe descrição e valor válido (ex.: 45,90).", true);
      return;
    }

    var payers = {};
    if (payerModeSelect.value === "single") {
      var sel = document.getElementById("single-payer-select");
      payers[sel.value] = totalCents;
    } else {
      var payerSum = 0;
      var payerInputs = payerContainer.querySelectorAll("input[data-payer-id]");
      for (var i = 0; i < payerInputs.length; i += 1) {
        var rawP = payerInputs[i].value.trim();
        var centsP = rawP ? rc.parseCurrencyToCents(rawP) : 0;
        if (centsP === null) {
          showStatus("Valor de pagador inválido.", true);
          return;
        }
        if (centsP > 0) {
          payers[payerInputs[i].dataset.payerId] = centsP;
          payerSum += centsP;
        }
      }
      if (payerSum !== totalCents) {
        showStatus("A soma dos pagadores (" + rc.formatCents(payerSum) + ") precisa bater com o total (" + rc.formatCents(totalCents) + ").", true);
        return;
      }
    }

    var shares = {};
    var splitMode = splitModeSelect.value;
    if (splitMode === "equal") {
      var checked = Array.prototype.slice.call(splitContainer.querySelectorAll("input[data-split-id]:checked"))
        .map(function (el) { return el.dataset.splitId; });
      if (!checked.length) {
        showStatus("Selecione pelo menos uma pessoa para o rateio.", true);
        return;
      }
      shares = rc.distributeEqualCents(totalCents, checked);
    } else if (splitMode === "weights") {
      var weightMap = {};
      var wInputs = splitContainer.querySelectorAll("input[data-weight-id]");
      wInputs.forEach(function (inp) {
        weightMap[inp.dataset.weightId] = Number(inp.value) || 0;
      });
      shares = rc.distributeWeightedCents(totalCents, weightMap);
      if (!Object.keys(shares).length) {
        showStatus("Informe pelo menos uma cota maior que zero.", true);
        return;
      }
    } else {
      var shareSum = 0;
      var eInputs = splitContainer.querySelectorAll("input[data-exact-id]");
      for (var j = 0; j < eInputs.length; j += 1) {
        var rawS = eInputs[j].value.trim();
        var centsS = rawS ? rc.parseCurrencyToCents(rawS) : 0;
        if (centsS === null) {
          showStatus("Valor de rateio exato inválido.", true);
          return;
        }
        if (centsS > 0) {
          shares[eInputs[j].dataset.exactId] = centsS;
          shareSum += centsS;
        }
      }
      if (shareSum !== totalCents) {
        showStatus("A soma do rateio (" + rc.formatCents(shareSum) + ") precisa bater com o total (" + rc.formatCents(totalCents) + ").", true);
        return;
      }
    }

    ev.expenses.push({
      id: makeId("exp"),
      description: desc.slice(0, 80),
      totalCents: totalCents,
      splitMode: splitMode,
      payers: payers,
      shares: shares
    });

    expDescInput.value = "";
    expAmountInput.value = "";
    persist();
    render();
    showStatus("Gasto adicionado: " + desc, false);
  });

  copyWhatsappBtn.addEventListener("click", function () {
    var text = whatsappPreview.value;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showStatus("Resumo copiado para a área de transferência.", false);
      }).catch(function () {
        whatsappPreview.select();
        showStatus("Selecione e copie o texto manualmente.", true);
      });
    } else {
      whatsappPreview.select();
      showStatus("Selecione e copie o texto manualmente.", true);
    }
  });

  exportJsonBtn.addEventListener("click", function () {
    var blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "racha-conta-backup.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showStatus("Backup JSON exportado.", false);
  });

  importJsonInput.addEventListener("change", function () {
    var file = importJsonInput.files && importJsonInput.files[0];
    if (!file) {
      return;
    }
    if (file.size > rc.MAX_IMPORT_BYTES) {
      showStatus("Arquivo maior que 512 KB.", true);
      importJsonInput.value = "";
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      var res = rc.parseImportJson(String(reader.result || ""));
      if (!res.ok) {
        showStatus(res.error, true);
      } else {
        state = res.state;
        persist();
        render();
        showStatus("Backup importado com sucesso.", false);
      }
      importJsonInput.value = "";
    };
    reader.onerror = function () {
      showStatus("Não foi possível ler o arquivo.", true);
      importJsonInput.value = "";
    };
    reader.readAsText(file, "utf-8");
  });

  render();
})();
