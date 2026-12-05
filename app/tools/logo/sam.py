# Máscaras dos dois carrinhos do logo com o SAM (rembg), por pontos marcados no desenho original.
# Uso (venv com rembg[cpu]; modelos em U2NET_HOME, ex. D:/Cache/u2net):
#   python sam.py ../../public/logo-carrinhos.webp <pasta_das_mascaras>
import sys
from PIL import Image
from rembg import new_session, remove
import numpy as np
src, pasta = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGBA')
bg = Image.new('RGBA', im.size, (255,255,255,255)); bg.alpha_composite(im); rgb = bg.convert('RGB')
s = new_session('sam')
P = lambda x,y,l=1: {"type":"point","data":[x,y],"label":l}
left = [P(480,200),P(690,220),P(900,520),P(870,640),P(560,260),P(210,195),P(600,450),P(600,770),P(470,850),P(700,600),P(860,560),P(800,850),P(1100,480,0),P(1000,200,0)]
right = [P(1560,330),P(1250,520),P(1400,400),P(1600,380),P(1450,500),P(1500,720),P(1300,820),P(1620,830),P(1280,560),P(1100,480,0),P(1000,200,0)]
for name, pts in (('esq', left), ('dir', right)):
    m = remove(rgb, session=s, sam_prompt=pts, only_mask=True)
    m.save(f'{pasta}/mask-{name}.png')
    print(name, (np.array(m)>127).mean())
