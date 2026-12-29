# Optional offline development utility: train only on procedurally rendered glyphs.
# Dependencies: Python 3, NumPy, Pillow, scikit-learn. Fonts listed below.
# Run from a scratch directory; generated .npz is not app data.
# Never train on user photos or training values.
import numpy as np, glob, io, os
from PIL import Image,ImageFont,ImageDraw,ImageFilter
from sklearn.neural_network import MLPClassifier
from sklearn.model_selection import train_test_split
R=np.random.default_rng(749)
classes='0123456789,.:x+&@/-'
W,H=10,12
fonts=glob.glob('/usr/share/fonts/truetype/artifacts/dm-mono/*Regular.ttf')+glob.glob('/usr/share/fonts/truetype/noto/NotoSansMono-Regular.ttf')+glob.glob('/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf')+glob.glob('/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf')+glob.glob('/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf')+glob.glob('/usr/share/fonts/truetype/artifacts/roboto/*Regular.ttf')+glob.glob('/usr/share/fonts/truetype/artifacts/inter/*Regular.ttf')+glob.glob('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf')
F=[ImageFont.truetype(p,96) for p in fonts]
def feature(a):
 a=np.maximum(a,0)
 p=np.where(a>.20)
 if len(p[0])<1:return None
 t,b,l,r=min(p[0]),max(p[0])+1,min(p[1]),max(p[1])+1
 a=a[t:b,l:r]
 peak=max(.2,float(np.quantile(a[a>.18],.92)))
 a=np.clip(a/peak,0,1)
 img=Image.fromarray(np.uint8(a*255))
 x=np.asarray(img.resize((W,H),Image.Resampling.BILINEAR),dtype=np.float32).ravel()/255
 # aspect and original dimensions
 return np.r_[x, min(1.5,(r-l)/(b-t))/1.5, min(1.,(b-t)/16), min(1.,(r-l)/12)].astype(np.float32)
def render(ch,font):
 # Render crisp glyph then resample under random fractional phases.
 im=Image.new('L',(160,160));d=ImageDraw.Draw(im);d.text((22,8),ch,font=font,fill=255)
 box=im.getbbox();return np.asarray(im.crop(box),dtype=float)/255
banks={ch:[render(ch,f) for f in F] for ch in classes}
def synth(ch):
 # Generate only labels for synthetic rendered symbols.
 a=banks[ch][int(R.integers(len(F)))]
 digit=ch.isdigit()
 h=float(R.uniform(6.4,11.0) if digit or ch in '&@/' else R.uniform(4.0,8.5) if ch in ':x+' else R.uniform(1.4,3.8))
 w=float(h*(a.shape[1]/a.shape[0])*R.uniform(.86,1.18))
 w=max(1.0,min(12,w))
 xoff,yoff=R.uniform(1.0,2.0,2)
 im=Image.fromarray(np.uint8(a*255))
 # output 16x16 with subpixel phase and bounded blur through supersampling
 hi=im.resize((int(w*8+.5),int(h*8+.5)),Image.Resampling.LANCZOS)
 big=Image.new('L',(128,128));big.paste(hi,(int(xoff*8),int(yoff*8)))
 big=big.filter(ImageFilter.GaussianBlur(float(R.uniform(.1,3.0))))
 low=np.asarray(big.resize((16,16),Image.Resampling.LANCZOS),dtype=float)/255
 low=np.clip(low*R.uniform(.65,1.2)+R.normal(0,R.uniform(.006,.045),low.shape),0,1)
 # Include tiny ink from adjacent digit edges; discard in normal crop if faint.
 if R.random()<.32:
  edge=int(R.integers(2));low[2:9,0 if edge==0 else min(15,int(w+3))]+=R.uniform(.02,.18)
 low=np.clip(low,0,1)
 if R.random()<.65:
  out=io.BytesIO();Image.fromarray(np.uint8((1-low)*255)).save(out,format='JPEG',quality=int(R.integers(28,90)));out.seek(0);low=(255-np.asarray(Image.open(out),dtype=float))/255
 return feature(low)
if not os.path.exists('v749-symbol-model.npz'):
 X=[];Y=[]
 for k,ch in enumerate(classes):
  for _ in range(3000):
   f=synth(ch)
   if f is not None:X.append(f);Y.append(k)
 X=np.asarray(X);Y=np.asarray(Y)
 x0,x1,y0,y1=train_test_split(X,Y,test_size=.15,random_state=749,stratify=Y)
 clf=MLPClassifier(hidden_layer_sizes=(64,32),activation='relu',max_iter=38,batch_size=256,learning_rate_init=.002,random_state=749,early_stopping=True,n_iter_no_change=4)
 clf.fit(x0,y0)
 print('Synthetic validation accuracy',clf.score(x1,y1),'classes',list(clf.classes_),flush=True)
 np.savez('v749-symbol-model.npz',w0=clf.coefs_[0],w1=clf.coefs_[1],w2=clf.coefs_[2],b0=clf.intercepts_[0],b1=clf.intercepts_[1],b2=clf.intercepts_[2])

# Export an exactly specified little-endian fixed-point representation;
# this is the entire local classifier, with no training examples embedded.
import base64
from pathlib import Path
m=np.load('v749-symbol-model.npz')
def pack(v):
 return base64.b64encode(np.round(v*4096).astype('<i2').tobytes()).decode()
layers=[]
for i in range(3):
 w=m[f'w{i}'];b=m[f'b{i}']
 layers.append((w.shape[0],w.shape[1],pack(w.T),pack(b)))
Path('screenshot-symbol-model.js').write_text("/* Synthetic glyph classifier; trained only on generated font glyphs. See scripts/train-screenshot-symbols.py. */\n(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.LoadnoteScreenshotSymbolModel=factory();})(globalThis,function(){\n 'use strict';\n const decode=text=>{const symbols='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',size=(text.length*3/4-(text.endsWith('==')?2:text.endsWith('=')?1:0))/2,out=new Float32Array(size);let acc=0,bits=0,low=-1,i=0;for(const ch of text){if(ch==='=')break;acc=(acc<<6)|symbols.indexOf(ch);bits+=6;if(bits>=8){bits-=8;const byte=(acc>>bits)&255;if(low<0)low=byte;else{let n=low|(byte<<8);if(n>=32768)n-=65536;out[i++]=n/4096;low=-1;}}}return out;};\n return [\n"+",\n".join("  {input:%d,output:%d,weights:decode('%s'),bias:decode('%s')}"%l for l in layers)+"\n ];\n});\n")
