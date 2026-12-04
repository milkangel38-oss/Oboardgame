# 의상의 '주 색' 칸을 알파 253으로 표시 → 사용자가 고른 색으로 바뀌어요 (나머지는 원래 색)
import numpy as np
from PIL import Image
R=lambda a: (a[...,0],a[...,1],a[...,2])
def L(a): r,g,b=R(a); return 0.3*r+0.59*g+0.11*b
def sat(a): return a[...,:3].max(2)-a[...,:3].min(2)
RULES={
 'c_hood':   lambda a: (sat(a)<28)&(L(a)<222),
 'c_mtm':    lambda a: (a[...,2]>a[...,0]+12)&(L(a)<130),
 'c_check':  lambda a: (a[...,0]>a[...,1]+45),
 'c_denim':  lambda a: (a[...,2]>a[...,0]+12),
 'c_knit':   lambda a: (L(a)>95),
 'c_stripe': lambda a: (a[...,2]>a[...,0]+20)&(L(a)<150),
 'c_suit_b': lambda a: (L(a)<95),
 'c_kor':    lambda a: (a[...,0]>a[...,1]+55),
 'c_school': lambda a: (a[...,0]>a[...,2]+18)&(L(a)>70)&(L(a)<205),
}
bm=np.array(Image.open('img/av/base_m.png')).astype(int)
for n,f in RULES.items():
    p=f'img/av/items/{n}.png'; a=np.array(Image.open(p)).astype(int)
    on=a[:,:,3]>1; a[on,3]=255
    skin=(np.abs(a[...,:3]-bm[...,:3]).sum(2)<25)&(bm[:,:,3]>0)   # 그대로 보이는 피부는 제외
    m=on&f(a)&~skin; a[m,3]=253
    Image.fromarray(a.astype(np.uint8)).save(p); print(n,int(m.sum()),int(on.sum()))
