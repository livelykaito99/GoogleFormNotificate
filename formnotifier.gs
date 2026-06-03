// =============================================================
//  Google Form → Slack 通知アプリ【Form側 GAS テンプレート】
//  このファイルを各Googleフォームのコンテナバインドスクリプトに設置します
//  （フォーム → 「⋮」→「スクリプト エディタ」）
// =============================================================

// ---------------------------------------------------------------
// ▼ ここだけ変更してください（管理者から受け取った値を設定）
// ---------------------------------------------------------------
const ADMIN_WEBHOOK_URL = "https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec";
const MY_TOKEN          = "YOUR_TOKEN_HERE";  // 管理者から受け取ったトークン
// ---------------------------------------------------------------

/**
 * フォームが回答されたときに自動実行されるトリガー関数
 * フォームのトリガー設定でこの関数を「フォーム送信時」に登録すること
 */
function onFormSubmit(e) {
  try {
    const form      = FormApp.getActiveForm();
    const formTitle = form.getTitle();
    const response  = e.response;

    // 回答内容を配列に変換
    const responses = response.getItemResponses().map(function(itemResponse) {
      const item   = itemResponse.getItem();
      const answer = itemResponse.getResponse();

      // 複数選択・チェックボックスは配列になるので文字列に変換
      const answerText = Array.isArray(answer)
        ? (Array.isArray(answer[0]) ? answer.map(row => row.join(", ")).join("\n") : answer.join(", "))
        : String(answer);

      return {
        question: item.getTitle(),
        answer:   answerText,
        type:     item.getType().toString(),
      };
    });

    // 管理側GASへ送信
    const payload = {
      token:      MY_TOKEN,
      formTitle:  formTitle,
      responseId: response.getId(),
      timestamp:  response.getTimestamp().toISOString(),
      responses:  responses,
    };

    const result = UrlFetchApp.fetch(ADMIN_WEBHOOK_URL, {
      method:      "post",
      contentType: "application/json; charset=utf-8",
      payload:     JSON.stringify(payload),
      muteHttpExceptions: true,
    });

    const status = JSON.parse(result.getContentText());
    if (status.status !== "ok") {
      console.error("通知失敗:", status.message);
    }

  } catch (err) {
    console.error("onFormSubmit エラー:", err.message);
  }
}

/**
 * トリガーをプログラムから登録するユーティリティ
 * 手動でトリガーを設定してもOK（こちらは任意）
 */
function setupTrigger() {
  // 既存のトリガーを削除してから再登録
  ScriptApp.getProjectTriggers().forEach(function(t) {
    if (t.getHandlerFunction() === "onFormSubmit") {
      ScriptApp.deleteTrigger(t);
    }
  });

  ScriptApp.newTrigger("onFormSubmit")
    .forForm(FormApp.getActiveForm())
    .onFormSubmit()
    .create();

  console.log("トリガーを登録しました");
}