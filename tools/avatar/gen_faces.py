import numpy as np, math
from PIL import Image
B=np.array(Image.open('/home/claude/oboardgame/img/av/base_f.png')).astype(int)
dark=lambda p: p[3]>0 and p[:3].sum()<250
Y0,C=66,82   # 턱선 시작 행, 기본 턱끝 행
xl={};xr={}
for y in range(Y0,C+1):
    xs=[x for x in range(30,106) if dark(B[y,x])]
    xl[y]=min(xs); xr[y]=max(xs)
cx=(xl[70]+xr[70])/2
NECK=B[84].copy()
def make(k, C2, blush=False):
    N=B.copy()
    for y in range(Y0,C2+4):
        t=(y-Y0)/(C2-Y0)
        if y<=C2:
            ys=int(round(Y0+(y-Y0)*(C-Y0)/(C2-Y0))); ys=min(max(ys,Y0),C)
            f=k(min(t,1)); hl=(cx-xl[ys])*f; hr=(xr[ys]-cx)*f
        else: ys=None
        for x in range(28,108):
            inside= ys is not None and (cx-hl-0.5)<=x<=(cx+hr+0.5)
            if inside:
                sx=cx+(x-cx)/f; sx=int(round(min(max(sx,xl[ys]),xr[ys]))); N[y,x]=B[ys,sx]
            else:
                was_face = Y0<=y<=C and xl[y]<=x<=xr[y]
                if not was_face and not (y>C and 56<=x<=80): continue
                if y>min(C2,79) and 57<=x<=79: N[y,x]=NECK[x] if y<=C+2 else B[y,x]   # 턱 아래는 목 그늘
                else: N[y,x]=(0,0,0,0)
        # 턱끝 아래 목 부분 이어주기
    if blush:
        for (x0,x1) in ((42,53),(83,94)):
            for y in range(61,66):
                for x in range(x0,x1):
                    p=N[y,x]
                    if p[3]>0 and p[:3].sum()>560:
                        w=0.45*(1-abs((x-(x0+x1)/2)/((x1-x0)/2))**2)
                        N[y,x,:3]=(p[:3]*(1-w)+np.array([238,150,150])*w).astype(int)
    item=np.zeros((135,135,4),np.uint8)
    diff=(N!=B).any(2)
    er=diff&(N[:,:,3]==0)&(B[:,:,3]>0); item[er]=(0,0,0,1)
    pa=diff&(N[:,:,3]>0); item[pa]=N[pa]
    return item
S={
 'f_1':(lambda t:1-0.30*t**1.6, 85, False),                                  # V라인: 턱끝 길고 뾰족
 'f_2':(lambda t:1+0.09*math.sin(math.pi*min(t*0.95,1)), 79, True),          # 발그레 동글: 짧고 둥근 턱 + 볼터치
 'f_3':(lambda t:1-0.12*t, 84, False),                                       # 계란형: 길쭉 갸름
 'f_4':(lambda t:1+0.17*math.sin(math.pi*min(t*1.05,1))**0.8, 80, True),     # 통통 볼살
 'f_5':(lambda t:(1+0.17*min(t/0.65,1)) if t<0.8 else (1.17-(t-0.8)/0.2*0.5), 81, False),  # 각진형
 'f_6':(lambda t:1+0.06*math.sin(math.pi*t), 77, True),                      # 아기형: 짧은 턱
}
for n,(k,c2,bl) in S.items():
    Image.fromarray(make(k,c2,bl)).save(f'/home/claude/oboardgame/img/av/items/{n}.png')
# 미리보기
tiles=[]
for n in ['','f_1','f_2','f_3','f_4','f_5','f_6']:
    c=B.copy().astype(np.uint8)
    if n:
        it=np.array(Image.open(f'/home/claude/oboardgame/img/av/items/{n}.png')); c[it[:,:,3]==1,3]=0; on=it[:,:,3]>1; c[on]=it[on]
    v=np.zeros((135,135,3)); v[:]=(40,60,140); al=c[...,3:]/255; v=(c[...,:3]*al+v*(1-al)).astype(np.uint8)
    tiles.append(Image.fromarray(v).crop((25,30,110,100)).resize((255,210),Image.NEAREST))
o=Image.new('RGB',(255*7,210))
for i,t in enumerate(tiles): o.paste(t,(i*255,0))
o.save('/tmp/face2/prev.png')
