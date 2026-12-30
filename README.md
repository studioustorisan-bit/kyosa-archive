# キョサのアーカイブ

A fan-art archive for **@kyoru8_2021** (Golden Kamuy fan art). It is a plain static site
(HTML/CSS/JS, no build step) hosted on GitHub Pages. Editing happens in the browser and is
saved straight to this repository through the GitHub API.

```
index.html          page
assets/app.js       all logic (search, timeline, viewer, editor)
assets/style.css    styles
data/posts.json     every post: date, text, X link, images, tags, confidence, note, hidden
data/tags.json      tag categories (for the tag browser) + search aliases (おがた → 尾形百之助 …)
data/auth.json      created by the setup screen: the GitHub token, encrypted with the edit password
img/full/           images, max 2000px JPEG
img/thumb/          thumbnails, 480px WebP
```

## 1. Publish with GitHub Pages

1. Repository → **Settings → Pages**.
2. *Source*: **Deploy from a branch**, *Branch*: `main`, folder `/ (root)` → **Save**.
3. After a minute the site is at `https://<your-username>.github.io/kyosa-archive/`.

## 2. Create the edit key (once)

The site needs a GitHub token that is allowed to change **only this repository**.

1. GitHub → your avatar → **Settings → Developer settings → Personal access tokens →
   Fine-grained tokens → Generate new token**.
2. *Repository access*: **Only select repositories** → `kyosa-archive`.
3. *Permissions → Repository permissions → Contents*: **Read and write**. Nothing else.
4. Expiration: as long as you like. When it expires, just repeat step 3 below with a new token.
5. Copy the token (`github_pat_…`). Do not paste it anywhere except the site's setup form.

## 3. Set the edit password (once)

1. Open the site → **編集** (top right) → **初期設定・パスワード変更（管理者用）**.
2. Repository is pre-filled (`<you>/kyosa-archive`), branch `main`, paste the token,
   choose the password for mom (8+ characters) twice → **保存する**.
3. Wait 1–2 minutes for Pages to rebuild, then log in with that password.

The token is encrypted in the browser (PBKDF2-SHA256, 310 000 rounds → AES-GCM) and only the
encrypted blob is committed as `data/auth.json`. Anyone who knows the password can edit; to
change the password or revoke access, revoke the token on GitHub and run setup again.
Pick a password that is not trivially guessable, because the encrypted file is public.
Worst case, every change is a git commit and can be reverted.

## 4. Mom's workflow

* **編集** → password → "この端末ではログインしたままにする" keeps her logged in on her phone.
* **⚠️要確認** shows only posts whose automatic tags I was unsure about. The orange box in each
  post explains what was unclear (unknown character, unusual costume, possible collab, only
  page 1 checked, …).
* Tap a post → **✏️ この投稿を編集** → tap × to remove a tag, tap a chip to add one, or type a
  new tag → **✅ 確認済み** → **保存する**.
* **＋ 新しい投稿** adds a new drawing (pick the images; resizing happens on the phone).
  Paste the X URL in "日付・本文・リンク" so the 「Xで見る」 button works.
* **🏷 タグの整理** renames tags (renaming to an existing name merges them), changes their
  category, or removes them everywhere.
* **サイトに表示しない** hides a post (e.g. a garden photo) without deleting it.
* Saved changes appear on the public page after about 1–2 minutes.

## Privacy note

"要確認" badges and notes are only *displayed* in edit mode, but they are stored in
`data/posts.json`, which is public like the rest of the site. Don't write anything in notes that
must stay secret. The page has `noindex`, so search engines are asked not to list it.

## Getting the rest of her posts

The first version contains the ~100 posts X makes publicly available without logging in
(2022-09 → 2026-12) plus the 2026-12-19 4-koma. For **everything**, have mom download her
official archive: X → **Settings → Your account → Download an archive of your data**. X emails a
link in a day or so. The zip contains every tweet and its original images
(`data/tweets.js`, `data/tweets_media/`). Upload the zip (or just those two) to this repository
or a new session, and the import + tagging can be redone the same way: drawings only, garden and
food photos skipped, uncertain ones marked ⚠️要確認.

## The bouncing Ogata

`assets/ogata.js` + `img/ogata/*.png`. Ogata hops around the title.

* Tap him: he jumps. Tap 5 times quickly: he gets mad for 5 seconds.
* Now and then he slowly rolls along the ground (one or two full turns).
* Every so often a snack pops up wherever you are on the page, even when Ogata is off screen.
  Drag it onto him (hold it near the top or bottom edge to scroll the page) and he munches for 3 s:
  * しいたけ → sad for 30 s
  * あんこう鍋 → happy for 30 s
  * おにぎり → sleepy for 30 s
  * お寿司 → cat for 30 s
  * 刺青人皮 → no munching, he wears it → smug for 30 s
  * 脳みそ → brain freeze for 30 s
  * 干し柿 → meh for 30 s
  * カワウソ鍋 → hot (blushing, sweaty) for 30 s
  * チョウザメ / 軍帽 → no munching, he wears it → fish-Ogata / hat-Ogata for 30 s

It pauses when the title is scrolled off screen and stays still for people who turn on
"reduce motion". To swap the faces, replace the PNGs (same size, transparent).
