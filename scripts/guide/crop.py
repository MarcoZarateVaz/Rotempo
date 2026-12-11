import sys
from PIL import Image
src, out, y, h = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4])
im = Image.open(src); W, H = im.size
c = im.crop((0, int(H * y / 100), W, int(H * (y + h) / 100)))
c = c.resize((400, int(c.height * 400 / W)), Image.LANCZOS)
c.save(out)
