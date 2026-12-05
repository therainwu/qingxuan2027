/**
 * 2027 第六屆青年宣教大會（2A）— 建立報名表單＋回應試算表
 *
 * 【這支程式做什麼】
 *   執行一次，就會在你的 Google 雲端硬碟裡自動建出：
 *   1. 一份 Google 表單「2027 第六屆青年宣教大會 報名表」
 *   2. 一份連結好的回應試算表，最右邊多一欄「繳費狀態」（下拉選單）
 *   最後在「執行記錄」印出三個網址：表單填寫、表單編輯、試算表。
 *
 * 【注意】
 *   - 只要執行一次！每按一次「執行」就會多建一份新的表單和試算表。
 *     不小心多建了，到雲端硬碟把多的刪掉就好。
 *   - 試算表裡會有報名者的身分證、電話，請「不要」分享出去，維持只有自己看得到。
 *   - 這個檔案會公開在 GitHub，所以這裡只放題目和設定，不放任何真實資料。
 *   - 以後如果在表單加新題目，Google 會把新欄位插在「繳費狀態」左邊，
 *     不會蓋掉已經填好的繳費資料。
 */

// ===== 共用設定：集中放在這裡，之後要改文字比較好找 =====

// 表單和試算表的名稱
const 表單名稱 = '2027 第六屆青年宣教大會 報名表';
const 試算表名稱 = '2027 第六屆青年宣教大會 報名回應';

// 送出後顯示的訊息
const 送出訊息 = '報名成功！請回到青宣網站 https://therainwu.github.io/qingxuan2027/ 查看報名名單。';

// 身分證／居留證格式：第 1 碼英文字母，第 2 碼是數字或 A～D（舊式居留證），後面 8 碼數字，共 10 碼
const 身分證格式 = '^[A-Za-z][A-Da-d0-9][0-9]{8}$';
const 身分證提示 = '請輸入英文字母開頭、共 10 碼的身分證字號（或居留證號）';

// 公開同意的勾選文字
const 同意文字 = '同意報名名單以遮名方式公開（只顯示遮名姓名、身分證後 4 碼與繳費狀態）';

// 這兩欄在試算表要設成「純文字」，避免 0912… 開頭的 0 被吃掉
const 電話欄位 = ['聯絡電話', '監護人手機'];


// ===== 主程式：在編輯器上方選「建立報名表單」再按「執行」 =====
function 建立報名表單() {

  // ---------- 1. 建一份新表單，設定基本選項 ----------
  const form = FormApp.create(表單名稱);

  // 不收集填寫者的 Email
  form.setCollectEmail(false);

  // 不用登入就能填。
  // 這個設定只有學校／公司的 Workspace 帳號能改，一般 Gmail 帳號改會出錯，
  // 所以用 try/catch 包起來：出錯就跳過（一般 Gmail 的表單本來就不用登入）。
  try {
    form.setRequireLogin(false);
  } catch (e) {
    Logger.log('（提醒）這個帳號不能改「需要登入」設定，已跳過；一般 Gmail 帳號的表單本來就不用登入。');
  }

  // 新版 Google 表單建好後可能是「未發布」狀態，要發布才能讓人填。
  // 舊版沒有這個功能，所以也用 try/catch 包起來。
  try {
    if (typeof form.setPublished === 'function') {
      form.setPublished(true);
    }
  } catch (e) {
    Logger.log('（提醒）自動發布失敗，請到表單編輯頁右上角按「發布」。');
  }

  // 送出後顯示的訊息
  form.setConfirmationMessage(送出訊息);


  // ---------- 2. 第一頁：報名者資料（全部必填） ----------

  // 姓名（簡答）
  form.addTextItem()
    .setTitle('姓名')
    .setRequired(true);

  // 性別（單選）
  form.addMultipleChoiceItem()
    .setTitle('性別')
    .setChoiceValues(['男', '女'])
    .setRequired(true);

  // 出生年月日（日期，含年份）
  form.addDateItem()
    .setTitle('出生年月日')
    .setIncludesYear(true)
    .setRequired(true);

  // 身分證字號（簡答＋格式檢查）
  form.addTextItem()
    .setTitle('身分證字號')
    .setValidation(建立身分證檢查())
    .setRequired(true);

  // 聯絡電話（簡答）
  form.addTextItem()
    .setTitle('聯絡電話')
    .setRequired(true);

  // 所屬教會（簡答，自己填）
  form.addTextItem()
    .setTitle('所屬教會')
    .setRequired(true);

  // 公開同意（核取方塊只有一個選項，又設成必填 → 沒勾就不能送出）
  form.addCheckboxItem()
    .setTitle('報名名單公開同意')
    .setChoiceValues([同意文字])
    .setRequired(true);

  // 是否已滿 18 歲（單選）：先建題目，選項等監護人頁建好再設定
  const 滿18題 = form.addMultipleChoiceItem()
    .setTitle('報名時是否已滿 18 歲？')
    .setRequired(true);


  // ---------- 3. 第二頁：監護人資料（全部必填） ----------

  // 先插入「換頁」，後面的題目就會在新的一頁
  const 監護人頁 = form.addPageBreakItem()
    .setTitle('監護人資料')
    .setHelpText('未滿 18 歲的報名者，請填寫監護人資料。');

  form.addTextItem()
    .setTitle('監護人姓名')
    .setRequired(true);

  form.addDateItem()
    .setTitle('監護人出生年月日')
    .setIncludesYear(true)
    .setRequired(true);

  form.addTextItem()
    .setTitle('監護人身分證字號')
    .setValidation(建立身分證檢查())
    .setRequired(true);

  form.addTextItem()
    .setTitle('監護人手機')
    .setRequired(true);


  // ---------- 4. 回頭設定「滿 18 歲」的跳頁 ----------
  // 是 → 直接送出；否 → 跳到監護人頁（監護人頁是最後一頁，填完就送出）
  滿18題.setChoices([
    滿18題.createChoice('是', FormApp.PageNavigationType.SUBMIT),
    滿18題.createChoice('否', 監護人頁)
  ]);


  // ---------- 5. 建試算表，並和表單連結 ----------
  const ss = SpreadsheetApp.create(試算表名稱);
  form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());

  // 連結後 Google 會自動新增一張「表單回應」工作表。
  // 等它把標題列寫好（最多等 10 秒）。
  const 題目數 = form.getItems().filter(function (item) {
    return item.getType() !== FormApp.ItemType.PAGE_BREAK &&
           item.getType() !== FormApp.ItemType.SECTION_HEADER;
  }).length;
  const 應有欄數 = 題目數 + 1; // 多一欄是 Google 自動加的「時間戳記」

  let 回應表 = null;
  for (let 第幾次 = 0; 第幾次 < 10; 第幾次++) {
    SpreadsheetApp.flush();
    回應表 = 找回應工作表(ss);
    if (回應表 && 回應表.getLastColumn() >= 應有欄數) break;
    Utilities.sleep(1000);
  }

  if (!回應表) {
    Logger.log('（錯誤）找不到表單回應工作表，請到試算表手動檢查。');
  } else {

    // 刪掉原本空白的「工作表1」，免得搞混
    ss.getSheets().forEach(function (sheet) {
      if (sheet.getSheetId() !== 回應表.getSheetId() && !sheet.getFormUrl()) {
        ss.deleteSheet(sheet);
      }
    });

    // 標題列（第 1 列）目前有哪些欄位
    const 最後一欄 = 回應表.getLastColumn();
    const 標題列 = 回應表.getRange(1, 1, 1, 最後一欄).getValues()[0];
    const 資料列數 = 回應表.getMaxRows() - 1; // 第 2 列到最底

    // ---------- 6. 最右邊加「繳費狀態」欄，設下拉選單 ----------
    // 空白就當作「尚未繳費」，所以不用自動填入
    const 繳費欄 = 最後一欄 + 1;
    回應表.getRange(1, 繳費欄).setValue('繳費狀態');

    const 下拉選單 = SpreadsheetApp.newDataValidation()
      .requireValueInList(['已繳費', '尚未繳費'], true) // true = 顯示下拉箭頭
      .setAllowInvalid(false)                           // 不能打其他字
      .build();
    回應表.getRange(2, 繳費欄, 資料列數, 1).setDataValidation(下拉選單);

    // ---------- 7. 電話欄設成純文字，保住開頭的 0 ----------
    電話欄位.forEach(function (欄名) {
      const 位置 = 標題列.indexOf(欄名); // 找不到會是 -1
      if (位置 === -1) {
        Logger.log('（提醒）試算表找不到「' + 欄名 + '」欄，請手動把這欄設成：格式 → 數字 → 純文字。');
      } else {
        回應表.getRange(2, 位置 + 1, 資料列數, 1).setNumberFormat('@');
      }
    });
  }


  // ---------- 8. 在執行記錄印出三個網址 ----------
  Logger.log('✅ 建立完成！');
  Logger.log('表單填寫網址（給報名者）：' + form.getPublishedUrl());
  Logger.log('表單編輯網址（自己改題目用）：' + form.getEditUrl());
  Logger.log('試算表網址（看報名資料、改繳費狀態）：' + ss.getUrl());
}


// ===== 小幫手：做一個「身分證格式檢查」，兩個身分證欄位共用 =====
function 建立身分證檢查() {
  return FormApp.createTextValidation()
    .setHelpText(身分證提示)                // 格式不對時顯示的提示
    .requireTextMatchesPattern(身分證格式)  // 用上面的格式規則檢查
    .build();
}


// ===== 小幫手：找出和表單連結的那張工作表 =====
// 連結表單的工作表，getFormUrl() 會有網址；一般工作表是空的（null）
function 找回應工作表(ss) {
  const sheets = ss.getSheets();
  for (let i = 0; i < sheets.length; i++) {
    if (sheets[i].getFormUrl()) return sheets[i];
  }
  return null;
}
