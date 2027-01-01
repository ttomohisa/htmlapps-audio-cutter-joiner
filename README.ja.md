# 音声カット・結合

[![GitHub Pages](https://github.com/ttomohisa/htmlapps-audio-cutter-joiner/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ttomohisa/htmlapps-audio-cutter-joiner/actions/workflows/deploy-pages.yml)
[![License: GPL-3.0](https://img.shields.io/badge/License-GPL--3.0-blue.svg)](LICENSE)
[![Single HTML](https://img.shields.io/badge/distribution-single%20HTML-0ea5e9)](https://ttomohisa.github.io/htmlapps-audio-cutter-joiner/)

[English README](README.md)

波形を見ながら音声を切り出し、好きな順につなげて1つのファイルに保存できます。選んだ音声は端末の外に送信しません。

## 🚀 デモ

### [GitHub Pagesで音声カット・結合を開く](https://ttomohisa.github.io/htmlapps-audio-cutter-joiner/)

GitHub Pagesへのアクセス時には最初のHTMLを取得します。読み込み後の波形解析、編集、試聴、書き出しは端末内で処理し、選択した音声ファイルをアプリから外部へ送信しません。

[![音声カット・結合のスクリーンショット](assets/screenshot.png)](https://ttomohisa.github.io/htmlapps-audio-cutter-joiner/)

## 主な機能

- **カット・分割**：波形や時刻で残す範囲を決めます。分割位置は0.1秒ずつ調整できます。
- **並べ替え**：クリップをドラッグするか、スマホなら長押しして動かします。上下ボタンも使えます。範囲の変更、分割、削除、並べ替えは直前の1回を取り消せます。
- **試聴**：選択範囲やつなぎ目だけを聴いたり、全体を最初から通して聴いたりできます。
- **保存**：MP3とWAVに対応しています。AACを書き出せるブラウザではM4Aも選べます。
- **オフライン利用**：日本語・英語の画面とMP3エンコーダーを1つのHTMLに収めています。

## すぐに使う

### Webデモを使う

[デモを開く](https://ttomohisa.github.io/htmlapps-audio-cutter-joiner/)だけで使えます。インストールやアカウント登録は不要です。

### 1ファイルで使う

[最新のリリース](https://github.com/ttomohisa/htmlapps-audio-cutter-joiner/releases/latest)から `audio-cutter-joiner.html` をダウンロードし、ブラウザで開きます。`DecompressionStream` に対応したブラウザでは、容量の小さい自己展開版 `index.self-extract.html` も使えます。どちらか1つあれば十分です。

### 完全オフライン用にビルドする（上級者向け）

1. このリポジトリをダウンロードまたはcloneします。
2. Windowsで`build-standalone.bat`をダブルクリックします。
3. 初回は`dependencies.json` / `dependencies.lock.json`で固定した`lamejs`正本を取得します。
4. SHA-256一致を確認した場合だけHTMLへ内包します。
5. 生成された`dist/index.html`を任意の場所へコピーすれば、以後はネット接続なしで単体起動できます。

WindowsでのビルドにPython、Node.js、ローカルWebサーバーは不要です。

## 使い方

1. **音声を選択**でファイルを追加します。複数選択や、PCならドラッグ＆ドロップもできます。すべてのクリップの長さが分かると、合計時間が表示されます。
2. クリップを選び、波形の両端を動かすか、**開始**と**終了**に時刻を入力します。**範囲をリセット**でカット前の長さに戻せます。分割後は、その区間だけが戻ります。
3. 分割するには、波形上で位置を選ぶか、`1.25` や `00:01.250` のように時刻を入力します。必要に応じて0.1秒ずつ調整し、**ここで分割**を押します。分割後の時刻は、各区間の先頭が0秒です。並べ替えても区間番号は元の音声の順です。
4. クリップをドラッグして並べ替えます。スマホではクリップを長押ししてから動かします。上下ボタンでも移動できます。不要なクリップは削除します。
5. **最初から試聴**で全体を確認します。**つなぎ目を試聴**では、選んだクリップの末尾と次のクリップの冒頭を、最長2秒ずつ続けて聴けます。
6. **書き出し**で形式とファイル名、必要に応じて音質を選びます。**音声を書き出す**を押し、処理が終わったら**音声を保存**を押します。

スマホでは画面下の**クリップ**・**編集**・**書き出し**で画面を切り替えます。右上の「？」から**使い方と注意事項**を開くと、末尾の**アプリ情報**でバージョン、生成日時（UTC）、ライセンス全文をオフラインでも確認できます。

### キーボードショートカット

波形にフォーカスがあるときに使えます。ヘルプの表示中は再生や移動のショートカットが働きません。

| キー | 動作 |
| --- | --- |
| `Space` | 選択中クリップを再生 / 一時停止 |
| `←` | 5秒戻る |
| `→` | 5秒進む |

Tabキーでクリップや操作ボタンへ移動し、EnterまたはSpaceで選択・操作できます。並べ替えた後は同じクリップの操作ボタンに、そのボタンが使えない場合はクリップにフォーカスが戻ります。削除後は隣のクリップかファイル選択に、「元に戻す」の後は可能な場合に復元したクリップの操作に戻ります。スマホで一覧が隠れているときは表示中のタブに移ります。

## 対応形式

### 入力

入力デコードはブラウザのメディア対応状況を利用します。MP3、M4A/AAC、WAV、OGG、Opus、WebMなどが利用できますが、実際の対応形式はブラウザ・OSによって異なります。

0バイトのファイル、音声サンプルのないWAV、ミリ秒単位で四捨五入すると0秒になる音声は除外します。一緒に選んだ有効な音声は順番どおりに追加します。1件も追加されなかった場合は、前回の書き出し結果をそのまま保存できます。

### 出力

| 形式 | 出力 | 補足 |
| --- | --- | --- |
| MP3 | 44.1 kHz ステレオ、128 / 192 / 256 / 320 kbps | 内包した`lamejs`でローカルエンコード |
| WAV | 44.1 kHz ステレオ、PCM 16-bit | ブラウザ内で直接生成 |
| M4A/AAC | 44.1 kHz ステレオ、128 / 192 / 256 / 320 kbps | WebCodecsがAAC (`mp4a.40.2`) エンコードに対応している場合のみ有効 |

ブラウザがAAC非対応の場合、M4Aは書き出せません。対応と判定されても、エンコード時に1フレームの長さが規定を超えると、再生時間が誤ったファイルを保存しないよう書き出しを中止します。その場合はMP3またはWAVを選んでください。

## 公開の仕組み

[Deploy GitHub Pages](.github/workflows/deploy-pages.yml) は `main` へのpushまたは手動実行でアプリを検証し、`dist/` を公開します。Pagesの設定は **Settings → Pages → Build and deployment → Source → GitHub Actions** です。

[Validate standalone HTML](.github/workflows/build-standalone.yml) はプルリクエストでも動きます。リリース処理が動くのは `main` へのpushでビルドが成功したときだけです。`app.config.json` に未使用のバージョンを指定すると、対応する `vX.Y.Z` タグと、検証済みのHTML 2点を添付したGitHub Releaseを作成します。公開済みのリリースは上書きしません。[変更履歴](CHANGELOG.md)も参照してください。

## 開発・ビルド構成

```text
.
├─ src/index.template.html       # 編集対象のアプリ本体
├─ app.config.json               # アプリ情報・バージョン
├─ dependencies.json             # ビルド時依存の固定情報
├─ dependencies.lock.json        # レビュー済みSHA-256
├─ build-standalone.bat          # Windowsビルド入口
├─ build-standalone.ps1          # 単一HTMLビルダー
├─ audio-cutter-joiner.html      # 生成済み単一HTML配布物
├─ dist/index.html               # Pages / オフライン配布物
└─ .github/workflows/
   ├─ build-standalone.yml       # ビルド検証とリリース
   ├─ validate.yml               # リポジトリ検証
   └─ deploy-pages.yml           # GitHub Pages公開
```

### MP3エンコーダーを更新する

`lamejs`は不変のupstream commitへ固定しています。更新時は新しいソースを確認したうえで、`dependencies.json`のversion / URLと`dependencies.lock.json`のSHA-256をセットで更新してください。

キャッシュを捨てて固定ソースを取り直す場合:

```bat
build-standalone.bat -ForceDownload
```

ビルドでは自動的に次を行います。

- キャッシュがない場合だけ固定MP3エンコーダーを取得
- SHA-256一致を確認してから内包
- build placeholderの残存を拒否
- CSPと実行時ネットワークAPIを検証
- dependency / self-extract / size reportのmanifestを生成
- self-extract HTMLを生成し、復元したpayloadが`dist/index.html`とbyte単位で一致することを確認

## プライバシーと実行時通信

生成HTMLのContent Security Policyには`connect-src 'none'`を含めています。アプリ本体は実行時に`fetch`、XMLHttpRequest、WebSocket、EventSourceを使用しません。ランタイムCDN、analytics、telemetry、外部フォントもありません。

元の音声は端末上の `File` として扱い、波形の表示には縮約したデータを使います。カット後の再生や試聴では、WAVの書き出しと同じ位置で音を切り出し、再生用の音声を一時的に作ります。元ファイルは変更しません。

ローカルキャッシュが空の場合、**ビルド時だけ**固定した`lamejs` URLへアクセスする場合があります。これは完成アプリの実行時通信とは別です。

リリース確認手順は[VERIFY_OFFLINE.md](VERIFY_OFFLINE.md)を参照してください。

## 制限事項

- 読み込み可能な音声コーデックはブラウザ・OSに依存します。
- ブラウザに互換性のあるWebCodecs AACエンコーダーがない場合、M4A/AAC書き出しは利用できません。
- 現在の書き出しは、元ファイルのサンプルレートやチャンネル構成にかかわらず44.1 kHzステレオへ変換します。
- 長時間の音声を読み込むと、多くのメモリを使うことがあります。試聴用の音声は1分あたり約10.6 MBです。試聴とWAV書き出しの音声データには、RIFF形式の上限（4 GiB未満）があります。それより短くても、端末によっては処理できません。全体を試聴できないときは、つなぎ目や短い区間でお試しください。
- 「元に戻す」で取り消せるのは直前の1操作です。編集内容が変わると、前の書き出し結果は消え、処理中ならキャンセルされます。変更後の音声はもう一度書き出してください。再生位置を動かしただけでは結果は消えません。
- 複数の音声を重ねるミックス、録音、エフェクト、メタデータ編集には対応していません。

## 依存ライブラリ

| ライブラリ | バージョン | ライセンス | 用途 |
| --- | ---: | --- | --- |
| lamejs | 1.2.1 | LGPL-3.0 | ローカルMP3エンコード |

アプリ本体はGPL-3.0です。内包する`lamejs`はLGPL-3.0のまま利用します。詳細は[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)と`licenses/LGPL-3.0.txt`を参照してください。

## Contributing

不具合報告・機能提案はGitHub Issuesで歓迎します。機能提案は[APP_SPEC.md](APP_SPEC.md)に記載した、シンプルな単一シーケンスのカット・結合ツールという範囲を基準にしてください。

## License

Copyright © 2026 ttomohisa

アプリ本体は[GNU General Public License v3](LICENSE)です。第三者コンポーネントのライセンスは[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)に記載しています。

## 検証

Node.js 18以上が使える環境で `scripts/check-repository.ps1` を実行します。ビルドと実行時の通信制限を確認し、ソース、ルートHTML、通常版、自己展開版の復元結果をテストします。合成音声を使って編集、試聴、WAVの音声データ、書き出しを調べ、フォーカス移動や画面構成、ヘルプも確認します。ビルド後に `node --test tests/icon-brand.test.cjs` を実行すると、アイコンも検証できます。

PlaywrightとChromiumを導入した環境では、`node scripts/mobile-layout.browser.cjs` で実際の画面と操作を確認できます。端末での再生やオフライン動作、保存ファイルの確認手順は [VERIFY_OFFLINE.md](VERIFY_OFFLINE.md) にまとめています。

## バージョンとライセンス

ヘルプの「アプリ情報」で、このファイルの版、生成日時（UTC）、本体のライセンス全文とソースコードの入手先を確認できます。画面幅が820px以下のときも同じ場所から開けます。「バージョン情報をコピー」に含まれるのは公開ビルド情報だけです。入力内容やファイル名は含みません。同梱ソフトウェア・素材の利用条件は、各項目の原文と帰属表示をご確認ください。
