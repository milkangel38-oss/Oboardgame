import numpy as np, cv2, glob, os, sys
from PIL import Image
sys.path.insert(0,'/tmp/fix')
exec(open('/tmp/fix/acc.py').read().split('names=')[0])   # hsvarr
SKIN=np.array([245,211,187.])
DECO={'h_ribbon','h_sidebun','h_curlbob','h_braid'}
OUT='/home/claude/oboardgame/img/av/items'
for f in sorted(glob.glob('/tmp/fix/h_*.png')):
    n=os.path.basename(f)[:-4]
    a=np.array(Image.open(f)).astype(float); hair=a[:,:,3]>1
    rep=[]
    # 1) 앞머리 사이에 잘못 들어간 피부색 칸 → 투명(기본형 피부가 보이게)
    sk=hair&(np.abs(a[...,:3]-SKIN).sum(2)<40)&((a[...,1]-a[...,2])<38)
    a[sk,3]=0; rep.append(('skin',int(sk.sum())))
    if n=='h_mushroom':   # 턱 아래 초커 줄
        m=np.zeros_like(hair); m[76:,57:79]=True; m&=a[:,:,3]>1; a[m,3]=0; rep.append(('choker',int(m.sum())))
    # 2) 작은 머리카락 조각 지우기
    hair=(a[:,:,3]>1).astype(np.uint8); k,lab,st,_=cv2.connectedComponentsWithStats(hair,connectivity=8)
    small=0
    for i in range(1,k):
        if st[i,cv2.CC_STAT_AREA]<10: a[lab==i,3]=0; small+=st[i,cv2.CC_STAT_AREA]
    rep.append(('bits',small))
    # 3) 머리카락 안의 작은 구멍(3칸 이하) 메우기
    hair=a[:,:,3]>1; hole=(~hair).astype(np.uint8); k,lab,st,_=cv2.connectedComponentsWithStats(hole,connectivity=4)
    filled=0
    for i in range(1,k):
        if st[i,cv2.CC_STAT_AREA]<=3:
            for y,x in zip(*np.where(lab==i)):
                nb=[a[yy,xx,:3] for yy in range(y-1,y+2) for xx in range(x-1,x+2) if 0<=yy<135 and 0<=xx<135 and hair[yy,xx]]
                if len(nb)>=5 and a[y,x,3]!=1: a[y,x,:3]=np.median(nb,0); a[y,x,3]=255; filled+=1
    rep.append(('holes',filled))
    # 4) 장식(리본 등)은 알파 254로 표시 → 머리색을 바꿔도 원래 색
    hair=a[:,:,3]>1; a[hair,3]=255
    if n in DECO:
        H,S,V=hsvarr(a); L=0.3*a[...,0]+0.59*a[...,1]+0.11*a[...,2]; sel=hair&(L>=30)
        sMed,hMed=np.median(S[sel]),np.median(H[sel]); dh=np.minimum(abs(H-hMed),360-abs(H-hMed))
        vMed=np.median(V[sel]); acc=(hair&(V>60)&(S>0.3)&(((dh>55)&(S>sMed+0.1))|((vMed<110)&(V>vMed+55)&(S>0.35)))).astype(np.uint8)
        acc=cv2.morphologyEx(acc,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8))&hair.astype(np.uint8)
        k,lab,st,_=cv2.connectedComponentsWithStats(acc,connectivity=8); c=0
        for i in range(1,k):
            if st[i,cv2.CC_STAT_AREA]>=6: a[lab==i,3]=254; c+=st[i,cv2.CC_STAT_AREA]
        rep.append(('deco',c))
    Image.fromarray(a.astype(np.uint8)).save(f'{OUT}/{n}.png'); print(n,rep)
