import sys; sys.path.insert(0,'/tmp/base')
import numpy as np, cv2
from PIL import Image
from extract import load_base, align
from crisp import dewm
src,bg,base,xs,ys=load_base('/tmp/base/m.png')
bm=np.array(Image.open('/home/claude/oboardgame/img/av/base_m.png')).astype(int)
bf=np.array(Image.open('/home/claude/oboardgame/img/av/base_f.png')).astype(int)
r=1; ids=['c_santa','c_ski','c_hike','c_guard','c_hanbok','c_vest']
HATEND={'c_santa':74}; BODY0={'c_guard':62}
OUT='/home/claude/oboardgame/img/av/items'
def clean(o,minA=20):
    h=(o[:,:,3]>1).astype(np.uint8); kk,lab,st,_=cv2.connectedComponentsWithStats(h,8)
    for i in range(1,kk):
        if st[i,4]<minA: o[lab==i,3]=0
for k,n in enumerate(ids,1):
    w,v,sc=align(src,dewm(f's{k}.png')); print(n,round(v,3),sc)
    body=np.zeros((135,135,4),np.uint8); hat=np.zeros((135,135,4),np.uint8)
    for j in range(135):
        for i in range(135):
            c=np.median(w[int(ys[j])-r:int(ys[j])+r+1,int(xs[i])-r:int(xs[i])+r+1].reshape(-1,3),0)
            b=bm[j,i]
            isbg=np.abs(c-bg).sum()<45 or (j>=100 and i>=110 and min(c)>170 and max(c)-min(c)<70 and b[3]==0)
            b0=BODY0.get(n,76); he=HATEND.get(n,58)
            if j>=76 or (j>=b0 and b[3]==0 and i>=84):
                if isbg:
                    if b[3]>0 or bf[j,i,3]>0: body[j,i]=(0,0,0,1)
                    continue
                if b[3]>0 and np.abs(c-b[:3]).sum()<=30 and j<84: continue
                body[j,i,:3]=c; body[j,i,3]=255
            elif j<=58 or (j<=he and b[3]==0):
                if n=='c_vest': continue
                if isbg: continue
                if b[3]>0 and np.abs(c-b[:3]).sum()<=45: continue
                if j>=40 and b[3]>0 and np.abs(c-b[:3]).sum()<=90 and c[0]>c[2]+20: continue   # 이마·귀 피부
                hat[j,i,:3]=c; hat[j,i,3]=255
    clean(body); clean(hat,30)
    # 모자는 가장 큰 덩어리만
    h=(hat[:,:,3]>1).astype(np.uint8); kk,lab,st,_=cv2.connectedComponentsWithStats(h,8)
    if kk>1:
        big=1+np.argmax(st[1:,4]); hat[(lab!=big)&(hat[:,:,3]>1),3]=0
    Image.fromarray(body).save(f'{OUT}/{n}.png')
    if n!='c_vest': Image.fromarray(hat).save(f'{OUT}/{n}_h.png')
