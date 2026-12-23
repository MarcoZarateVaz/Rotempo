"""A piece of a PDF page as a 400 px wide picture: crop.py src out y h [w], in % of the page, from the left edge."""
import sys
from PIL import Image
src, out, y, h = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4])
w = float(sys.argv[5]) if len(sys.argv) > 5 else 100
im = Image.open(src); W, H = im.size
c = im.crop((0, int(H * y / 100), int(W * w / 100), int(H * (y + h) / 100)))
c = c.resize((400, int(c.height * 400 / c.width)), Image.LANCZOS)
c.save(out)
