# Google Form → Slack 通知アプリ セットアップ手順

---

## 構成図

```
[各Google Form]
    └─ Form側GAS（FormNotifier.gs）
           │  POST（トークン付き）
           ▼
[管理GAS（Code.gs）] ← 管理者のみアクセス可
           │  chat.postMessage
           ▼
[Slack チャンネル]
```

---

## STEP 1: Slack App の作成

1. https://api.slack.com/apps にアクセス
2. **「Create New App」→「From scratch」** を選択
3. App Name（例: `Form通知Bot`）と Workspace を設定
4. 左メニュー **「OAuth & Permissions」** を開く
5. **「Bot Token Scopes」** に以下を追加：
   - `chat:write`
   - `chat:write.customize`  ← アプリ名・アイコンの上書きに必要
6. **「Install to Workspace」** でインストール
7. **`Bot User OAuth Token`**（`xoxb-...`）をコピーして控えておく
8. 通知したいSlackチャンネルにBotを招待する：
   ```
   /invite @Form通知Bot
   ```

---

## STEP 2: 管理GASのセットアップ

1. https://script.google.com で **新しいプロジェクト** を作成
2. `Code.gs` の内容を貼り付ける
3. **スクリプトプロパティにSlack Tokenを登録**：
   - 左メニュー「プロジェクトの設定」→「スクリプトプロパティ」
   - プロパティ名: `SLACK_BOT_TOKEN`
   - 値: `xoxb-...`（STEP 1でコピーしたToken）
4. **Webアプリとしてデプロイ**：
   - 右上「デプロイ」→「新しいデプロイ」
   - 種類: **ウェブアプリ**
   - 実行ユーザー: **自分**
   - アクセスできるユーザー: **全員**
   - 「デプロイ」をクリック
5. 表示された **ウェブアプリURL** をコピーして控えておく
   ```
   https://script.google.com/macros/s/XXXXXXXX/exec
   ```

---

## STEP 3: フォームを管理GASに登録

1. 管理GASの `Code.gs` を開く
2. `generateToken()` 関数をコンソールから実行してトークンを生成
3. `FORM_CONFIGS` に新しいフォームの設定を追加：

```javascript
"生成したトークン文字列": {
  appName:     "フォーム名",
  iconEmoji:   ":clipboard:",
  channel:     "#チャンネル名",
  notifyMode:  "full",   // "full" or "summary"
  hiddenFields: [],      // 隠したい質問名（部分一致）
},
```

4. 管理GASを **再デプロイ**（「デプロイを管理」→「編集」→バージョンを新規作成）

---

## STEP 4: Form側GASのセットアップ

各フォームに対して以下を行う：

1. Google Formを開く
2. 右上「⋮」→「スクリプトエディタ」を開く
3. `FormNotifier.gs` の内容を貼り付ける
4. 以下の2行を書き換える：

```javascript
const ADMIN_WEBHOOK_URL = "https://script.google.com/macros/s/XXXXXXXX/exec";
// ↑ STEP 2でコピーしたURL

const MY_TOKEN = "生成したトークン文字列";
// ↑ STEP 3で生成したトークン
```

5. **トリガーを登録**（どちらでも可）：
   - 方法A: `setupTrigger()` 関数を実行
   - 方法B: 左メニュー「トリガー」→「トリガーを追加」
     - 実行する関数: `onFormSubmit`
     - イベントのソース: フォームから
     - イベントの種類: フォーム送信時

---

## 設定一覧

| 設定キー | 説明 | 例 |
|---|---|---|
| `appName` | Slackの送信者名 | `"採用応募フォーム"` |
| `iconEmoji` | Slackの絵文字アイコン | `":clipboard:"` |
| `iconUrl` | 画像アイコンURL（emoji優先） | `"https://..."` |
| `channel` | 通知先チャンネル | `"#recruitment"` |
| `notifyMode` | 通知モード | `"full"` or `"summary"` |
| `hiddenFields` | fullモードで隠す質問（部分一致） | `["メールアドレス"]` |

---

## notifyMode の違い

### summary モード
```
📋 採用応募フォーム に新しい回答がありました（2026/06/03 14:32）
```

### full モード
```
┌─────────────────────────────┐
│ 📋 採用応募フォーム に新しい回答 │
│ 回答日時: 2026/06/03 14:32    │
├─────────────────────────────┤
│ お名前           │ 山田 太郎  │
│ 志望理由         │ 〜〜〜〜   │
│ （メールアドレスは非表示）       │
└─────────────────────────────┘
```

---

## セキュリティについて

- **Form作成者が知っているのは自分のトークンだけ**
- 管理GASのソースコードへのアクセス権は管理者のみ
- Slack Bot Tokenはスクリプトプロパティで保管（コードに直書きしない）
- トークンが漏洩した場合は `FORM_CONFIGS` のキーを変更して再デプロイ

---

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| Slackに通知が来ない | トリガー未登録 | `setupTrigger()` を再実行 |
| `Invalid token` エラー | トークン不一致 | Form側とFORM_CONFIGSのトークンを確認 |
| `not_in_channel` エラー | Botがチャンネル未参加 | `/invite @Bot名` をSlackで実行 |
| `missing_scope` エラー | Scopeが不足 | `chat:write.customize` を追加して再インストール |
| 管理GAS更新が反映されない | 再デプロイ忘れ | 「デプロイを管理」→新バージョンで再デプロイ |