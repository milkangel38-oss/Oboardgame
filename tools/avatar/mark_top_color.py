# 의상 칸 나누기 (알파로 표시)
#  252 = 옷 사이로 보이는 피부(고른 피부색으로)  253 = 옷 주 색(고른 옷 색으로)  255 = 포인트(원래 색 그대로)
import numpy as np, cv2
from PIL import Image
bm=np.array(Image.open('img/av/base_m.png')).astype(int)
def L(a): return 0.3*a[...,0]+0.59*a[...,1]+0.11*a[...,2]
def S(a): return a[...,:3].max(2)-a[...,:3].min(2)
yy,xx=np.mgrid[0:135,0:135]
box=lambda x0,x1,y0,y1:(xx>=x0)&(xx<=x1)&(yy>=y0)&(yy<=y1)
white=lambda a:(L(a)>185)&(S(a)<45)
KEEP={   # 원래 색으로 남길 포인트
 'c_hood':  lambda a: white(a)&box(55,80,88,135),
 'c_mtm':   lambda a: (L(a)>150)&(S(a)<60),
 'c_check': lambda a: (S(a)<45),
 'c_denim': lambda a: white(a)|((a[...,0]>a[...,2]+45)&(a[...,0]>120)),
 'c_knit':  lambda a: np.zeros(a.shape[:2],bool),
 'c_stripe':lambda a: (L(a)>150)&(S(a)<60),
 'c_suit_b':lambda a: white(a)|(box(62,73,84,112)&(L(a)<60)),
 'c_kor':   lambda a: (a[...,2]>a[...,0]+10)|white(a)|box(*FLAG)&(S(a)>0)|box(*FLAG),
 'c_leather':lambda a: white(a)|((L(a)>165)&(S(a)<40)),
 'c_cardi': lambda a: white(a),
 'c_hawaii':lambda a: white(a)|((a[...,1]>a[...,0]+15)&(a[...,1]>a[...,2]+5)),
 'c_doc':   lambda a: ~((L(a)>150)&(S(a)<45)),
 'c_chef':  lambda a: ~((L(a)>140)&(S(a)<45)),
 'c_police':lambda a: (S(a)>70)&(a[...,0]>a[...,2])|((L(a)>150)&(S(a)<45)),
 'c_fire':  lambda a: ~((a[...,0]>a[...,1]+35)&(a[...,1]>a[...,2]+10)),
 'c_army':  lambda a: np.ones(a.shape[:2],bool),
 'c_ski':   lambda a: ~((a[...,0]>a[...,1]+60)&(a[...,0]>a[...,2]+50)),
 'c_hike':  lambda a: ~((a[...,1]>a[...,0]+15)&(a[...,1]>a[...,2]+5)),
 'c_vest':  lambda a: ~((a[...,0]>a[...,1]+40)&(a[...,1]>a[...,2]+8)),
 'c_santa': lambda a: np.ones(a.shape[:2],bool),
 'c_guard': lambda a: np.ones(a.shape[:2],bool),
 'c_hanbok':lambda a: np.ones(a.shape[:2],bool),
 'c_hanbok_f':lambda a: np.ones(a.shape[:2],bool),
 'c_doc_f': lambda a: np.ones(a.shape[:2],bool),
 'c_cardi_f':lambda a: white(a),
 'c_school_f':lambda a: white(a)|box(64,80,94,118),
 'c_school':lambda a: white(a)|box(60,76,84,118)&~((a[...,0]>a[...,2]+18)&(L(a)<205)&~box(62,74,84,118)),
}
def skinlike(a): r,g,b=a[...,0],a[...,1],a[...,2]; return (r>140)&(r>=g)&(g>=b)&(r-b>=40)&(r-b<=110)&(g-b<=65)
for n in KEEP:
    p=f'img/av/items/{n}.png'; a=np.array(Image.open(p)).astype(int)
    on=a[:,:,3]>1; a[on,3]=255
    if n=='c_kor':
        fl=on&white(a)&box(80,110,85,115); ys,xs=np.where(fl); FLAG=(xs.min()-1,xs.max()+1,ys.min()-1,ys.max()+1)
    r,g,b=a[...,0],a[...,1],a[...,2]
    warm=(r>=g)&(g>=b)&(r-g<=80)&(g-b>=8)
    sk=on&skinlike(a)&warm&(L(a)>165)&(n in ('c_stripe','c_kor','c_school'))&((xx<40)|(xx>95))
    # 목 주변: 기본형 피부 색들과 옷 색들 중 더 가까운 쪽으로 나눠요
    NB=box(44,92,72,92 if n=='c_school' else 104)&on
    skin_ref=bm[box(40,95,55,100)&(bm[:,:,3]>0)&(bm[...,0]>=bm[...,1])&(bm[...,1]>=bm[...,2])&(bm[...,0]-bm[...,2]>=15)][:,:3]
    skin_ref=np.unique(skin_ref,axis=0)
    gar=a[on&~box(40,95,70,106)&~skinlike(a)&(~warm if n not in ('c_knit','c_school') else True)][:,:3]
    if len(gar)>1500: gar=gar[np.random.default_rng(0).choice(len(gar),1500,replace=False)]
    Bsk=(bm[:,:,3]>0)&(bm[...,0]>=bm[...,1])&(bm[...,1]>=bm[...,2])&(bm[...,0]-bm[...,2]>=15)
    thr=30 if n in ('c_knit','c_school') else 70
    sk|=NB&Bsk&(np.abs(a[...,:3]-bm[...,:3]).sum(2)<thr)
    ys,xs=np.where(NB&~sk&warm)
    for y,x in zip(ys,xs):
        c=a[y,x,:3]; ds=np.abs(skin_ref-c).sum(1).min(); dg=np.abs(gar-c).sum(1).min()
        if ds<dg and (ds<30 or n!='c_school'): sk[y,x]=True
    if n=='c_school': sk&=~box(60,76,84,118)          # 갈색 넥타이는 피부 아님
    a[sk&(np.abs(a[...,:3]-bm[...,:3]).sum(2)<20)&(bm[:,:,3]>0),3]=0     # 기본형과 같은 피부는 지워서 기본형이 보이게
    sk&=a[:,:,3]>0; a[sk,3]=252
    on&=a[:,:,3]>0
    keep=on&~sk&KEEP[n](a)
    # 포인트 작은 점(3칸 이하)은 주 색으로 흡수
    k,lab,st,_=cv2.connectedComponentsWithStats(keep.astype(np.uint8),8)
    for i in range(1,k):
        if st[i,4]<=3: keep[lab==i]=False
    main=on&~sk&~keep
    # 주 색 안의 1칸 구멍(원래 색 점)도 흡수
    m8=cv2.filter2D(main.astype(np.uint8),-1,np.ones((3,3),np.uint8))
    absorb=keep&(m8>=7); main|=absorb
    a[main,3]=253
    Image.fromarray(a.astype(np.uint8)).save(p); print(n,'main',int(main.sum()),'skin',int(sk.sum()),'keep',int((on&~sk&~main).sum()))
