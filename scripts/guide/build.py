"""Builds the beginner guide from content.py:
  docs/GUIA.<lang>.md      (read on GitHub; GIFs from public/guia/gifs)
  public/guia/<lang>.html  (published with the app at .../Rotempo/guia/)
  public/guia/index.html   (picks the reader's language)
Run: python3 scripts/guide/build.py
"""
import html, json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from content import UI, INTRO, INSTALL, SECTIONS, FAQ, GLOSSARY

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
VERSION = json.load(open(os.path.join(ROOT, 'package.json')))['version']
LANGS = ['es', 'en', 'it']
NAMES = {'es': 'Español', 'en': 'English', 'it': 'Italiano'}
MANUAL = {'es': 'MANUAL.es.md', 'en': 'MANUAL.en.md', 'it': 'MANUAL.it.md'}
REPO = 'https://github.com/MarcoZarateVaz/Rotempo/blob/main/docs/'


def md_inline(s):
    return s


def html_inline(s):
    s = html.escape(s, quote=False)
    s = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', s)
    s = re.sub(r'(https://[^\s<*]+[^\s<*.,)])', r'<a href="\1">\1</a>', s)
    return s


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(text)


def build_md(lang):
    u = UI[lang]
    out = [f"# {u['title']}", '', f"_{u['subtitle']}_ · {u['version']} {VERSION}", '']
    out += [p + '\n' for p in INTRO[lang]]
    out += [f"> {u['how']}", '']
    out += [f"**{u['langs']}:** " + ' · '.join(f'[{NAMES[l]}](GUIA.{l}.md)' if l != lang else f'**{NAMES[l]}**' for l in LANGS), '']
    out += [f"## {u['toc']}", '']
    t, steps = INSTALL[lang]
    out.append(f'0. [{t}](#0-{slug(t)})')
    for i, (sid, gif, part, d) in enumerate(SECTIONS, 1):
        out.append(f'{i}. [{d[lang][0]}](#{i}-{slug(d[lang][0])})')
    out += [f"- [{u['faq']}](#{slug(u['faq'])})", f"- [{u['glossary']}](#{slug(u['glossary'])})", '']
    out += [f'## 0. {t}', '']
    out += [f'{j}. {s}' for j, s in enumerate(steps, 1)] + ['', f"{u['install']}: [INSTALL.md](INSTALL.md)", '']
    cur = None
    for i, (sid, gif, part, d) in enumerate(SECTIONS, 1):
        if part != cur:
            cur = part
            out += ['---', '', f"**{u['part' + str(part)]}**", '']
        title, why, st, tip = d[lang]
        out += [f'## {i}. {title}', '', why, '']
        out += [f'<img src="../public/guia/gifs/{lang}/{gif}.gif" alt="{html.escape(title)}" width="320">', '']
        out += [f'{j}. {s}' for j, s in enumerate(st, 1)]
        out += ['', f"> **{u['tip']}:** {tip}", '']
    out += ['---', '', f"## {u['faq']}", '']
    for q, a in FAQ[lang]:
        out += [f'**{q}**  ', a, '']
    out += [f"## {u['glossary']}", '']
    for w, m in GLOSSARY[lang]:
        out.append(f'- **{w}:** {m}')
    out += ['', f"{u['more']}: [{MANUAL[lang]}]({MANUAL[lang]}) · {u['install']}: [INSTALL.md](INSTALL.md)", '']
    write(os.path.join(ROOT, 'docs', f'GUIA.{lang}.md'), '\n'.join(out))


def slug(s):
    s = s.lower()
    s = re.sub(r'[^\w\s-]', '', s, flags=re.UNICODE)
    return re.sub(r'\s+', '-', s.strip())


CSS = """
:root{--bg:#06191b;--bar:#041214;--card:#0c2629;--card2:#17393d;--border:#1a3d41;--text:#e9f7f6;--muted:#93b7b8;--accent:#ff7a5f;--on-accent:#2a0b04;--ok:#4fd6c5;--on-ok:#04211d;--pink:#ff3b6b}
*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:72px}
body{margin:0;background:var(--bg);color:var(--text);font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,Inter,sans-serif;-webkit-text-size-adjust:100%}
a{color:var(--ok);overflow-wrap:anywhere}
header.bar{position:sticky;top:0;z-index:5;background:var(--bar);border-bottom:1px solid var(--border)}
.bar .in{max-width:1040px;margin:auto;display:flex;align-items:center;gap:10px;padding:8px 16px}
.brand{display:flex;align-items:center;gap:8px;font-weight:700;color:var(--text);text-decoration:none;margin-right:auto}
.brand img{display:block;width:30px;height:30px}
.langs{display:flex;gap:2px;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:2px}
.langs a{color:var(--muted);text-decoration:none;font:600 13px/1 ui-monospace,monospace;padding:8px 9px;border-radius:6px}
.langs a[aria-current]{background:var(--ok);color:var(--on-ok)}
.btn{display:inline-flex;align-items:center;gap:6px;background:var(--accent);color:var(--on-accent);font-weight:700;text-decoration:none;border-radius:8px;padding:9px 14px;font-size:14px;white-space:nowrap}
main{max-width:1040px;margin:auto;padding:24px 16px 64px}
h1{font-size:clamp(28px,5vw,40px);line-height:1.15;margin:8px 0 8px}
.sub{color:var(--muted);font-size:18px;margin:0 0 20px}
.intro p{margin:0 0 12px;max-width:72ch}
.how{display:flex;gap:12px;align-items:flex-start;background:var(--card2);border:1px solid var(--border);border-left:4px solid var(--pink);border-radius:10px;padding:12px 14px;margin:18px 0 26px}
.dot{flex:none;width:22px;height:22px;border-radius:50%;border:4px solid var(--pink);box-shadow:0 0 0 4px rgba(255,59,107,.3);margin-top:2px}
.toc{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px;margin:0 0 34px;padding:0;list-style:none}
.toc a{display:flex;gap:10px;align-items:center;background:var(--card);border:1px solid var(--border);border-radius:10px;padding:10px 12px;color:var(--text);text-decoration:none;min-height:48px}
.toc a:hover{border-color:var(--ok)}
.n{flex:none;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:var(--ok);color:var(--on-ok);font:700 13px/1 ui-monospace,monospace}
.part{font:700 13px/1.35 ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--ok);margin:44px 0 14px}
section.step{display:grid;grid-template-columns:1fr 340px;grid-template-areas:'head fig' 'body fig';grid-template-rows:auto 1fr;column-gap:28px;align-items:start;background:var(--card);border:1px solid var(--border);border-radius:14px;padding:22px;margin:0 0 18px}
.step h2{display:flex;gap:12px;align-items:center;font-size:23px;line-height:1.25;margin:0 0 6px}
.step .head{grid-area:head}.step .body{grid-area:body}.step figure{grid-area:fig}
.step .why{color:var(--muted);margin:0 0 14px}
.step ol{margin:0 0 14px;padding-left:0;list-style:none;counter-reset:s}
.step li{counter-increment:s;position:relative;padding:6px 0 6px 38px;border-top:1px solid var(--border)}
.step li:first-child{border-top:0}
.step li::before{content:counter(s);position:absolute;left:0;top:6px;width:26px;height:26px;border-radius:50%;border:2px solid var(--ok);color:var(--ok);display:grid;place-items:center;font:700 13px/1 ui-monospace,monospace}
.tip{background:rgba(255,122,95,.08);border:1px solid rgba(255,122,95,.4);border-radius:10px;padding:10px 12px;font-size:15px}
.tip b:first-child{color:var(--accent)}
figure{margin:0;position:sticky;top:76px}
figure img{display:block;width:100%;height:auto;border-radius:12px;border:1px solid var(--border);background:#000}
.plain{background:var(--card);border:1px solid var(--border);border-radius:14px;padding:22px;margin:0 0 18px}
.plain h2{display:flex;gap:12px;align-items:center;margin:0 0 10px;font-size:23px;line-height:1.25}
.faq dt{font-weight:700;margin-top:12px}.faq dd{margin:4px 0 0;color:var(--text)}
.gl{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px;padding:0;list-style:none}
.gl li{background:var(--card2);border-radius:10px;padding:10px 12px}
footer{color:var(--muted);font-size:14px;border-top:1px solid var(--border);padding-top:16px;margin-top:30px}
.top{display:inline-block;margin-top:6px;font-size:14px}
@media (max-width:760px){section.step{grid-template-columns:1fr;grid-template-areas:'head' 'fig' 'body';padding:16px}figure{position:static;max-width:360px;margin:0 auto 16px;width:100%}.bar .btn span{display:none}}
@media (prefers-color-scheme:light){:root{--bg:#e6f2f1;--bar:#fbfefe;--card:#fbfefe;--card2:#d6e8e6;--border:#cbe0de;--text:#0e3a3d;--muted:#456b6d;--accent:#ff6a4d;--ok:#0b7a6b;--on-ok:#fff}.tip b:first-child{color:#a93216}}
"""


def build_html(lang):
    u = UI[lang]
    e = html_inline
    h = []
    h.append(f'<!DOCTYPE html><html lang="{lang}"><head><meta charset="utf-8">')
    h.append('<meta name="viewport" content="width=device-width, initial-scale=1">')
    h.append(f'<title>{html.escape(u["title"])}</title><meta name="description" content="{html.escape(u["subtitle"])}">')
    h.append('<link rel="icon" href="../icons/favicon.svg" type="image/svg+xml"><meta name="theme-color" content="#06191b">')
    h.append(f'<style>{CSS}</style></head><body>')
    langs = ''.join(f'<a href="{l}.html" hreflang="{l}"{" aria-current=page" if l == lang else ""}>{l.upper()}</a>' for l in LANGS)
    h.append(f'<header class="bar"><div class="in"><a class="brand" href="#top"><picture><source media="(prefers-color-scheme:light)" srcset="../icon.svg"><img src="../icon-dark.svg" alt=""></picture>Rotempo</a>'
             f'<nav class="langs" aria-label="{u["langs"]}">{langs}</nav><a class="btn" href="../"><span>{u["open_app"]}</span> ↗</a></div></header>')
    h.append(f'<main id="top"><h1>{e(u["title"])}</h1><p class="sub">{e(u["subtitle"])}</p>')
    h.append('<div class="intro">' + ''.join(f'<p>{e(p)}</p>' for p in INTRO[lang]) + '</div>')
    h.append(f'<div class="how"><span class="dot" aria-hidden="true"></span><div>{e(u["how"])}</div></div>')
    t, steps = INSTALL[lang]
    toc = [f'<li><a href="#instalar"><span class="n">0</span>{e(t)}</a></li>']
    for i, (sid, gif, part, d) in enumerate(SECTIONS, 1):
        toc.append(f'<li><a href="#{sid}"><span class="n">{i}</span>{e(d[lang][0])}</a></li>')
    toc.append(f'<li><a href="#faq"><span class="n">?</span>{e(u["faq"])}</a></li>')
    h.append(f'<h2 class="part" style="margin-top:0">{e(u["toc"])}</h2><ul class="toc">{"".join(toc)}</ul>')
    h.append(f'<div class="plain" id="instalar"><h2><span class="n">0</span> {e(t)}</h2><ol>' + ''.join(f'<li>{e(s)}</li>' for s in steps) + f'</ol><p><a href="{REPO}INSTALL.md">{e(u["install"])}</a></p></div>')
    cur = None
    for i, (sid, gif, part, d) in enumerate(SECTIONS, 1):
        if part != cur:
            cur = part
            h.append(f'<h2 class="part">{e(u["part" + str(part)])}</h2>')
        title, why, st, tip = d[lang]
        h.append(f'<section class="step" id="{sid}"><div class="head"><h2><span class="n">{i}</span>{e(title)}</h2><p class="why">{e(why)}</p></div>')
        h.append(f'<figure><img src="gifs/{lang}/{gif}.gif" width="400" height="844" loading="lazy" decoding="async" alt="{html.escape(title)}"></figure>')
        h.append('<div class="body"><ol>' + ''.join(f'<li>{e(s)}</li>' for s in st) + '</ol>')
        h.append(f'<p class="tip"><b>{e(u["tip"])}:</b> {e(tip)}</p><a class="top" href="#top">↑ {e(u["top"])}</a></div></section>')
    h.append(f'<div class="plain faq" id="faq"><h2>{e(u["faq"])}</h2><dl>' + ''.join(f'<dt>{e(q)}</dt><dd>{e(a)}</dd>' for q, a in FAQ[lang]) + '</dl></div>')
    h.append(f'<div class="plain"><h2>{e(u["glossary"])}</h2><ul class="gl">' + ''.join(f'<li><b>{e(w)}</b><br>{e(m)}</li>' for w, m in GLOSSARY[lang]) + '</ul></div>')
    h.append(f'<footer>{e(u["version"])} {VERSION} · <a href="{REPO}{MANUAL[lang]}">{e(u["more"])}</a> · <a href="{REPO}INSTALL.md">{e(u["install"])}</a></footer></main></body></html>')
    write(os.path.join(ROOT, 'public', 'guia', f'{lang}.html'), '\n'.join(h) + '\n')


INDEX = """<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rotempo · Guía / Guide / Guida</title><link rel="icon" href="../icons/favicon.svg" type="image/svg+xml"><meta name="theme-color" content="#06191b">
<script>(function(){var l=(navigator.languages&&navigator.languages[0]||navigator.language||'en').slice(0,2).toLowerCase();location.replace((l==='es'||l==='it'?l:'en')+'.html'+location.hash)})()</script>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#06191b;color:#e9f7f6;font:18px system-ui,sans-serif}a{display:block;margin:10px;padding:14px 22px;border-radius:10px;background:#ff7a5f;color:#2a0b04;font-weight:700;text-decoration:none;text-align:center}</style></head>
<body><nav><a href="es.html">Guía en español</a><a href="en.html">Guide in English</a><a href="it.html">Guida in italiano</a></nav></body></html>
"""

if __name__ == '__main__':
    for l in LANGS:
        build_md(l)
        build_html(l)
    write(os.path.join(ROOT, 'public', 'guia', 'index.html'), INDEX)
    print('guide built for', VERSION)
