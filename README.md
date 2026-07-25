# ホンネ・キャンバス (Honne Canvas)

道徳の授業や学級活動のジレンマ課題において、児童生徒が自身の立場（賛成・反対・どちらとも言えない）と理由を投稿・共有し、クラス全体の価値観の多様性をリアルタイムで視覚化するWebアプリケーションです。

## 特徴
- **リアルタイム集計**: Firebase Realtime Databaseを用いて、生徒の意見を即座に教員用ダッシュボード（大型モニター等）に反映します。
- **ロール別画面構成**:
  - **教員用画面**: ルームの作成、記名/匿名モードの切り替え、名簿管理機能、QRコード自動生成、集計ダッシュボード（円グラフ、ワードクラウド、カード形式の意見一覧）。
  - **児童・生徒用画面**: QRコードまたはURLから直接入室可能。大きなボタンと見やすいフォントで直感的に意見を投稿できます。

## 技術スタック
- **フレームワーク**: [Next.js (App Router)](https://nextjs.org/)
- **スタイリング**: [Tailwind CSS](https://tailwindcss.com/)
- **データベース・通信**: [Firebase Realtime Database](https://firebase.google.com/)
- **アイコン・チャート**: [Lucide React](https://lucide.dev/), [Recharts](https://recharts.org/)
- **QRコード生成**: `qrcode.react`

## セットアップ手順

### 1. リポジトリのクローンとパッケージのインストール
```bash
git clone https://github.com/your-username/value-cross.git
cd value-cross
npm install
```

### 2. Firebaseの設定
1. [Firebase Console](https://console.firebase.google.com/) にて新しいプロジェクトを作成し、「Realtime Database」を有効化してください。
2. セキュリティルールを一時的にテストモード（読み書き可能）に設定します。
   ```json
   {
     "rules": {
       ".read": true,
       ".write": true
     }
   }
   ```
3. プロジェクトのルートディレクトリにある `.env.example` を `.env.local` にリネームまたはコピーし、FirebaseのAPIキーやURLを記入します。
   ```bash
   cp .env.example .env.local
   ```

### 3. GitHub Pages への公開 (自動デプロイ)
このプロジェクトには、GitHubにコードをプッシュするだけで自動的にHTML化して公開される設定が含まれています。

1. GitHubに新しいリポジトリを作成し、コードをプッシュします。
2. リポジトリの **Settings > Pages** を開きます。
3. **Source** を `GitHub Actions` に変更します。
4. （自動的にデプロイが開始され、数分後に公開URLが表示されます）

※ FirebaseのAPIキーなどの環境変数（`.env.local` の内容）は、公開する際に **Settings > Secrets and variables > Actions** に `NEXT_PUBLIC_FIREBASE_API_KEY` 等として登録しておくことで、自動デプロイ時にも安全に読み込まれます。
    - Name: `NEXT_PUBLIC_FIREBASE_DATABASE_URL`
      Secret: `https://doutoku-check-default-rtdb.firebaseio.com`

これを登録し終えると、次回の自動デプロイ時（あるいは「Actions」タブから手動で再実行した際）にこれらのキーが読み込まれ、正常にFirebaseと通信できる「ホンネ・キャンバス」がGitHub Pages上で完成します！

### 4. 開発サーバーの起動 (ローカル確認用)
```bash
npm run dev
```
ブラウザで `http://localhost:3000` にアクセスしてください。

## 使い方
1. トップページから「先生（教員用）」を選択します。
2. 匿名モード・記名モードを選び、「ルームを作成して開始する」をクリックします。
3. 画面に表示されるルーム番号やQRコードを使って、別の端末（または別タブ）から「児童・生徒用」にアクセスします。
4. 児童画面から意見（賛成/中立/反対）と理由を投稿すると、教員画面のグラフがリアルタイムで動きます。

## ライセンス
MIT License
