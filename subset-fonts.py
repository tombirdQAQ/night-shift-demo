"""裁剪正文与代码字体，生成 site/fonts/read.woff2、mono.woff2、mono-bold.woff2。
用法：uv run --with fonttools --with brotli subset-fonts.py NotoSansSC[wght].ttf DejaVuSansMono.ttf DejaVuSansMono-Bold.ttf
正文含 GB2312 全部汉字和 site 里出现的字符，改讲稿一般不用重跑。字重封顶 600，与苹方最粗一档接近。"""
import sys
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.subset import Subsetter, Options
from fontTools.varLib.instancer import instantiateVariableFont

site = Path(__file__).parent / 'site'
used = {ord(c) for p in site.iterdir() if p.suffix in {'.html', '.js', '.css'} and p.name != 'sw.js' for c in p.read_text(encoding='utf-8') if ord(c) >= 32}
gb = {ord(bytes([a, b]).decode('gb2312')) for a in range(0xa1, 0xf8) for b in range(0xa1, 0xff)
      if bytes([a, b]).decode('gb2312', 'ignore')}
ascii_ = set(range(32, 127)) | set(range(0xa0, 0x100))

def write(font, chars, name, axes=None):
    have = font.getBestCmap()
    opt = Options(); opt.flavor = 'woff2'; opt.layout_features = ['kern', 'liga', 'calt', 'locl', 'ccmp', 'mark', 'mkmk']
    s = Subsetter(opt); s.populate(unicodes=chars); s.subset(font)
    if axes: font = instantiateVariableFont(font, axes)
    font.flavor = 'woff2'; out = site / 'fonts' / name; font.save(out)
    print(name, out.stat().st_size // 1024, 'KB', '缺字:', ''.join(chr(c) for c in sorted(used - set(have)) if not 0x3000 <= c < 0xff70))

read, mono, bold = sys.argv[1:4]
write(TTFont(read), gb | ascii_ | used, 'read.woff2', {'wght': (400, 400, 600)})
for src, name in ((mono, 'mono.woff2'), (bold, 'mono-bold.woff2')):
    write(TTFont(src), ascii_ | {c for c in used if 0x2000 <= c < 0x2c00}, name)
