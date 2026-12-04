import sys; sys.path.insert(0,'/tmp/base')
import numpy as np
from PIL import Image
from extract import load_base, align
from crisp import dewm
src,bg,base,xs,ys=load_base('/tmp/base/m.png')
bf=np.array(Image.open('/home/claude/oboardgame/img/av/base_f.png')).astype(int)
bm=np.array(Image.open('/home/claude/oboardgame/img/av/base_m.png')).astype(int)
skin=np.median(bm[60:64,60:75,:3].reshape(-1,3),0)
ns=lambda c,t=45: np.abs(c-skin).sum()>t
r=1; tiles=[]
def samp(w,j,i): return np.median(w[int(ys[j])-r:int(ys[j])+r+1,int(xs[i])-r:int(xs[i])+r+1].reshape(-1,3),0)
for k in range(1,8):
    w,v,sc=align(src,dewm(f'e{k}.png'))
    # 눈썹이 바뀌었는지
    diff=np.mean([np.abs(samp(w,j,i)-bm[j,i,:3]).sum()>60 for j in range(40,47) for i in range(39,91)])
    top=40 if diff>0.06 else 47
    out=np.zeros((135,135,4),np.uint8)
    for j in range(top,64):
        for i in range(37,93):
            c=samp(w,j,i)
            if ns(c) or ns(bf[j,i,:3]) or ns(bm[j,i,:3]) :
                if j<47 and not (ns(c) or ns(bm[j,i,:3])): continue
                out[j,i,:3]=c if ns(c) else skin; out[j,i,3]=255
    Image.fromarray(out).save(f'/home/claude/oboardgame/img/av/items/e_m{k+4}.png'); print(k,round(v,3),sc,'brow' if top==40 else '')
    if k==5:   # 입도 웃는 입으로 바뀜 → 남자 입으로
        mo=np.zeros((135,135,4),np.uint8)
        for j in range(67,79):
            for i in range(55,81):
                c=samp(w,j,i)
                if ns(c,28) or ns(bm[j,i,:3]): mo[j,i,:3]=c if ns(c,28) else skin; mo[j,i,3]=255
        Image.fromarray(mo).save('/home/claude/oboardgame/img/av/items/m_m1.png')
    a=bm.copy(); on=out[:,:,3]>0; a[on]=out[on]
    tiles.append(Image.fromarray(a.astype(np.uint8)).crop((33,34,103,68)).resize((280,136),Image.NEAREST))
o=Image.new('RGB',(280*4,136*2),'#333')
for n,t in enumerate(tiles): o.paste(t,((n%4)*280,(n//4)*136),t)
o.save('prev.png')
