#!/usr/bin/env python3
"""幽tuber：本体（index.html）に埋め込まれた大きな素材を、assets/ の別ファイルへ切り出す道具。

使い方（リポジトリの一番上で）:
    python3 tools/split_assets.py beta/index.html

- <script type="module"> の中にある、2000文字以上の base64 の文字列（音 mp3・3Dモデル glb・画像 jpg など）と、
  文字列まるごとが data:...;base64,... の画像 を探す。
- 中身をそのまま assets/<内容の指紋12桁>.txt に書き出し（同じ中身なら同じ名前＝何度実行しても増えない）、
  本体の文字列は __A('<指紋>') に置き換える。
- 本体の冒頭（school-assets.mjs を読み込む行のすぐ下）の「__ASSETS_BEGIN__〜__ASSETS_END__」に、
  読み込む一覧と読み込み処理を書く（毎回作り直す。手で直さない）。
- __A('...') はゲームの起動前にすべて読み終わっているので、今までの文字列とまったく同じに使える。
- 一度切り出したあとで、ChatGPT などが新しい素材を base64 のまま本体に貼っても、もう一度これを実行すれば切り出される。
"""
import hashlib, os, re, sys

MIN = 2000
path = sys.argv[1] if len(sys.argv) > 1 else 'beta/index.html'
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
adir = os.path.join(root, 'assets')
os.makedirs(adir, exist_ok=True)
s = open(path, encoding='utf-8').read()

m0 = s.find('<script type="module">')
m1 = s.find('</script>', m0)
head, body, tail = s[:m0], s[m0:m1], s[m1:]

n_new = 0
def put(text):
    global n_new
    h = hashlib.sha1(text.encode('ascii')).hexdigest()[:12]
    p = os.path.join(adir, h + '.txt')
    if not os.path.exists(p):
        open(p, 'w', encoding='ascii', newline='').write(text); n_new += 1
    return h

pat = re.compile(r"""(['"`])((?:data:[a-z0-9.+/-]+;base64,)?[A-Za-z0-9+/=]{%d,})\1""" % MIN)
cnt = 0
def rep(m):
    global cnt
    cnt += 1
    return "__A('%s')" % put(m.group(2))
body = pat.sub(rep, body)

# ── 後から読む素材（タイトル画面には要らない物）：__AD('指紋') にする。使う所は await __AW(変数) で待つ（本体側で一度だけ直してある）
DEFER_SFX_MIN = 0          # 効果音（SFX_B64）のうち、これより大きい物。0＝効果音は全部、タイトルが出たあとに裏で読む
DEFER_VARS = ['URAH_B64', 'NEKO_GLB', 'MANN_B64', 'NUI_GLB', 'UWA_GLB', 'GIRL_B64']   # 怪異・仕掛けのモデル（その周に出る時・入る前に読み終える）
asz = lambda h: os.path.getsize(os.path.join(adir, h + '.txt'))
spans = []
for mm in re.finditer(r"Object\.assign\(SFX_B64,\s*\{", body):
    spans.append((mm.start(), body.find('})', mm.end())))
mm = re.search(r"const SFX_B64 = \{", body)
if mm: spans.append((mm.start(), body.find('};', mm.end())))
for mm in re.finditer(r"SFX_B64\.\w+\s*=\s*", body): spans.append((mm.start(), body.find(';', mm.end())))
for v in DEFER_VARS:
    mm = re.search(r"const " + v + r"\s*=", body)
    if mm: spans.append((mm.start(), body.find(';', mm.end()), 'all'))
def tier(m):
    for sp in spans:
        if sp[0] <= m.start() <= sp[1] and (len(sp) > 2 or asz(m.group(2)) > DEFER_SFX_MIN): return "__AD('%s')" % m.group(2)
    return m.group(0)
body = re.sub(r"__A(D?)\('([0-9a-f]{12})'\)", tier, body)
ids = sorted(set(re.findall(r"__A\('([0-9a-f]{12})'\)", body)), key=lambda h: asz(h))   # 小さい物から（進み具合が早く動き、見張り役が止まったと思わない）
dids = sorted(set(re.findall(r"__AD\('([0-9a-f]{12})'\)", body)), key=lambda h: asz(h))
block = ("/* __ASSETS_BEGIN__ 2026-12-20 素材（音・3Dモデル・画像）は assets/ の別ファイル。tools/split_assets.py が自動で書く所なので手で直さない。\n"
 "   __A('指紋')：起動前に読み終える素材。今までの base64 の文字列とまったく同じに使える。\n"
 "   __AD('指紋')：後から読む素材（長い効果音・怪異のモデル）。読み終わる前は目印の入れ物が入るので、使う所で await __AW(値) で待つ。\n"
 "   __AALL()：後から読む素材が全部そろうまで待つ（校舎に入る前に待つ） */\n"
 "const __AL = [" + ",".join("'%s'" % h for h in ids) + "];\n"
 "const __ALD = [" + ",".join("'%s'" % h for h in dids) + "];\n"
 "const __AM = new Map(), __AP = new Map(), __ABASE = BETA ? '../assets/' : './assets/';\n"
 "/* 2026-12-25 一度読んだ素材は端末に置いておき、次からは通信しない（名前＝中身の指紋なので、古い物が混ざらない）。使えない環境では今まで通り */\n"
 "const __AC = (async () => { try { return await caches.open('yt-assets'); } catch (e) { return null; } })();\n"
 "const __AGET = async (h, signal) => { const u = __ABASE + h + '.txt'; let c = null; try { c = await __AC; const m = c && await c.match(u); if (m) { const v = await m.text(); if (v) return v; } } catch (e) { }\n"
 "  const r = await fetch(u, { signal }); if (!r.ok) throw new Error('HTTP ' + r.status); const v = await r.text(); if (c) c.put(u, new Response(v)).catch(() => { }); return v; };\n"
 "const __AF = h => { if (__AM.has(h)) return Promise.resolve(__AM.get(h)); if (__AP.has(h)) return __AP.get(h);\n"
 "  const p = (async () => { for (let t = 0; ; t++) { try { const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 25000); let v; try { v = await __AGET(h, ac.signal); } finally { clearTimeout(tm); } __AM.set(h, v); window.__ytAlive = Date.now(); return v; } catch (e) { if (t >= 3) { __AP.delete(h); throw new Error('素材を読み込めませんでした ' + h + ' ' + e.message); } await new Promise(z => setTimeout(z, 700 * (t + 1))); } } })();\n"
 "  __AP.set(h, p); return p; };\n"
 "{ const L = document.getElementById('loading'), st = L && L.querySelector('.lytStep'), pc = L && L.querySelector('.lytPct'), bar = L && L.querySelector('.lytTrack i'), tr = L && L.querySelector('.lytTrack');\n"
 "  let en = false; try { en = localStorage.getItem('yt_lang') === 'en'; } catch (e) { }\n"
 "  if (st) st.textContent = en ? 'Loading sounds and models' : '音と模型を読み込み中';\n"
 "  let done = 0, i = 0; window.__ytAlive = Date.now();\n"
 "  const one = async h => { await __AF(h); done++; const p = Math.round(done / __AL.length * 60); if (pc) pc.textContent = p + '%'; if (bar) bar.style.transform = 'scaleX(' + (p / 100) + ')'; if (tr) tr.setAttribute('aria-valuenow', p); };\n"
 "  try { await Promise.all(Array.from({ length: 8 }, async () => { while (i < __AL.length) await one(__AL[i++]); })); } catch (e) { if (window.__ytBootFail) window.__ytBootFail(); throw e; }\n"
 "}\n"
 "const __A = h => { const v = __AM.get(h); if (v === undefined) throw new Error('素材がありません ' + h); return v; };\n"
 "const __AD = h => __AM.has(h) ? __AM.get(h) : { __ad: h };\n"
 "const __AW = v => (v && typeof v === 'object' && v.__ad) ? __AF(v.__ad) : Promise.resolve(v);\n"
 "const __ADEF = (async () => { let i = 0; await Promise.all(Array.from({ length: 4 }, async () => { while (i < __ALD.length) { const h = __ALD[i++]; if (__ALATE.has(h)) continue; try { await __AF(h); } catch (e) { console.warn(e); } } })); })();\n"
 "/* 校舎に入る前：届かなかった物だけもう一度取りに行く。それでも届かない音は鳴らないだけで、入るのは止めない */\n"
 "const __AALL = async () => { await __ADEF; const miss = __ALD.filter(h => !__AM.has(h) && !__ALATE.has(h)); if (miss.length) await Promise.allSettled(miss.map(__AF)); };\n"
 "/* __ASSETS_END__ */\n")
b0 = body.find('/* __ASSETS_BEGIN__')
if b0 >= 0:
    b1 = body.find('/* __ASSETS_END__ */', b0) + len('/* __ASSETS_END__ */\n')
    body = body[:b0] + block + body[b1:]
else:
    anchor = body.find("await import(BETA ? '../school-assets.mjs'")
    if anchor < 0: sys.exit('読み込みを差し込む場所（school-assets.mjs の行）が見つかりません')
    nl = body.find('\n', anchor) + 1
    body = body[:nl] + block + body[nl:]

open(path, 'w', encoding='utf-8', newline='').write(head + body + tail)
print('置き換え %d か所 / 起動前の素材 %d 個 %.1fMB / 後から読む素材 %d 個 %.1fMB（新しく書いた %d 個）/ 本体 %.1fMB' % (cnt, len(ids), sum(asz(h) for h in ids) / 1e6, len(dids), sum(asz(h) for h in dids) / 1e6, n_new, os.path.getsize(path) / 1e6))
