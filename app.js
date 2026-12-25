(() => {
  const STORAGE_KEY = "personal_expense_summary_v1";
  const GMAIL_CLIENT_ID_KEY = "expense_gmail_client_id_v1";
  const PDF_PASSWORDS_KEY = "expense_pdf_passwords_v1";
  const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";

  let openEmailIds = new Set();
  let showSavedPasswords = false;

  const DB_NAME = "expense_statements_db_v1";
  const DB_STORE = "pdfs";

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
    "Subscriptions",
    "Untagged"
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
      { id: "t1", date: "2026-12-02", card: "HDFC", category: "Groceries & Daily Essentials", merchant: "BigBasket", amount: 3420, source: "PDF Statement", isCharge: false, duplicateIgnored: false },
      { id: "t2", date: "2026-12-04", card: "IDFC First", category: "Dining & Delivery", merchant: "Swiggy", amount: 1180, source: "PDF Statement", isCharge: false, duplicateIgnored: false },
      { id: "t3", date: "2026-12-05", card: "UPI / Debit", category: "Groceries & Daily Essentials", merchant: "Local Sabzi & Milk", amount: 1650, source: "Manual / UPI", isCharge: false, duplicateIgnored: false },
      { id: "t4", date: "2026-12-06", card: "ICICI", category: "Travel & Fuel", merchant: "IndianOil Fuel", amount: 3500, source: "PDF Statement", isCharge: false, duplicateIgnored: false },
      { id: "t5", date: "2026-12-06", card: "ICICI", category: "Travel & Fuel", merchant: "Fuel Surcharge & GST", amount: 42, source: "PDF Statement", isCharge: true, duplicateIgnored: false },
      { id: "t6", date: "2026-12-08", card: "HDFC", category: "Shopping", merchant: "Amazon India", amount: 8580, source: "PDF Statement", isCharge: false, duplicateIgnored: false },
      { id: "t7", date: "2026-12-10", card: "Axis", category: "Bills & Utilities", merchant: "Electricity Bill", amount: 3200, source: "PDF Statement", isCharge: false, duplicateIgnored: false },
      { id: "t8", date: "2026-12-12", card: "IndusInd", category: "Dining & Delivery", merchant: "Zomato Dinner", amount: 2450, source: "PDF Statement", isCharge: false, duplicateIgnored: false },
      { id: "t9", date: "2026-12-12", card: "IndusInd", category: "Dining & Delivery", merchant: "Zomato Dinner", amount: 2450, source: "Manual / UPI", isCharge: false, duplicateIgnored: false },
      { id: "t10", date: "2026-12-14", card: "PNB", category: "Groceries & Daily Essentials", merchant: "DMart", amount: 2890, source: "PDF Statement", isCharge: false, duplicateIgnored: false },
      { id: "t11", date: "2026-12-15", card: "AU Small Finance", category: "Subscriptions", merchant: "Netflix & Spotify", amount: 948, source: "PDF Statement", isCharge: false, duplicateIgnored: false },
      { id: "t12", date: "2026-12-17", card: "UPI / Debit", category: "Dining & Delivery", merchant: "Cafe & Snacks", amount: 1200, source: "Manual / UPI", isCharge: false, duplicateIgnored: false },
      { id: "t13", date: "2026-12-18", card: "IDFC First", category: "Shopping", merchant: "Myntra", amount: 4500, source: "PDF Statement", isCharge: false, duplicateIgnored: false },
      { id: "t14", date: "2026-12-20", card: "HDFC", category: "Bills & Utilities", merchant: "Forex Markup & GST", amount: 318, source: "PDF Statement", isCharge: true, duplicateIgnored: false },
      { id: "t15", date: "2026-12-21", card: "UPI / Debit", category: "Bills & Utilities", merchant: "Broadband & Mobile", amount: 1999, source: "Manual / UPI", isCharge: false, duplicateIgnored: false },
      { id: "t16", date: "2026-12-22", card: "UPI / Debit", category: "Travel & Fuel", merchant: "Metro & Cab", amount: 2001, source: "Manual / UPI", isCharge: false, duplicateIgnored: false },

      { id: "n1", date: "2026-11-03", card: "HDFC", category: "Groceries & Daily Essentials", merchant: "BigBasket", amount: 3100, source: "PDF Statement", isCharge: false, duplicateIgnored: false },
      { id: "n2", date: "2026-11-07", card: "IDFC First", category: "Dining & Delivery", merchant: "Swiggy", amount: 1900, source: "PDF Statement", isCharge: false, duplicateIgnored: false },
      { id: "n3", date: "2026-11-10", card: "ICICI", category: "Travel & Fuel", merchant: "BPCL Fuel", amount: 4100, source: "PDF Statement", isCharge: false, duplicateIgnored: false },
      { id: "n4", date: "2026-11-14", card: "HDFC", category: "Shopping", merchant: "Flipkart", amount: 3200, source: "PDF Statement", isCharge: false, duplicateIgnored: false },
      { id: "n5", date: "2026-11-16", card: "Axis", category: "Bills & Utilities", merchant: "Electricity & Gas", amount: 3800, source: "PDF Statement", isCharge: false, duplicateIgnored: false },
      { id: "n6", date: "2026-11-20", card: "AU Small Finance", category: "Subscriptions", merchant: "Streaming Bundle", amount: 1200, source: "PDF Statement", isCharge: false, duplicateIgnored: false }
    ],
    statements: []
  };

  let state = loadState();
  let selectedMonth = "2026-12";
  let selectedCard = null;
  let activeTab = "summary";
  let openCategories = new Set();
  let openFolders = new Set(["2026-12", "2026-11"]);
  let selectedStmtIds = new Set();

  let gmailAccessToken = null;
  let tokenClient = null;
  let analyzerSession = null;

  // --- IndexedDB for local PDF storage ---
  function openPdfDb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error("IndexedDB not supported"));
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) {
          db.createObjectStore(DB_STORE, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function savePdfBlob(id, blob) {
    const db = await openPdfDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, "readwrite");
      tx.objectStore(DB_STORE).put({ id, blob, size: blob.size, savedAt: new Date().toISOString() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function getPdfBlob(id) {
    const db = await openPdfDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, "readonly");
      const req = tx.objectStore(DB_STORE).get(id);
      req.onsuccess = () => resolve(req.result ? req.result.blob : null);
      req.onerror = () => reject(req.error);
    });
  }

  async function deletePdfBlob(id) {
    const db = await openPdfDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, "readwrite");
      tx.objectStore(DB_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function getStorageStats() {
    try {
      const db = await openPdfDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(DB_STORE, "readonly");
        const req = tx.objectStore(DB_STORE).getAll();
        req.onsuccess = () => {
          const items = req.result || [];
          const bytes = items.reduce((s, x) => s + (x.size || 0), 0);
          resolve({ count: items.length, bytes });
        };
        req.onerror = () => resolve({ count: 0, bytes: 0 });
      });
    } catch (_) {
      return { count: 0, bytes: 0 };
    }
  }

  // --- State & Helpers ---
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.transactions)) {
          if (!Array.isArray(parsed.statements)) parsed.statements = [];
          if (!parsed.billStatus) parsed.billStatus = {};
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
    return "₹" + Math.round(Number(num) || 0).toLocaleString("en-IN");
  }

  function formatBytes(bytes) {
    if (!bytes || bytes <= 0) return "0 KB";
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function monthLabel(ym) {
    if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return ym || "Unknown";
    const [y, m] = ym.split("-").map(Number);
    const d = new Date(y, m - 1, 1);
    return d.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
  }

  function shiftMonth(ym, delta) {
    const [y, m] = ym.split("-").map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function safeFilename(name) {
    return String(name || "statement.pdf").replace(/[^a-zA-Z0-9._-]+/g, "_");
  }

  function normalizeMerchant(str) {
    return String(str || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  }

  function detectCard(text) {
    const t = String(text || "").toLowerCase();
    if (t.includes("idfc")) return "IDFC First";
    if (t.includes("hdfc")) return "HDFC";
    if (t.includes("icici")) return "ICICI";
    if (t.includes("pnb") || t.includes("punjab national")) return "PNB";
    if (t.includes("indusind")) return "IndusInd";
    if (t.includes("axis")) return "Axis";
    if (t.includes("au small") || t.includes("au bank") || t.includes("aubank")) return "AU Small Finance";
    return "UPI / Debit";
  }

  function detectStatementType(text) {
    const t = String(text || "").toLowerCase();
    if (/(credit\s*card|card\s*statement|cc\s*statement|millennia|regalia|infinia|coral|amazon\s*pay\s*icici|select|wealth|altura|lit|magnus|flipkart\s*axis)/.test(t)) {
      return "credit_card";
    }
    if (/(account\s*statement|bank\s*statement|savings\s*account|current\s*account|passbook|e-statement.*account|a\/c)/.test(t)) {
      return "bank_account";
    }
    return "credit_card";
  }

  function detectCategory(text) {
    const t = String(text || "").toLowerCase();
    if (/(bigbasket|blinkit|zepto|dmart|instamart|grocery|supermarket|kirana|reliance\s*smart|more\s*retail)/.test(t)) return "Groceries & Daily Essentials";
    if (/(swiggy|zomato|restaurant|cafe|starbucks|dominos|food|dining|burger|pizza|bakery)/.test(t)) return "Dining & Delivery";
    if (/(fuel|petrol|diesel|indianoil|iocl|bpcl|hpcl|uber|ola|rapido|indigo|irctc|flight|metro|travel|fastag|toll)/.test(t)) return "Travel & Fuel";
    if (/(amazon|flipkart|myntra|ajio|nykaa|shopping|mall|ikea|zudio|westside|croma)/.test(t)) return "Shopping";
    if (/(netflix|spotify|youtube|prime|hotstar|apple|google\s*one|subscription|sony\s*liv|jiocinema)/.test(t)) return "Subscriptions";
    if (/(electricity|broadband|airtel|jio|vodafone|vi\b|gas|water|bill|recharge|utility|insurance|bescom|tata\s*power)/.test(t)) return "Bills & Utilities";
    return "Untagged";
  }

  function isExtraChargeText(text) {
    return /(late\s*fee|forex|markup|fuel\s*surcharge|gst\s*on|igst|cgst|sgst|annual\s*fee|renewal\s*fee|finance\s*charge|interest\s*charge|overlimit)/i.test(text);
  }

  function isCardPaymentTransfer(text) {
    return /(credit\s*card\s*payment|cc\s*payment|payment\s*received|thank\s*you.*payment|billdesk|cred\s*club|cred\.club|autopay|neft.*card|bharat\s*bill)/i.test(text);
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

  function base64UrlToUint8Array(base64Url) {
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const padLen = (4 - (base64.length % 4)) % 4;
    const padded = base64 + "=".repeat(padLen);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  // --- Tabs ---
  function switchTab(tab) {
    activeTab = tab;
    document.getElementById("summaryView").classList.toggle("hidden", tab !== "summary");
    document.getElementById("statementsView").classList.toggle("hidden", tab !== "statements");
    document.getElementById("tabSummaryBtn").classList.toggle("active", tab === "summary");
    document.getElementById("tabStatementsBtn").classList.toggle("active", tab === "statements");
    if (tab === "statements") {
      renderStatements();
    } else {
      renderSummary();
    }
  }

  // --- Render Summary View ---
  function renderSummary() {
    const allMonthTxns = getMonthTxns(selectedMonth);
    const activeTxns = allMonthTxns.filter((t) => !t.duplicateIgnored);
    const filteredTxns = selectedCard
      ? activeTxns.filter((t) => t.card === selectedCard)
      : activeTxns;

    document.getElementById("currentMonthLabel").textContent = monthLabel(selectedMonth);
    document.getElementById("importTargetMonthLabel").textContent = monthLabel(selectedMonth);
    document.getElementById("activeFilterLabel").textContent = selectedCard
      ? `Filtered to: ${selectedCard}`
      : "All cards & bank combined";
    document.getElementById("clearCardFilterBtn").classList.toggle("hidden", !selectedCard);

    const badge = document.getElementById("statementsCountBadge");
    badge.textContent = state.statements.length;
    badge.classList.toggle("hidden", state.statements.length === 0);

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
      const spend = activeTxns
        .filter((t) => t.card === cardName)
        .reduce((s, t) => s + Number(t.amount || 0), 0);
      const paid = Math.min(spend, Number(paidMap[cardName] || 0));
      const left = Math.max(0, spend - paid);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "bank-card" + (selectedCard === cardName ? " active" : "");
      btn.innerHTML = `
        <div class="bank-name">${escapeHtml(cardName)}</div>
        <div class="bank-spend">${formatINR(spend)}</div>
        <div class="bank-meta">${spend === 0 ? "No spend" : left === 0 ? "Paid" : `${formatINR(left)} left`}</div>
      `;
      btn.addEventListener("click", () => {
        selectedCard = selectedCard === cardName ? null : cardName;
        renderSummary();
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
          .slice()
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
          if (openCategories.has(catName)) openCategories.delete(catName);
          else openCategories.add(catName);
          renderSummary();
        });
        catList.appendChild(li);
      });
    }

    // Watch Out: Biggest Spike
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
      document.getElementById("dupSub").textContent = "Overlapping entries detected.";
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
          renderSummary();
        });
        dupItemsEl.appendChild(row);
      });
    } else {
      document.getElementById("dupMain").textContent = "All clean";
      document.getElementById("dupSub").textContent = "No overlapping entries found";
    }

    const untaggedCount = allMonthTxns.filter((t) => !t.category || t.category === "Untagged").length;
    const step2Parts = [];
    if (dupPairs.length > 0) step2Parts.push(`${dupPairs.length} duplicate to review`);
    if (untaggedCount > 0) step2Parts.push(`${untaggedCount} untagged item`);
    document.getElementById("step2Status").textContent =
      step2Parts.length > 0 ? step2Parts.join(" · ") : "All entries tagged and clean.";
  }

  // --- Render Statements View ---
  async function updateStorageMeter() {
    const stats = await getStorageStats();
    document.getElementById("storageMeter").textContent =
      `${stats.count} PDF${stats.count === 1 ? "" : "s"} saved · ${formatBytes(stats.bytes)}`;
  }

  function updateBulkBar() {
    const count = selectedStmtIds.size;
    document.getElementById("bulkCount").textContent = count;
    document.getElementById("bulkBar").classList.toggle("hidden", count === 0);
  }

  function renderStatements() {
    document.getElementById("currentMonthLabel").textContent = monthLabel(selectedMonth);
    document.getElementById("importTargetMonthLabel").textContent = monthLabel(selectedMonth);

    const badge = document.getElementById("statementsCountBadge");
    badge.textContent = state.statements.length;
    badge.classList.toggle("hidden", state.statements.length === 0);

    updateStorageMeter();
    updateBulkBar();

    const container = document.getElementById("foldersContainer");
    container.innerHTML = "";

    if (state.statements.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          No statements yet.<br/>
          Sign in with Gmail above and tap <strong>Fetch Statements</strong>, or use <strong>+ Import PDF</strong> / <strong>Import ZIP</strong>.
        </div>`;
      return;
    }

    // Group statements by month (YYYY-MM) descending
    const byMonth = new Map();
    state.statements.forEach((s) => {
      const m = s.month || (s.date ? s.date.slice(0, 7) : selectedMonth);
      if (!byMonth.has(m)) byMonth.set(m, []);
      byMonth.get(m).push(s);
    });

    const months = Array.from(byMonth.keys()).sort((a, b) => (a < b ? 1 : -1));
    months.forEach((ym) => {
      const list = byMonth.get(ym).slice().sort((a, b) => (a.date < b.date ? 1 : -1));
      const isOpen = openFolders.has(ym);
      const allSelected = list.length > 0 && list.every((s) => selectedStmtIds.has(s.id));

      const cardStmts = list.filter((s) => s.type !== "bank_account");
      const bankStmts = list.filter((s) => s.type === "bank_account");

      const folder = document.createElement("div");
      folder.className = "folder-card";

      const header = document.createElement("div");
      header.className = "folder-header";
      header.innerHTML = `
        <div class="folder-title-wrap">
          <span class="folder-name">📁 ${monthLabel(ym)}</span>
          <span class="folder-count">${list.length} PDF${list.length === 1 ? "" : "s"}</span>
        </div>
        <div class="folder-tools">
          <button type="button" class="btn-mini secondary" data-act="select-month">${allSelected ? "Unselect" : "Select All"}</button>
          <button type="button" class="btn-mini secondary" data-act="zip-month">ZIP</button>
          <span style="font-size:0.75rem;color:var(--muted);">${isOpen ? "▲" : "▼"}</span>
        </div>
      `;

      header.addEventListener("click", (e) => {
        const act = e.target.dataset?.act;
        if (act === "select-month") {
          e.stopPropagation();
          if (allSelected) list.forEach((s) => selectedStmtIds.delete(s.id));
          else list.forEach((s) => selectedStmtIds.add(s.id));
          renderStatements();
          return;
        }
        if (act === "zip-month") {
          e.stopPropagation();
          exportStatementsAsZip(list, `statements_${ym}.zip`);
          return;
        }
        if (openFolders.has(ym)) openFolders.delete(ym);
        else openFolders.add(ym);
        renderStatements();
      });

      const body = document.createElement("div");
      body.className = "folder-body" + (isOpen ? "" : " hidden");

      const renderGroup = (title, items) => {
        if (items.length === 0) return;
        const h = document.createElement("div");
        h.className = "subgroup-title";
        h.textContent = `${title} (${items.length})`;
        body.appendChild(h);
        items.forEach((stmt) => body.appendChild(buildStatementCard(stmt)));
      };

      renderGroup("Credit Card Statements", cardStmts);
      renderGroup("Bank Account Statements", bankStmts);

      folder.appendChild(header);
      folder.appendChild(body);
      container.appendChild(folder);
    });
  }

  function buildStatementCard(stmt) {
    const el = document.createElement("div");
    el.className = "stmt-card";
    const statusLabel = stmt.analyzed ? "Analyzed" : stmt.savedLocally ? "Saved" : "In Gmail";
    const statusClass = stmt.analyzed ? "analyzed" : stmt.savedLocally ? "saved" : "gmail";
    const checked = selectedStmtIds.has(stmt.id);
    const hasEmailInfo = Boolean(stmt.subject || stmt.emailFrom || stmt.emailSnippet || stmt.gmailMessageId);
    const isEmailOpen = openEmailIds.has(stmt.id);
    const gmailLink = stmt.gmailMessageId
      ? `https://mail.google.com/mail/u/0/#all/${encodeURIComponent(stmt.gmailMessageId)}`
      : "";

    el.innerHTML = `
      <div class="stmt-top">
        <input type="checkbox" class="stmt-check" ${checked ? "checked" : ""} aria-label="Select ${escapeHtml(stmt.filename)}" />
        <div class="stmt-info">
          <div class="stmt-bank">
            <span>${escapeHtml(stmt.bank || "Statement")}</span>
            <span class="stmt-status ${statusClass}">${statusLabel}</span>
          </div>
          <div class="stmt-file">
            ${escapeHtml(stmt.filename)} · ${escapeHtml(stmt.date || stmt.month)}${stmt.size ? ` · ${formatBytes(stmt.size)}` : ""}
          </div>
        </div>
      </div>
      <div class="stmt-actions">
        ${!stmt.savedLocally && stmt.gmailMessageId ? `<button type="button" class="btn-mini secondary" data-act="save">Save</button>` : ""}
        ${hasEmailInfo ? `<button type="button" class="btn-mini secondary" data-act="email">${isEmailOpen ? "Hide Email" : "Email"}</button>` : ""}
        <button type="button" class="btn-mini secondary" data-act="download">Download PDF</button>
        <button type="button" class="btn-mini primary" data-act="analyze">Analyze</button>
        <button type="button" class="btn-mini danger" data-act="delete">Delete</button>
      </div>
      ${hasEmailInfo && isEmailOpen ? `
      <div class="email-details-box">
        ${stmt.subject ? `<div class="email-details-row"><strong>Subject:</strong> ${escapeHtml(stmt.subject)}</div>` : ""}
        ${stmt.emailFrom ? `<div class="email-details-row"><strong>From:</strong> ${escapeHtml(stmt.emailFrom)}</div>` : ""}
        ${stmt.emailDate ? `<div class="email-details-row"><strong>Date:</strong> ${escapeHtml(stmt.emailDate)}</div>` : ""}
        ${stmt.emailSnippet ? `<div class="email-snippet">${escapeHtml(stmt.emailSnippet)}</div>` : ""}
        ${gmailLink ? `<a class="email-gmail-link" href="${gmailLink}" target="_blank" rel="noopener noreferrer">Open original email in Gmail ↗</a>` : ""}
      </div>` : ""}
    `;

    el.querySelector(".stmt-check").addEventListener("change", (e) => {
      if (e.target.checked) selectedStmtIds.add(stmt.id);
      else selectedStmtIds.delete(stmt.id);
      updateBulkBar();
    });

    el.querySelectorAll("button[data-act]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const act = btn.dataset.act;
        if (act === "save") {
          btn.disabled = true;
          btn.textContent = "Saving…";
          await ensurePdfSavedLocally(stmt);
          renderStatements();
        } else if (act === "email") {
          if (openEmailIds.has(stmt.id)) openEmailIds.delete(stmt.id);
          else openEmailIds.add(stmt.id);
          renderStatements();
        } else if (act === "download") {
          btn.disabled = true;
          btn.textContent = "Preparing…";
          const blob = await ensurePdfSavedLocally(stmt);
          if (blob) triggerDownload(blob, safeFilename(stmt.filename));
          renderStatements();
        } else if (act === "analyze") {
          openAnalyzerForStatements([stmt]);
        } else if (act === "delete") {
          if (confirm(`Remove "${stmt.filename}" from this device?`)) {
            await deletePdfBlob(stmt.id).catch(() => {});
            state.statements = state.statements.filter((x) => x.id !== stmt.id);
            selectedStmtIds.delete(stmt.id);
            openEmailIds.delete(stmt.id);
            saveState();
            renderStatements();
          }
        }
      });
    });

    return el;
  }

  // --- Gmail OAuth & Statements-Only PDF Fetching ---
  const gmailStatusEl = document.getElementById("gmailStatus");
  const gmailClientIdInput = document.getElementById("gmailClientIdInput");
  const gmailConfigRow = document.getElementById("gmailConfigRow");
  const gmailFetchControls = document.getElementById("gmailFetchControls");
  const connectGmailBtn = document.getElementById("connectGmailBtn");
  const disconnectGmailBtn = document.getElementById("disconnectGmailBtn");
  const gmailHelpText = document.getElementById("gmailHelpText");

  function updateGmailUI(message) {
    const savedId = localStorage.getItem(GMAIL_CLIENT_ID_KEY) || "";
    if (savedId && !gmailClientIdInput.value) gmailClientIdInput.value = savedId;

    const isConnected = Boolean(gmailAccessToken);
    gmailStatusEl.textContent = isConnected ? "Connected" : "Not connected";
    gmailStatusEl.classList.toggle("connected", isConnected);
    gmailConfigRow.classList.toggle("hidden", isConnected);
    gmailFetchControls.classList.toggle("hidden", !isConnected);
    connectGmailBtn.classList.toggle("hidden", isConnected);
    disconnectGmailBtn.classList.toggle("hidden", !isConnected);
    if (message) gmailHelpText.textContent = message;
  }

  function connectGmail() {
    const clientId = (localStorage.getItem(GMAIL_CLIENT_ID_KEY) || gmailClientIdInput.value || "").trim();
    if (!clientId) {
      updateGmailUI("Please paste and save your Google OAuth Client ID first.");
      gmailClientIdInput.focus();
      return;
    }
    if (!window.google?.accounts?.oauth2) {
      updateGmailUI("Google Sign-In is still loading. Please try again in a second.");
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
        updateGmailUI("Connected! Pick a date range and tap Fetch Statements.");
      }
    });
    tokenClient.requestAccessToken({ prompt: "consent" });
  }

  function getHeader(headers, name) {
    const h = (headers || []).find((x) => x.name.toLowerCase() === name.toLowerCase());
    return h ? h.value : "";
  }

  function collectPdfParts(part, out = []) {
    if (!part) return out;
    const filename = part.filename || "";
    const mime = (part.mimeType || "").toLowerCase();
    const isPdf = mime === "application/pdf" || filename.toLowerCase().endsWith(".pdf");
    if (isPdf && part.body && part.body.attachmentId) {
      out.push({
        filename: filename || "statement.pdf",
        attachmentId: part.body.attachmentId,
        size: part.body.size || 0
      });
    }
    if (Array.isArray(part.parts)) {
      part.parts.forEach((p) => collectPdfParts(p, out));
    }
    return out;
  }

  function buildFetchDateFilter() {
    const rangeVal = document.getElementById("fetchRangeSelect").value;
    if (rangeVal === "custom") {
      const from = document.getElementById("fetchFromInput").value;
      const to = document.getElementById("fetchToInput").value;
      const parts = [];
      if (from) parts.push(`after:${from.replace(/-/g, "/")}`);
      if (to) parts.push(`before:${to.replace(/-/g, "/")}`);
      return parts.join(" ");
    }
    const monthsBack = Number(rangeVal) || 3;
    const d = new Date();
    d.setMonth(d.getMonth() - monthsBack);
    const afterStr = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}/01`;
    return `after:${afterStr}`;
  }

  async function fetchStatementsFromGmail() {
    if (!gmailAccessToken) {
      connectGmail();
      return;
    }
    const btn = document.getElementById("fetchStatementsBtn");
    btn.disabled = true;
    btn.textContent = "Fetching…";
    try {
      const dateFilter = buildFetchDateFilter();
      const query = `${dateFilter} has:attachment filename:pdf (statement OR "e-statement" OR "credit card" OR "account statement")`;
      const listRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=60&q=${encodeURIComponent(query)}`,
        { headers: { Authorization: `Bearer ${gmailAccessToken}` } }
      );
      if (listRes.status === 401) {
        gmailAccessToken = null;
        updateGmailUI("Session expired. Please sign in with Gmail again.");
        return;
      }
      const listData = await listRes.json();
      const messages = listData.messages || [];

      const existingKey = new Set(
        state.statements
          .filter((s) => s.gmailMessageId && s.attachmentId)
          .map((s) => `${s.gmailMessageId}|${s.attachmentId}`)
      );

      let added = 0;
      for (const m of messages) {
        const msgRes = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=full`,
          { headers: { Authorization: `Bearer ${gmailAccessToken}` } }
        );
        const msg = await msgRes.json();
        const pdfParts = collectPdfParts(msg.payload);
        if (pdfParts.length === 0) continue;

        const subject = getHeader(msg.payload?.headers, "Subject");
        const from = getHeader(msg.payload?.headers, "From");
        const dateHeader = getHeader(msg.payload?.headers, "Date");
        const parsedDate = dateHeader ? new Date(dateHeader) : new Date();
        const isoDate = !isNaN(parsedDate.getTime())
          ? parsedDate.toISOString().slice(0, 10)
          : `${selectedMonth}-01`;
        const month = isoDate.slice(0, 7);

        for (const pdf of pdfParts) {
          const key = `${m.id}|${pdf.attachmentId}`;
          if (existingKey.has(key)) continue;
          existingKey.add(key);

          const combined = `${from} ${subject} ${pdf.filename}`;
          state.statements.push({
            id: `gm_${m.id}_${pdf.attachmentId.slice(0, 8)}`,
            source: "gmail",
            gmailMessageId: m.id,
            attachmentId: pdf.attachmentId,
            subject,
            emailFrom: from,
            emailDate: dateHeader,
            emailSnippet: msg.snippet || "",
            bank: detectCard(combined),
            type: detectStatementType(combined),
            filename: pdf.filename,
            size: pdf.size,
            date: isoDate,
            month,
            savedLocally: false,
            analyzed: false
          });
          openFolders.add(month);
          added++;
        }
      }

      saveState();
      renderStatements();
      updateGmailUI(`Found ${messages.length} statement emails — added ${added} new PDF${added === 1 ? "" : "s"} into month folders.`);
    } catch (err) {
      updateGmailUI("Could not fetch statements. Please check your connection and try again.");
    } finally {
      btn.disabled = false;
      btn.textContent = "Fetch Statements";
    }
  }

  async function ensurePdfSavedLocally(stmt) {
    const existing = await getPdfBlob(stmt.id).catch(() => null);
    if (existing) {
      if (!stmt.savedLocally) {
        stmt.savedLocally = true;
        stmt.size = existing.size;
        saveState();
      }
      return existing;
    }

    if (!stmt.gmailMessageId || !stmt.attachmentId) {
      alert(`PDF "${stmt.filename}" is not saved on this device.`);
      return null;
    }
    if (!gmailAccessToken) {
      alert("Please sign in with Gmail first to download this PDF.");
      return null;
    }

    const res = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${stmt.gmailMessageId}/attachments/${stmt.attachmentId}`,
      { headers: { Authorization: `Bearer ${gmailAccessToken}` } }
    );
    if (res.status === 401) {
      gmailAccessToken = null;
      updateGmailUI("Session expired. Please sign in with Gmail again.");
      return null;
    }
    const data = await res.json();
    if (!data.data) {
      alert(`Could not download "${stmt.filename}" from Gmail.`);
      return null;
    }

    const bytes = base64UrlToUint8Array(data.data);
    const blob = new Blob([bytes], { type: "application/pdf" });
    await savePdfBlob(stmt.id, blob);
    stmt.savedLocally = true;
    stmt.size = blob.size;
    saveState();
    return blob;
  }

  // --- ZIP Export & Import ---
  async function exportStatementsAsZip(stmts, zipName, includeSummary = false) {
    if (!window.JSZip) {
      alert("ZIP library is still loading. Please try again in a second.");
      return;
    }
    const zip = new JSZip();
    let count = 0;

    for (const stmt of stmts) {
      const blob = await ensurePdfSavedLocally(stmt);
      if (!blob) continue;
      const folderName = stmt.month || selectedMonth;
      const fileLabel = safeFilename(`${stmt.bank}_${stmt.filename}`);
      zip.folder(folderName).file(fileLabel, blob);
      count++;
    }

    if (includeSummary) {
      zip.file("summary.json", JSON.stringify(state, null, 2));
    }

    if (count === 0 && !includeSummary) {
      alert("No saved PDFs available to zip.");
      return;
    }

    const outBlob = await zip.generateAsync({ type: "blob" });
    triggerDownload(outBlob, zipName);
    renderStatements();
  }

  async function handleImportPdfs(files) {
    let added = 0;
    for (const file of files) {
      if (!file.name.toLowerCase().endsWith(".pdf")) continue;
      const id = `loc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await savePdfBlob(id, file);
      state.statements.push({
        id,
        source: "manual",
        bank: detectCard(file.name),
        type: detectStatementType(file.name),
        filename: file.name,
        size: file.size,
        date: `${selectedMonth}-01`,
        month: selectedMonth,
        savedLocally: true,
        analyzed: false
      });
      openFolders.add(selectedMonth);
      added++;
    }
    saveState();
    renderStatements();
    if (added > 0) alert(`Imported ${added} PDF${added === 1 ? "" : "s"} into ${monthLabel(selectedMonth)}.`);
  }

  async function handleImportZip(file) {
    if (!window.JSZip) {
      alert("ZIP library is still loading. Please try again in a second.");
      return;
    }
    try {
      const zip = await JSZip.loadAsync(file);
      let restoredPdfs = 0;
      let restoredSummary = false;

      if (zip.files["summary.json"]) {
        const raw = await zip.files["summary.json"].async("string");
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.transactions)) {
          const replace = confirm("This ZIP includes a summary backup (summary.json).\n\nOK = Merge with current data\nCancel = Keep current summary and import PDFs only");
          if (replace) {
            const existingTxnIds = new Set(state.transactions.map((t) => t.id));
            parsed.transactions.forEach((t) => {
              if (!existingTxnIds.has(t.id)) state.transactions.push(t);
            });
            state.billStatus = { ...state.billStatus, ...(parsed.billStatus || {}) };
            restoredSummary = true;
          }
        }
      }

      const entries = Object.values(zip.files).filter((f) => !f.dir && f.name.toLowerCase().endsWith(".pdf"));
      for (const entry of entries) {
        const parts = entry.name.split("/");
        const baseName = parts[parts.length - 1];
        const maybeMonth = parts.find((p) => /^\d{4}-\d{2}$/.test(p));
        const month = maybeMonth || selectedMonth;
        const blob = await entry.async("blob");
        const pdfBlob = new Blob([blob], { type: "application/pdf" });
        const id = `zip_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        await savePdfBlob(id, pdfBlob);
        state.statements.push({
          id,
          source: "zip",
          bank: detectCard(baseName),
          type: detectStatementType(baseName),
          filename: baseName,
          size: pdfBlob.size,
          date: `${month}-01`,
          month,
          savedLocally: true,
          analyzed: false
        });
        openFolders.add(month);
        restoredPdfs++;
      }

      saveState();
      renderStatements();
      renderSummary();
      alert(`Imported ${restoredPdfs} PDF${restoredPdfs === 1 ? "" : "s"}${restoredSummary ? " + merged summary" : ""}.`);
    } catch (err) {
      alert("Could not read ZIP file. Please make sure it is a valid .zip backup.");
    }
  }

  // --- Local PDF Analyzer (PDF.js) ---
  async function extractLinesFromPdf(blob, password) {
    if (!window.pdfjsLib) {
      throw new Error("PDF reader library is still loading. Please try again.");
    }
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

    const arrayBuffer = await blob.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({
      data: arrayBuffer,
      password: password || undefined
    });
    const pdf = await loadingTask.promise;

    const allLines = [];
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();

      // Group text items by Y coordinate so table rows remain on one line
      const rows = new Map();
      textContent.items.forEach((item) => {
        if (!item.str || !item.str.trim()) return;
        const y = Math.round(item.transform[5] / 3) * 3;
        if (!rows.has(y)) rows.set(y, []);
        rows.get(y).push({ x: item.transform[4], str: item.str.trim() });
      });

      const sortedYs = Array.from(rows.keys()).sort((a, b) => b - a);
      sortedYs.forEach((y) => {
        const line = rows
          .get(y)
          .sort((a, b) => a.x - b.x)
          .map((i) => i.str)
          .join(" ");
        if (line.trim()) allLines.push(line.trim());
      });
    }
    return allLines;
  }

  const MONTH_MAP = {
    jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
    jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12"
  };

  function parseDateFromLine(line, fallbackMonth) {
    // DD/MM/YYYY or DD-MM-YYYY
    let m = line.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})\b/);
    if (m) {
      const dd = m[1].padStart(2, "0");
      const mm = m[2].padStart(2, "0");
      const yy = m[3].length === 2 ? `20${m[3]}` : m[3];
      return `${yy}-${mm}-${dd}`;
    }
    // DD MMM YYYY or DD MMM
    m = line.match(/\b(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s*(\d{4})?\b/i);
    if (m) {
      const dd = m[1].padStart(2, "0");
      const mm = MONTH_MAP[m[2].slice(0, 3).toLowerCase()];
      const yy = m[3] || (fallbackMonth ? fallbackMonth.slice(0, 4) : "2026");
      return `${yy}-${mm}-${dd}`;
    }
    return null;
  }

  function parseTransactionsFromLines(lines, stmt) {
    const entries = [];
    let creditsSkipped = 0;
    let paymentsSkipped = 0;

    lines.forEach((rawLine) => {
      const date = parseDateFromLine(rawLine, stmt.month);
      if (!date) return;

      // Skip summary header/balance lines
      if (/(opening\s*balance|closing\s*balance|total\s*amount\s*due|minimum\s*amount\s*due|credit\s*limit|available\s*limit|statement\s*date|payment\s*due\s*date|page\s+\d)/i.test(rawLine)) {
        return;
      }

      // Find monetary amount near end of line (e.g., 1,234.56 or 1234.56 Cr)
      const amtMatches = [...rawLine.matchAll(/(?:₹|INR|Rs\.?\s*)?([0-9]{1,3}(?:,[0-9]{2,3})*\.[0-9]{2}|[0-9]+\.[0-9]{2})\s*(CR|Cr|DR|Dr)?\b/g)];
      if (amtMatches.length === 0) return;

      const lastMatch = amtMatches[amtMatches.length - 1];
      const amount = Number(lastMatch[1].replace(/,/g, ""));
      if (!amount || isNaN(amount) || amount <= 0) return;

      const isCredit = Boolean(lastMatch[2] && lastMatch[2].toLowerCase() === "cr") || /\brefund\b|\bcashback\b|\breversal\b/i.test(rawLine);
      if (isCredit) {
        creditsSkipped++;
        return;
      }
      if (isCardPaymentTransfer(rawLine)) {
        paymentsSkipped++;
        return;
      }

      let merchant = rawLine
        .replace(lastMatch[0], "")
        .replace(/\b\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}\b/g, "")
        .replace(/\b\d{1,2}\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s*(\d{4})?\b/gi, "")
        .replace(/\b\d{2}:\d{2}(:\d{2})?\b/g, "")
        .replace(/\s+/g, " ")
        .trim();

      if (merchant.length < 2) merchant = `${stmt.bank} Transaction`;
      if (merchant.length > 52) merchant = merchant.slice(0, 52).trim();

      entries.push({
        id: `pdf_${stmt.id}_${entries.length}_${Date.now()}`,
        stmtId: stmt.id,
        include: true,
        date,
        card: stmt.bank,
        category: detectCategory(merchant),
        merchant,
        amount,
        source: "PDF Statement",
        isCharge: isExtraChargeText(merchant),
        duplicateIgnored: false
      });
    });

    return { entries, creditsSkipped, paymentsSkipped };
  }

  // --- Saved PDF Password List Helpers ---
  function getSavedPasswords() {
    try {
      const raw = localStorage.getItem(PDF_PASSWORDS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.filter((p) => typeof p === "string" && p.length > 0);
      }
    } catch (_) {
      // ignore corrupted storage
    }
    return [];
  }

  function savePasswords(list) {
    localStorage.setItem(PDF_PASSWORDS_KEY, JSON.stringify(list));
  }

  function addSavedPassword(pw) {
    const trimmed = String(pw || "").trim();
    if (!trimmed) return false;
    const list = getSavedPasswords();
    if (!list.includes(trimmed)) {
      list.push(trimmed);
      savePasswords(list);
      return true;
    }
    return false;
  }

  function renderSavedPasswords() {
    const list = getSavedPasswords();
    const countEl = document.getElementById("pwCountLabel");
    const listEl = document.getElementById("savedPwList");
    const toggleBtn = document.getElementById("togglePwListBtn");
    const clearBtn = document.getElementById("clearAllPwBtn");

    countEl.textContent = `${list.length} saved`;
    clearBtn.classList.toggle("hidden", list.length === 0);
    toggleBtn.textContent = showSavedPasswords ? "Hide saved passwords" : "Show saved passwords";
    listEl.classList.toggle("hidden", !showSavedPasswords || list.length === 0);

    listEl.innerHTML = "";
    list.forEach((pw, idx) => {
      const row = document.createElement("div");
      row.className = "pw-row";
      row.innerHTML = `
        <span class="pw-value">${idx + 1}. ${escapeHtml(pw)}</span>
        <button type="button" class="btn-mini danger">Remove</button>
      `;
      row.querySelector("button").addEventListener("click", () => {
        const next = getSavedPasswords().filter((_, i) => i !== idx);
        savePasswords(next);
        renderSavedPasswords();
      });
      listEl.appendChild(row);
    });
  }

  function isPasswordError(err) {
    return Boolean(err && (err.name === "PasswordException" || /password/i.test(err.message || "")));
  }

  function openAnalyzerForStatements(stmts) {
    analyzerSession = {
      stmts,
      entries: [],
      passwords: {},
      needsPassword: null,
      unlockNotes: [],
      creditsSkipped: 0,
      paymentsSkipped: 0,
      errors: []
    };
    document.getElementById("analyzeModalBackdrop").classList.remove("hidden");
    document.getElementById("analyzeFooter").classList.add("hidden");
    runAnalyzerSession();
  }

  async function runAnalyzerSession() {
    const body = document.getElementById("analyzeBody");
    body.innerHTML = `<div class="notice-box">Reading PDF statement(s) locally on your device…</div>`;

    analyzerSession.entries = [];
    analyzerSession.creditsSkipped = 0;
    analyzerSession.paymentsSkipped = 0;
    analyzerSession.errors = [];
    analyzerSession.unlockNotes = [];
    analyzerSession.needsPassword = null;

    const savedList = getSavedPasswords();

    for (const stmt of analyzerSession.stmts) {
      const blob = await ensurePdfSavedLocally(stmt);
      if (!blob) {
        analyzerSession.errors.push(`Could not load "${stmt.filename}".`);
        continue;
      }

      let lines = null;
      const manualPw = analyzerSession.passwords[stmt.id];

      // 1) Try with manual password (if provided) or no password first
      try {
        lines = await extractLinesFromPdf(blob, manualPw || "");
      } catch (err) {
        if (!isPasswordError(err)) {
          analyzerSession.errors.push(`Could not read "${stmt.filename}": ${err.message || "Unknown error"}`);
          continue;
        }

        // 2) Auto-try all saved passwords if we haven't failed a manual attempt
        let unlocked = false;
        if (!manualPw && savedList.length > 0) {
          for (let i = 0; i < savedList.length; i++) {
            const candidate = savedList[i];
            body.innerHTML = `<div class="notice-box">Trying saved password ${i + 1} of ${savedList.length} for <strong>${escapeHtml(stmt.filename)}</strong>…</div>`;
            try {
              lines = await extractLinesFromPdf(blob, candidate);
              analyzerSession.passwords[stmt.id] = candidate;
              analyzerSession.unlockNotes.push(`Unlocked "${stmt.filename}" with saved password #${i + 1}.`);
              unlocked = true;
              break;
            } catch (pwErr) {
              if (!isPasswordError(pwErr)) {
                analyzerSession.errors.push(`Could not read "${stmt.filename}": ${pwErr.message || "Unknown error"}`);
                unlocked = true;
                break;
              }
            }
          }
        }

        if (!unlocked) {
          analyzerSession.needsPassword = {
            stmt,
            wrongPassword: Boolean(manualPw),
            triedCount: manualPw ? 0 : savedList.length
          };
          renderAnalyzerPasswordPrompt();
          return;
        }
      }

      if (lines) {
        const res = parseTransactionsFromLines(lines, stmt);
        analyzerSession.entries.push(...res.entries);
        analyzerSession.creditsSkipped += res.creditsSkipped;
        analyzerSession.paymentsSkipped += res.paymentsSkipped;
      }
    }

    renderAnalyzerPreview();
  }

  function renderAnalyzerPasswordPrompt() {
    const { stmt, wrongPassword, triedCount } = analyzerSession.needsPassword;
    const body = document.getElementById("analyzeBody");
    document.getElementById("analyzeFooter").classList.add("hidden");

    let msg = "Used only in memory on your device to unlock this PDF.";
    if (wrongPassword) {
      msg = "That password didn't open this PDF. Please try another one.";
    } else if (triedCount > 0) {
      msg = `Tried all ${triedCount} saved password${triedCount === 1 ? "" : "s"} — none opened this PDF. Enter the password below:`;
    }

    body.innerHTML = `
      <div class="pw-prompt-box">
        <strong>Password needed for ${escapeHtml(stmt.filename)}</strong>
        <p style="margin:0;font-size:0.8rem;color:var(--text);">${msg}</p>
        <div class="pw-prompt-row">
          <input id="pdfPasswordInput" type="password" placeholder="Enter PDF password" />
          <button id="unlockPdfBtn" type="button" class="btn-mini primary">Unlock</button>
        </div>
        <label class="checkbox-row" style="margin-top:8px;font-size:0.78rem;">
          <input id="saveNewPwCheckbox" type="checkbox" checked />
          <span>Save this password to my auto-try list</span>
        </label>
      </div>
    `;
    const input = document.getElementById("pdfPasswordInput");
    input.focus();
    const submitPw = () => {
      const val = input.value;
      if (document.getElementById("saveNewPwCheckbox").checked && val.trim()) {
        addSavedPassword(val);
        renderSavedPasswords();
      }
      analyzerSession.passwords[stmt.id] = val;
      runAnalyzerSession();
    };
    document.getElementById("unlockPdfBtn").addEventListener("click", submitPw);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") submitPw();
    });
  }

  function renderAnalyzerPreview() {
    const body = document.getElementById("analyzeBody");
    const footer = document.getElementById("analyzeFooter");

    const included = analyzerSession.entries.filter((e) => e.include);
    const totalSpend = included.reduce((s, e) => s + Number(e.amount || 0), 0);
    const totalCharges = included.filter((e) => e.isCharge).reduce((s, e) => s + Number(e.amount || 0), 0);

    let html = `
      <div class="analyze-summary-strip">
        <div class="mini-stat">
          <div class="mini-stat-label">Items</div>
          <div class="mini-stat-val">${included.length}</div>
        </div>
        <div class="mini-stat">
          <div class="mini-stat-label">Total Spend</div>
          <div class="mini-stat-val">${formatINR(totalSpend)}</div>
        </div>
        <div class="mini-stat">
          <div class="mini-stat-label">Extra Charges</div>
          <div class="mini-stat-val">${formatINR(totalCharges)}</div>
        </div>
      </div>
    `;

    if (analyzerSession.unlockNotes && analyzerSession.unlockNotes.length > 0) {
      html += `<div class="notice-box" style="background:var(--paid-soft);color:var(--paid);">${analyzerSession.unlockNotes.map(escapeHtml).join("<br/>")}</div>`;
    }
    if (analyzerSession.creditsSkipped > 0 || analyzerSession.paymentsSkipped > 0) {
      html += `<div class="notice-box">Skipped ${analyzerSession.creditsSkipped} refund/credit line(s) and ${analyzerSession.paymentsSkipped} card bill payment transfer(s) to avoid double counting.</div>`;
    }
    if (analyzerSession.errors.length > 0) {
      html += `<div class="notice-box" style="background:var(--danger-soft);color:var(--danger);">${analyzerSession.errors.map(escapeHtml).join("<br/>")}</div>`;
    }

    if (analyzerSession.entries.length === 0) {
      html += `<div class="empty-state">No standard transaction rows were matched automatically in this PDF. You can still download it or add totals manually.</div>`;
      footer.classList.add("hidden");
    } else {
      footer.classList.remove("hidden");
      html += `<div id="previewList"></div>`;
    }

    body.innerHTML = html;

    const listEl = document.getElementById("previewList");
    if (listEl) {
      analyzerSession.entries.forEach((entry) => {
        const row = document.createElement("div");
        row.className = "preview-item";
        row.innerHTML = `
          <input type="checkbox" ${entry.include ? "checked" : ""} style="margin-top:3px;accent-color:var(--primary);" />
          <div class="preview-item-info">
            <div class="preview-merchant">${escapeHtml(entry.merchant)}${entry.isCharge ? '<span class="badge-charge">Fee</span>' : ""}</div>
            <div class="preview-meta">
              <span>${escapeHtml(entry.date)} · ${escapeHtml(entry.card)}</span>
              <select class="preview-cat-select">
                ${CATEGORIES.map((c) => `<option value="${c}" ${entry.category === c ? "selected" : ""}>${c}</option>`).join("")}
              </select>
            </div>
          </div>
          <div class="preview-amount">${formatINR(entry.amount)}</div>
        `;
        row.querySelector("input[type='checkbox']").addEventListener("change", (e) => {
          entry.include = e.target.checked;
          renderAnalyzerPreview();
        });
        row.querySelector("select").addEventListener("change", (e) => {
          entry.category = e.target.value;
        });
        listEl.appendChild(row);
      });
    }
  }

  function closeAnalyzerModal() {
    document.getElementById("analyzeModalBackdrop").classList.add("hidden");
    analyzerSession = null;
  }

  // --- Add Entry Modal ---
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
              source: item.source || "PDF Statement",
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
              source: source || "PDF Statement",
              isCharge: isCharge === "true" || isCharge === "1",
              duplicateIgnored: false
            });
            added++;
          });
        }
        saveState();
        renderSummary();
        alert(`Imported ${added} ${added === 1 ? "entry" : "entries"}.`);
      } catch (_) {
        alert("Could not read file. Please use valid JSON or CSV.");
      }
    };
    reader.readAsText(file);
  }

  // --- Event Bindings ---
  document.getElementById("tabSummaryBtn").addEventListener("click", () => switchTab("summary"));
  document.getElementById("tabStatementsBtn").addEventListener("click", () => switchTab("statements"));
  document.getElementById("goToStatementsBtn").addEventListener("click", () => switchTab("statements"));

  document.getElementById("prevMonthBtn").addEventListener("click", () => {
    selectedMonth = shiftMonth(selectedMonth, -1);
    if (activeTab === "summary") renderSummary();
    else renderStatements();
  });
  document.getElementById("nextMonthBtn").addEventListener("click", () => {
    selectedMonth = shiftMonth(selectedMonth, 1);
    if (activeTab === "summary") renderSummary();
    else renderStatements();
  });
  document.getElementById("clearCardFilterBtn").addEventListener("click", () => {
    selectedCard = null;
    renderSummary();
  });

  // Add Entry Modal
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
    renderSummary();
  });

  // JSON/CSV Import
  document.getElementById("importBtn").addEventListener("click", () => document.getElementById("importFileInput").click());
  document.getElementById("importFileInput").addEventListener("change", (e) => {
    if (e.target.files[0]) handleImportFile(e.target.files[0]);
    e.target.value = "";
  });

  // Bill Paid & Reset
  document.getElementById("markAllPaidBtn").addEventListener("click", () => {
    if (!state.billStatus[selectedMonth]) state.billStatus[selectedMonth] = {};
    const activeTxns = getMonthTxns(selectedMonth).filter((t) => !t.duplicateIgnored);
    const cardsToMark = selectedCard ? [selectedCard] : CARDS;
    cardsToMark.forEach((c) => {
      state.billStatus[selectedMonth][c] = activeTxns
        .filter((t) => t.card === c)
        .reduce((s, t) => s + Number(t.amount || 0), 0);
    });
    saveState();
    renderSummary();
  });

  document.getElementById("resetDemoBtn").addEventListener("click", () => {
    if (confirm("Reset summary back to sample data? (Saved PDFs stay untouched.)")) {
      const keepStatements = state.statements;
      state = JSON.parse(JSON.stringify(DEFAULT_DATA));
      state.statements = keepStatements;
      selectedMonth = "2026-12";
      selectedCard = null;
      saveState();
      renderSummary();
    }
  });

  // Gmail Controls
  document.getElementById("saveClientIdBtn").addEventListener("click", () => {
    const val = gmailClientIdInput.value.trim();
    if (!val) return;
    localStorage.setItem(GMAIL_CLIENT_ID_KEY, val);
    updateGmailUI("Client ID saved on this device. Tap 'Sign in with Gmail'.");
  });
  connectGmailBtn.addEventListener("click", connectGmail);
  disconnectGmailBtn.addEventListener("click", () => {
    if (gmailAccessToken && window.google?.accounts?.oauth2) {
      google.accounts.oauth2.revoke(gmailAccessToken, () => {});
    }
    gmailAccessToken = null;
    updateGmailUI("Disconnected from Gmail.");
  });
  document.getElementById("fetchRangeSelect").addEventListener("change", (e) => {
    document.getElementById("customRangeRow").classList.toggle("hidden", e.target.value !== "custom");
  });
  document.getElementById("fetchStatementsBtn").addEventListener("click", fetchStatementsFromGmail);

  // Import/Export PDF & ZIP
  document.getElementById("importPdfBtn").addEventListener("click", () => document.getElementById("importPdfInput").click());
  document.getElementById("importPdfInput").addEventListener("change", async (e) => {
    if (e.target.files.length > 0) await handleImportPdfs(Array.from(e.target.files));
    e.target.value = "";
  });
  document.getElementById("importZipBtn").addEventListener("click", () => document.getElementById("importZipInput").click());
  document.getElementById("importZipInput").addEventListener("change", async (e) => {
    if (e.target.files[0]) await handleImportZip(e.target.files[0]);
    e.target.value = "";
  });
  document.getElementById("exportAllZipBtn").addEventListener("click", () => {
    exportStatementsAsZip(state.statements, "expense_statements_backup.zip", true);
  });

  // Bulk Actions
  document.getElementById("bulkSaveBtn").addEventListener("click", async () => {
    const btn = document.getElementById("bulkSaveBtn");
    btn.disabled = true;
    btn.textContent = "Saving…";
    const list = state.statements.filter((s) => selectedStmtIds.has(s.id));
    for (const s of list) await ensurePdfSavedLocally(s);
    btn.disabled = false;
    btn.textContent = "Save PDFs";
    renderStatements();
  });
  document.getElementById("bulkZipBtn").addEventListener("click", () => {
    const list = state.statements.filter((s) => selectedStmtIds.has(s.id));
    exportStatementsAsZip(list, "selected_statements.zip", false);
  });
  document.getElementById("bulkAnalyzeBtn").addEventListener("click", () => {
    const list = state.statements.filter((s) => selectedStmtIds.has(s.id));
    if (list.length > 0) openAnalyzerForStatements(list);
  });
  document.getElementById("bulkClearBtn").addEventListener("click", () => {
    selectedStmtIds.clear();
    renderStatements();
  });

  // Analyzer Modal
  document.getElementById("closeAnalyzeModalBtn").addEventListener("click", closeAnalyzerModal);
  document.getElementById("cancelAnalyzeBtn").addEventListener("click", closeAnalyzerModal);
  document.getElementById("commitAnalyzeBtn").addEventListener("click", () => {
    if (!analyzerSession) return;
    const toAdd = analyzerSession.entries.filter((e) => e.include).map(({ include, stmtId, ...rest }) => rest);
    if (toAdd.length === 0) {
      closeAnalyzerModal();
      return;
    }
    state.transactions.push(...toAdd);
    const analyzedIds = new Set(analyzerSession.stmts.map((s) => s.id));
    state.statements.forEach((s) => {
      if (analyzedIds.has(s.id)) s.analyzed = true;
    });
    selectedMonth = toAdd[0].date.slice(0, 7);
    saveState();
    closeAnalyzerModal();
    selectedStmtIds.clear();
    switchTab("summary");
    alert(`Added ${toAdd.length} transaction${toAdd.length === 1 ? "" : "s"} to your Summary.`);
  });

  // Saved PDF Passwords Controls
  const addPwFromInput = () => {
    const input = document.getElementById("newPdfPasswordInput");
    const raw = input.value.trim();
    if (!raw) return;
    const added = addSavedPassword(raw);
    input.value = "";
    renderSavedPasswords();
    if (!added) alert("That password is already in your list.");
  };
  document.getElementById("addPdfPasswordBtn").addEventListener("click", addPwFromInput);
  document.getElementById("newPdfPasswordInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addPwFromInput();
    }
  });
  document.getElementById("togglePwListBtn").addEventListener("click", () => {
    showSavedPasswords = !showSavedPasswords;
    renderSavedPasswords();
  });
  document.getElementById("clearAllPwBtn").addEventListener("click", () => {
    if (confirm("Clear all saved PDF passwords from this device?")) {
      savePasswords([]);
      showSavedPasswords = false;
      renderSavedPasswords();
    }
  });

  populateSelects();
  updateGmailUI();
  renderSavedPasswords();
  renderSummary();
})();
