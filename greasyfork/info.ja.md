Chrome 拡張機能「[Subtitles for Language Learning (Prime Video)](https://chromewebstore.google.com/detail/subtitles-for-language-le/hlofmmmlhfelbfhcpapoackkglljfcnb)」2.1.0 の不具合を，拡張機能を書き換えずに回避するユーザースクリプトである。

直す不具合は次の2つ。

- 右側の字幕欄が「動画が読み込まれるのを待っています...」のまま進まない
- 広告中も字幕が進み，広告の長さだけ字幕のタイミングがずれる（広告中は画面上の字幕を隠し，字幕欄も止める）

OpenSubtitles の字幕が「Downloading...」のまま進まない不具合，字幕タイミングの調整値が0に戻る不具合，検索エラーが表示されない不具合も直すには，拡張機能本体の修正が必要である。手順は解説記事を参照。

- 解説記事：https://ameblo.jp/macgyverisms/entry-12980577398.html
- ソースコード：https://github.com/macgyverisms/subtitles-for-ll-fix

拡張機能の作者とは関係のない，非公式の修正である。
