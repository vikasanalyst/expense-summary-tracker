/**
 * Save Bank & Credit Card Statement PDFs to Google Drive (Month-Wise Folders)
 *
 * Features:
 * - Uses exact verified .bank.in sender + subject + PDF attachment rules
 * - Keeps PDFs untouched (password-protected as received)
 * - Smartly renames each PDF with Bank/Card + Statement Period + _P-<password>.pdf
 * - Logs every saved PDF into a "My Statements Index" Google Sheet
 * - Skips duplicates automatically (safe to run daily, weekly, or monthly)
 *
 * ONE-TIME SETUP (in your own laptop browser):
 * 1. Go to https://script.google.com -> New project
 * 2. Paste this entire file into Code.gs
 * 3. Fill in the MY_INFO values below PRIVATELY (never share or commit them!)
 * 4. Click Save, then select function "saveStatementsToDrive" and click Run
 *    (Authorize Gmail, Google Drive, and Google Sheets once)
 * 5. To run automatically forever (no laptop needed):
 *    - Left sidebar -> Triggers (clock icon) -> + Add Trigger
 *    - Function: saveStatementsToDrive
 *    - Event source: Time-driven
 *    - Type: Day timer (or Week timer / Month timer -> 1st of month)
 *    - Save!
 */

// ====== 1. FILL THIS IN PRIVATELY INSIDE script.google.com ======
const MY_INFO = {
  NAME_FIRST4_LOWER: "xxxx",     // e.g. "vika" (first 4 letters, lowercase)
  NAME_FIRST4_UPPER: "XXXX",     // e.g. "VIKA" (first 4 letters, UPPERCASE)
  DOB_DDMM: "DDMM",              // e.g. "0709" (Day + Month, no slash)
  PNB_CUST_ID: "000000000",      // 9-digit PNB Customer ID (leading 0 if shorter)
  HDFC_CUST_ID: "",              // Optional: HDFC Bank Customer ID
  AXIS_LAST4: "",                // Optional: Last 4 digits of Axis card (if not using DOB)
  HDFC_CC_LAST4: ""              // Optional: Last 4 digits of HDFC card (if used)
};

// ====== 2. DRIVE FOLDER & SEARCH SETTINGS ======
const ROOT_FOLDER_NAME = "My Statements";
const INDEX_SHEET_NAME = "My Statements Index";
const LOOKBACK_DAYS = 90;        // First run looks back 90 days; duplicates are always skipped

// ====== 3. EXACT BANK & CARD SEARCH RULES ======
const RULES = [
  {
    id: "hdfc_swiggy_cc",
    label: "HDFC_Swiggy_CC",
    bank: "HDFC Swiggy Credit Card",
    query: 'has:attachment filename:pdf from:Emailstatements.cards@hdfcbank.bank.in statement',
    passwordFn: () => MY_INFO.NAME_FIRST4_LOWER + (MY_INFO.HDFC_CC_LAST4 || MY_INFO.DOB_DDMM),
    passwordHint: "First 4 letters + DDMM of DOB (or last 4 card digits)"
  },
  {
    id: "hdfc_bank",
    label: "HDFC_Bank",
    bank: "HDFC Bank Account",
    query: 'has:attachment filename:pdf (from:hdfcbank.bank.in OR from:hdfcbank.net) ("Account Statement" OR "Email Statement") -from:Emailstatements.cards@hdfcbank.bank.in',
    passwordFn: () => MY_INFO.HDFC_CUST_ID,
    passwordHint: "HDFC Customer ID"
  },
  {
    id: "icici_cc",
    label: "ICICI_CC",
    bank: "ICICI Credit Card",
    query: 'has:attachment filename:pdf from:credit_cards@icici.bank.in "Credit Card Statement"',
    passwordFn: () => MY_INFO.NAME_FIRST4_LOWER + MY_INFO.DOB_DDMM,
    passwordHint: "First 4 letters (lowercase) + DDMM of DOB"
  },
  {
    id: "icici_bank",
    label: "ICICI_Bank",
    bank: "ICICI Bank Account",
    query: 'has:attachment filename:pdf from:estatement@icici.bank.in "ICICI Bank Statement"',
    passwordFn: () => MY_INFO.NAME_FIRST4_LOWER + MY_INFO.DOB_DDMM,
    passwordHint: "First 4 letters (lowercase) + DDMM of DOB"
  },
  {
    id: "pnb_bank",
    label: "PNB_Bank",
    bank: "PNB Bank Account",
    query: 'has:attachment filename:pdf from:pnbmail.bank.in "PNB Account Statement"',
    passwordFn: () => MY_INFO.PNB_CUST_ID,
    passwordHint: "9-digit Customer ID (leading 0 if shorter)"
  },
  {
    id: "axis_cc",
    label: "Axis_CC",
    bank: "Axis Credit Card",
    query: 'has:attachment filename:pdf from:cc.statements@axis.bank.in "Credit Card Statement"',
    passwordFn: () => MY_INFO.NAME_FIRST4_UPPER + (MY_INFO.DOB_DDMM || MY_INFO.AXIS_LAST4),
    passwordHint: "First 4 letters (UPPERCASE) + DDMM of DOB (or last 4 card digits)"
  },
  {
    id: "idfc_cc",
    label: "IDFC_First_CC",
    bank: "IDFC First Credit Card",
    query: 'has:attachment filename:pdf from:statement@idfcfirst.bank.in "Credit Card Statement"',
    passwordFn: () => MY_INFO.DOB_DDMM,
    passwordHint: "DOB in DDMM format (no slash)"
  },
  {
    id: "indusind_cc",
    label: "IndusInd_CC",
    bank: "IndusInd Credit Card",
    query: 'has:attachment filename:pdf from:creditcard.estatements@indusind.com "Credit Card statement"',
    passwordFn: () => MY_INFO.NAME_FIRST4_LOWER + MY_INFO.DOB_DDMM,
    passwordHint: "First 4 letters (lowercase) + DDMM of DOB"
  },
  {
    id: "au_cc",
    label: "AU_CC",
    bank: "AU Small Finance Credit Card",
    query: 'has:attachment filename:pdf (from:au.bank.in OR from:aubank.in) statement -from:cred.club',
    passwordFn: () => MY_INFO.NAME_FIRST4_LOWER + MY_INFO.DOB_DDMM,
    passwordHint: "First 4 letters + DDMM of DOB"
  }
];

function saveStatementsToDrive() {
  const rootFolder = getOrCreateFolder_(DriveApp.getRootFolder(), ROOT_FOLDER_NAME);
  const sheet = getOrCreateIndexSheet_(rootFolder);
  const existingKeys = getExistingMessageKeys_(sheet);

  const afterDate = new Date();
  afterDate.setDate(afterDate.getDate() - LOOKBACK_DAYS);
  const afterStr = Utilities.formatDate(afterDate, Session.getScriptTimeZone(), "yyyy/MM/dd");

  let savedCount = 0;

  RULES.forEach(function (rule) {
    const query = rule.query + " after:" + afterStr;
    const threads = GmailApp.search(query, 0, 30);

    threads.forEach(function (thread) {
      thread.getMessages().forEach(function (msg) {
        const msgId = msg.getId();
        const atts = msg.getAttachments({ includeInlineImages: false, includeAttachments: true });

        atts.forEach(function (att, idx) {
          const origName = att.getName() || "statement.pdf";
          const isPdf = att.getContentType() === "application/pdf" || origName.toLowerCase().endsWith(".pdf");
          if (!isPdf) return;

          const uniqueKey = msgId + "_" + idx;
          if (existingKeys.has(uniqueKey)) return;

          const msgDate = msg.getDate();
          const monthFolderName = Utilities.formatDate(msgDate, Session.getScriptTimeZone(), "yyyy-MM");
          const monthFolder = getOrCreateFolder_(rootFolder, monthFolderName);

          const subject = msg.getSubject() || "";
          const periodLabel = extractPeriodLabel_(subject, msgDate);
          const pw = String(rule.passwordFn() || "").trim();
          const pwSuffix = pw ? ("_P-" + sanitizeFilenamePart_(pw)) : "";
          const newFilename = rule.label + "__" + periodLabel + pwSuffix + ".pdf";

          const blob = att.copyBlob().setName(newFilename);
          const file = monthFolder.createFile(blob);

          sheet.appendRow([
            monthFolderName,
            Utilities.formatDate(msgDate, Session.getScriptTimeZone(), "yyyy-MM-dd"),
            rule.bank,
            periodLabel.replace(/_/g, " "),
            newFilename,
            file.getUrl(),
            rule.passwordHint,
            subject,
            msg.getFrom() || "",
            uniqueKey
          ]);

          existingKeys.add(uniqueKey);
          savedCount++;
        });
      });
    });
  });

  Logger.log("Done. Saved " + savedCount + " new statement PDF(s) to Google Drive -> " + ROOT_FOLDER_NAME);
}

/**
 * Extracts a clean period string from the email subject, e.g.:
 * - "November 18 2026 to December 17 2026" -> "Nov18_to_Dec17_2026"
 * - "14-Nov-26 to 13-Dec-26"               -> "14Nov_to_13Dec_2026"
 * - "December 2026" / "December-2026"      -> "Dec_2026"
 */
function extractPeriodLabel_(subject, fallbackDate) {
  const s = String(subject || "");

  // Case 1: "November 01, 2026 to November 30, 2026" or "November 18 2026 to December 17 2026"
  let m = s.match(/([A-Za-z]{3})[a-z]*\s+(\d{1,2}),?\s+(\d{4})\s+to\s+([A-Za-z]{3})[a-z]*\s+(\d{1,2}),?\s+(\d{4})/i);
  if (m) {
    return cap_(m[1]) + pad2_(m[2]) + "_to_" + cap_(m[4]) + pad2_(m[5]) + "_" + m[6];
  }

  // Case 2: "14-Nov-26 to 13-Dec-26"
  m = s.match(/(\d{1,2})-([A-Za-z]{3})-(\d{2,4})\s+to\s+(\d{1,2})-([A-Za-z]{3})-(\d{2,4})/i);
  if (m) {
    const yr = m[6].length === 2 ? ("20" + m[6]) : m[6];
    return pad2_(m[1]) + cap_(m[2]) + "_to_" + pad2_(m[4]) + cap_(m[5]) + "_" + yr;
  }

  // Case 3: "December 2026" or "December-2026"
  m = s.match(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*[\s\-]+(\d{4})/i);
  if (m) {
    return cap_(m[1]) + "_" + m[2];
  }

  // Fallback: month + year of email date
  return Utilities.formatDate(fallbackDate, Session.getScriptTimeZone(), "MMM_yyyy");
}

function cap_(str) {
  str = String(str || "");
  return str.charAt(0).toUpperCase() + str.slice(1, 3).toLowerCase();
}

function pad2_(n) {
  return String(n).padStart(2, "0");
}

function sanitizeFilenamePart_(str) {
  return String(str || "").replace(/[^a-zA-Z0-9_-]/g, "");
}

function getOrCreateFolder_(parent, name) {
  const iter = parent.getFoldersByName(name);
  if (iter.hasNext()) return iter.next();
  return parent.createFolder(name);
}

function getOrCreateIndexSheet_(rootFolder) {
  const files = rootFolder.getFilesByName(INDEX_SHEET_NAME);
  let ss;
  if (files.hasNext()) {
    ss = SpreadsheetApp.open(files.next());
  } else {
    ss = SpreadsheetApp.create(INDEX_SHEET_NAME);
    const file = DriveApp.getFileById(ss.getId());
    rootFolder.addFile(file);
    DriveApp.getRootFolder().removeFile(file);
  }
  const sheet = ss.getSheets()[0];
  if (sheet.getLastRow() === 0) {
    sheet.appendRow([
      "Month", "Email Date", "Bank / Card", "Statement Period",
      "Filename", "Drive PDF Link", "Password Format",
      "Original Subject", "From", "Unique Key"
    ]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function getExistingMessageKeys_(sheet) {
  const keys = new Set();
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return keys;
  const vals = sheet.getRange(2, 10, lastRow - 1, 1).getValues();
  vals.forEach(function (r) {
    if (r[0]) keys.add(String(r[0]));
  });
  return keys;
}
