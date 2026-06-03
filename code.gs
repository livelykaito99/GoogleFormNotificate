// =============================================================
//  Google Form → Slack 通知アプリ【管理側 GAS】
//  このファイルは管理者だけが持つGASプロジェクトに設置します
// =============================================================

// ---------------------------------------------------------------
// ▼ FORM設定（管理者のみ編集可）
//   各フォームに一意のトークンを発行し、ここに登録する
// ---------------------------------------------------------------
const FORM_CONFIGS = {

  // --- フォーム例1 ---
  "TOKEN_REPLACE_FORM1": {
    appName:     "採用応募フォーム",          // Slackに表示される送信者名
    iconEmoji:   ":clipboard:",               // Slackの絵文字 or icon_url に切り替え可
    channel:     "#recruitment",             // 通知先チャンネル
    notifyMode:  "full",                     // "summary" or "full"
    // full    → 回答内容をすべて表示
    // summary → 「回答がありました」のみ表示
    hiddenFields: ["メールアドレス"],         // fullモードでも隠したい質問名（部分一致）
  },

  // --- フォーム例2 ---
  "TOKEN_REPLACE_FORM2": {
    appName:     "社内アンケート",
    iconEmoji:   ":bar_chart:",
    channel:     "#survey-results",
    notifyMode:  "summary",
    hiddenFields: [],
  },

  // --- フォーム例3（アイコンを画像URLで指定する場合） ---
  "TOKEN_REPLACE_FORM3": {
    appName:     "お問い合わせフォーム",
    iconUrl:     "https://example.com/icon.png", // iconEmoji の代わりに使用
    channel:     "#contact",
    notifyMode:  "full",
    hiddenFields: ["電話番号", "住所"],
  },

};

// ---------------------------------------------------------------
// ▼ Slack Bot Token（管理者のみ設定）
//   GASのスクリプトプロパティ "SLACK_BOT_TOKEN" に設定すること
//   スクリプトエディタ → プロジェクトの設定 → スクリプトプロパティ
// ---------------------------------------------------------------
function getSlackToken() {
  return PropertiesService.getScriptProperties().getProperty("SLACK_BOT_TOKEN");
}

// ---------------------------------------------------------------
// ▼ Webhookエンドポイント（各FormのGASからPOSTを受け取る）
// ---------------------------------------------------------------
function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents);
    const token   = payload.token;
    const config  = FORM_CONFIGS[token];

    if (!config) {
      return ContentService.createTextOutput(
        JSON.stringify({ status: "error", message: "Invalid token" })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    const message = buildSlackMessage(config, payload);
    postToSlack(config, message);

    return ContentService.createTextOutput(
      JSON.stringify({ status: "ok" })
    ).setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    console.error(err);
    return ContentService.createTextOutput(
      JSON.stringify({ status: "error", message: err.message })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}

// ---------------------------------------------------------------
// ▼ Slackメッセージ組み立て
// ---------------------------------------------------------------
function buildSlackMessage(config, payload) {
  const formTitle = payload.formTitle || "フォーム";
  const timestamp = Utilities.formatDate(
    new Date(), "Asia/Tokyo", "yyyy/MM/dd HH:mm"
  );

  if (config.notifyMode === "summary") {
    return {
      text: `📋 *${formTitle}* に新しい回答がありました（${timestamp}）`,
    };
  }

  // fullモード: 回答内容をBlock Kitで整形
  const responses = (payload.responses || []).filter(r => {
    const hidden = config.hiddenFields || [];
    return !hidden.some(h => r.question.includes(h));
  });

  const fields = responses.map(r => ({
    type: "mrkdwn",
    text: `*${r.question}*\n${r.answer || "（未回答）"}`,
  }));

  const blocks = [
    {
      type: "header",
      text: { type: "plain_text", text: `📋 ${formTitle} に新しい回答`, emoji: true },
    },
    {
      type: "context",
      elements: [{ type: "mrkdwn", text: `回答日時: ${timestamp}` }],
    },
    { type: "divider" },
  ];

  // fieldsは1ブロックに最大10個まで（Slack制限）
  for (let i = 0; i < fields.length; i += 10) {
    blocks.push({
      type: "section",
      fields: fields.slice(i, i + 10),
    });
  }

  return { text: `${formTitle} に新しい回答がありました`, blocks };
}

// ---------------------------------------------------------------
// ▼ Slack APIへ投稿
// ---------------------------------------------------------------
function postToSlack(config, message) {
  const token = getSlackToken();
  if (!token) throw new Error("SLACK_BOT_TOKEN が設定されていません");

  const payload = {
    channel:  config.channel,
    text:     message.text,
    username: config.appName,
    ...(config.blocks && { blocks: message.blocks }),
    ...(message.blocks && { blocks: message.blocks }),
  };

  if (config.iconUrl) {
    payload.icon_url   = config.iconUrl;
  } else {
    payload.icon_emoji = config.iconEmoji || ":bell:";
  }

  const res = UrlFetchApp.fetch("https://slack.com/api/chat.postMessage", {
    method:      "post",
    contentType: "application/json; charset=utf-8",
    headers:     { Authorization: `Bearer ${token}` },
    payload:     JSON.stringify(payload),
  });

  const result = JSON.parse(res.getContentText());
  if (!result.ok) {
    throw new Error(`Slack API error: ${result.error}`);
  }
}

// ---------------------------------------------------------------
// ▼ トークン生成ユーティリティ（管理者がコンソールから実行）
//   実行後、ログに表示されたトークンをFORM_CONFIGSのキーに使う
// ---------------------------------------------------------------
function generateToken() {
  const token = Utilities.getUuid().replace(/-/g, "").substring(0, 32);
  console.log("新しいトークン:", token);
  return token;
}