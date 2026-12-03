set -e
cd /tmp/fix && python3 clean2.py >/dev/null
cd /home/claude/oboardgame/img/av/items && python3 - <<'PY'
import numpy as np, cv2, glob
from PIL import Image
for f in sorted(glob.glob('h_*.png')):
    a=np.array(Image.open(f)).astype(float); hair=a[:,:,3]>1
    hole=(~hair).astype(np.uint8); k,lab,st,_=cv2.connectedComponentsWithStats(hole,connectivity=4)
    for i in range(1,k):
        x,y,w,h,ar=st[i]
        if ar<=14 and x>0 and y>0 and x+w<135 and y+h<135:
            todo=lab==i
            for _ in range(10):
                if not todo.any(): break
                hh=a[:,:,3]>1
                for yy,xx in zip(*np.where(todo)):
                    nb=[a[y2,x2,:3] for y2 in range(yy-1,yy+2) for x2 in range(xx-1,xx+2) if hh[y2,x2] and a[y2,x2,3]==255]
                    if len(nb)>=2: a[yy,xx,:3]=np.median(nb,0); a[yy,xx,3]=255; todo[yy,xx]=False
    if f=='h_ribbon.png':
        sk=(a[:,:,3]==254)&(a[...,0]>a[...,2]+20); a[sk,3]=255
    Image.fromarray(a.astype(np.uint8)).save(f)
PY
