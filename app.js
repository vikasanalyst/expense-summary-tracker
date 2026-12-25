(() => {
  const STORAGE_KEY = "expense_tracker_clean_v2";
  const PDF_PASSWORDS_KEY = "expense_pdf_passwords_v1";
  const CONFIG_KEY = "expense_bridge_config_v1";

  const DB_NAME = "expense_statements_db_v1";
  const DB_STORE = "pdfs";

  const CATEGORIES = [
    "Groceries & Daily Essentials",
    "Dining & Delivery",
    "Travel & Fuel",
    "Shopping",
    "Bills & Utilities",
    "Subscriptions",
    "Untagged"
  ];

  const DEFAULT_RULES = [
    {
      id: "hdfc_swiggy_cc",
      bank: "HDFC",
      type: "credit_card",
      enabled: true,
      passwordFormat: "First 4 letters of name + DDMM of DOB (or last 4 card digits)",
      query: 'has:attachment filename:pdf from:Emailstatements.cards@hdfcbank.bank.in statement'
    },
    {
      id: "hdfc_bank",
      bank: "HDFC",
      type: "bank_account",
      enabled: true,
      passwordFormat: "Customer ID",
      query: 'has:attachment filename:pdf (from:hdfcbank.bank.in OR from:hdfcbank.net) ("Account Statement" OR "Email Statement") -from:Emailstatements.cards@hdfcbank.bank.in'
    },
    {
      id: "icici_cc",
      bank: "ICICI",
      type: "credit_card",
      enabled: true,
      passwordFormat: "First 4 letters of name (lowercase) + DDMM of DOB",
      query: 'has:attachment filename:pdf from:credit_cards@icici.bank.in "Credit Card Statement"'
    },
    {
      id: "icici_bank",
      bank: "ICICI",
      type: "bank_account",
      enabled: true,
      passwordFormat: "First 4 letters of name (lowercase) + DDMM of DOB",
      query: 'has:attachment filename:pdf from:estatement@icici.bank.in "ICICI Bank Statement"'
    },
    {
      id: "pnb_bank",
      bank: "PNB",
      type: "bank_account",
      enabled: true,
      passwordFormat: "9-digit Customer ID (leading 0 if shorter; last 4 digits shown in subject)",
      query: 'has:attachment filename:pdf from:pnbmail.bank.in "PNB Account Statement"'
    },
    {
      id: "axis_cc",
      bank: "Axis",
      type: "credit_card",
      enabled: true,
      passwordFormat: "First 4 letters of name (UPPERCASE) + DDMM of DOB (or last 4 card digits)",
      query: 'has:attachment filename:pdf from:cc.statements@axis.bank.in "Credit Card Statement"'
    },
    {
      id: "idfc_cc",
      bank: "IDFC First",
      type: "credit_card",
      enabled: true,
      passwordFormat: "DOB in DDMM format (no slash)",
      query: 'has:attachment filename:pdf from:statement@idfcfirst.bank.in "Credit Card Statement"'
    },
    {
      id: "indusind_cc",
      bank: "IndusInd",
      type: "credit_card",
      enabled: true,
      passwordFormat: "First 4 letters of name (lowercase) + DDMM of DOB",
      query: 'has:attachment filename:pdf from:creditcard.estatements@indusind.com "Credit Card statement"'
    },
    {
      id: "au_cc",
      bank: "AU Small Finance",
      type: "credit_card",
      enabled: true,
      passwordFormat: "First 4 letters of name + DDMM of DOB",
      query: 'has:attachment filename:pdf (from:au.bank.in OR from:aubank.in) statement -from:cred.club'
    }
  ];

  const MONTH_MAP = {
    jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
    jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12"
  };

  let state = loadState();
  let config = loadConfig();
  let selectedMonth = getCurrentYearMonth();
  let selectedCard = null;
  let activeTab = "summary";
  let openCategories = new Set();
  let openFolders = new Set([selectedMonth]);
  let openEmailIds = new Set();
  let selectedStmtIds = new Set();
  let showSavedPasswords = false;
  let analyzerSession = null;

  function getCurrentYearMonth() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
          statements: Array.isArray(parsed.statements) ? parsed.statements : [],
          rules: Array.isArray(parsed.rules) && parsed.rules.length > 0 ? parsed.rules : DEFAULT_RULES.map((r) => ({ ...r })),
          learned: Array.isArray(parsed.learned) ? parsed.learned : []
        };
      }
    } catch (_) {
      // ignore corrupted storage
    }
    return {
      transactions: [],
      statements: [],
      rules: DEFAULT_RULES.map((r) => ({ ...r })),
      learned: []
    };
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function loadConfig() {
    try {
      const raw = localStorage.getItem(CONFIG_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return { bridgeUrl: "", bridgeSecret: "", geminiKey: "", sheetUrl: "", lastRefresh: "" };
  }

  function saveConfig() {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
  }

  // --- Helpers ---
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
    return new Date(y, m - 1, 1).toLocaleDateString("en-IN", { month: "short", year: "numeric" });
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

  function showBanner(text, kind = "info") {
    const el = document.getElementById("statusBanner");
    el.textContent = text;
    el.className = `status-banner ${kind === "error" ? "error" : kind === "success" ? "success" : ""}`;
    el.classList.remove("hidden");
    clearTimeout(showBanner._timer);
    showBanner._timer = setTimeout(() => el.classList.add("hidden"), 5500);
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
    return "Other / Bank";
  }

  function detectStatementType(text) {
    const t = String(text || "").toLowerCase();
    if (/(account\s*statement|bank\s*statement|savings\s*account|current\s*account|passbook)/.test(t) && !t.includes("credit card")) {
      return "bank_account";
    }
    return "credit_card";
  }

  function detectCategoryRule(text) {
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

  function base64ToUint8Array(b64) {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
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

  // --- Learned Categories Memory ---
  function getLearnedCategory(merchant) {
    const key = normalizeMerchant(merchant);
    if (!key) return null;
    const hit = state.learned.find((l) => l.key === key);
    return hit ? hit.category : null;
  }

  function upsertLearnedLocal(merchant, category) {
    const key = normalizeMerchant(merchant);
    if (!key || !category || category === "Untagged") return false;
    const existing = state.learned.find((l) => l.key === key);
    const now = new Date().toISOString();
    if (existing) {
      existing.merchant = merchant;
      existing.category = category;
      existing.updatedAt = now;
    } else {
      state.learned.push({ key, merchant, category, updatedAt: now });
    }
    return true;
  }

  // --- IndexedDB for local PDFs ---
  function openPdfDb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error("IndexedDB not supported"));
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(DB_STORE)) {
          req.result.createObjectStore(DB_STORE, { keyPath: "id" });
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
          resolve({ count: items.length, bytes: items.reduce((s, x) => s + (x.size || 0), 0) });
        };
        req.onerror = () => resolve({ count: 0, bytes: 0 });
      });
    } catch (_) {
      return { count: 0, bytes: 0 };
    }
  }

  // --- Apps Script Bridge API (Option A: Login Once) ---
  async function callBridge(payload) {
    if (!config.bridgeUrl) {
      throw new Error("Bridge URL is not set. Open Rules & Setup tab first.");
    }
    const res = await fetch(config.bridgeUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ ...payload, secret: config.bridgeSecret || "" })
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "Bridge request failed");
    if (data.sheetUrl) {
      config.sheetUrl = data.sheetUrl;
      saveConfig();
    }
    return data;
  }

  function updateBridgeBadges() {
    const connected = Boolean(config.bridgeUrl);
    const badgeText = connected ? "Connected" : "Not connected";
    ["bridgeStatusBadge", "setupConnBadge"].forEach((id) => {
      const el = document.getElementById(id);
      el.textContent = badgeText;
      el.classList.toggle("connected", connected);
    });

    const link = document.getElementById("openSheetLink");
    if (config.sheetUrl) {
      link.href = config.sheetUrl;
      link.classList.remove("hidden");
    } else {
      link.classList.add("hidden");
    }

    const refreshText = document.getElementById("refreshStatusText");
    if (connected) {
      const last = config.lastRefresh
        ? `Last refreshed: ${new Date(config.lastRefresh).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`
        : "Ready to refresh Gmail statements using your saved rules.";
      refreshText.textContent = last;
    } else {
      refreshText.innerHTML = 'Connect your Google Apps Script URL in <strong>Rules &amp; Setup</strong> for one-time login &amp; auto refresh.';
    }
  }

  async function refreshAllFromGmail() {
    if (!config.bridgeUrl) {
      showBanner("Add your Apps Script URL in Rules & Setup first.", "error");
      switchTab("setup");
      return;
    }
    const btns = [document.getElementById("headerRefreshBtn"), document.getElementById("refreshStatementsBtn")];
    btns.forEach((b) => { b.disabled = true; });
    document.getElementById("headerRefreshBtn").textContent = "↻ Refreshing…";
    document.getElementById("refreshStatementsBtn").textContent = "↻ Checking Gmail…";

    try {
      const res = await callBridge({ action: "refresh_statements" });
      config.lastRefresh = res.lastRefresh || new Date().toISOString();
      saveConfig();

      // Merge remote statements with local savedLocally flags
      const localMap = new Map(state.statements.map((s) => [s.id, s]));
      (res.statements || []).forEach((rs) => {
        const prev = localMap.get(rs.id);
        if (prev) {
          localMap.set(rs.id, { ...rs, savedLocally: prev.savedLocally, analyzed: prev.analyzed || rs.analyzed });
        } else {
          localMap.set(rs.id, { ...rs, savedLocally: false });
          openFolders.add(rs.month);
        }
      });
      state.statements = Array.from(localMap.values());
      saveState();

      // Also keep latest Sheet expenses & learned memory synced
      await syncDataFromSheetSilent();

      updateBridgeBadges();
      renderAll();
      const msg = res.addedCount > 0
        ? `Added ${res.addedCount} missing statement${res.addedCount === 1 ? "" : "s"} from Gmail.`
        : "All caught up — no missing statements found.";
      showBanner(msg, "success");
    } catch (err) {
      showBanner(`Refresh failed: ${err.message}`, "error");
    } finally {
      btns.forEach((b) => { b.disabled = false; });
      document.getElementById("headerRefreshBtn").textContent = "↻ Refresh";
      document.getElementById("refreshStatementsBtn").textContent = "↻ Refresh & Find Missing";
    }
  }

  async function syncDataFromSheetSilent() {
    if (!config.bridgeUrl) return;
    try {
      const data = await callBridge({ action: "get_data" });
      if (Array.isArray(data.rules) && data.rules.length > 0) state.rules = data.rules;
      if (Array.isArray(data.learned)) {
        const map = new Map(state.learned.map((l) => [l.key, l]));
        data.learned.forEach((l) => map.set(l.key, l));
        state.learned = Array.from(map.values());
      }
      if (Array.isArray(data.transactions) && data.transactions.length > 0) {
        const txnMap = new Map(state.transactions.map((t) => [t.entryKey || t.id, t]));
        data.transactions.forEach((t) => txnMap.set(t.entryKey || t.id, t));
        state.transactions = Array.from(txnMap.values());
      }
      saveState();
    } catch (_) {
      // silent background sync fallback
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
    if (!stmt.gmailMessageId) {
      showBanner(`"${stmt.filename}" is not saved on this device.`, "error");
      return null;
    }
    if (!config.bridgeUrl) {
      showBanner("Connect Apps Script bridge in Rules & Setup to download PDFs.", "error");
      return null;
    }
    try {
      const res = await callBridge({
        action: "get_pdf",
        messageId: stmt.gmailMessageId,
        filename: stmt.filename
      });
      const bytes = base64ToUint8Array(res.base64);
      const blob = new Blob([bytes], { type: "application/pdf" });
      await savePdfBlob(stmt.id, blob);
      stmt.savedLocally = true;
      stmt.size = blob.size;
      saveState();
      return blob;
    } catch (err) {
      showBanner(`Could not download "${stmt.filename}": ${err.message}`, "error");
      return null;
    }
  }

  // --- Tabs ---
  function switchTab(tab) {
    activeTab = tab;
    document.getElementById("summaryView").classList.toggle("hidden", tab !== "summary");
    document.getElementById("statementsView").classList.toggle("hidden", tab !== "statements");
    document.getElementById("setupView").classList.toggle("hidden", tab !== "setup");
    document.getElementById("tabSummaryBtn").classList.toggle("active", tab === "summary");
    document.getElementById("tabStatementsBtn").classList.toggle("active", tab === "statements");
    document.getElementById("tabSetupBtn").classList.toggle("active", tab === "setup");
    renderAll();
  }

  function renderAll() {
    document.getElementById("currentMonthLabel").textContent = monthLabel(selectedMonth);
    document.getElementById("importTargetMonthLabel").textContent = monthLabel(selectedMonth);
    const badge = document.getElementById("statementsCountBadge");
    badge.textContent = state.statements.length;
    badge.classList.toggle("hidden", state.statements.length === 0);
    updateBridgeBadges();

    if (activeTab === "summary") renderSummary();
    else if (activeTab === "statements") renderStatements();
    else renderSetup();
  }

  // --- Render Summary ---
  function getMonthTxns(ym) {
    return state.transactions.filter((t) => (t.month || (t.date || "").slice(0, 7)) === ym);
  }

  function findDuplicatePairs(txns) {
    const seen = new Map();
    const pairs = [];
    txns.forEach((t) => {
      if (t.duplicateIgnored) return;
      const key = `${t.date}|${t.card}|${Number(t.amount).toFixed(2)}|${normalizeMerchant(t.merchant)}`;
      if (seen.has(key)) pairs.push({ original: seen.get(key), duplicate: t });
      else seen.set(key, t);
    });
    return pairs;
  }

  function renderSummary() {
    const allMonth = getMonthTxns(selectedMonth);
    const active = allMonth.filter((t) => !t.duplicateIgnored);
    const filtered = selectedCard ? active.filter((t) => t.card === selectedCard) : active;

    document.getElementById("activeFilterLabel").textContent = selectedCard
      ? `Filtered to: ${selectedCard}`
      : "All statements combined";
    document.getElementById("clearCardFilterBtn").classList.toggle("hidden", !selectedCard);

    const total = filtered.reduce((s, t) => s + Number(t.amount || 0), 0);
    const charges = filtered.filter((t) => t.isCharge).reduce((s, t) => s + Number(t.amount || 0), 0);
    document.getElementById("grandTotal").textContent = formatINR(total);
    document.getElementById("heroMeta").textContent = filtered.length > 0
      ? `${filtered.length} ${filtered.length === 1 ? "transaction" : "transactions"} in ${monthLabel(selectedMonth)}`
      : `No statements analyzed for ${monthLabel(selectedMonth)} yet.`;
    document.getElementById("chargesPill").textContent = `Extra charges: ${formatINR(charges)}`;

    // Card/Bank strip (dynamic from rules + actual transactions)
    const cardSet = new Set(state.rules.map((r) => r.bank));
    active.forEach((t) => { if (t.card) cardSet.add(t.card); });
    const strip = document.getElementById("cardStrip");
    strip.innerHTML = "";
    Array.from(cardSet).forEach((name) => {
      const items = active.filter((t) => t.card === name);
      const spend = items.reduce((s, t) => s + Number(t.amount || 0), 0);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "bank-card" + (selectedCard === name ? " active" : "");
      btn.innerHTML = `
        <div class="bank-name">${escapeHtml(name)}</div>
        <div class="bank-spend">${formatINR(spend)}</div>
        <div class="bank-meta">${items.length} item${items.length === 1 ? "" : "s"}</div>
      `;
      btn.addEventListener("click", () => {
        selectedCard = selectedCard === name ? null : name;
        renderSummary();
      });
      strip.appendChild(btn);
    });

    // Duplicates section
    const dups = findDuplicatePairs(allMonth);
    const dupSec = document.getElementById("duplicateSection");
    dupSec.classList.toggle("hidden", dups.length === 0);
    if (dups.length > 0) {
      document.getElementById("dupMain").textContent = `${dups.length} possible duplicate${dups.length === 1 ? "" : "s"}`;
      const dupEl = document.getElementById("dupItems");
      dupEl.innerHTML = "";
      dups.forEach(({ duplicate }) => {
        const row = document.createElement("div");
        row.className = "dup-row";
        row.innerHTML = `
          <span><strong>${escapeHtml(duplicate.merchant)}</strong> · ${formatINR(duplicate.amount)}</span>
          <button type="button" class="btn-mini danger">Already counted</button>
        `;
        row.querySelector("button").addEventListener("click", () => {
          duplicate.duplicateIgnored = true;
          saveState();
          renderSummary();
        });
        dupEl.appendChild(row);
      });
    }

    // Category-Wise list (with inline category edit that LEARNS!)
    const catList = document.getElementById("categoryList");
    catList.innerHTML = "";
    const catMap = new Map();
    filtered.forEach((t) => {
      const cat = t.category || "Untagged";
      if (!catMap.has(cat)) catMap.set(cat, []);
      catMap.get(cat).push(t);
    });

    const sortedCats = Array.from(catMap.entries()).sort((a, b) =>
      b[1].reduce((s, x) => s + Number(x.amount || 0), 0) - a[1].reduce((s, x) => s + Number(x.amount || 0), 0)
    );

    if (sortedCats.length === 0) {
      catList.innerHTML = `<li class="empty-state">Tap <strong>Statements</strong> to refresh Gmail, download PDFs, and analyze them with AI.</li>`;
      return;
    }

    sortedCats.forEach(([catName, items]) => {
      const catTotal = items.reduce((s, x) => s + Number(x.amount || 0), 0);
      const cardsUsed = Array.from(new Set(items.map((i) => i.card))).join(", ");
      const isOpen = openCategories.has(catName);

      const li = document.createElement("li");
      li.className = "cat-item";
      li.innerHTML = `
        <button type="button" class="cat-toggle" aria-expanded="${isOpen}">
          <div>
            <span class="cat-name">${escapeHtml(catName)}</span>
            <span class="cat-sub">${escapeHtml(cardsUsed)}</span>
          </div>
          <div class="cat-right">
            <span class="cat-amount">${formatINR(catTotal)}</span>
            <span class="cat-chevron">${isOpen ? "Hide ▲" : "Details ▼"}</span>
          </div>
        </button>
        <div class="cat-details ${isOpen ? "" : "hidden"}"></div>
      `;

      li.querySelector(".cat-toggle").addEventListener("click", () => {
        if (openCategories.has(catName)) openCategories.delete(catName);
        else openCategories.add(catName);
        renderSummary();
      });

      const detailsEl = li.querySelector(".cat-details");
      items
        .slice()
        .sort((a, b) => (a.date < b.date ? 1 : -1))
        .forEach((item) => {
          const row = document.createElement("div");
          row.className = "bill-point";
          row.innerHTML = `
            <div style="flex:1;min-width:0;">
              <div class="bill-merchant">${escapeHtml(item.merchant)}${item.isCharge ? '<span class="tag-pill charge">Fee</span>' : ""}</div>
              <div class="bill-meta">
                <span>${escapeHtml(item.card)} · ${escapeHtml(item.date)}</span>
                <select class="preview-cat-select">
                  ${CATEGORIES.map((c) => `<option value="${c}" ${item.category === c ? "selected" : ""}>${c}</option>`).join("")}
                </select>
              </div>
            </div>
            <div class="bill-amount">${formatINR(item.amount)}</div>
          `;
          row.querySelector("select").addEventListener("change", async (e) => {
            const newCat = e.target.value;
            item.category = newCat;
            upsertLearnedLocal(item.merchant, newCat);
            saveState();
            if (config.bridgeUrl) {
              callBridge({ action: "save_learned", items: [{ merchant: item.merchant, category: newCat }] }).catch(() => {});
            }
            showBanner(`Learned: "${item.merchant}" → ${newCat}`, "success");
            renderSummary();
          });
          detailsEl.appendChild(row);
        });

      catList.appendChild(li);
    });
  }

  // --- Render Statements ---
  async function updateStorageMeter() {
    const stats = await getStorageStats();
    document.getElementById("storageMeter").textContent = `${stats.count} PDF${stats.count === 1 ? "" : "s"} · ${formatBytes(stats.bytes)}`;
  }

  function updateBulkBar() {
    const count = selectedStmtIds.size;
    document.getElementById("bulkCount").textContent = count;
    document.getElementById("bulkBar").classList.toggle("hidden", count === 0);
  }

  function renderStatements() {
    updateStorageMeter();
    updateBulkBar();
    renderSavedPasswords();

    const container = document.getElementById("foldersContainer");
    container.innerHTML = "";

    if (state.statements.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          No statements stored yet.<br/>
          Tap <strong>Refresh &amp; Find Missing</strong> above, or use <strong>+ Import PDF</strong> / <strong>Import ZIP</strong>.
        </div>`;
      return;
    }

    const byMonth = new Map();
    state.statements.forEach((s) => {
      const m = s.month || (s.date ? s.date.slice(0, 7) : selectedMonth);
      if (!byMonth.has(m)) byMonth.set(m, []);
      byMonth.get(m).push(s);
    });

    Array.from(byMonth.keys())
      .sort((a, b) => (a < b ? 1 : -1))
      .forEach((ym) => {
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
          <div>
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

        const addGroup = (title, items) => {
          if (items.length === 0) return;
          const h = document.createElement("div");
          h.className = "subgroup-title";
          h.textContent = `${title} (${items.length})`;
          body.appendChild(h);
          items.forEach((s) => body.appendChild(buildStatementCard(s)));
        };
        addGroup("Credit Card Statements", cardStmts);
        addGroup("Bank Account Statements", bankStmts);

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
    const hasEmail = Boolean(stmt.subject || stmt.emailFrom || stmt.emailSnippet || stmt.gmailMessageId);
    const isEmailOpen = openEmailIds.has(stmt.id);
    const gmailLink = stmt.gmailMessageId
      ? `https://mail.google.com/mail/u/0/#all/${encodeURIComponent(stmt.gmailMessageId)}`
      : "";

    el.innerHTML = `
      <div class="stmt-top">
        <input type="checkbox" class="stmt-check" ${checked ? "checked" : ""} />
        <div class="stmt-info">
          <div class="stmt-bank">
            <span>${escapeHtml(stmt.bank || "Statement")}</span>
            <span class="stmt-status ${statusClass}">${statusLabel}</span>
          </div>
          <div class="stmt-file">${escapeHtml(stmt.filename)} · ${escapeHtml(stmt.date || stmt.month)}${stmt.size ? ` · ${formatBytes(stmt.size)}` : ""}</div>
        </div>
      </div>
      <div class="stmt-actions">
        ${!stmt.savedLocally && stmt.gmailMessageId ? `<button type="button" class="btn-mini secondary" data-act="save">Save</button>` : ""}
        ${hasEmail ? `<button type="button" class="btn-mini secondary" data-act="email">${isEmailOpen ? "Hide Email" : "Email"}</button>` : ""}
        <button type="button" class="btn-mini secondary" data-act="download">PDF</button>
        <button type="button" class="btn-mini primary" data-act="analyze">Analyze</button>
        <button type="button" class="btn-mini danger" data-act="delete">Delete</button>
      </div>
      ${hasEmail && isEmailOpen ? `
      <div class="email-details-box">
        ${stmt.subject ? `<div class="email-details-row"><strong>Subject:</strong> ${escapeHtml(stmt.subject)}</div>` : ""}
        ${stmt.emailFrom ? `<div class="email-details-row"><strong>From:</strong> ${escapeHtml(stmt.emailFrom)}</div>` : ""}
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
          btn.textContent = "…";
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

  // --- Render Rules & Setup ---
  function renderSetup() {
    document.getElementById("bridgeUrlInput").value = config.bridgeUrl || "";
    document.getElementById("bridgeSecretInput").value = config.bridgeSecret || "";
    document.getElementById("geminiKeyInput").value = config.geminiKey || "";

    const rulesEl = document.getElementById("rulesList");
    rulesEl.innerHTML = "";
    state.rules.forEach((rule, idx) => {
      const card = document.createElement("div");
      card.className = "rule-card";
      card.innerHTML = `
        <div class="rule-top">
          <input type="checkbox" ${rule.enabled !== false ? "checked" : ""} title="Enable rule" />
          <input type="text" value="${escapeHtml(rule.bank)}" placeholder="Bank / Card Name" />
          <select>
            <option value="credit_card" ${rule.type !== "bank_account" ? "selected" : ""}>Credit Card</option>
            <option value="bank_account" ${rule.type === "bank_account" ? "selected" : ""}>Bank Account</option>
          </select>
          <button type="button" class="btn-mini danger">✕</button>
        </div>
        <input type="text" class="rule-query-input" value="${escapeHtml(rule.query)}" placeholder="Gmail search query (e.g. has:attachment filename:pdf ...)" />
      `;
      const [chk, nameIn] = card.querySelectorAll(".rule-top input");
      const typeSel = card.querySelector(".rule-top select");
      const queryIn = card.querySelector(".rule-query-input");

      chk.addEventListener("change", (e) => { rule.enabled = e.target.checked; saveState(); });
      nameIn.addEventListener("input", (e) => { rule.bank = e.target.value; saveState(); });
      typeSel.addEventListener("change", (e) => { rule.type = e.target.value; saveState(); });
      queryIn.addEventListener("input", (e) => { rule.query = e.target.value; saveState(); });
      card.querySelector("button").addEventListener("click", () => {
        state.rules.splice(idx, 1);
        saveState();
        renderSetup();
      });
      rulesEl.appendChild(card);
    });

    // Learned categories
    const catSel = document.getElementById("learnedCategorySelect");
    if (!catSel.options.length) {
      catSel.innerHTML = CATEGORIES.filter((c) => c !== "Untagged")
        .map((c) => `<option value="${c}">${c}</option>`)
        .join("");
    }
    document.getElementById("learnedCountLabel").textContent = `${state.learned.length} merchant${state.learned.length === 1 ? "" : "s"}`;
    const learnedEl = document.getElementById("learnedList");
    learnedEl.innerHTML = "";
    if (state.learned.length === 0) {
      learnedEl.innerHTML = `<div class="notice-box" style="margin:0;">No learned merchants yet. Fix any category in Summary or Analyze preview and it will be remembered here.</div>`;
    } else {
      state.learned.slice().reverse().forEach((item) => {
        const row = document.createElement("div");
        row.className = "learned-row";
        row.innerHTML = `
          <span><strong>${escapeHtml(item.merchant)}</strong> → ${escapeHtml(item.category)}</span>
          <button type="button" class="btn-mini danger">✕</button>
        `;
        row.querySelector("button").addEventListener("click", () => {
          state.learned = state.learned.filter((x) => x.key !== item.key);
          saveState();
          renderSetup();
        });
        learnedEl.appendChild(row);
      });
    }
  }

  // --- Saved PDF Passwords ---
  function getSavedPasswords() {
    try {
      const raw = localStorage.getItem(PDF_PASSWORDS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.filter((p) => typeof p === "string" && p.length > 0);
      }
    } catch (_) {}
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
    document.getElementById("pwCountLabel").textContent = `${list.length} saved`;
    document.getElementById("clearAllPwBtn").classList.toggle("hidden", list.length === 0);
    document.getElementById("togglePwListBtn").textContent = showSavedPasswords ? "Hide saved passwords" : "Show saved passwords";
    const listEl = document.getElementById("savedPwList");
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
        savePasswords(getSavedPasswords().filter((_, i) => i !== idx));
        renderSavedPasswords();
      });
      listEl.appendChild(row);
    });
  }

  // --- ZIP Import / Export ---
  async function exportStatementsAsZip(stmts, zipName, includeBackup = false) {
    if (!window.JSZip) {
      showBanner("ZIP library is still loading. Try again in a second.", "error");
      return;
    }
    const zip = new JSZip();
    let count = 0;
    for (const stmt of stmts) {
      const blob = await ensurePdfSavedLocally(stmt);
      if (!blob) continue;
      zip.folder(stmt.month || selectedMonth).file(safeFilename(`${stmt.bank}_${stmt.filename}`), blob);
      count++;
    }
    if (includeBackup) {
      zip.file("backup.json", JSON.stringify(state, null, 2));
    }
    if (count === 0 && !includeBackup) {
      showBanner("No saved PDFs available to zip.", "error");
      return;
    }
    triggerDownload(await zip.generateAsync({ type: "blob" }), zipName);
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
    if (added > 0) showBanner(`Imported ${added} PDF${added === 1 ? "" : "s"} into ${monthLabel(selectedMonth)}.`, "success");
  }

  async function handleImportZip(file) {
    if (!window.JSZip) return;
    try {
      const zip = await JSZip.loadAsync(file);
      let restored = 0;
      const backupFile = zip.files["backup.json"] || zip.files["summary.json"];
      if (backupFile) {
        const parsed = JSON.parse(await backupFile.async("string"));
        if (parsed && Array.isArray(parsed.transactions)) {
          const merge = confirm("ZIP includes saved summary/learned backup. Merge with current data?");
          if (merge) {
            const ids = new Set(state.transactions.map((t) => t.entryKey || t.id));
            parsed.transactions.forEach((t) => {
              const k = t.entryKey || t.id;
              if (!ids.has(k)) state.transactions.push(t);
            });
            if (Array.isArray(parsed.learned)) {
              parsed.learned.forEach((l) => upsertLearnedLocal(l.merchant, l.category));
            }
          }
        }
      }
      const pdfEntries = Object.values(zip.files).filter((f) => !f.dir && f.name.toLowerCase().endsWith(".pdf"));
      for (const entry of pdfEntries) {
        const parts = entry.name.split("/");
        const baseName = parts[parts.length - 1];
        const month = parts.find((p) => /^\d{4}-\d{2}$/.test(p)) || selectedMonth;
        const blob = new Blob([await entry.async("blob")], { type: "application/pdf" });
        const id = `zip_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        await savePdfBlob(id, blob);
        state.statements.push({
          id,
          source: "zip",
          bank: detectCard(baseName),
          type: detectStatementType(baseName),
          filename: baseName,
          size: blob.size,
          date: `${month}-01`,
          month,
          savedLocally: true,
          analyzed: false
        });
        openFolders.add(month);
        restored++;
      }
      saveState();
      renderAll();
      showBanner(`Imported ${restored} PDF${restored === 1 ? "" : "s"} from ZIP.`, "success");
    } catch (_) {
      showBanner("Could not read ZIP file.", "error");
    }
  }

  // --- Local PDF Analyzer + AI & Learned Categorization ---
  function isPasswordError(err) {
    return Boolean(err && (err.name === "PasswordException" || /password/i.test(err.message || "")));
  }

  async function extractLinesFromPdf(blob, password) {
    if (!window.pdfjsLib) throw new Error("PDF reader library is still loading.");
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

    const pdf = await pdfjsLib.getDocument({
      data: await blob.arrayBuffer(),
      password: password || undefined
    }).promise;

    const allLines = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const tc = await page.getTextContent();
      const rows = new Map();
      tc.items.forEach((item) => {
        if (!item.str || !item.str.trim()) return;
        const y = Math.round(item.transform[5] / 3) * 3;
        if (!rows.has(y)) rows.set(y, []);
        rows.get(y).push({ x: item.transform[4], str: item.str.trim() });
      });
      Array.from(rows.keys())
        .sort((a, b) => b - a)
        .forEach((y) => {
          const line = rows.get(y).sort((a, b) => a.x - b.x).map((i) => i.str).join(" ").trim();
          if (line) allLines.push(line);
        });
    }
    return allLines;
  }

  function parseDateFromLine(line, fallbackMonth) {
    let m = line.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})\b/);
    if (m) {
      return `${m[3].length === 2 ? "20" + m[3] : m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    }
    m = line.match(/\b(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s*(\d{4})?\b/i);
    if (m) {
      return `${m[3] || (fallbackMonth || "2026").slice(0, 4)}-${MONTH_MAP[m[2].slice(0, 3).toLowerCase()]}-${m[1].padStart(2, "0")}`;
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
      if (/(opening\s*balance|closing\s*balance|total\s*amount\s*due|minimum\s*amount\s*due|credit\s*limit|available\s*limit|statement\s*date|payment\s*due\s*date|page\s+\d)/i.test(rawLine)) {
        return;
      }

      const amtMatches = [...rawLine.matchAll(/(?:₹|INR|Rs\.?\s*)?([0-9]{1,3}(?:,[0-9]{2,3})*\.[0-9]{2}|[0-9]+\.[0-9]{2})\s*(CR|Cr|DR|Dr)?\b/g)];
      if (amtMatches.length === 0) return;
      const lastMatch = amtMatches[amtMatches.length - 1];
      const amount = Number(lastMatch[1].replace(/,/g, ""));
      if (!amount || isNaN(amount) || amount <= 0) return;

      const isCredit = Boolean(lastMatch[2] && lastMatch[2].toLowerCase() === "cr") || /\brefund\b|\bcashback\b|\breversal\b/i.test(rawLine);
      if (isCredit) { creditsSkipped++; return; }
      if (isCardPaymentTransfer(rawLine)) { paymentsSkipped++; return; }

      let merchant = rawLine
        .replace(lastMatch[0], "")
        .replace(/\b\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}\b/g, "")
        .replace(/\b\d{1,2}\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s*(\d{4})?\b/gi, "")
        .replace(/\b\d{2}:\d{2}(:\d{2})?\b/g, "")
        .replace(/\s+/g, " ")
        .trim();
      if (merchant.length < 2) merchant = `${stmt.bank} Transaction`;
      if (merchant.length > 52) merchant = merchant.slice(0, 52).trim();

      const learnedCat = getLearnedCategory(merchant);
      const ruleCat = detectCategoryRule(merchant);
      const entryKey = `${date}|${stmt.bank}|${amount.toFixed(2)}|${normalizeMerchant(merchant)}`;

      entries.push({
        id: entryKey,
        entryKey,
        stmtId: stmt.id,
        pdfFile: stmt.filename,
        type: stmt.type || "credit_card",
        include: true,
        date,
        month: date.slice(0, 7),
        card: stmt.bank,
        category: learnedCat || ruleCat,
        taggedBy: learnedCat ? "learned" : "rule",
        merchant,
        amount,
        source: "PDF Statement",
        isCharge: isExtraChargeText(merchant),
        duplicateIgnored: false
      });
    });

    return { entries, creditsSkipped, paymentsSkipped };
  }

  async function applyAiCategorization(entries) {
    const unknowns = entries.filter((e) => e.taggedBy !== "learned" && (!e.category || e.category === "Untagged"));
    if (unknowns.length === 0) return;

    // Try via Apps Script bridge first
    if (config.bridgeUrl) {
      try {
        const res = await callBridge({
          action: "categorize_ai",
          entries: entries.map((e) => ({ merchant: e.merchant, amount: e.amount, card: e.card, category: e.category })),
          geminiKey: config.geminiKey || ""
        });
        if (Array.isArray(res.results)) {
          res.results.forEach((r, i) => {
            if (r && r.category && entries[i]) {
              entries[i].category = r.category;
              entries[i].taggedBy = r.taggedBy || entries[i].taggedBy;
            }
          });
          return;
        }
      } catch (_) {}
    }

    // Fallback: direct Gemini API call if user pasted a Gemini key
    if (config.geminiKey) {
      try {
        const examples = state.learned.slice(-25).map((l) => `${l.merchant} => ${l.category}`).join("\n");
        const itemsText = unknowns.map((e, i) => `${i + 1}. ${e.merchant} (₹${e.amount}, ${e.card})`).join("\n");
        const prompt = [
          "Categorize these Indian personal expenses using EXACT category names:",
          CATEGORIES.join(" | "),
          examples ? `\nUser's past learned examples:\n${examples}` : "",
          "\nRespond ONLY with a JSON array of category strings in the same order:",
          itemsText
        ].join("\n");

        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(config.geminiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { temperature: 0.1 }
            })
          }
        );
        const json = await res.json();
        const raw = json?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        const match = raw.match(/\[[\s\S]*\]/);
        if (match) {
          const arr = JSON.parse(match[0]);
          unknowns.forEach((e, i) => {
            if (CATEGORIES.includes(arr[i])) {
              e.category = arr[i];
              e.taggedBy = "ai";
            }
          });
        }
      } catch (_) {}
    }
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
      errors: [],
      userEditedCategories: new Set()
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
      try {
        lines = await extractLinesFromPdf(blob, manualPw || "");
      } catch (err) {
        if (!isPasswordError(err)) {
          analyzerSession.errors.push(`Could not read "${stmt.filename}": ${err.message || "Error"}`);
          continue;
        }
        let unlocked = false;
        if (!manualPw && savedList.length > 0) {
          for (let i = 0; i < savedList.length; i++) {
            body.innerHTML = `<div class="notice-box">Trying saved password ${i + 1} of ${savedList.length} for <strong>${escapeHtml(stmt.filename)}</strong>…</div>`;
            try {
              lines = await extractLinesFromPdf(blob, savedList[i]);
              analyzerSession.passwords[stmt.id] = savedList[i];
              analyzerSession.unlockNotes.push(`Unlocked "${stmt.filename}" with saved password #${i + 1}.`);
              unlocked = true;
              break;
            } catch (pwErr) {
              if (!isPasswordError(pwErr)) {
                analyzerSession.errors.push(`Could not read "${stmt.filename}": ${pwErr.message}`);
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

    if (analyzerSession.entries.length > 0 && (config.bridgeUrl || config.geminiKey)) {
      body.innerHTML = `<div class="notice-box">Applying your learned history &amp; AI categorization…</div>`;
      await applyAiCategorization(analyzerSession.entries);
    }

    renderAnalyzerPreview();
  }

  function renderAnalyzerPasswordPrompt() {
    const { stmt, wrongPassword, triedCount } = analyzerSession.needsPassword;
    const body = document.getElementById("analyzeBody");
    document.getElementById("analyzeFooter").classList.add("hidden");

    const msg = wrongPassword
      ? "That password didn't open this PDF. Please try another."
      : triedCount > 0
        ? `Tried all ${triedCount} saved password${triedCount === 1 ? "" : "s"} — none opened this PDF. Enter the password below:`
        : "This PDF is password-protected. Used only in memory on your device.";

    body.innerHTML = `
      <div class="pw-prompt-box">
        <strong>Password needed for ${escapeHtml(stmt.filename)}</strong>
        <p style="margin:4px 0 0;font-size:0.8rem;">${msg}</p>
        <div class="pw-prompt-row">
          <input id="pdfPasswordInput" type="password" placeholder="Enter PDF password" />
          <button id="unlockPdfBtn" type="button" class="btn-mini primary">Unlock</button>
        </div>
        <label class="checkbox-row" style="margin-top:8px;">
          <input id="saveNewPwCheckbox" type="checkbox" checked />
          <span>Save this password to my auto-try list</span>
        </label>
      </div>
    `;
    const input = document.getElementById("pdfPasswordInput");
    input.focus();
    const go = () => {
      const val = input.value;
      if (document.getElementById("saveNewPwCheckbox").checked && val.trim()) {
        addSavedPassword(val);
        renderSavedPasswords();
      }
      analyzerSession.passwords[stmt.id] = val;
      runAnalyzerSession();
    };
    document.getElementById("unlockPdfBtn").addEventListener("click", go);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
  }

  function renderAnalyzerPreview() {
    const body = document.getElementById("analyzeBody");
    const footer = document.getElementById("analyzeFooter");
    const included = analyzerSession.entries.filter((e) => e.include);
    const total = included.reduce((s, e) => s + Number(e.amount || 0), 0);
    const charges = included.filter((e) => e.isCharge).reduce((s, e) => s + Number(e.amount || 0), 0);

    let html = `
      <div class="analyze-summary-strip">
        <div class="mini-stat"><div class="mini-stat-label">Items</div><div class="mini-stat-val">${included.length}</div></div>
        <div class="mini-stat"><div class="mini-stat-label">Total Spent</div><div class="mini-stat-val">${formatINR(total)}</div></div>
        <div class="mini-stat"><div class="mini-stat-label">Extra Charges</div><div class="mini-stat-val">${formatINR(charges)}</div></div>
      </div>
    `;
    if (analyzerSession.unlockNotes.length > 0) {
      html += `<div class="notice-box" style="background:var(--paid-soft);color:var(--paid);">${analyzerSession.unlockNotes.map(escapeHtml).join("<br/>")}</div>`;
    }
    if (analyzerSession.creditsSkipped > 0 || analyzerSession.paymentsSkipped > 0) {
      html += `<div class="notice-box">Skipped ${analyzerSession.creditsSkipped} refund/credit line(s) and ${analyzerSession.paymentsSkipped} card bill payment transfer(s).</div>`;
    }
    if (analyzerSession.errors.length > 0) {
      html += `<div class="notice-box" style="background:var(--danger-soft);color:var(--danger);">${analyzerSession.errors.map(escapeHtml).join("<br/>")}</div>`;
    }

    if (analyzerSession.entries.length === 0) {
      html += `<div class="empty-state">No standard transaction rows matched automatically in this PDF.</div>`;
      footer.classList.add("hidden");
    } else {
      footer.classList.remove("hidden");
      html += `<div id="previewList"></div>`;
    }
    body.innerHTML = html;

    const listEl = document.getElementById("previewList");
    if (!listEl) return;
    analyzerSession.entries.forEach((entry, idx) => {
      const badgeClass = entry.taggedBy === "learned" ? "learned" : entry.taggedBy === "ai" ? "ai" : "rule";
      const badgeText = entry.taggedBy === "learned" ? "Learned" : entry.taggedBy === "ai" ? "AI" : "Rule";
      const row = document.createElement("div");
      row.className = "preview-item";
      row.innerHTML = `
        <input type="checkbox" ${entry.include ? "checked" : ""} style="margin-top:3px;accent-color:var(--primary);" />
        <div class="preview-item-info">
          <div class="preview-merchant">
            ${escapeHtml(entry.merchant)}
            ${entry.isCharge ? '<span class="tag-pill charge">Fee</span>' : ""}
            <span class="tag-pill ${badgeClass}">${badgeText}</span>
          </div>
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
        entry.taggedBy = "learned";
        analyzerSession.userEditedCategories.add(idx);
      });
      listEl.appendChild(row);
    });
  }

  async function commitAnalyzerToSummaryAndSheet() {
    if (!analyzerSession) return;
    const btn = document.getElementById("commitAnalyzeBtn");
    btn.disabled = true;
    btn.textContent = "Saving…";

    const toAdd = analyzerSession.entries.filter((e) => e.include);
    const learnedToSave = [];

    analyzerSession.entries.forEach((e, idx) => {
      if (analyzerSession.userEditedCategories.has(idx) && e.category !== "Untagged") {
        upsertLearnedLocal(e.merchant, e.category);
        learnedToSave.push({ merchant: e.merchant, category: e.category });
      }
    });

    const existingKeys = new Set(state.transactions.map((t) => t.entryKey || t.id));
    toAdd.forEach(({ include, stmtId, taggedBy, ...rest }) => {
      if (!existingKeys.has(rest.entryKey)) {
        state.transactions.push(rest);
        existingKeys.add(rest.entryKey);
      }
    });

    const analyzedIds = analyzerSession.stmts.map((s) => s.id);
    state.statements.forEach((s) => {
      if (analyzedIds.includes(s.id)) s.analyzed = true;
    });

    if (toAdd.length > 0) selectedMonth = toAdd[0].date.slice(0, 7);
    saveState();

    let sheetMsg = "";
    if (config.bridgeUrl && toAdd.length > 0) {
      try {
        const res = await callBridge({
          action: "export_entries",
          entries: toAdd,
          analyzedIds,
          learned: learnedToSave
        });
        sheetMsg = ` Exported ${res.addedCount} new row(s) to Google Sheet.`;
      } catch (err) {
        sheetMsg = ` (Sheet export failed: ${err.message})`;
      }
    }

    btn.disabled = false;
    btn.textContent = "Save & Export to Sheet";
    document.getElementById("analyzeModalBackdrop").classList.add("hidden");
    analyzerSession = null;
    selectedStmtIds.clear();
    switchTab("summary");
    showBanner(`Saved ${toAdd.length} entries.${sheetMsg}`, "success");
  }

  // --- Event Bindings ---
  document.getElementById("tabSummaryBtn").addEventListener("click", () => switchTab("summary"));
  document.getElementById("tabStatementsBtn").addEventListener("click", () => switchTab("statements"));
  document.getElementById("tabSetupBtn").addEventListener("click", () => switchTab("setup"));
  document.getElementById("goToStatementsBtn").addEventListener("click", () => switchTab("statements"));
  document.getElementById("openSetupBtn").addEventListener("click", () => switchTab("setup"));

  document.getElementById("prevMonthBtn").addEventListener("click", () => {
    selectedMonth = shiftMonth(selectedMonth, -1);
    renderAll();
  });
  document.getElementById("nextMonthBtn").addEventListener("click", () => {
    selectedMonth = shiftMonth(selectedMonth, 1);
    renderAll();
  });
  document.getElementById("clearCardFilterBtn").addEventListener("click", () => {
    selectedCard = null;
    renderSummary();
  });

  document.getElementById("headerRefreshBtn").addEventListener("click", refreshAllFromGmail);
  document.getElementById("refreshStatementsBtn").addEventListener("click", refreshAllFromGmail);

  document.getElementById("exportSummarySheetBtn").addEventListener("click", async () => {
    if (!config.bridgeUrl) {
      showBanner("Connect Apps Script bridge in Rules & Setup first.", "error");
      switchTab("setup");
      return;
    }
    const items = getMonthTxns(selectedMonth).filter((t) => !t.duplicateIgnored);
    if (items.length === 0) {
      showBanner("No entries in this month to export.", "error");
      return;
    }
    try {
      const res = await callBridge({ action: "export_entries", entries: items, analyzedIds: [], learned: state.learned });
      showBanner(`Exported ${res.addedCount} new row(s) to Google Sheet.`, "success");
    } catch (err) {
      showBanner(`Export failed: ${err.message}`, "error");
    }
  });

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
    for (const s of state.statements.filter((x) => selectedStmtIds.has(x.id))) {
      await ensurePdfSavedLocally(s);
    }
    btn.disabled = false;
    btn.textContent = "Save PDFs";
    renderStatements();
  });
  document.getElementById("bulkZipBtn").addEventListener("click", () => {
    exportStatementsAsZip(state.statements.filter((x) => selectedStmtIds.has(x.id)), "selected_statements.zip", false);
  });
  document.getElementById("bulkAnalyzeBtn").addEventListener("click", () => {
    const list = state.statements.filter((x) => selectedStmtIds.has(x.id));
    if (list.length > 0) openAnalyzerForStatements(list);
  });
  document.getElementById("bulkClearBtn").addEventListener("click", () => {
    selectedStmtIds.clear();
    renderStatements();
  });

  // Passwords
  const addPw = () => {
    const input = document.getElementById("newPdfPasswordInput");
    const val = input.value.trim();
    if (!val) return;
    addSavedPassword(val);
    input.value = "";
    renderSavedPasswords();
  };
  document.getElementById("addPdfPasswordBtn").addEventListener("click", addPw);
  document.getElementById("newPdfPasswordInput").addEventListener("keydown", (e) => { if (e.key === "Enter") addPw(); });
  document.getElementById("togglePwListBtn").addEventListener("click", () => {
    showSavedPasswords = !showSavedPasswords;
    renderSavedPasswords();
  });
  document.getElementById("clearAllPwBtn").addEventListener("click", () => {
    if (confirm("Clear all saved PDF passwords?")) {
      savePasswords([]);
      showSavedPasswords = false;
      renderSavedPasswords();
    }
  });

  // Setup & Bridge
  document.getElementById("saveBridgeBtn").addEventListener("click", async () => {
    config.bridgeUrl = document.getElementById("bridgeUrlInput").value.trim();
    config.bridgeSecret = document.getElementById("bridgeSecretInput").value.trim();
    config.geminiKey = document.getElementById("geminiKeyInput").value.trim();
    saveConfig();
    const resEl = document.getElementById("bridgeTestResult");
    if (!config.bridgeUrl) {
      resEl.textContent = "Saved Gemini key locally. Paste an Apps Script URL to connect Gmail & Sheets.";
      updateBridgeBadges();
      return;
    }
    resEl.textContent = "Testing connection…";
    try {
      const ping = await callBridge({ action: "ping" });
      if (config.geminiKey) {
        await callBridge({ action: "save_gemini_key", geminiKey: config.geminiKey }).catch(() => {});
      }
      resEl.textContent = `Connected! Sheet: "${ping.sheetName}" · ${ping.rulesCount} active rule(s).`;
      updateBridgeBadges();
      showBanner("Connected to Google Apps Script bridge!", "success");
    } catch (err) {
      resEl.textContent = `Connection failed: ${err.message}`;
      showBanner("Could not reach Apps Script URL.", "error");
    }
  });

  document.getElementById("syncFromSheetBtn").addEventListener("click", async () => {
    try {
      await syncDataFromSheetSilent();
      renderAll();
      showBanner("Synced latest entries & learned categories from Google Sheet.", "success");
    } catch (err) {
      showBanner(`Sync failed: ${err.message}`, "error");
    }
  });

  document.getElementById("addRuleBtn").addEventListener("click", () => {
    state.rules.push({
      id: "rule_" + Date.now(),
      bank: "New Bank",
      type: "credit_card",
      enabled: true,
      query: 'has:attachment filename:pdf statement'
    });
    saveState();
    renderSetup();
  });

  document.getElementById("saveRulesBtn").addEventListener("click", async () => {
    saveState();
    if (config.bridgeUrl) {
      try {
        await callBridge({ action: "save_rules", rules: state.rules });
        showBanner("Rules saved locally & synced to Google Apps Script!", "success");
      } catch (err) {
        showBanner(`Saved locally, bridge sync failed: ${err.message}`, "error");
      }
    } else {
      showBanner("Rules saved locally on this device.", "success");
    }
  });

  document.getElementById("addLearnedBtn").addEventListener("click", () => {
    const merchant = document.getElementById("learnedMerchantInput").value.trim();
    const category = document.getElementById("learnedCategorySelect").value;
    if (!merchant) return;
    upsertLearnedLocal(merchant, category);
    document.getElementById("learnedMerchantInput").value = "";
    saveState();
    if (config.bridgeUrl) {
      callBridge({ action: "save_learned", items: [{ merchant, category }] }).catch(() => {});
    }
    renderSetup();
    showBanner(`Learned: "${merchant}" → ${category}`, "success");
  });

  // Analyzer Modal
  document.getElementById("closeAnalyzeModalBtn").addEventListener("click", () => {
    document.getElementById("analyzeModalBackdrop").classList.add("hidden");
    analyzerSession = null;
  });
  document.getElementById("cancelAnalyzeBtn").addEventListener("click", () => {
    document.getElementById("analyzeModalBackdrop").classList.add("hidden");
    analyzerSession = null;
  });
  document.getElementById("commitAnalyzeBtn").addEventListener("click", commitAnalyzerToSummaryAndSheet);

  renderAll();
})();
