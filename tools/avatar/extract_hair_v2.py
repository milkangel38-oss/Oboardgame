import sys, glob, os; sys.path.insert(0,'/tmp/base')
import numpy as np, cv2
from PIL import Image
from extract import load_base, align
from crisp import dewm
src,bg,base,xs,ys=load_base('/tmp/base/f3.png')
bf=np.array(Image.open('/home/claude/oboardgame/img/av/base_f.png')).astype(int)
SK=np.array([245,211,187])
def extract(path):
    w,v,sc=align(src,dewm(path)); r=1
    out=np.zeros((135,135,4),np.uint8)
    for j,y in enumerate(ys):
        for i,x in enumerate(xs):
            c=np.median(w[int(y)-r:int(y)+r+1,int(x)-r:int(x)+r+1].reshape(-1,3),0)
            b=bf[j,i]
            if np.abs(c-bg).sum()<45:
                if j<80 and b[3]>0: out[j,i]=(0,0,0,1)
                continue
            skinlike=np.abs(c-SK).sum()<60 and (c[1]-c[2])<42
            if 48<=j<=92 and 50<=i<=85: continue                      # 얼굴 가운데·목은 머리카락 아님
            if j>=94 and i>=110 and min(c)>170 and max(c)-min(c)<60: continue   # 오른쪽 아래 ✦ 워터마크(밝은 민트·흰색만)
            if b[3]>0 and j>=40 and c[0]>c[1]>c[2] and c[0]>150 and 25<=c[0]-c[2]<=110 and c[1]-c[2]<45: continue   # 피부·볼터치
            if b[3]==0 or np.abs(c-b[:3]).sum()>45 or (j<40 and not skinlike):
                out[j,i,:3]=c; out[j,i,3]=255
    a=(out[:,:,3]>1).astype(np.uint8); k,lab,st,_=cv2.connectedComponentsWithStats(a,8)
    for i in range(1,k):
        if st[i,cv2.CC_STAT_AREA]<12: out[lab==i,3]=0
    # 정수리(이마 위) 빈칸은 머리카락으로
    o=out.astype(int); todo=np.zeros((135,135),bool); todo[:24]=(bf[:24,:,3]>0)&(o[:24,:,3]<=1)
    for _ in range(40):
        if not todo.any(): break
        hair=o[:,:,3]>1
        for yy,xx in zip(*np.where(todo)):
            nb=[o[y2,x2,:3] for y2 in range(yy-1,yy+2) for x2 in range(xx-1,xx+2) if 0<=y2<135 and 0<=x2<135 and hair[y2,x2]]
            if nb: o[yy,xx,:3]=np.median(nb,0); o[yy,xx,3]=255; todo[yy,xx]=False
    return o.astype(np.uint8),v
cur={os.path.basename(f)[:-4]:np.array(Image.open(f))[:,:,3]>1 for f in glob.glob('/home/claude/oboardgame/img/av/items/h_*.png')}
M={'h_asym':'h_asym','h_band_src':'h_band','h_braid':'h_braid','h_curlbob':'h_curlbob','h_flip':'h_flip','h_longblack':'h_longblack','h_n10':'h_layerbob','h_n11':'h_blunt','h_n2':'h_ribbon','h_n4':'h_lowbun','h_n6':'h_mushroom','h_n8':'h_hime','h_n9':'h_wavelong','h_pony':'h_pony','h_short':'h_short','h_sidebun':'h_sidebun','h_straight':'h_straight','h_twin':'h_twin'}
srcs=[f'/tmp/it2/{k}.png' for k in M]
for f in srcs:
    o,v=extract(f); m=o[:,:,3]>1
    best=max(cur,key=lambda k:(m&cur[k]).sum()/max(1,(m|cur[k]).sum()))
    iou=(m&cur[best]).sum()/(m|cur[best]).sum()
    Image.fromarray(o).save(f'/tmp/fix/src/{M[os.path.basename(f)[:-4]]}.png'); print(os.path.basename(f),'->',best,round(iou,2),round(v,3))
