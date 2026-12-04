# 새 의상을 넣을 때마다 돌리는 점검: 예전에 생겼던 문제들이 다시 생기지 않았는지 숫자로 확인해요
#  python3 tools/avatar/check_tops.py        (문제 없으면 'OK', 있으면 '⚠' 줄을 보여줘요)
import re, numpy as np, cv2
from PIL import Image
src=open('js/avatar-maker.js').read()
block=src[src.index('export const PX_TOPS'):src.index('];',src.index('export const PX_TOPS'))]
tops=re.findall(r"\{ id: '([^']+)', name: '([^']+)'([^}]*)\}",block)
BM=bm=np.array(Image.open('img/av/base_m.png')).astype(int); BF=bf=np.array(Image.open('img/av/base_f.png')).astype(int)
body=((bm[:,:,3]>0)|(bf[:,:,3]>0)).astype(np.uint8); near=cv2.dilate(body,np.ones((7,7),np.uint8))>0
yy,xx=np.mgrid[0:135,0:135]
def skinlike(a): r,g,b=a[...,0],a[...,1],a[...,2]; return (r>140)&(r>=g)&(g>=b)&(r-b>=40)&(r-b<=110)&(g-b<=65)
bad=0
for tid,name,rest in tops:
    bm=BF if "sex: 'f'" in rest else BM
    a=np.array(Image.open(f'img/av/items/{tid}.png')).astype(int); on=a[:,:,3]>1; al=a[:,:,3]
    w=[]
    mint=on&(bm[:,:,3]==0)&(np.abs(a[...,:3]-np.array([139,211,180])).sum(2)<45)
    if mint.sum(): w.append(f'민트 배경색 칸 {mint.sum()}')
    wm=on&(yy>=100)&(xx>=108)&(bm[:,:,3]==0)&(a[...,:3].min(2)>165)&((a[...,:3].max(2)-a[...,:3].min(2))<60)
    if wm.sum()>3: w.append(f'오른쪽 아래 워터마크 자리 {wm.sum()}')
    out=on&(bm[:,:,3]==0)&(yy>=95); L_=(out&(xx<=26)).sum(); R_=(out&(xx>=108)).sum()
    if R_>L_+40: w.append(f'오른쪽 아래만 튀어나온 조각 {R_-L_}')
    k2,lab2,st2,_=cv2.connectedComponentsWithStats(on.astype(np.uint8),8)
    big=st2[1:,4].max() if k2>1 else 0; far=sum(st2[i,4] for i in range(1,k2) if st2[i,4]<big*0.05)
    if far: w.append(f'몸에서 떨어진 조각 {far}')
    neck=(al==253)&skinlike(a)&(np.abs(a[...,:3]-bm[...,:3]).sum(2)<40)&(bm[:,:,3]>0)&(xx>=46)&(xx<=90)&(yy>=74)&(yy<=100)
    if neck.sum()>12 and 'fixed' not in rest: w.append(f'목 피부가 옷 색으로 칠해짐 {neck.sum()}')
    m=(al==253).astype(np.uint8); m8=cv2.filter2D(m,-1,np.ones((3,3),np.uint8))
    iso=(al==255)&(m8>=7)
    if iso.sum()>15 and 'fixed' not in rest: w.append(f'옷 색 사이 혼자 남은 원래색 점 {iso.sum()}')
    hole=(~on).astype(np.uint8); k,lab,st,_=cv2.connectedComponentsWithStats(hole,connectivity=4)
    holes=sum(st[i,4] for i in range(1,k) if st[i,4]<=6 and st[i,0]>0 and st[i,1]>76 and (body[lab==i]).all() and not skinlike(bm[lab==i]).all())
    if holes>20: w.append(f'옷 속 작은 구멍 {holes}')
    if (al==253).sum()==0 and 'fixed' not in rest: w.append('색 바꿀 칸이 없음')
    if 'hat' in rest:
        h=np.array(Image.open(f'img/av/items/{tid}_h.png')); hy=np.where((h[:,:,3]>1)&(bm[:,:,3]>0)&(xx>=40)&(xx<=95))[0]
        if len(hy)==0: w.append('모자 그림이 비어 있음')
        elif hy.max()>60: w.append(f'모자가 얼굴까지 내려옴 (줄 {hy.max()})')
    print(('⚠ ' if w else 'OK ')+f'{name} ({tid})'+(': '+' / '.join(w) if w else ''))
    bad+=bool(w)
print('문제 있는 의상:',bad)
