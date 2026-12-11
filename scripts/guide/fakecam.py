"""Draws the made-up part the fake camera films (no real shop photos in the guide)."""
from PIL import Image, ImageDraw, ImageFont
W,H=640,480
im=Image.new('RGB',(W,H))
d=ImageDraw.Draw(im)
for y in range(H):
    c=int(70+60*y/H); d.line([(0,y),(W,y)],fill=(c,c+4,c+10))
# bench
d.rectangle([0,360,W,H],fill=(92,74,58))
for x in range(0,W,80): d.line([(x,360),(x+40,H)],fill=(80,64,50),width=3)
# spindle body (drawn cylinder)
def cyl(x0,x1,yc,r,col,shade):
    d.rectangle([x0,yc-r,x1,yc+r],fill=col)
    for i in range(r):
        a=int(40*(i/r))
        d.line([(x0,yc-r+i),(x1,yc-r+i)],fill=tuple(min(255,v+40-a) for v in col))
    d.rectangle([x0,yc+r//3,x1,yc+r],fill=shade)
    d.ellipse([x1-r//2,yc-r,x1+r//2,yc+r],fill=tuple(min(255,v+30) for v in col),outline=(40,40,40),width=2)
cyl(110,420,250,85,(150,155,165),(115,120,130))
cyl(420,520,250,40,(175,180,188),(135,140,150))
cyl(520,590,250,18,(200,200,205),(160,160,168))
for x in (170,230,290,350): d.line([(x,168),(x,332)],fill=(105,110,118),width=4)
d.ellipse([80,165,140,335],fill=(120,125,135),outline=(40,40,40),width=2)
d.ellipse([95,215,125,285],fill=(60,60,66))
def _font(size):
    for p in ('/usr/share/fonts/opentype/inter/Inter-Bold.otf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 'C:/Windows/Fonts/segoeuib.ttf', 'arialbd.ttf'):
        try:
            return ImageFont.truetype(p, size)
        except OSError:
            pass
    return ImageFont.load_default()
f=_font(26)
d.rounded_rectangle([200,200,330,236],radius=6,fill=(240,240,235))
d.text((212,203),"DEMO-01",font=f,fill=(30,30,30))
# small wear mark
d.ellipse([455,232,478,262],fill=(150,95,60))
import os, subprocess
tmp = os.path.join(os.path.dirname(os.path.abspath(__file__)), '.tmp'); os.makedirs(tmp, exist_ok=True)
png = os.path.join(tmp, 'fakecam.png'); im.save(png)
# Chromium's fake camera plays this video in a loop.
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-loop', '1', '-i', png, '-t', '1', '-r', '15', '-pix_fmt', 'yuv420p', os.path.join(tmp, 'fakecam.y4m')], check=True)
