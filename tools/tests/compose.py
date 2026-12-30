import sys
from PIL import Image
# kullanım: compose.py out.png a.png b.png [c.png ...]  -> yan yana
out=sys.argv[1]; ims=[Image.open(p) for p in sys.argv[2:]]
W=Image.new('RGB',(sum(i.width for i in ims)+10*(len(ims)-1), max(i.height for i in ims)),(20,20,20)); x=0
for i in ims: W.paste(i,(x,0)); x+=i.width+10
W.save(out); print('ok', W.size)
