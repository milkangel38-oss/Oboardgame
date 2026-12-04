import numpy as np, cv2, sys
from PIL import Image
def pixel_eye(path, TW, maxH=13):
    r=np.array(Image.open(path).convert('RGB')).astype(int)
    H0,W0=r.shape[:2]
    bgc=np.median(np.concatenate([r[0],r[-1],r[:,0],r[:,-1]]),0)
    isbg=np.abs(r-bgc).sum(2)<40
    ys,xs=np.where(~isbg); r=r[ys.min():ys.max()+1, xs.min():xs.max()+1]; isbg=isbg[ys.min():ys.max()+1, xs.min():xs.max()+1]
    H,W=r.shape[:2]
    dk=(r.sum(2)<300).astype(np.uint8)
    wall=cv2.dilate(dk,np.ones((7,7),np.uint8)); free=((1-wall)&isbg).astype(np.uint8)
    out_m=np.zeros((H,W),bool)
    for (x,y) in [(0,0),(W-1,0),(0,H-1),(W-1,H-1)]:
        if free[y,x]:
            m=np.zeros((H+2,W+2),np.uint8); cv2.floodFill(free.copy(),m,(x,y),2,flags=4|(255<<8)|cv2.FLOODFILL_MASK_ONLY); out_m|=m[1:-1,1:-1]>0
    out_m|=isbg&(cv2.dilate(out_m.astype(np.uint8),np.ones((9,9),np.uint8))>0)
    TH=min(maxH,max(6,round(TW*H/W)))
    o=np.zeros((TH,TW,4),np.uint8)
    for j in range(TH):
        for i in range(TW):
            y0,y1=int(j*H/TH),int((j+1)*H/TH); x0,x1=int(i*W/TW),int((i+1)*W/TW)
            c=r[y0:y1,x0:x1].reshape(-1,3); om=out_m[y0:y1,x0:x1].reshape(-1)
            if (c.sum(1)<140).mean()>0.33: o[j,i]=(28,26,38,255); continue
            if om.mean()>0.6: continue
            cc=c[~om] if (~om).any() else c
            o[j,i,:3]=np.median(cc,0); o[j,i,3]=255
    L=o[...,:3].sum(2)/3; sat=o[...,:3].max(2)-o[...,:3].min(2)
    # 테두리 행의 회색 얼룩 제거
    for j in (0,TH-1):
        g=(o[j,:,3]>0)&(sat[j]<30)&(L[j]>70)&(L[j]<215); o[j,g,3]=0
    return o
def make_item(sp, out_path):
    b=np.array(Image.open('/home/claude/oboardgame/img/av/base_m.png')).astype(int)
    skin=np.median(b[62:65,60:75,:3].reshape(-1,3),0)
    item=np.zeros((135,135,4),np.uint8)
    for (x0,x1) in ((43,63),(73,94)):
        for y in range(47,61):
            for x in range(x0,x1):
                if np.abs(b[y,x,:3]-skin).sum()>45: item[y,x,:3]=skin; item[y,x,3]=255
    TH,TW=sp.shape[:2]; oy=54-TH//2
    cxR,cxL=83,52
    def put(s,cx):
        ox=cx-TW//2
        for j in range(TH):
            for i in range(TW):
                if s[j,i,3]: item[oy+j,ox+i]=s[j,i]
    put(sp,cxR); put(sp[:,::-1],cxL)
    Image.fromarray(item).save(out_path)
    c=b.copy(); on=item[:,:,3]>1; c[on]=item[on]
    v=np.zeros((135,135,3)); v[:]=(40,60,140); al=c[...,3:]/255; v=(c[...,:3]*al+v*(1-al)).astype(np.uint8)
    return Image.fromarray(v).crop((30,35,105,75)).resize((300,160),Image.NEAREST)
tiles=[]
for k,(p,tw) in enumerate([('r2.png',18),('r3.png',17),('r4.png',15)],2):
    sp=pixel_eye(p,tw); tiles.append(make_item(sp,f'/tmp/eye2/e_m{k}.png'))
o=Image.new('RGB',(900,160))
for i,t in enumerate(tiles): o.paste(t,(i*300,0))
o.save('/tmp/eye2/prev3.png')
