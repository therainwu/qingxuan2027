/**
 * 2027 第六屆青年宣教大會 — 建立報名表單（個人＋團體，一張表最多 10 位）
 *
 * 【表單長這樣】
 *   第一頁：個人報名還是團體報名？
 *   個人 → 個人報名頁（所屬教會、個人資料、公開同意）→（未滿 18）監護人 → 送出
 *   團體 → 聯絡窗口頁（所屬教會、窗口姓名、窗口手機、公開同意）＋「這次報名幾位？」(1～10)
 *        選 3 位 → 直接跳到「還有 3 位要填」→「還有 2 位」→「最後 1 位」→ 送出
 *   每位報名者如果未滿 18 歲，會多一頁監護人資料，填完再接下一位。
 *   （做法：表單裡排好 10 格，選幾位就從倒數第幾格開始填，所以標題是倒數的。）
 *
 * 【試算表】
 *   - 「表單回覆」分頁：Google 自動寫入的原始資料，一次送出一列（不用動它）。
 *   - 「報名名單」分頁：每次有人送出，程式自動拆成「一人一列」。
 *     繳費狀態在這裡一個人一個人改（下拉選單）。網站名單也是讀這張。
 *
 * 【怎麼用】
 *   1. 貼到新的 Apps Script 專案，上方選「建立報名表單」→ 按「執行」→ 允許權限。
 *   2. 只要執行一次！每按一次就多建一份表單和試算表。
 *   3. 執行記錄會印出表單網址、試算表網址、試算表編號。
 *   4. 這個專案不要刪：「自動拆名單」要靠它在背景執行。
 *
 * 【注意】這個檔案會公開在 GitHub，這裡只放題目和設定，沒有任何真實資料。
 */

// ===== 共用設定 =====
const 最多人數 = 10;
const 表單名稱 = '2027 第六屆青年宣教大會（青宣）報名表';

// 表單最上面的說明（夏雨 12/15 定稿）
const 表單說明 = [
  '📝 報名前，請先準備好',
  '・每位報名者的：身分證字號、出生年月日、電話',
  '・未滿 18 歲的人，還要監護人的：姓名、出生年月日、身分證字號、手機',
  '',
  '👉 怎麼填（每人約 3～5 分鐘）',
  '第 1 步｜選報名方式',
  '　・個人：自己報名',
  '　・團體：教會的聯絡窗口一次幫多人報名（最多 10 位，超過請再填一次）',
  '第 2 步｜照著每一頁填，填完按「繼續」',
  '第 3 步｜最後一頁按「提交」',
  '',
  '✅ 看到「報名成功！」才算完成',
  '完成後，可以到青宣網站查看報名名單（只顯示遮名姓名、身分證後 4 碼）。',
  '',
  '💰 其他詳情請看青宣網站：',
  'https://therainwu.github.io/qingxuan2027/'
].join('\n');
const 試算表名稱 = '2027 第六屆青年宣教大會 報名回應（個人／團體）';
const 名單分頁 = '報名名單';
const 送出訊息 = '報名成功！請回到青宣網站 https://therainwu.github.io/qingxuan2027/ 查看報名名單。';

// 公開同意：'窗口' = 聯絡窗口在第一頁勾一次（代表本表每位都同意）；'每位' = 每位報名者各勾一次
const 同意方式 = '窗口';
const 同意文字_窗口 = '本表每位報名者都同意報名名單以遮名方式公開（只顯示遮名姓名、身分證後 4 碼與繳費狀態）';
const 同意文字_每位 = '同意報名名單以遮名方式公開（只顯示遮名姓名、身分證後 4 碼與繳費狀態）';

const 身分證格式 = '^[A-Za-z][A-Da-d0-9][0-9]{8}$';
const 身分證提示 = '請輸入英文字母開頭、共 10 碼的身分證字號（或居留證號）';

// 「報名名單」分頁的欄位（網站名單程式用標題找欄位，標題不要改）
const 名單欄位 = ['報名時間', '所屬教會', '聯絡窗口', '窗口手機', '姓名', '性別', '出生年月日',
  '身分證字號', '聯絡電話', '已滿18歲', '監護人姓名', '監護人出生年月日', '監護人身分證字號',
  '監護人手機', '公開同意', '繳費狀態'];
const 純文字欄 = ['窗口手機', '身分證字號', '聯絡電話', '監護人身分證字號', '監護人手機'];


// ===== 主程式：選「建立報名表單」→ 執行 =====
function 建立報名表單() {
  const form = FormApp.create(表單名稱);
  form.setCollectEmail(false);
  try { form.setRequireLogin(false); } catch (e) { /* 一般 Gmail 本來就不用登入 */ }
  try { if (typeof form.setPublished === 'function') form.setPublished(true); } catch (e) {
    Logger.log('（提醒）自動發布失敗，請到表單編輯頁右上角按「發布」。');
  }
  form.setConfirmationMessage(送出訊息);
  form.setDescription(表單說明);

  // 記下每一題的編號，之後拆名單用
  const 編號 = { 個人: {}, 窗口: {}, 格: [] };

  // ---------- 第一頁：個人還是團體 ----------
  const 方式題 = form.addMultipleChoiceItem().setTitle('報名方式').setRequired(true);

  // ---------- 個人報名頁 ----------
  const 個人頁 = form.addPageBreakItem().setTitle('個人報名');
  const 人 = 編號.個人;
  人.教會 = form.addTextItem().setTitle('所屬教會').setRequired(true).getId();
  人.姓名 = form.addTextItem().setTitle('姓名').setRequired(true).getId();
  人.性別 = form.addMultipleChoiceItem().setTitle('性別').setChoiceValues(['男', '女']).setRequired(true).getId();
  人.生日 = form.addDateItem().setTitle('出生年月日').setIncludesYear(true).setRequired(true).getId();
  人.身分證 = form.addTextItem().setTitle('身分證字號').setValidation(身分證檢查()).setRequired(true).getId();
  人.電話 = form.addTextItem().setTitle('聯絡電話').setRequired(true).getId();
  人.同意 = form.addCheckboxItem().setTitle('報名名單公開同意')
    .setChoiceValues([同意文字_每位]).setRequired(true).getId();
  const 個人滿18題 = form.addMultipleChoiceItem().setTitle('報名時是否已滿 18 歲？').setRequired(true);
  人.滿18 = 個人滿18題.getId();
  const 個人監護人頁 = form.addPageBreakItem().setTitle('監護人資料')
    .setHelpText('未滿 18 歲的報名者，請填寫監護人資料。');
  人.監姓名 = form.addTextItem().setTitle('監護人姓名').setRequired(true).getId();
  人.監生日 = form.addDateItem().setTitle('監護人出生年月日').setIncludesYear(true).setRequired(true).getId();
  人.監身分證 = form.addTextItem().setTitle('監護人身分證字號').setValidation(身分證檢查()).setRequired(true).getId();
  人.監手機 = form.addTextItem().setTitle('監護人手機').setRequired(true).getId();

  // ---------- 團體：聯絡窗口頁 ----------
  const 窗口頁 = form.addPageBreakItem().setTitle('團體報名：聯絡窗口');
  // 個人的監護人頁填完 → 直接送出（不要接到團體頁）
  窗口頁.setGoToPage(FormApp.PageNavigationType.SUBMIT);
  編號.窗口.教會 = form.addTextItem().setTitle('所屬教會').setRequired(true).getId();
  編號.窗口.姓名 = form.addTextItem().setTitle('聯絡窗口姓名').setRequired(true).getId();
  編號.窗口.手機 = form.addTextItem().setTitle('聯絡窗口手機').setRequired(true).getId();
  if (同意方式 === '窗口') {
    編號.窗口.同意 = form.addCheckboxItem().setTitle('報名名單公開同意')
      .setChoiceValues([同意文字_窗口]).setRequired(true).getId();
  }
  const 人數題 = form.addListItem().setTitle('這次報名幾位？')
    .setHelpText('超過 ' + 最多人數 + ' 位，請送出後再填一次表單').setRequired(true);

  // ---------- 10 格報名者（第 1 格＝還有 10 位 … 第 10 格＝最後 1 位） ----------
  const 報名頁 = [], 監護人頁 = [], 滿18題 = [];
  for (let k = 1; k <= 最多人數; k++) {
    const 剩 = 最多人數 + 1 - k;
    const 頁 = form.addPageBreakItem()
      .setTitle(剩 === 1 ? '最後 1 位：報名者資料' : '還有 ' + 剩 + ' 位要填：報名者資料');
    報名頁.push(頁);

    const 格 = {};
    格.姓名 = form.addTextItem().setTitle('姓名').setRequired(true).getId();
    格.性別 = form.addMultipleChoiceItem().setTitle('性別').setChoiceValues(['男', '女']).setRequired(true).getId();
    格.生日 = form.addDateItem().setTitle('出生年月日').setIncludesYear(true).setRequired(true).getId();
    格.身分證 = form.addTextItem().setTitle('身分證字號').setValidation(身分證檢查()).setRequired(true).getId();
    格.電話 = form.addTextItem().setTitle('聯絡電話').setRequired(true).getId();
    if (同意方式 === '每位') {
      格.同意 = form.addCheckboxItem().setTitle('報名名單公開同意')
        .setChoiceValues([同意文字_每位]).setRequired(true).getId();
    }
    const 題 = form.addMultipleChoiceItem().setTitle('這位報名者是否已滿 18 歲？').setRequired(true);
    格.滿18 = 題.getId();
    滿18題.push(題);

    const 監頁 = form.addPageBreakItem().setTitle('監護人資料')
      .setHelpText('剛剛那位報名者未滿 18 歲，請填寫他的監護人資料。');
    監護人頁.push(監頁);
    格.監姓名 = form.addTextItem().setTitle('監護人姓名').setRequired(true).getId();
    格.監生日 = form.addDateItem().setTitle('監護人出生年月日').setIncludesYear(true).setRequired(true).getId();
    格.監身分證 = form.addTextItem().setTitle('監護人身分證字號').setValidation(身分證檢查()).setRequired(true).getId();
    格.監手機 = form.addTextItem().setTitle('監護人手機').setRequired(true).getId();
    // 監護人頁填完，會照順序接到下一格；最後一格的監護人頁填完就送出

    編號.格.push(格);
  }

  // ---------- 設定跳頁 ----------
  方式題.setChoices([
    方式題.createChoice('個人（自己報名）', 個人頁),
    方式題.createChoice('團體（教會聯絡窗口幫多位報名，最多 10 位）', 窗口頁)
  ]);
  個人滿18題.setChoices([
    個人滿18題.createChoice('是', FormApp.PageNavigationType.SUBMIT),
    個人滿18題.createChoice('否', 個人監護人頁)
  ]);
  // 選 n 位 → 跳到第 (11-n) 格
  const 人數選項 = [];
  for (let n = 1; n <= 最多人數; n++) {
    人數選項.push(人數題.createChoice(n + ' 位', 報名頁[最多人數 - n]));
  }
  人數題.setChoices(人數選項);
  // 已滿 18 → 下一格（最後一格就送出）；未滿 18 → 這一格的監護人頁
  for (let i = 0; i < 最多人數; i++) {
    const 下一步 = i === 最多人數 - 1
      ? 滿18題[i].createChoice('是', FormApp.PageNavigationType.SUBMIT)
      : 滿18題[i].createChoice('是', 報名頁[i + 1]);
    滿18題[i].setChoices([下一步, 滿18題[i].createChoice('否', 監護人頁[i])]);
  }

  // ---------- 試算表 ----------
  const ss = SpreadsheetApp.create(試算表名稱);
  form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());
  Utilities.sleep(3000);
  SpreadsheetApp.flush();

  // 「報名名單」分頁：一人一列
  const 名單 = ss.insertSheet(名單分頁, 0);
  名單.getRange(1, 1, 1, 名單欄位.length).setValues([名單欄位]).setFontWeight('bold');
  名單.setFrozenRows(1);
  const 列數 = 名單.getMaxRows() - 1;
  純文字欄.forEach(function (欄名) {
    名單.getRange(2, 名單欄位.indexOf(欄名) + 1, 列數, 1).setNumberFormat('@');
  });
  名單.getRange(2, 名單欄位.indexOf('繳費狀態') + 1, 列數, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(['已繳費', '尚未繳費'], true)
      .setAllowInvalid(false).build());
  // 刪掉空白的「工作表1」
  ss.getSheets().forEach(function (s) {
    if (s.getName() !== 名單分頁 && !s.getFormUrl()) ss.deleteSheet(s);
  });

  // ---------- 記下設定，並裝上「送出就自動拆名單」 ----------
  PropertiesService.getScriptProperties().setProperties({
    SHEET_ID: ss.getId(),
    ITEM_IDS: JSON.stringify(編號)
  });
  ScriptApp.newTrigger('自動拆名單').forForm(form).onFormSubmit().create();

  Logger.log('✅ 建立完成！');
  Logger.log('表單填寫網址（放到網站）：' + form.getPublishedUrl());
  Logger.log('表單編輯網址：' + form.getEditUrl());
  Logger.log('試算表網址：' + ss.getUrl());
  Logger.log('試算表編號（貼到名單程式的 SHEET_ID）：' + ss.getId());
}


// ===== 已經建好的表單，要改名稱或說明時：改上面的文字 → 選這個函式 → 執行 =====
// ⚠ 程式只能寫純文字：執行後，表單說明裡手動加的粗體會消失，要到表單編輯頁重新加粗。
function 更新表單文字() {
  const 觸發器 = ScriptApp.getProjectTriggers().filter(function (t) {
    return t.getHandlerFunction() === '自動拆名單';
  })[0];
  if (!觸發器) throw new Error('找不到表單（自動拆名單的觸發器不見了）');
  const form = FormApp.openById(觸發器.getTriggerSourceId());
  form.setTitle(表單名稱).setDescription(表單說明);
  Logger.log('✅ 已更新：' + form.getTitle());
}


// ===== 有人送出表單時自動執行：把這一次送出拆成一人一列 =====
function 自動拆名單(e) {
  const 設定 = PropertiesService.getScriptProperties();
  const 編號 = JSON.parse(設定.getProperty('ITEM_IDS'));
  const 名單 = SpreadsheetApp.openById(設定.getProperty('SHEET_ID')).getSheetByName(名單分頁);

  // 題目編號 → 答案
  const 答案 = {};
  e.response.getItemResponses().forEach(function (r) {
    const v = r.getResponse();
    答案[r.getItem().getId()] = Array.isArray(v) ? v.join('、') : v;
  });
  const 取 = function (id) { return id && 答案[id] !== undefined ? String(答案[id]) : ''; };

  const 時間 = e.response.getTimestamp();
  const 窗口同意 = 取(編號.窗口.同意);
  const 新列 = [];
  const 人 = 編號.個人;
  if (取(人.姓名)) { // 個人報名：聯絡窗口就是自己
    新列.push([
      時間, 取(人.教會), 取(人.姓名), 取(人.電話),
      取(人.姓名), 取(人.性別), 取(人.生日), 取(人.身分證).toUpperCase().replace(/\s/g, ''), 取(人.電話),
      取(人.滿18), 取(人.監姓名), 取(人.監生日), 取(人.監身分證).toUpperCase().replace(/\s/g, ''), 取(人.監手機),
      取(人.同意), ''
    ]);
  }
  編號.格.forEach(function (格) {
    if (!取(格.姓名)) return; // 這一格沒填 = 沒用到
    新列.push([
      時間, 取(編號.窗口.教會), 取(編號.窗口.姓名), 取(編號.窗口.手機),
      取(格.姓名), 取(格.性別), 取(格.生日), 取(格.身分證).toUpperCase().replace(/\s/g, ''), 取(格.電話),
      取(格.滿18), 取(格.監姓名), 取(格.監生日), 取(格.監身分證).toUpperCase().replace(/\s/g, ''), 取(格.監手機),
      窗口同意 || 取(格.同意), ''
    ]);
  });
  if (!新列.length) return;

  const 鎖 = LockService.getScriptLock();
  鎖.waitLock(30000);
  try {
    名單.getRange(名單.getLastRow() + 1, 1, 新列.length, 名單欄位.length).setValues(新列);
  } finally {
    鎖.releaseLock();
  }
}


// ===== 小幫手：身分證格式檢查 =====
function 身分證檢查() {
  return FormApp.createTextValidation()
    .setHelpText(身分證提示)
    .requireTextMatchesPattern(身分證格式)
    .build();
}
