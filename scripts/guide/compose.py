import json, sys, os, subprocess, shutil, textwrap
from PIL import Image, ImageDraw, ImageFont
src, out = sys.argv[1], sys.argv[2]
m = json.load(open(os.path.join(src, 'manifest.json')))
FPS = 8
W, H = 400, 760
CAP = 84
def _font(size):
    for p in ('/usr/share/fonts/opentype/inter/Inter-SemiBold.otf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 'C:/Windows/Fonts/segoeuib.ttf', 'arialbd.ttf'):
        try:
            return ImageFont.truetype(p, size)
        except OSError:
            pass
    return ImageFont.load_default()
FB = _font(17)
frames = sorted(m['frames'], key=lambda f: f['t'])
caps = sorted(m['caps'], key=lambda c: c['t'])
def cap_at(t):
    cur = None
    for c in caps:
        if c['t'] <= t + 0.05: cur = c['text']
    return cur
def wrap(text, font, width):
    # Inter has no ⋯ (the app's menu button).
    words, lines, line = text.replace('⋯', '•••').split(), [], ''
    for w in words:
        tst = (line + ' ' + w).strip()
        if font.getlength(tst) <= width: line = tst
        else: lines.append(line); line = w
    if line: lines.append(line)
    return lines
def compose(img, text):
    canvas = Image.new('RGB', (W, H + CAP), (6, 25, 27))
    img = img.convert('RGB')
    if img.size != (W, H): img = img.resize((W, H))
    canvas.paste(img, (0, 0))
    d = ImageDraw.Draw(canvas)
    d.rectangle([0, H, W, H + 4], fill=(255, 106, 77))
    if text:
        lines = wrap(text, FB, W - 28)[:3]
        lh = 23
        y = H + 4 + (CAP - 4 - lh * len(lines)) // 2
        for ln in lines:
            d.text((14, y), ln, font=FB, fill=(233, 247, 246)); y += lh
    return canvas
tmp = os.path.join(src, 'seq'); shutil.rmtree(tmp, ignore_errors=True); os.makedirs(tmp)
n = 0; t = m['t0']; fi = 0; cur = None; cache = {}
while t <= m['t1']:
    while fi < len(frames) and frames[fi]['t'] <= t: cur = frames[fi]; fi += 1
    if cur is None and frames: cur = frames[0]
    key = (cur['p'] if cur else None, cap_at(t))
    if key not in cache:
        cache.clear(); cache[key] = compose(Image.open(cur['p']) if cur else Image.new('RGB', (W, H)), key[1])
    cache[key].save(os.path.join(tmp, f'{n:05d}.png')); n += 1; t += 1 / FPS
for e in m.get('extra', []):
    im = Image.open(e['path']).convert('RGB'); im.thumbnail((W, H))
    bg = Image.new('RGB', (W, H), (23, 57, 61)); bg.paste(im, ((W - im.width) // 2, (H - im.height) // 2))
    c = compose(bg, e['text'])
    for _ in range(int(e['ms'] / 1000 * FPS)): c.save(os.path.join(tmp, f'{n:05d}.png')); n += 1
os.makedirs(os.path.dirname(out), exist_ok=True)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', os.path.join(tmp, '%05d.png'),
  '-vf', 'split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
  '-loop', '0', out], check=True)
shutil.rmtree(tmp)
print(out, os.path.getsize(out) // 1024, 'KB', n, 'frames')
