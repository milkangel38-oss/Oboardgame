# 수정 그림에서 바뀐 부분(아이템)만 오려서 기본형과 같은 135칸 도트로 만들어요
import numpy as np, cv2, sys
sys.path.insert(0,'/tmp/base')
from crisp import crisp, dewm
from PIL import Image
P=7.59
def load_base(src_path):
    src=dewm(src_path); bg=np.median(src[5:40,5:40].reshape(-1,3),0)
    base,(ox,oy,xs,ys)=crisp(src,P,bg)
    return src,bg,base,xs,ys
def align(src, ed):
    face=src[330:600,330:700]   # 눈·코·입 (머리카락이 덮지 않는 곳)
    best=None
    for sc in np.arange(0.9,1.12,0.004):
        big=cv2.resize(ed,(int(ed.shape[1]*sc),int(ed.shape[0]*sc)),interpolation=cv2.INTER_LINEAR)
        r=cv2.matchTemplate(big,face,cv2.TM_CCOEFF_NORMED); _,v,_,loc=cv2.minMaxLoc(r)
        if best is None or v>best[0]: best=(v,sc,loc)
    v,sc,(lx,ly)=best
    big=cv2.resize(ed,(int(ed.shape[1]*sc),int(ed.shape[0]*sc)),interpolation=cv2.INTER_LINEAR)
    M=np.float32([[1,0,330-lx],[0,1,330-ly]])
    return cv2.warpAffine(big,M,(src.shape[1],src.shape[0]),borderMode=cv2.BORDER_REPLICATE),v,sc
def extract(src,bg,xs,ys,edit_path,kind):
    ed=dewm(edit_path)
    w,v,sc=align(src,ed)
    bl=lambda a: cv2.GaussianBlur(a.astype(np.float32),(0,0),2.5)
    diff=np.abs(bl(w)-bl(src)).sum(2)>60
    wi=w.astype(int)
    isbg=(np.abs(wi-bg).sum(2)<40)
    m=diff&~isbg
    if kind=='hair':
        sat=wi.max(2)-wi.min(2)
        gray=(sat<22)&(wi.sum(2)>420)                    # 회색 민소매
        skin=(np.abs(wi-np.array([246,214,190])).sum(2)<60)
        m&=~gray&~skin
    m=m.astype(np.uint8)
    m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3),np.uint8)); m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((7,7),np.uint8))
    out=np.zeros((len(ys),len(xs),4),np.uint8); r=max(1,int(P*0.2)); hh=int(P/2)
    for j,y in enumerate(ys):
        for i,x in enumerate(xs):
            cell=m[int(y)-hh:int(y)+hh+1,int(x)-hh:int(x)+hh+1]
            if cell.size and cell.mean()>0.5:
                c=np.median(w[int(y)-r:int(y)+r+1,int(x)-r:int(x)+r+1].reshape(-1,3),0)
                if (c[1]-c[0]>28) and (c[1]-c[2]>5) and c[1]>150: continue   # 민트 배경 조각
                out[j,i,:3]=c; out[j,i,3]=255
    # 따로 떨어진 작은 조각은 지워요
    a=(out[:,:,3]>0).astype(np.uint8); k,lab,st,_=cv2.connectedComponentsWithStats(a,8)
    if k>1:
        keep=max(st[1:,cv2.CC_STAT_AREA])
        for i in range(1,k):
            if st[i,cv2.CC_STAT_AREA]<max(25,keep*0.08): out[lab==i,3]=0
    if kind=='hair':
        # 기본형 머리(대머리)가 헤어 밖으로 삐져나오는 곳 = 수정 그림에선 배경인 곳 → '지우기' 표시(알파 1)
        for j,y in enumerate(ys[:int(len(ys)*0.55)]):
            for i,x in enumerate(xs):
                if out[j,i,3]: continue
                c=np.median(w[int(y)-r:int(y)+r+1,int(x)-r:int(x)+r+1].reshape(-1,3),0)
                if np.abs(c-bg).sum()<40: out[j,i]=(0,0,0,1)
    return out,v,sc
def wear(base,*items):
    # 기본형 + 아이템 겹치기 (알파 1 = 아래를 지우기)
    a=np.array(base).copy()
    for it in items:
        it=np.array(it); er=it[:,:,3]==1; a[er,3]=0
        on=it[:,:,3]>1; a[on]=it[on]
    return Image.fromarray(a)
if __name__=='__main__':
    src,bg,base,xs,ys=load_base('/tmp/base/f3.png')
    for name in sys.argv[1:]:
        out,v,sc=extract(src,bg,xs,ys,f'/tmp/it2/{name}.png','hair' if name.startswith('h_') else 'top')
        Image.fromarray(out).save(f'/tmp/it2/item_{name}.png'); print(name,'match',round(v,3),'scale',round(sc,3))
