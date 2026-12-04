import sys; sys.path.insert(0,'/tmp/base')
import numpy as np, cv2
from PIL import Image
from extract import load_base, align
from crisp import dewm
src,bg,base,xs,ys=load_base('/tmp/base/m.png')
bm=np.array(Image.open('/home/claude/oboardgame/img/av/base_m.png')).astype(int)
bf=np.array(Image.open('/home/claude/oboardgame/img/av/base_f.png')).astype(int)
r=1; out_ids=['c_hood','c_mtm','c_check','c_denim','c_knit','c_stripe']
tiles=[]
for k,n in enumerate(out_ids,4):
    w,v,sc=align(src,dewm(f'c{k}.png')); print(n,round(v,3),sc)
    o=np.zeros((135,135,4),np.uint8)
    for j in range(76,135):
        for i in range(135):
            c=np.median(w[int(ys[j])-r:int(ys[j])+r+1,int(xs[i])-r:int(xs[i])+r+1].reshape(-1,3),0)
            b=bm[j,i]
            if np.abs(c-bg).sum()<45 or (j>=108 and i>=114 and min(c)>170 and max(c)-min(c)<70 and b[3]==0):
                if b[3]>0 or bf[j,i,3]>0: o[j,i]=(0,0,0,1)
                continue
            if b[3]>0 and np.abs(c-b[:3]).sum()<=30 and j<84: continue     # 목·턱은 그대로
            o[j,i,:3]=c; o[j,i,3]=255
    # 작은 조각 제거
    h=(o[:,:,3]>1).astype(np.uint8); kk,lab,st,_=cv2.connectedComponentsWithStats(h,8); big=st[1:,4].max()
    for i in range(1,kk):
        if st[i,4]<20: o[lab==i,3]=0
    Image.fromarray(o).save(f'/home/claude/oboardgame/img/av/items/{n}.png')
    for bb in (bm,bf):
        a=bb.copy(); a[o[:,:,3]==1,3]=0; on=o[:,:,3]>1; a[on]=o[on]
        vv=np.zeros((135,135,3)); vv[:]=(40,60,140); al=a[...,3:]/255; vv=(a[...,:3]*al+vv*(1-al)).astype(np.uint8)
        tiles.append(Image.fromarray(vv).crop((10,55,125,135)).resize((230,160),Image.NEAREST))
o2=Image.new('RGB',(230*6,320))
for t,im in enumerate(tiles): o2.paste(im,((t//2)*230,(t%2)*160))
o2.save('prev2.png')
