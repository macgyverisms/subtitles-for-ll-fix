// ==UserScript==
// @name         Subtitles for LL (Prime Video) 動作修正
// @namespace    subtitles-for-ll-fix
// @version      2.0.1
// @description  Chrome拡張「Subtitles for Language Learning (Prime Video)」2.1.0 の不具合を回避する（「動画が読み込まれるのを待っています...」で止まる／広告中も字幕が進んでタイミングがずれる）
// @name:en      Subtitles for LL (Prime Video) Fix
// @description:en  Works around bugs in the Chrome extension "Subtitles for Language Learning (Prime Video)" 2.1.0: stuck at "Waiting for video to be loaded...", and subtitles drifting after ads
// @author       macgyverisms
// @license      MIT
// @homepageURL  https://ameblo.jp/macgyverisms/entry-12980577398.html
// @supportURL   https://github.com/macgyverisms/subtitles-for-ll-fix/issues
// @match        https://www.amazon.co.jp/*
// @match        https://www.amazon.com/*
// @match        https://www.amazon.co.uk/*
// @match        https://www.amazon.de/*
// @match        https://www.amazon.fr/*
// @match        https://www.amazon.es/*
// @match        https://www.amazon.it/*
// @match        https://www.amazon.ca/*
// @match        https://www.amazon.com.au/*
// @match        https://www.amazon.com.br/*
// @match        https://www.amazon.com.mx/*
// @match        https://www.amazon.in/*
// @match        https://www.amazon.nl/*
// @match        https://www.amazon.se/*
// @match        https://www.amazon.sg/*
// @match        https://www.amazon.ae/*
// @match        https://www.amazon.com.tr/*
// @match        https://www.primevideo.com/*
// @run-at       document-start
// @inject-into  page
// @sandbox      raw
// @grant        none
// ==/UserScript==

// ===== 1. 動作修正: 「動画が読み込まれるのを待っています...」で止まる問題 =====
// 拡張機能はページ上の window.postMessage で Prime Video の再生情報 (GetVodPlaybackResources) を受け取る。
// 拡張機能 2.1.0 は XHR しか監視していないが、現在の Prime Video は fetch で取得するため、
// このスクリプトで fetch を監視して、拡張機能が待っている形式のメッセージを代わりに送る。
(function () {
  if (window.__subtitlesForLLHooked) return; // 修正版の拡張機能と併用した場合の二重実行防止
  window.__subtitlesForLLHooked = true;

  const PLAYBACK_TYPES = ["/GetVodPlaybackResources", "/GetPlaybackResources"];
  let receivedPlaybackResources = false;

  const post = (msg) => window.postMessage(msg, window.origin);
  const playbackTypeOf = (url) => PLAYBACK_TYPES.find((t) => url.indexOf(t) >= 0);
  const urlOf = (input) => {
    if (input == null) return "";
    if (typeof input === "string") return input;
    if (input instanceof URL) return input.href;
    if (typeof input.url === "string") return input.url;
    return String(input);
  };

  const origFetch = window.fetch;
  window.fetch = function (input, init) {
    const u = urlOf(input);
    const promise = origFetch.apply(this, arguments);
    const type = playbackTypeOf(u);
    if (type) {
      promise
        .then((res) => res.clone().text())
        .then((body) => {
          receivedPlaybackResources = true;
          post({ type, url: u, body });
        })
        .catch(() => {});
    }
    return promise;
  };

  // 保険: 動画が再生可能になっても再生情報を捕まえられなかった場合、URL の作品IDで待機状態を解除する
  let readyTicks = 0;
  const timer = setInterval(() => {
    if (receivedPlaybackResources) return clearInterval(timer);
    const video = document.querySelector("#dv-web-player video");
    if (!video || video.readyState < 2) return;
    if (++readyTicks < 5) return;
    clearInterval(timer);
    const m = location.href.match(/(?:\/video\/detail\/|\/dp\/|\/detail\/)([A-Z0-9]{10,})/);
    if (!m) return;
    console.warn("[Subtitles for LL fix] 再生情報を捕捉できなかったため、URL から作品IDを補完します:", m[1]);
    post({
      type: "/GetVodPlaybackResources",
      url: location.href,
      body: JSON.stringify({ playbackData: { result: { contentId: "sfll-fallback:" + m[1] } } }),
    });
  }, 1000);
})();

// ===== 2. 広告対策: 広告中も字幕が進み、広告の長さだけタイミングがずれる問題 =====
// Prime Video の広告は本編と同じ video 要素のタイムラインに挟み込まれるため、広告中も video.currentTime が進む。
// 拡張機能はそれを本編の時刻として字幕を進めるので、広告が明けると広告の長さだけ字幕が先に進んでしまう。
// このスクリプトは
//   1. 広告中は、進んだ広告の秒数だけ拡張機能の「字幕タイミング」をマイナス側にずらし続ける。
//      拡張機能から見た時刻が広告の開始時点で止まるので、右側の字幕リストも止まる。画面上の字幕は隠す。
//   2. 広告が明けたあとも、その秒数ぶんのずらしを保つ。
// （1.0.0 は広告中の timeupdate イベントを止めていたが、Prime Video のプレーヤー自身にも届かなくなり、
//   広告の途中で再生が止まって「ビデオを視聴できません」になったため、イベントは止めないようにした）
// 拡張機能本体の修正版 (2.1.0-patched の広告対策入り) を使っている場合は何もしない。
(function () {
  if (window.__subtitlesForLLAdFix) return;
  window.__subtitlesForLLAdFix = true;

  const AD_SELECTOR = "#dv-web-player .atvwebplayersdk-ad-timer-remaining-time";
  const HIDE_CLASS = "subtitles-fll-ad-playing";
  const OPENING_CLASS = "subtitles-fll-ad-fix-opening-menu";
  const log = (...a) => console.log("[Subtitles for LL 広告対策]", ...a);

  const patchedExtension = () => document.documentElement?.dataset.subtitlesForLlAdPatch === "1";

  // 広告中に画面上の字幕を隠す / 調整メニューを裏で開くときに見えないようにする。
  // 読み込み直後に付けたものはページ側の処理で消されることがあるので、無ければ付け直す
  let style = null;
  const ensureStyle = () => {
    const root = document.documentElement;
    if (!root || (style && style.isConnected)) return;
    style = document.createElement("style");
    style.textContent =
      "html." + HIDE_CLASS + " #subtitles_fll_overlay_container{visibility:hidden !important;}" +
      "html." + OPENING_CLASS + " #subtitles_fll_adjustment_menu_window{visibility:hidden !important;}";
    (document.head || root).appendChild(style);
  };
  ensureStyle();
  document.addEventListener("DOMContentLoaded", ensureStyle);

  // ---- 拡張機能の「字幕タイミング」入力欄 ----
  const subtitlesLoaded = () => document.querySelector("#subtitles_fll_main_container .subtitles_fll_cell") != null;
  const timingInput = () => {
    let input = document.querySelector("#subtitles_fll_adjustment_menu_window .subtitles_fll_input_text_subtitle_timing");
    if (input) return input;
    // 調整メニューは一度開くまで作られない。見えないようにして開き、すぐ閉じる
    const tab = document.querySelectorAll("#subtitles_fll_main_container .subtitles_fll_menu_button")[2];
    if (!tab) return null;
    document.documentElement.classList.add(OPENING_CLASS);
    try {
      tab.click();
      const close = document.querySelector("#subtitles_fll_adjustment_menu_window .subtitles_fll_adjustment_menu_close");
      if (close) close.click();
    } finally {
      document.documentElement.classList.remove(OPENING_CLASS);
    }
    return document.querySelector("#subtitles_fll_adjustment_menu_window .subtitles_fll_input_text_subtitle_timing");
  };

  // ---- 広告区間の記録 ----
  let src = null;
  let intervals = []; // [{ start, end }] 広告だった区間 (video.currentTime の秒)
  let lastTime = null;
  let lastWasAd = false;
  // 「字幕タイミング」の今の値に含めてある広告秒数。
  // 拡張機能 2.1.0 は作品ごとの調整値を保存はするが読み戻せない（読み込むたびに 0 から始まる）ため、ページを開くたびに 0 から数える
  let applied = 0;
  let lastWritten = null;
  let wasAd = false;

  const isAdPlaying = () => {
    const el = document.querySelector(AD_SELECTOR);
    return el != null && el.textContent.trim() !== "";
  };
  const adSecondsBefore = (t) => {
    let sum = 0;
    for (const r of intervals) if (t > r.start) sum += Math.min(t, r.end) - r.start;
    return sum;
  };

  const record = (video) => {
    const key = video.currentSrc || video.src;
    if (key !== src) {
      src = key; // 別の作品・エピソードに切り替わった
      intervals = [];
      lastTime = null;
      lastWasAd = false;
      applied = 0;
      lastWritten = null;
    }
    const t = video.currentTime;
    const ad = isAdPlaying();
    if (ad) {
      let cur = intervals.find((r) => t >= r.start - 1 && t <= r.end + 1);
      if (!cur) {
        // 広告になる直前の時刻から広告とみなす（timeupdate の間隔ぶんの取りこぼしを防ぐ）
        const start = !lastWasAd && lastTime != null && t - lastTime > 0 && t - lastTime < 1 ? lastTime : t;
        cur = { start, end: t };
        intervals.push(cur);
      }
      cur.start = Math.min(cur.start, t);
      cur.end = Math.max(cur.end, t);
    }
    lastTime = t;
    lastWasAd = ad;
    return ad;
  };

  // 「字幕タイミング」を、video の現在時刻までの広告秒数に合わせる
  const syncTiming = (video) => {
    if (!subtitlesLoaded()) return;
    const input = timingInput();
    if (!input) return;
    const value = Number(input.value);
    if (isNaN(value)) return;

    if (lastWritten == null) {
      lastWritten = value;
    } else if (value !== lastWritten) {
      // 拡張機能かユーザーが値を変えた。0 なら字幕の選び直しなどでリセットされたとみなす
      if (value === 0) applied = 0;
      lastWritten = value;
    }

    const target = Math.round(adSecondsBefore(video.currentTime) * 100) / 100;
    if (Math.abs(target - applied) < 0.05) return;
    const next = Math.round((value + applied - target) * 100) / 100;
    input.value = String(next);
    input.dispatchEvent(new Event("change")); // 拡張機能が字幕タイミングを変更・保存する
    if (!isAdPlaying()) log("広告 " + target.toFixed(1) + " 秒ぶん字幕タイミングを補正: " + value + " → " + next);
    applied = target;
    lastWritten = next;
  };

  const isPlayerVideo = (el) => el instanceof HTMLVideoElement && el.closest("#dv-web-player") != null;

  // 捕捉フェーズで window に登録すると、video 要素に付いた拡張機能のリスナーより先に動く
  window.addEventListener(
    "timeupdate",
    (e) => {
      const video = e.target;
      if (!isPlayerVideo(video) || patchedExtension()) return;
      ensureStyle();
      const ad = record(video);
      document.documentElement.classList.toggle(HIDE_CLASS, ad);
      // 拡張機能に渡る前にタイミングを直す。イベント自体は止めない（止めるとプレーヤーが広告の途中で止まる）
      syncTiming(video);
      if (wasAd && !ad) log("広告が明けました。広告 " + applied.toFixed(1) + " 秒ぶん字幕タイミングを補正しています");
      wasAd = ad;
    },
    true,
  );
  window.addEventListener(
    "seeked",
    (e) => {
      const video = e.target;
      if (!isPlayerVideo(video) || patchedExtension() || isAdPlaying()) return;
      syncTiming(video); // 広告より前に戻った場合などに補正量を合わせ直す
    },
    true,
  );
})();
