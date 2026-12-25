/**
 * Expense Summary Tracker — Google Apps Script Bridge (Option A: Login Once)
 *
 * Setup (one time, in your laptop browser):
 * 1. Go to https://script.google.com -> New project
 * 2. Paste this entire file into Code.gs and save.
 * 3. (Optional) Create a blank Google Sheet and copy its ID from the URL,
 *    OR leave SHEET_ID blank and this script will auto-create one on first run.
 * 4. Click Deploy -> New deployment -> Select type: Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Authorize Gmail + Google Sheets ONCE.
 * 6. Copy the Web App URL (ending in /exec) and paste it into your app's
 *    "Rules & Setup" tab.
 *
 * Optional Script Properties (Project Settings -> Script Properties):
 * - SHEET_ID       : Existing Google Sheet ID (auto-created if empty)
 * - GEMINI_API_KEY : Free Gemini API key from https://aistudio.google.com/apikey
 * - BRIDGE_SECRET  : Optional passphrase required on every request
 */

const PROP_SHEET_ID = "SHEET_ID";
const PROP_RULES = "BANK_RULES_JSON";
const PROP_GEMINI_KEY = "GEMINI_API_KEY";
const PROP_SECRET = "BRIDGE_SECRET";
const PROP_LAST_REFRESH = "LAST_REFRESH_ISO";

const TAB_EXPENSES = "Expenses";
const TAB_STATEMENTS = "Statements";
const TAB_LEARNED = "LearnedCategories";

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

function doGet(e) {
  return handleRequest_(e.parameter || {}, {});
}

function doPost(e) {
  let body = {};
  try {
    if (e.postData && e.postData.contents) {
      body = JSON.parse(e.postData.contents);
    }
  } catch (err) {
    return jsonResponse_({ ok: false, error: "Invalid JSON body" });
  }
  return handleRequest_(e.parameter || {}, body);
}

function handleRequest_(params, body) {
  try {
    const action = body.action || params.action || "ping";
    const props = PropertiesService.getScriptProperties();
    const expectedSecret = props.getProperty(PROP_SECRET) || "";
    const providedSecret = body.secret || params.secret || "";

    if (expectedSecret && expectedSecret !== providedSecret) {
      return jsonResponse_({ ok: false, error: "Invalid bridge secret" });
    }

    switch (action) {
      case "ping":
        return handlePing_();
      case "get_rules":
        return jsonResponse_({ ok: true, rules: getRules_() });
      case "save_rules":
        return handleSaveRules_(body.rules);
      case "refresh_statements":
        return handleRefreshStatements_(body.afterDate || params.afterDate || "");
      case "get_pdf":
        return handleGetPdf_(body.messageId || params.messageId, body.filename || params.filename);
      case "get_data":
        return handleGetData_();
      case "categorize_ai":
        return handleCategorizeAi_(body.entries || [], body.geminiKey || "");
      case "export_entries":
        return handleExportEntries_(body.entries || [], body.analyzedIds || [], body.learned || []);
      case "save_learned":
        return handleSaveLearned_(body.items || []);
      case "save_gemini_key":
        if (typeof body.geminiKey === "string") {
          props.setProperty(PROP_GEMINI_KEY, body.geminiKey.trim());
        }
        return jsonResponse_({ ok: true, hasGeminiKey: Boolean(props.getProperty(PROP_GEMINI_KEY)) });
      default:
        return jsonResponse_({ ok: false, error: "Unknown action: " + action });
    }
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getOrCreateSpreadsheet_() {
  const props = PropertiesService.getScriptProperties();
  let sheetId = props.getProperty(PROP_SHEET_ID);
  let ss = null;
  if (sheetId) {
    try {
      ss = SpreadsheetApp.openById(sheetId);
    } catch (e) {
      ss = null;
    }
  }
  if (!ss) {
    ss = SpreadsheetApp.create("My Expense Statements & Summary");
    props.setProperty(PROP_SHEET_ID, ss.getId());
  }

  ensureTab_(ss, TAB_EXPENSES, [
    "Date", "Month", "Bank / Card", "Type", "Merchant", "Amount",
    "Category", "Extra Charge", "PDF File", "Source", "Entry Key"
  ]);
  ensureTab_(ss, TAB_STATEMENTS, [
    "ID", "Message ID", "Month", "Date", "Bank / Card", "Type",
    "Filename", "Size", "Subject", "From", "Snippet", "Analyzed"
  ]);
  ensureTab_(ss, TAB_LEARNED, [
    "Merchant Key", "Merchant Example", "Category", "Updated At"
  ]);

  return ss;
}

function ensureTab_(ss, name, headers) {
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
  }
  if (sh.getLastRow() === 0) {
    sh.appendRow(headers);
    sh.setFrozenRows(1);
  }
  return sh;
}

function getRules_() {
  const raw = PropertiesService.getScriptProperties().getProperty(PROP_RULES);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch (e) {}
  }
  return DEFAULT_RULES;
}

function handleSaveRules_(rules) {
  if (!Array.isArray(rules)) {
    return jsonResponse_({ ok: false, error: "Rules must be an array" });
  }
  PropertiesService.getScriptProperties().setProperty(PROP_RULES, JSON.stringify(rules));
  return jsonResponse_({ ok: true, count: rules.length });
}

function handlePing_() {
  const props = PropertiesService.getScriptProperties();
  const ss = getOrCreateSpreadsheet_();
  return jsonResponse_({
    ok: true,
    sheetUrl: ss.getUrl(),
    sheetName: ss.getName(),
    lastRefresh: props.getProperty(PROP_LAST_REFRESH) || "",
    hasGeminiKey: Boolean(props.getProperty(PROP_GEMINI_KEY)),
    rulesCount: getRules_().filter(function (r) { return r.enabled !== false; }).length
  });
}

function handleRefreshStatements_(afterDate) {
  const ss = getOrCreateSpreadsheet_();
  const sh = ss.getSheetByName(TAB_STATEMENTS);
  const existingRows = sh.getDataRange().getValues();
  const existingIds = new Set();
  for (let i = 1; i < existingRows.length; i++) {
    existingIds.add(String(existingRows[i][0]));
  }

  const rules = getRules_().filter(function (r) { return r.enabled !== false && r.query; });
  const dateClause = afterDate ? (" after:" + afterDate.replace(/-/g, "/")) : "";
  const added = [];

  rules.forEach(function (rule) {
    const q = rule.query + dateClause;
    const threads = GmailApp.search(q, 0, 30);
    threads.forEach(function (thread) {
      const messages = thread.getMessages();
      messages.forEach(function (msg) {
        const msgId = msg.getId();
        const atts = msg.getAttachments({ includeInlineImages: false, includeAttachments: true });
        atts.forEach(function (att, idx) {
          const fname = att.getName() || "statement.pdf";
          const isPdf = att.getContentType() === "application/pdf" || fname.toLowerCase().endsWith(".pdf");
          if (!isPdf) return;

          const id = "gm_" + msgId + "_" + idx;
          if (existingIds.has(id)) return;
          existingIds.add(id);

          const dt = msg.getDate();
          const isoDate = Utilities.formatDate(dt, Session.getScriptTimeZone(), "yyyy-MM-dd");
          const month = isoDate.slice(0, 7);
          const snippet = (msg.getPlainBody() || "").replace(/\s+/g, " ").trim().slice(0, 220);

          const row = [
            id,
            msgId,
            month,
            isoDate,
            rule.bank,
            rule.type || "credit_card",
            fname,
            att.getSize(),
            msg.getSubject() || "",
            msg.getFrom() || "",
            snippet,
            "No"
          ];
          sh.appendRow(row);
          added.push(rowToStatement_(row));
        });
      });
    });
  });

  const nowIso = new Date().toISOString();
  PropertiesService.getScriptProperties().setProperty(PROP_LAST_REFRESH, nowIso);

  return jsonResponse_({
    ok: true,
    addedCount: added.length,
    lastRefresh: nowIso,
    sheetUrl: ss.getUrl(),
    statements: readStatements_(sh)
  });
}

function rowToStatement_(r) {
  return {
    id: String(r[0]),
    source: "gmail",
    gmailMessageId: String(r[1]),
    month: String(r[2]),
    date: String(r[3]),
    bank: String(r[4]),
    type: String(r[5] || "credit_card"),
    filename: String(r[6]),
    size: Number(r[7] || 0),
    subject: String(r[8] || ""),
    emailFrom: String(r[9] || ""),
    emailSnippet: String(r[10] || ""),
    analyzed: String(r[11]).toLowerCase() === "yes"
  };
}

function readStatements_(sh) {
  const rows = sh.getDataRange().getValues();
  const out = [];
  for (let i = 1; i < rows.length; i++) {
    if (!rows[i][0]) continue;
    out.push(rowToStatement_(rows[i]));
  }
  return out;
}

function handleGetPdf_(messageId, filename) {
  if (!messageId) return jsonResponse_({ ok: false, error: "Missing messageId" });
  const msg = GmailApp.getMessageById(messageId);
  if (!msg) return jsonResponse_({ ok: false, error: "Message not found" });
  const atts = msg.getAttachments({ includeInlineImages: false, includeAttachments: true });
  let target = null;
  for (let i = 0; i < atts.length; i++) {
    if (filename && atts[i].getName() === filename) {
      target = atts[i];
      break;
    }
    if (!target && (atts[i].getContentType() === "application/pdf" || (atts[i].getName() || "").toLowerCase().endsWith(".pdf"))) {
      target = atts[i];
    }
  }
  if (!target) return jsonResponse_({ ok: false, error: "PDF attachment not found" });
  return jsonResponse_({
    ok: true,
    filename: target.getName(),
    size: target.getSize(),
    base64: Utilities.base64Encode(target.getBytes())
  });
}

function normalizeMerchant_(str) {
  return String(str || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function readLearned_(sh) {
  const rows = sh.getDataRange().getValues();
  const list = [];
  for (let i = 1; i < rows.length; i++) {
    if (!rows[i][0] || !rows[i][2]) continue;
    list.push({
      key: String(rows[i][0]),
      merchant: String(rows[i][1] || rows[i][0]),
      category: String(rows[i][2]),
      updatedAt: String(rows[i][3] || "")
    });
  }
  return list;
}

function upsertLearned_(sh, items) {
  if (!Array.isArray(items) || items.length === 0) return;
  const rows = sh.getDataRange().getValues();
  const keyToRow = {};
  for (let i = 1; i < rows.length; i++) {
    keyToRow[String(rows[i][0])] = i + 1;
  }
  const now = new Date().toISOString();
  items.forEach(function (it) {
    const key = normalizeMerchant_(it.merchant);
    if (!key || !it.category || it.category === "Untagged") return;
    if (keyToRow[key]) {
      sh.getRange(keyToRow[key], 2, 1, 3).setValues([[it.merchant, it.category, now]]);
    } else {
      sh.appendRow([key, it.merchant, it.category, now]);
      keyToRow[key] = sh.getLastRow();
    }
  });
}

function handleSaveLearned_(items) {
  const ss = getOrCreateSpreadsheet_();
  const sh = ss.getSheetByName(TAB_LEARNED);
  upsertLearned_(sh, items);
  return jsonResponse_({ ok: true, learned: readLearned_(sh) });
}

function handleGetData_() {
  const ss = getOrCreateSpreadsheet_();
  const expRows = ss.getSheetByName(TAB_EXPENSES).getDataRange().getValues();
  const transactions = [];
  for (let i = 1; i < expRows.length; i++) {
    const r = expRows[i];
    if (!r[0] && !r[4]) continue;
    transactions.push({
      id: String(r[10] || ("sh_" + i)),
      date: formatSheetDate_(r[0]),
      month: String(r[1] || ""),
      card: String(r[2] || ""),
      type: String(r[3] || "credit_card"),
      merchant: String(r[4] || ""),
      amount: Number(r[5] || 0),
      category: String(r[6] || "Untagged"),
      isCharge: String(r[7]).toLowerCase() === "yes",
      pdfFile: String(r[8] || ""),
      source: String(r[9] || "Google Sheet"),
      entryKey: String(r[10] || "")
    });
  }
  const statements = readStatements_(ss.getSheetByName(TAB_STATEMENTS));
  const learned = readLearned_(ss.getSheetByName(TAB_LEARNED));
  return jsonResponse_({
    ok: true,
    sheetUrl: ss.getUrl(),
    lastRefresh: PropertiesService.getScriptProperties().getProperty(PROP_LAST_REFRESH) || "",
    rules: getRules_(),
    statements,
    transactions,
    learned
  });
}

function formatSheetDate_(val) {
  if (val instanceof Date) {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), "yyyy-MM-dd");
  }
  return String(val || "");
}

function handleCategorizeAi_(entries, passedKey) {
  const ss = getOrCreateSpreadsheet_();
  const learned = readLearned_(ss.getSheetByName(TAB_LEARNED));
  const learnedMap = {};
  learned.forEach(function (l) { learnedMap[l.key] = l.category; });

  const results = entries.map(function (e) {
    const key = normalizeMerchant_(e.merchant);
    if (learnedMap[key]) {
      return { merchant: e.merchant, category: learnedMap[key], taggedBy: "learned" };
    }
    return { merchant: e.merchant, category: e.category || "Untagged", taggedBy: "rule" };
  });

  const unknownIdx = [];
  results.forEach(function (r, idx) {
    if (r.taggedBy !== "learned" && (!r.category || r.category === "Untagged")) {
      unknownIdx.push(idx);
    }
  });

  const apiKey = (passedKey || PropertiesService.getScriptProperties().getProperty(PROP_GEMINI_KEY) || "").trim();
  if (apiKey && unknownIdx.length > 0) {
    const examples = learned.slice(-25).map(function (l) {
      return l.merchant + " => " + l.category;
    }).join("\n");
    const itemsText = unknownIdx.map(function (i, k) {
      return (k + 1) + ". " + entries[i].merchant + " (₹" + entries[i].amount + ", " + (entries[i].card || "") + ")";
    }).join("\n");

    const prompt = [
      "You are categorizing Indian personal credit card and bank statement expenses.",
      "Allowed categories (use EXACT spelling):",
      CATEGORIES.join(" | "),
      examples ? ("\nUser's past learned examples:\n" + examples) : "",
      "\nClassify these items. Respond ONLY with a valid JSON array of category strings in the exact same order:",
      itemsText
    ].join("\n");

    try {
      const url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=" + encodeURIComponent(apiKey);
      const res = UrlFetchApp.fetch(url, {
        method: "post",
        contentType: "application/json",
        muteHttpExceptions: true,
        payload: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.1 }
        })
      });
      const json = JSON.parse(res.getContentText());
      const rawText = json && json.candidates && json.candidates[0] && json.candidates[0].content && json.candidates[0].content.parts[0]
        ? json.candidates[0].content.parts[0].text
        : "";
      const match = rawText.match(/\[[\s\S]*\]/);
      if (match) {
        const arr = JSON.parse(match[0]);
        unknownIdx.forEach(function (origIdx, k) {
          const cat = arr[k];
          if (CATEGORIES.indexOf(cat) !== -1) {
            results[origIdx].category = cat;
            results[origIdx].taggedBy = "ai";
          }
        });
      }
    } catch (aiErr) {
      // keep fallback category gracefully
    }
  }

  return jsonResponse_({ ok: true, results });
}

function handleExportEntries_(entries, analyzedIds, learnedItems) {
  const ss = getOrCreateSpreadsheet_();
  const expSh = ss.getSheetByName(TAB_EXPENSES);
  const existingRows = expSh.getDataRange().getValues();
  const existingKeys = new Set();
  for (let i = 1; i < existingRows.length; i++) {
    if (existingRows[i][10]) existingKeys.add(String(existingRows[i][10]));
  }

  let added = 0;
  entries.forEach(function (e) {
    const key = e.entryKey || (e.date + "|" + e.card + "|" + Number(e.amount).toFixed(2) + "|" + normalizeMerchant_(e.merchant));
    if (existingKeys.has(key)) return;
    existingKeys.add(key);

    expSh.appendRow([
      e.date || "",
      (e.date || "").slice(0, 7),
      e.card || "",
      e.type || "credit_card",
      e.merchant || "",
      Number(e.amount || 0),
      e.category || "Untagged",
      e.isCharge ? "Yes" : "No",
      e.pdfFile || "",
      e.source || "PDF Statement",
      key
    ]);
    added++;
  });

  if (Array.isArray(analyzedIds) && analyzedIds.length > 0) {
    const stmtSh = ss.getSheetByName(TAB_STATEMENTS);
    const sRows = stmtSh.getDataRange().getValues();
    const idSet = new Set(analyzedIds.map(String));
    for (let i = 1; i < sRows.length; i++) {
      if (idSet.has(String(sRows[i][0]))) {
        stmtSh.getRange(i + 1, 12).setValue("Yes");
      }
    }
  }

  if (Array.isArray(learnedItems) && learnedItems.length > 0) {
    upsertLearned_(ss.getSheetByName(TAB_LEARNED), learnedItems);
  }

  return jsonResponse_({
    ok: true,
    addedCount: added,
    sheetUrl: ss.getUrl()
  });
}
