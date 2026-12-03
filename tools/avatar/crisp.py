import numpy as np, cv2
from PIL import Image
def phase(a,axis,p):
    d=(np.abs(np.diff(a.astype(int),axis=axis)).sum(2)>40).sum(1-axis).astype(float)
    z=(d*np.exp(-2j*np.pi*np.arange(len(d))/p)).sum(); return (-np.angle(z)/(2*np.pi)*p)%p
def crisp(rgb,p,bg=None,keep_largest=True):
    ox=phase(rgb,1,p); oy=phase(rgb,0,p)
    h,w=rgb.shape[:2]
    xs=np.arange(ox+0.5+p/2-p, w, p); xs=xs[(xs>=1)&(xs<w-1)]
    ys=np.arange(oy+0.5+p/2-p, h, p); ys=ys[(ys>=1)&(ys<h-1)]
    r=max(1,int(p*0.2))
    out=np.zeros((len(ys),len(xs),4),np.uint8)
    for j,y in enumerate(ys):
        for i,x in enumerate(xs):
            blk=rgb[int(y)-r:int(y)+r+1,int(x)-r:int(x)+r+1].reshape(-1,3)
            c=np.median(blk,0); out[j,i,:3]=c
            out[j,i,3]=0 if (bg is not None and np.abs(c-bg).sum()<40) else 255
    if keep_largest:
        m=(out[:,:,3]>0).astype(np.uint8); k,lab,st,_=cv2.connectedComponentsWithStats(m,8)
        if k>1: big=1+np.argmax(st[1:,cv2.CC_STAT_AREA]); out[lab!=big,3]=0
    return out,(ox,oy,xs,ys)
def dewm(path):
    im=cv2.imread(path); h,w=im.shape[:2]
    y0,x0=int(h*0.83),int(w*0.83); B=im[y0:int(h*0.995),x0:int(w*0.995)].astype(int)
    bgc=np.median(im[y0:y0+40,int(w*0.80):int(w*0.82)].reshape(-1,3),0)
    m=np.zeros((h,w),np.uint8); m[y0:int(h*0.995),x0:int(w*0.995)]=((B.sum(2)>bgc.sum()+18)&(np.abs(B-bgc).sum(2)>20)).astype(np.uint8)*255
    m=cv2.dilate(m,np.ones((5,5),np.uint8)); im=cv2.inpaint(im,m,5,cv2.INPAINT_TELEA)
    return cv2.cvtColor(im,cv2.COLOR_BGR2RGB)
if __name__=='__main__':
    for n,p in [('f',10.24),('m',7.59)]:
        rgb=dewm(f'{n}.png'); bg=np.median(rgb[5:40,5:40].reshape(-1,3),0)
        out,_=crisp(rgb,p,bg); Image.fromarray(out).save(f'crisp_{n}.png'); print(n,out.shape)
