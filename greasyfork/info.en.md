Works around bugs in the Chrome extension "[Subtitles for Language Learning (Prime Video)](https://chromewebstore.google.com/detail/subtitles-for-language-le/hlofmmmlhfelbfhcpapoackkglljfcnb)" 2.1.0, without modifying the extension.

It fixes:

- The subtitle panel stays at "Waiting for video to be loaded..."
- Subtitles keep moving during ads and drift by the length of the ad (subtitles are hidden and the panel stops during ads)

To also fix OpenSubtitles downloads ("Downloading..."), the saved subtitle timing and search errors, patch the extension itself: https://anki-master.neocities.org/subtitles-for-ll-fix

- Source code: https://github.com/macgyverisms/subtitles-for-ll-fix

Unofficial fix, not affiliated with the extension's author.
