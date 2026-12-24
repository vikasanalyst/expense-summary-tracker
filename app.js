(() => {
  const STORAGE_KEY = "personal_expense_summary_v1";

  const CARDS = [
    "IDFC First",
    "HDFC",
    "ICICI",
    "PNB",
    "IndusInd",
    "Axis",
    "AU Small Finance",
    "UPI / Debit"
  ];

  const CATEGORIES = [
    "Groceries & Daily Essentials",
    "Dining & Delivery",
    "Travel & Fuel",
    "Shopping",
    "Bills & Utilities",
    "Subscriptions"
  ];

  const DEFAULT_DATA = {
    billStatus: {
      "2026-12": {
        "IDFC First": 4500,
        "HDFC": 12000,
        "ICICI": 0,
        "PNB": 0,
        "IndusInd": 0,
        "Axis": 3200,
        "AU Small Finance": 0,
        "UPI / Debit": 6850
      },
      "2026-11": {
        "IDFC First": 6200,
        "HDFC": 14800,
        "ICICI": 4100,
        "PNB": 1500,
        "IndusInd": 2900,
        "Axis": 3800,
        "AU Small Finance": 1200,
        "UPI / Debit": 5400
      }
    },
    transactions: [
      // December 2026
      { id: "t1", date: "2026-12-02", card: "HDFC", category: "Groceries & Daily Essentials", merchant: "BigBasket", amount: 3420, source: "Gmail Statement", isCharge: false, duplicateIgnored: false },
      { id: "t2", date: "2026-12-04", card: "IDFC First", category: "Dining & Delivery", merchant: "Swiggy", amount: 1180, source: "Gmail Statement", isCharge: false, duplicateIgnored: false },
      { id: "t3", date: "2026-12-05", card: "UPI / Debit", category: "Groceries & Daily Essentials", merchant: "Local Sabzi & Milk", amount: 1650, source: "UPI / Manual", isCharge: false, duplicateIgnored: false },
      { id: "t4", date: "2026-12-06", card: "ICICI", category: "Travel & Fuel", merchant: "IndianOil Fuel", amount: 3500, source: "Gmail Statement", isCharge: false, duplicateIgnored: false },
      { id: "t5", date: "2026-12-06", card: "ICICI", category: "Travel & Fuel", merchant: "Fuel Surcharge & GST", amount: 42, source: "Gmail Statement", isCharge: true, duplicateIgnored: false },
      { id: "t6", date: "2026-12-08", card: "HDFC", category: "Shopping", merchant: "Amazon India", amount: 8580, source: "Gmail Statement", isCharge: false, duplicateIgnored: false },
      { id: "t7", date: "2026-12-10", card: "Axis", category: "Bills & Utilities", merchant: "Electricity Bill", amount: 3200, source: "Gmail Statement", isCharge: false, duplicateIgnored: false },
      { id: "t8", date: "2026-12-12", card: "IndusInd", category: "Dining & Delivery", merchant: "Zomato Dinner", amount: 2450, source: "Gmail Statement", isCharge: false, duplicateIgnored: false },
      { id: "t9", date: "2026-12-12", card: "IndusInd", category: "Dining & Delivery", merchant: "Zomato Dinner", amount: 2450, source: "UPI / Manual", isCharge: false, duplicateIgnored: false },
      { id: "t10", date: "2026-12-14", card: "PNB", category: "Groceries & Daily Essentials", merchant: "DMart", amount: 2890, source: "Gmail Statement", isCharge: false, duplicateIgnored: false },
      { id: "t11", date: "2026-12-15", card: "AU Small Finance", category: "Subscriptions", merchant: "Netflix & Spotify", amount: 948, source: "Gmail Statement", isCharge: false, duplicateIgnored: false },
      { id: "t12", date: "2026-12-17", card: "UPI / Debit", category: "Dining & Delivery", merchant: "Cafe & Snacks", amount: 1200, source: "UPI / Manual", isCharge: false, duplicateIgnored: false },
      { id: "t13", date: "2026-12-18", card: "IDFC First", category: "Shopping", merchant: "Myntra", amount: 4500, source: "Gmail Statement", isCharge: false, duplicateIgnored: false },
      { id: "t14", date: "2026-12-20", card: "HDFC", category: "Bills & Utilities", merchant: "Forex Markup & GST", amount: 318, source: "Gmail Statement", isCharge: true, duplicateIgnored: false },
      { id: "t15", date: "2026-12-21", card: "UPI / Debit", category: "Bills & Utilities", merchant: "Broadband & Mobile", amount: 1999, source: "UPI / Manual", isCharge: false, duplicateIgnored: false },
      { id: "t16", date: "2026-12-22", card: "UPI / Debit", category: "Travel & Fuel", merchant: "Metro & Cab", amount: 2001, source: "UPI / Manual", isCharge: false, duplicateIgnored: false },

      // November 2026 (for spike comparison)
      { id: "n1", date: "2026-11-03", card: "HDFC", category: "Groceries & Daily Essentials", merchant: "BigBasket", amount: 3100, source: "Gmail Statement", isCharge: false, duplicateIgnored: false },
      { id: "n2", date: "2026-11-07", card: "IDFC First", category: "Dining & Delivery", merchant: "Swiggy", amount: 1900, source: "Gmail Statement", isCharge: false, duplicateIgnored: false },
      { id: "n3", date: "2026-11-10", card: "ICICI", category: "Travel & Fuel", merchant: "BPCL Fuel", amount: 4100, source: "Gmail Statement", isCharge: false, duplicateIgnored: false },
      { id: "n4", date: "2026-11-14", card: "HDFC", category: "Shopping", merchant: "Flipkart", amount: 3200, source: "Gmail Statement", isCharge: false, duplicateIgnored: false },
      { id: "n5", date: "2026-11-16", card: "Axis", category: "Bills & Utilities", merchant: "Electricity & Gas", amount: 3800, source: "Gmail Statement", isCharge: false, duplicateIgnored: false },
      { id: "n6", date: "2026-11-20", card: "AU Small Finance", category: "Subscriptions", merchant: "Streaming Bundle", amount: 1200, source: "Gmail Statement", isCharge: false, duplicateIgnored: false }
    ]
  };

  let state = loadState();
  let selectedMonth = "2026-12";
  let selectedCard = null;
  let openCategories = new Set();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.transactions)) {
          return parsed;
        }
      }
    } catch (_) {
      // ignore corrupted storage
    }
    return JSON.parse(JSON.stringify(DEFAULT_DATA));
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function formatINR(num) {
    const rounded = Math.round(num);
    return "₹" + rounded.toLocaleString("en-IN");
  }

  function monthLabel(ym) {
    const [y, m] = ym.split("-").map(Number);
    const d = new Date(y, m - 1, 1);
    return d.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
  }

  function shiftMonth(ym, delta) {
    const [y, m] = ym.split("-").map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    const ny = d.getFullYear();
    const nm = String(d.getMonth() + 1).padStart(2, "0");
    return `${ny}-${nm}`;
  }

  function normalizeMerchant(str) {
    return (str || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  }

  function getMonthTxns(ym) {
    return state.transactions.filter((t) => t.date && t.date.startsWith(ym));
  }

  function findDuplicatePairs(txns) {
    const seen = new Map();
    const pairs = [];
    txns.forEach((t) => {
      if (t.duplicateIgnored) return;
      const key = `${t.date}|${t.card}|${Number(t.amount).toFixed(2)}|${normalizeMerchant(t.merchant)}`;
      if (seen.has(key)) {
        pairs.push({ original: seen.get(key), duplicate: t });
      } else {
        seen.set(key, t);
      }
    });
    return pairs;
  }

  function render() {
    const allMonthTxns = getMonthTxns(selectedMonth);
    const activeTxns = allMonthTxns.filter((t) => !t.duplicateIgnored);
    const filteredTxns = selectedCard
      ? activeTxns.filter((t) => t.card === selectedCard)
      : activeTxns;

    // Header
    document.getElementById("currentMonthLabel").textContent = monthLabel(selectedMonth);
    document.getElementById("activeFilterLabel").textContent = selectedCard
      ? `Filtered to: ${selectedCard}`
      : "All cards & UPI combined";
    document.getElementById("clearCardFilterBtn").classList.toggle("hidden", !selectedCard);

    // Grand Total & Dues
    const grandTotal = filteredTxns.reduce((sum, t) => sum + Number(t.amount || 0), 0);
    document.getElementById("grandTotal").textContent = formatINR(grandTotal);
    document.getElementById("heroMeta").textContent = `${filteredTxns.length} ${filteredTxns.length === 1 ? "entry" : "entries"} counted in ${monthLabel(selectedMonth)}`;

    const paidMap = state.billStatus[selectedMonth] || {};
    const totalPaid = selectedCard
      ? Math.min(grandTotal, Number(paidMap[selectedCard] || 0))
      : CARDS.reduce((sum, c) => {
          const cardTotal = activeTxns
            .filter((t) => t.card === c)
            .reduce((s, t) => s + Number(t.amount || 0), 0);
          return sum + Math.min(cardTotal, Number(paidMap[c] || 0));
        }, 0);
    const totalLeft = Math.max(0, grandTotal - totalPaid);
    const pct = grandTotal > 0 ? Math.min(100, Math.round((totalPaid / grandTotal) * 100)) : 0;

    document.getElementById("totalDue").textContent = formatINR(grandTotal);
    document.getElementById("totalPaid").textContent = formatINR(totalPaid);
    document.getElementById("totalLeft").textContent = formatINR(totalLeft);
    document.getElementById("paidProgress").style.width = `${pct}%`;

    // Card Strip
    const cardStrip = document.getElementById("cardStrip");
    cardStrip.innerHTML = "";
    CARDS.forEach((cardName) => {
      const cardTxns = activeTxns.filter((t) => t.card === cardName);
      const spend = cardTxns.reduce((s, t) => s + Number(t.amount || 0), 0);
      const paid = Math.min(spend, Number(paidMap[cardName] || 0));
      const left = Math.max(0, spend - paid);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "bank-card" + (selectedCard === cardName ? " active" : "");
      btn.innerHTML = `
        <div class="bank-name">${cardName}</div>
        <div class="bank-spend">${formatINR(spend)}</div>
        <div class="bank-meta">${spend === 0 ? "No spend" : left === 0 ? "Paid" : `${formatINR(left)} left`}</div>
      `;
      btn.addEventListener("click", () => {
        selectedCard = selectedCard === cardName ? null : cardName;
        render();
      });
      cardStrip.appendChild(btn);
    });

    // Category-Wise View
    const catList = document.getElementById("categoryList");
    catList.innerHTML = "";
    const catMap = new Map();
    filteredTxns.forEach((t) => {
      const cat = t.category || "Untagged";
      if (!catMap.has(cat)) catMap.set(cat, []);
      catMap.get(cat).push(t);
    });

    const sortedCats = Array.from(catMap.entries()).sort((a, b) => {
      const sumA = a[1].reduce((s, t) => s + Number(t.amount || 0), 0);
      const sumB = b[1].reduce((s, t) => s + Number(t.amount || 0), 0);
      return sumB - sumA;
    });

    if (sortedCats.length === 0) {
      catList.innerHTML = `<li class="empty-state">No expenses recorded for this selection yet.</li>`;
    } else {
      sortedCats.forEach(([catName, items]) => {
        const catTotal = items.reduce((s, t) => s + Number(t.amount || 0), 0);
        const cardsUsed = Array.from(new Set(items.map((i) => i.card))).join(", ");
        const isOpen = openCategories.has(catName);

        const li = document.createElement("li");
        li.className = "cat-item";

        const detailsHtml = items
          .sort((a, b) => (a.date < b.date ? 1 : -1))
          .map(
            (i) => `
            <div class="bill-point">
              <div>
                <div class="bill-merchant">${escapeHtml(i.merchant)}${i.isCharge ? '<span class="badge-charge">Extra charge</span>' : ""}</div>
                <div class="bill-meta">${escapeHtml(i.card)} · ${escapeHtml(i.date)} · ${escapeHtml(i.source)}</div>
              </div>
              <div class="bill-amount">${formatINR(i.amount)}</div>
            </div>`
          )
          .join("");

        li.innerHTML = `
          <button type="button" class="cat-toggle" aria-expanded="${isOpen}">
            <div class="cat-left">
              <span class="cat-name">${escapeHtml(catName)}</span>
              <span class="cat-sub">${escapeHtml(cardsUsed)}</span>
            </div>
            <div class="cat-right">
              <span class="cat-amount">${formatINR(catTotal)}</span>
              <span class="cat-chevron">${isOpen ? "Hide ▲" : "Details ▼"}</span>
            </div>
          </button>
          <div class="cat-details ${isOpen ? "" : "hidden"}">${detailsHtml}</div>
        `;

        li.querySelector(".cat-toggle").addEventListener("click", () => {
          if (openCategories.has(catName)) {
            openCategories.delete(catName);
          } else {
            openCategories.add(catName);
          }
          render();
        });

        catList.appendChild(li);
      });
    }

    // Watch Out: Biggest Spike vs Previous Month
    const prevMonth = shiftMonth(selectedMonth, -1);
    const prevTxns = getMonthTxns(prevMonth).filter(
      (t) => !t.duplicateIgnored && (!selectedCard || t.card === selectedCard)
    );
    const prevByCat = {};
    prevTxns.forEach((t) => {
      prevByCat[t.category] = (prevByCat[t.category] || 0) + Number(t.amount || 0);
    });

    let bestSpike = null;
    sortedCats.forEach(([catName, items]) => {
      const curr = items.reduce((s, t) => s + Number(t.amount || 0), 0);
      const prev = prevByCat[catName] || 0;
      const diff = curr - prev;
      if (diff > 0 && (!bestSpike || diff > bestSpike.diff)) {
        bestSpike = { catName, curr, prev, diff };
      }
    });

    if (bestSpike) {
      const pctJump =
        bestSpike.prev > 0
          ? ` (+${Math.round((bestSpike.diff / bestSpike.prev) * 100)}%)`
          : " (new this month)";
      document.getElementById("spikeMain").textContent = `${bestSpike.catName}: +${formatINR(bestSpike.diff)}${pctJump}`;
      document.getElementById("spikeSub").textContent = `${formatINR(bestSpike.prev)} in ${monthLabel(prevMonth)} → ${formatINR(bestSpike.curr)} now`;
    } else {
      document.getElementById("spikeMain").textContent = "No big spikes";
      document.getElementById("spikeSub").textContent = `Spending is steady vs ${monthLabel(prevMonth)}`;
    }

    // Watch Out: Extra Charges
    const chargeItems = filteredTxns.filter((t) => t.isCharge);
    const chargeTotal = chargeItems.reduce((s, t) => s + Number(t.amount || 0), 0);
    document.getElementById("chargesMain").textContent = formatINR(chargeTotal);
    document.getElementById("chargesSub").textContent =
      chargeItems.length > 0
        ? `${chargeItems.length} fee/surcharge ${chargeItems.length === 1 ? "entry" : "entries"} found`
        : "No late fees, forex, fuel surcharge, or GST on fees";

    // Watch Out: Duplicate Guard
    const dupPairs = findDuplicatePairs(allMonthTxns);
    const dupItemsEl = document.getElementById("dupItems");
    dupItemsEl.innerHTML = "";
    if (dupPairs.length > 0) {
      document.getElementById("dupMain").textContent = `${dupPairs.length} possible duplicate${dupPairs.length > 1 ? "s" : ""}`;
      document.getElementById("dupSub").textContent = "Gmail statement & manual/UPI entry look identical.";
      dupPairs.forEach(({ duplicate }) => {
        const row = document.createElement("div");
        row.className = "dup-row";
        row.innerHTML = `
          <span><strong>${escapeHtml(duplicate.merchant)}</strong> · ${escapeHtml(duplicate.card)} · ${formatINR(duplicate.amount)}</span>
          <button type="button" class="dup-btn">Already counted</button>
        `;
        row.querySelector("button").addEventListener("click", () => {
          duplicate.duplicateIgnored = true;
          saveState();
          render();
        });
        dupItemsEl.appendChild(row);
      });
    } else {
      document.getElementById("dupMain").textContent = "All clean";
      document.getElementById("dupSub").textContent = "No overlapping Gmail / UPI entries found";
    }

    // Step 2 status
    const untaggedCount = allMonthTxns.filter((t) => !t.category || t.category === "Untagged").length;
    const step2Parts = [];
    if (dupPairs.length > 0) step2Parts.push(`${dupPairs.length} duplicate to review`);
    if (untaggedCount > 0) step2Parts.push(`${untaggedCount} untagged item`);
    document.getElementById("step2Status").textContent =
      step2Parts.length > 0 ? step2Parts.join(" · ") : "All entries tagged and clean.";
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // Modal helpers
  function populateSelects() {
    document.getElementById("entryCard").innerHTML = CARDS.map((c) => `<option value="${c}">${c}</option>`).join("");
    document.getElementById("entryCategory").innerHTML = CATEGORIES.map((c) => `<option value="${c}">${c}</option>`).join("");
  }

  function openAddModal() {
    document.getElementById("entryDate").value = `${selectedMonth}-15`;
    document.getElementById("addModalBackdrop").classList.remove("hidden");
  }

  function closeAddModal() {
    document.getElementById("addModalBackdrop").classList.add("hidden");
    document.getElementById("addEntryForm").reset();
  }

  // Import JSON or simple CSV (date,card,category,merchant,amount,source,isCharge)
  function handleImportFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || "").trim();
        let added = 0;
        if (file.name.endsWith(".json")) {
          const parsed = JSON.parse(text);
          const list = Array.isArray(parsed) ? parsed : parsed.transactions || [];
          list.forEach((item) => {
            if (!item.merchant || !item.amount) return;
            state.transactions.push({
              id: "imp_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
              date: item.date || `${selectedMonth}-01`,
              card: CARDS.includes(item.card) ? item.card : "UPI / Debit",
              category: item.category || "Untagged",
              merchant: item.merchant,
              amount: Number(item.amount),
              source: item.source || "Gmail Statement",
              isCharge: Boolean(item.isCharge),
              duplicateIgnored: false
            });
            added++;
          });
        } else {
          const lines = text.split(/\r?\n/).filter(Boolean);
          lines.forEach((line, idx) => {
            if (idx === 0 && line.toLowerCase().includes("merchant")) return;
            const [date, card, category, merchant, amount, source, isCharge] = line.split(",").map((s) => (s || "").trim());
            if (!merchant || !amount || isNaN(Number(amount))) return;
            state.transactions.push({
              id: "csv_" + Date.now() + "_" + idx,
              date: date || `${selectedMonth}-01`,
              card: card || "UPI / Debit",
              category: category || "Untagged",
              merchant,
              amount: Number(amount),
              source: source || "Gmail Statement",
              isCharge: isCharge === "true" || isCharge === "1",
              duplicateIgnored: false
            });
            added++;
          });
        }
        saveState();
        render();
        alert(`Imported ${added} ${added === 1 ? "entry" : "entries"}.`);
      } catch (err) {
        alert("Could not read file. Please use valid JSON or CSV.");
      }
    };
    reader.readAsText(file);
  }

  // Event bindings
  document.getElementById("prevMonthBtn").addEventListener("click", () => {
    selectedMonth = shiftMonth(selectedMonth, -1);
    render();
  });
  document.getElementById("nextMonthBtn").addEventListener("click", () => {
    selectedMonth = shiftMonth(selectedMonth, 1);
    render();
  });
  document.getElementById("clearCardFilterBtn").addEventListener("click", () => {
    selectedCard = null;
    render();
  });
  document.getElementById("openAddModalBtn").addEventListener("click", openAddModal);
  document.getElementById("closeAddModalBtn").addEventListener("click", closeAddModal);
  document.getElementById("cancelAddModalBtn").addEventListener("click", closeAddModal);
  document.getElementById("addModalBackdrop").addEventListener("click", (e) => {
    if (e.target.id === "addModalBackdrop") closeAddModal();
  });

  document.getElementById("addEntryForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const date = document.getElementById("entryDate").value;
    state.transactions.push({
      id: "m_" + Date.now(),
      date,
      card: document.getElementById("entryCard").value,
      category: document.getElementById("entryCategory").value,
      merchant: document.getElementById("entryMerchant").value.trim(),
      amount: Number(document.getElementById("entryAmount").value),
      source: document.getElementById("entrySource").value,
      isCharge: document.getElementById("entryIsCharge").checked,
      duplicateIgnored: false
    });
    selectedMonth = date.slice(0, 7);
    saveState();
    closeAddModal();
    render();
  });

  document.getElementById("importBtn").addEventListener("click", () => {
    document.getElementById("importFileInput").click();
  });
  document.getElementById("importFileInput").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (file) handleImportFile(file);
    e.target.value = "";
  });

  document.getElementById("markAllPaidBtn").addEventListener("click", () => {
    if (!state.billStatus[selectedMonth]) state.billStatus[selectedMonth] = {};
    const activeTxns = getMonthTxns(selectedMonth).filter((t) => !t.duplicateIgnored);
    const cardsToMark = selectedCard ? [selectedCard] : CARDS;
    cardsToMark.forEach((c) => {
      const cardTotal = activeTxns
        .filter((t) => t.card === c)
        .reduce((s, t) => s + Number(t.amount || 0), 0);
      state.billStatus[selectedMonth][c] = cardTotal;
    });
    saveState();
    render();
  });

  document.getElementById("resetDemoBtn").addEventListener("click", () => {
    if (confirm("Reset back to sample data?")) {
      state = JSON.parse(JSON.stringify(DEFAULT_DATA));
      selectedMonth = "2026-12";
      selectedCard = null;
      saveState();
      render();
    }
  });

  // --- Option 1: Direct Gmail Sign-In (Google Identity Services + Gmail API) ---
  const GMAIL_CLIENT_ID_KEY = "expense_gmail_client_id_v1";
  const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
  let gmailAccessToken = null;
  let tokenClient = null;

  const gmailStatusEl = document.getElementById("gmailStatus");
  const gmailClientIdInput = document.getElementById("gmailClientIdInput");
  const gmailConfigRow = document.getElementById("gmailConfigRow");
  const connectGmailBtn = document.getElementById("connectGmailBtn");
  const scanGmailBtn = document.getElementById("scanGmailBtn");
  const disconnectGmailBtn = document.getElementById("disconnectGmailBtn");
  const gmailHelpText = document.getElementById("gmailHelpText");

  function updateGmailUI(message) {
    const savedId = localStorage.getItem(GMAIL_CLIENT_ID_KEY) || "";
    if (savedId && !gmailClientIdInput.value) {
      gmailClientIdInput.value = savedId;
    }
    const isConnected = Boolean(gmailAccessToken);
    gmailStatusEl.textContent = isConnected ? "Connected" : "Not connected";
    gmailStatusEl.classList.toggle("connected", isConnected);
    connectGmailBtn.classList.toggle("hidden", isConnected);
    scanGmailBtn.classList.toggle("hidden", !isConnected);
    disconnectGmailBtn.classList.toggle("hidden", !isConnected);
    gmailConfigRow.classList.toggle("hidden", isConnected);
    if (message) {
      gmailHelpText.textContent = message;
    }
  }

  function detectCard(text) {
    const t = text.toLowerCase();
    if (t.includes("idfc")) return "IDFC First";
    if (t.includes("hdfc")) return "HDFC";
    if (t.includes("icici")) return "ICICI";
    if (t.includes("pnb") || t.includes("punjab national")) return "PNB";
    if (t.includes("indusind")) return "IndusInd";
    if (t.includes("axis")) return "Axis";
    if (t.includes("au small") || t.includes("au bank")) return "AU Small Finance";
    return "UPI / Debit";
  }

  function detectCategory(text) {
    const t = text.toLowerCase();
    if (/(bigbasket|blinkit|zepto|dmart|instamart|grocery|supermarket|kirana)/.test(t)) return "Groceries & Daily Essentials";
    if (/(swiggy|zomato|restaurant|cafe|starbucks|dominos|food|dining)/.test(t)) return "Dining & Delivery";
    if (/(fuel|petrol|diesel|indianoil|bpcl|hpcl|uber|ola|rapido|indigo|irctc|flight|metro|travel)/.test(t)) return "Travel & Fuel";
    if (/(amazon|flipkart|myntra|ajio|nykaa|shopping|mall)/.test(t)) return "Shopping";
    if (/(netflix|spotify|youtube|prime|hotstar|apple|google one|subscription)/.test(t)) return "Subscriptions";
    if (/(electricity|broadband|airtel|jio|vodafone|gas|water|bill|recharge|utility|insurance)/.test(t)) return "Bills & Utilities";
    return "Untagged";
  }

  function parseAmount(text) {
    const match = text.match(/(?:₹|INR|Rs\.?)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i);
    if (!match) return null;
    const val = Number(match[1].replace(/,/g, ""));
    return isNaN(val) || val <= 0 ? null : val;
  }

  function parseMerchant(subject, snippet) {
    const atMatch = snippet.match(/\bat\s+([A-Za-z0-9 &.'-]{2,32})/i);
    if (atMatch) return atMatch[1].trim();
    const toMatch = snippet.match(/\bto\s+([A-Za-z0-9 &.'-]{2,32})/i);
    if (toMatch) return toMatch[1].trim();
    return (subject || "Bank Alert").slice(0, 42);
  }

  function getHeader(headers, name) {
    const h = (headers || []).find((x) => x.name.toLowerCase() === name.toLowerCase());
    return h ? h.value : "";
  }

  function connectGmail() {
    const clientId = (localStorage.getItem(GMAIL_CLIENT_ID_KEY) || gmailClientIdInput.value || "").trim();
    if (!clientId) {
      updateGmailUI("Please paste and save your Google OAuth Client ID first.");
      gmailClientIdInput.focus();
      return;
    }
    if (!window.google || !google.accounts || !google.accounts.oauth2) {
      updateGmailUI("Google Sign-In script is still loading. Please try again in a second.");
      return;
    }
    localStorage.setItem(GMAIL_CLIENT_ID_KEY, clientId);
    tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: GMAIL_SCOPE,
      callback: (resp) => {
        if (resp.error) {
          updateGmailUI("Sign-in failed: " + (resp.error_description || resp.error));
          return;
        }
        gmailAccessToken = resp.access_token;
        updateGmailUI("Signed in! Tap 'Scan This Month' to check statements & alerts.");
      }
    });
    tokenClient.requestAccessToken({ prompt: "consent" });
  }

  async function scanGmailForMonth() {
    if (!gmailAccessToken) {
      connectGmail();
      return;
    }
    scanGmailBtn.disabled = true;
    scanGmailBtn.textContent = "Scanning…";
    try {
      const start = `${selectedMonth.replace("-", "/")}/01`;
      const endMonth = shiftMonth(selectedMonth, 1);
      const end = `${endMonth.replace("-", "/")}/01`;
      const query = `after:${start} before:${end} (statement OR debited OR spent OR transaction OR "credit card" OR bill OR UPI OR HDFC OR ICICI OR IDFC OR Axis OR IndusInd OR PNB OR "AU Small Finance")`;

      const listRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=40&q=${encodeURIComponent(query)}`,
        { headers: { Authorization: `Bearer ${gmailAccessToken}` } }
      );
      if (listRes.status === 401) {
        gmailAccessToken = null;
        updateGmailUI("Session expired. Please sign in with Gmail again.");
        return;
      }
      const listData = await listRes.json();
      const messages = listData.messages || [];
      const existingIds = new Set(state.transactions.map((t) => t.gmailId).filter(Boolean));

      let added = 0;
      for (const m of messages) {
        if (existingIds.has(m.id)) continue;
        const msgRes = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
          { headers: { Authorization: `Bearer ${gmailAccessToken}` } }
        );
        const msg = await msgRes.json();
        const subject = getHeader(msg.payload?.headers, "Subject");
        const from = getHeader(msg.payload?.headers, "From");
        const dateHeader = getHeader(msg.payload?.headers, "Date");
        const snippet = msg.snippet || "";
        const combined = `${from} ${subject} ${snippet}`;

        const amount = parseAmount(combined);
        if (!amount) continue;

        const parsedDate = dateHeader ? new Date(dateHeader) : new Date();
        const isoDate = !isNaN(parsedDate.getTime())
          ? parsedDate.toISOString().slice(0, 10)
          : `${selectedMonth}-01`;

        const isCharge = /(late fee|forex|markup|fuel surcharge|gst on|annual fee|finance charge)/i.test(combined);
        state.transactions.push({
          id: "gm_" + m.id,
          gmailId: m.id,
          date: isoDate,
          card: detectCard(combined),
          category: detectCategory(combined),
          merchant: parseMerchant(subject, snippet),
          amount,
          source: "Gmail Statement",
          isCharge,
          duplicateIgnored: false
        });
        added++;
      }

      saveState();
      render();
      updateGmailUI(`Checked ${messages.length} emails — added ${added} new ${added === 1 ? "entry" : "entries"}.`);
    } catch (err) {
      updateGmailUI("Could not scan Gmail. Please check your connection and try again.");
    } finally {
      scanGmailBtn.disabled = false;
      scanGmailBtn.textContent = "Scan This Month";
    }
  }

  document.getElementById("saveClientIdBtn").addEventListener("click", () => {
    const val = gmailClientIdInput.value.trim();
    if (!val) return;
    localStorage.setItem(GMAIL_CLIENT_ID_KEY, val);
    updateGmailUI("Client ID saved on this device. Tap 'Sign in with Gmail'.");
  });
  connectGmailBtn.addEventListener("click", connectGmail);
  scanGmailBtn.addEventListener("click", scanGmailForMonth);
  disconnectGmailBtn.addEventListener("click", () => {
    if (gmailAccessToken && window.google?.accounts?.oauth2) {
      google.accounts.oauth2.revoke(gmailAccessToken, () => {});
    }
    gmailAccessToken = null;
    updateGmailUI("Disconnected from Gmail.");
  });

  populateSelects();
  updateGmailUI();
  render();
})();
