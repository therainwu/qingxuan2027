/**
 * 2027 第六屆青年宣教大會（2A）— 報名名單輸出（網路應用程式）
 *
 * 【這支程式做什麼】
 *   部署成「網頁應用程式」後會有一個網址。網址一打開，
 *   就從報名回應試算表讀資料，回傳「遮名後」的報名名單（JSON 格式），
 *   之後青宣網站會讀這個網址來顯示名單。
 *
 * 【輸出長這樣】
 *   {
 *     "total": 2,                         ← 報名總人數
 *     "list": [                           ← 名單（依報名先後排序）
 *       { "name":   "王○明",              ← 遮名姓名
 *         "id4":    "1234",               ← 身分證後 4 碼
 *         "status": "報名成功（已繳費）" } ← 狀態
 *     ]
 *   }
 *   只會輸出這三個欄位，時間戳記、教會、電話、生日、監護人等都不會輸出。
 *
 * 【注意】
 *   - 請貼在「新的」專案（青宣報名名單），不要和「建立報名表單」放在一起。
 *   - 試算表編號不寫在程式裡，要在「專案設定 → 指令碼屬性」新增 SHEET_ID。
 *   - 這個檔案會公開在 GitHub，所以這裡沒有任何真實資料或試算表編號。
 *   - 修改程式後，要「管理部署作業 → 編輯 → 新版本」，網址才會用新程式。
 */

// ===== 共用設定：要讀的工作表和欄位標題（要和試算表第 1 列的字一模一樣） =====
const 工作表名稱 = '表單回覆 1';
const 欄_時間 = '時間戳記';
const 欄_姓名 = '姓名';
const 欄_身分證 = '身分證字號';
const 欄_同意 = '報名名單公開同意';
const 欄_繳費 = '繳費狀態';


// ===== 網址被打開時，Google 會自動執行 doGet =====
function doGet() {
  let 結果;
  try {
    結果 = 整理名單();
  } catch (e) {
    // 出錯時只回傳簡短訊息，不把試算表內容露出去；
    // 詳細原因記在執行記錄裡（只有你自己看得到）
    Logger.log('錯誤：' + e);
    結果 = { error: e.公開訊息 || '讀取名單時發生錯誤' };
  }
  return ContentService
    .createTextOutput(JSON.stringify(結果))
    .setMimeType(ContentService.MimeType.JSON);
}


// ===== 在編輯器裡測試用：選這個函式按「執行」，結果會印在執行記錄 =====
function 測試輸出() {
  Logger.log(JSON.stringify(整理名單(), null, 2));
}


// ===== 主要工作：讀試算表 → 篩選 → 遮名 → 排序 =====
function 整理名單() {

  // ---------- 1. 從指令碼屬性拿試算表編號 ----------
  const sheetId = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (!sheetId) 丟出錯誤('尚未設定 SHEET_ID');

  // ---------- 2. 打開試算表，找到回應工作表 ----------
  const ss = SpreadsheetApp.openById(sheetId);
  let sheet = ss.getSheetByName(工作表名稱);
  if (!sheet) {
    // 工作表改過名字的話，改找「和表單連結的那張」
    sheet = ss.getSheets().find(function (s) { return s.getFormUrl(); });
  }
  if (!sheet) 丟出錯誤('找不到表單回覆工作表');

  // 一次把整張表讀進來（比一格一格讀快很多）
  const 全部資料 = sheet.getDataRange().getValues();
  if (全部資料.length < 2) return { total: 0, list: [] }; // 只有標題列 = 還沒人報名

  // ---------- 3. 用第 1 列的標題找出每個欄位在第幾欄 ----------
  const 標題列 = 全部資料[0].map(function (h) { return String(h).trim(); });
  const 位置 = {
    時間: 標題列.indexOf(欄_時間),
    姓名: 標題列.indexOf(欄_姓名),
    身分證: 標題列.indexOf(欄_身分證),
    同意: 標題列.indexOf(欄_同意),
    繳費: 標題列.indexOf(欄_繳費)
  };
  // indexOf 找不到會是 -1
  if (位置.時間 === -1) 位置.時間 = 0; // 時間戳記一定在第一欄
  if (位置.姓名 === -1 || 位置.身分證 === -1 || 位置.同意 === -1) {
    丟出錯誤('試算表欄位標題對不上');
  }
  // 「繳費狀態」欄找不到也沒關係，全部當作尚未繳費

  // ---------- 4. 一列一列整理 ----------
  let 總人數 = 0;
  const 名單 = [];

  for (let i = 1; i < 全部資料.length; i++) { // i = 1 表示跳過標題列
    const 列 = 全部資料[i];
    const 姓名 = String(列[位置.姓名]).trim();
    if (!姓名) continue; // 姓名空白 = 空白列，跳過

    總人數++; // 有效報名就算一個人

    // 沒勾「同意公開」的人不放進名單
    const 同意 = String(列[位置.同意]);
    if (同意.indexOf('同意') === -1) continue;

    // 繳費狀態：只有「已繳費」算已繳費，其他（含空白）都是尚未繳費
    const 繳費 = 位置.繳費 === -1 ? '' : String(列[位置.繳費]).trim();
    const 狀態 = 繳費 === '已繳費' ? '報名成功（已繳費）' : '報名成功（尚未繳費）';

    // 身分證：去掉空白後取最後 4 碼
    const 身分證 = String(列[位置.身分證]).replace(/\s/g, '');

    名單.push({
      排序用時間: 取時間(列[位置.時間]),
      排序用列號: i,
      name: 遮名(姓名),
      id4: 身分證.slice(-4),
      status: 狀態
    });
  }

  // ---------- 5. 依報名先後排序（時間一樣就照試算表裡的順序） ----------
  名單.sort(function (a, b) {
    return (a.排序用時間 - b.排序用時間) || (a.排序用列號 - b.排序用列號);
  });

  // ---------- 6. 只留下要公開的三個欄位 ----------
  const 公開名單 = 名單.map(function (p) {
    return { name: p.name, id4: p.id4, status: p.status };
  });

  return { total: 總人數, list: 公開名單 };
}


// ===== 小幫手：遮名 =====
// 三個字以上：第一個字＋○＋最後一個字（王小明 → 王○明，歐陽小明 → 歐○明）
// 兩個字：首字＋○（王明 → 王○）
// 一個字：○
// 中間不管幾個字都只放一個 ○，別人就看不出名字有幾個字
function 遮名(姓名) {
  const 字 = Array.from(姓名.trim()); // Array.from 一個字一個字切，罕見字也不會切壞
  if (字.length >= 3) return 字[0] + '○' + 字[字.length - 1];
  if (字.length === 2) return 字[0] + '○';
  return '○';
}


// ===== 小幫手：把時間戳記變成數字，方便比大小 =====
// 讀不到時間的話回傳很大的數字，排到最後面
function 取時間(值) {
  if (值 instanceof Date) return 值.getTime();
  const t = new Date(值).getTime();
  return isNaN(t) ? Number.MAX_SAFE_INTEGER : t;
}


// ===== 小幫手：丟出「可以公開」的錯誤訊息 =====
// 這些訊息不含任何資料，可以直接顯示給網站訪客
function 丟出錯誤(訊息) {
  const e = new Error(訊息);
  e.公開訊息 = 訊息;
  throw e;
}
