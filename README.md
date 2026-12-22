# Subtitles for LL (Prime Video) 修正用ユーザースクリプト

Chrome 拡張機能「Subtitles for Language Learning (Prime Video)」2.1.0 の不具合を，拡張機能を書き換えずに回避するユーザースクリプトである。
Tampermonkey などのユーザースクリプト管理拡張機能で使う。

[subtitles-for-ll.user.js](subtitles-for-ll.user.js) 1本で，次の2つの不具合を直す。

- 「動画が読み込まれるのを待っています...」で止まる
- 広告中も字幕が進み，広告の長さだけタイミングがずれる

以前，解説記事から「動作修正」と「広告対策」の2本を貼り付けて入れた人は，このスクリプトを入れると「動作修正」が置き換わる。残った「広告対策」は Tampermonkey のダッシュボードから削除してほしい（残しても二重には動かないが，もう不要である）。

詳しい説明と，拡張機能本体を直す方法は，解説記事を参照。
https://ameblo.jp/macgyverisms/entry-12980577398.html

この拡張機能の作者とは関係のない，非公式の修正である。

## ライセンス

MIT
