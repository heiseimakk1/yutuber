# 素材（音・3Dモデル・画像）の置き場所 — ほかのAI・人への引き継ぎ（2026-12-20〜）

- 試し版 `beta/index.html` の大きな素材は、`assets/<指紋12桁>.txt` に切り出してある。中身は元の base64（または data URL）の文字列そのまま。
- 本体の中では `__A('指紋')`（起動前に読む）／`__AD('指紋')`（後から読む：効果音すべてと URAH_B64・NEKO_GLB・MANN_B64・NUI_GLB・UWA_GLB・GIRL_B64）になっている。
- `/* __ASSETS_BEGIN__` 〜 `/* __ASSETS_END__ */` は道具が自動で書く所。手で直さない。
- 新しい素材は、今までどおり base64 のまま本体に書いてよい。そのあと `python3 tools/split_assets.py beta/index.html` を実行すると切り出される（実行できなければ、そのままでも動く）。
- やってはいけないこと
  - `assets/` のファイルを消す・名前を変える・中身を変える。
  - 後から読む変数や `SFX_B64` の中身を、`await __AW(値)` を通さずに文字列として使う（例：`atob(URAH_B64)` はだめ、`atob(await __AW(URAH_B64))` にする）。
  - `file://` で開いて確かめる（素材を読めない。ローカルサーバーか GitHub Pages の試し版で確かめる）。
- 本番へは今までどおり `cp beta/index.html index.html`。`assets/` と `tools/` も一緒にコミットする。
