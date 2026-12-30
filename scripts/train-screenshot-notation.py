"""Optional offline notation and alphanumeric development trainer. All labels and rasters are synthetic.
Requires Python, Pillow, NumPy and CPU PyTorch. Run from scratch directory.
No user screenshot, history, training value or outside dataset is used.
"""
import base64, glob, io, json, os, random, time
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import torch
from torch import nn
from torch.nn import functional as F

SEED=int(os.environ.get("LN_LINE_SEED","750"))
R=np.random.default_rng(SEED)
random.seed(SEED)
torch.manual_seed(SEED)
torch.set_num_threads(4)
LABELS='0123456789,.:x+&@/-%abcdefghijklmnopqrstuvwyz'
H=16
MAX_W=480
HARD=True
WIDE=True
font_paths=[]
for pattern in [
 '/usr/share/fonts/truetype/artifacts/dm-mono/*Regular.ttf',
 '/usr/share/fonts/truetype/noto/NotoSansMono-Regular.ttf',
 '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf',
 '/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf',
 '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf',
 '/usr/share/fonts/truetype/artifacts/roboto/*Regular.ttf',
 '/usr/share/fonts/truetype/artifacts/inter/*Regular.ttf',
 '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
 '/usr/share/fonts/truetype/artifacts/dm-sans/*Regular.ttf',
 '/usr/share/fonts/truetype/artifacts/carlito/*Regular.ttf',
 '/usr/share/fonts/truetype/artifacts/ibm-plex-mono/*Regular.ttf',
 '/usr/share/fonts/truetype/artifacts/source-code-pro/*Regular.ttf',
 '/usr/share/fonts/truetype/noto/NotoMono-Regular.ttf',
]:
 font_paths+=glob.glob(pattern)
assert len(font_paths)>=4
fonts={p:ImageFont.truetype(p,64) for p in font_paths}
def number():
 k=int(R.choice([1,2,3],[1],p=[.12,.46,.42])[0])
 s=str(R.integers(10**(k-1),10**k)) if k>1 else str(R.integers(0,10))
 if R.random()<.15:s+='.'+str(R.integers(0,10))
 return s
def training_string():
 # Generic numeric notation, unit-bearing values and random text are
 # generated independently. No labels or crops from a user's training.
 count=int(R.choice([1,2,3,4,5,6],p=[.10,.15,.32,.22,.13,.08]))
 kind=int(R.choice(8,p=[.32,.10,.11,.10,.12,.07,.10,.08]))
 if kind==0:parts=[number() for _ in range(count)]
 elif kind==1:parts=[number()+'x'+str(R.integers(1,21)) for _ in range(min(count,4))]
 elif kind==2:parts=[':'+str(R.integers(5,100)) for _ in range(count)]
 elif kind==3:parts=[number()+str(R.choice(['+','&','-','/']))+number() for _ in range(min(count,4))]
 elif kind==4:parts=[number()+str(R.choice([' kg',' lb',' lbs','%'])) for _ in range(count)]
 elif kind==5:parts=[number()+'x'+str(R.integers(1,21))+'@'+str(R.integers(5,10)) for _ in range(min(count,3))]
 elif kind==6:
  words=['light','heavy','red','blue','green','wide','narrow','handle','seat','row','band','cable','machine','tempo','paused','neutral','grip','assisted','bodyweight','bench','hold','skip','yes','no','warmup','bw']
  prefix=' '.join(R.choice(words,size=int(R.integers(1,4))))
  parts=[prefix]+[number() for _ in range(count)]
 else:
  alphabet=list('abcdefghijklmnopqrstuvwxyz')
  parts=[''.join(R.choice(alphabet,size=int(R.integers(2,8)))) for _ in range(max(1,min(count,3)))]
  if R.random()<.5:parts += [number(),number()]
 return ','.join(parts)
def prep(a):
 # Black ink on white, bbox visible at >24%; normalize intensity robustly.
 a=np.maximum(0,a)
 ys,xs=np.where(a>.24)
 if len(ys)==0:return None
 crop=a[min(ys):max(ys)+1,min(xs):max(xs)+1]
 peak=max(.2,float(np.quantile(crop[crop>.18],.92)))
 crop=np.clip(crop/peak,0,1)
 w=int(round(crop.shape[1]*H/crop.shape[0]))
 if w>MAX_W-4 or w<2:return None
 raster=Image.fromarray(np.uint8(crop*255)).resize((w,H),Image.Resampling.BILINEAR)
 return np.pad(np.asarray(raster,dtype=np.uint8),((0,0),(2,2)))
def synth():
 text=training_string()
 # Formatting places actual whitespace between sets, never in the target.
 sep=str(R.choice([',',', ', ',  '],p=[.16,.72,.12]))
 shown=sep.join(text.split(','))
 if R.random()<.35:shown=shown.upper()
 text=text.replace(' ','')
 f=fonts[str(R.choice(font_paths))]
 if R.random()<.18:shown=shown.replace('x','×')
 box=f.getbbox(shown)
 high=Image.new('L',(box[2]-box[0]+20,box[3]-box[1]+20),0)
 ImageDraw.Draw(high).text((10-box[0],10-box[1]),shown,font=f,fill=255)
 # Sample tiny rendered text with varied horizontal aspect, fractional phase,
 # antialiasing, blur, JPEG and faint adjacent-edge artifacts.
 glyph_h=float(R.uniform(4.8,10.5) if R.random()<.68 else R.uniform(6.0,14.0));scale=glyph_h/max(1,box[3]-box[1])
 zx=float(R.uniform(.78,1.25) if HARD else R.uniform(.86,1.15))
 w=max(2,int(round(high.width*scale*zx*8)));h=max(2,int(round(high.height*scale*8)))
 hi=high.resize((w,h),Image.Resampling.LANCZOS)
 canvas=Image.new('L',(w+24,h+24),0);canvas.paste(hi,(int(R.integers(4,13)),int(R.integers(4,13))))
 if HARD and R.random()<.40:canvas=canvas.rotate(float(R.uniform(-1.5,1.5)),resample=Image.Resampling.BICUBIC)
 canvas=canvas.filter(ImageFilter.GaussianBlur(float(R.uniform(.1,3.6) if HARD else R.uniform(.1,3.0))))
 small=canvas.resize((max(2,round(canvas.width/8)),max(2,round(canvas.height/8))),Image.Resampling.LANCZOS)
 a=np.asarray(small,dtype=float)/255
 a=np.clip(a*R.uniform(.6,1.2)+R.normal(0,R.uniform(.002,.035),a.shape),0,1)
 if R.random()<.6:
  buf=io.BytesIO();Image.fromarray(np.uint8((1-a)*255)).save(buf,format='JPEG',quality=int(R.integers(20,85) if HARD else R.integers(27,92)));buf.seek(0)
  a=(255-np.asarray(Image.open(buf),dtype=float))/255
 p=prep(a)
 if p is None or p.shape[1]//2<len(text)+sum(a==b for a,b in zip(text,text[1:])):return None
 return p,text
class LineReader(nn.Module):
 def __init__(self):
  super().__init__()
  self.layers=nn.ModuleList([
   nn.Conv2d(1,16,3,stride=(2,1),padding=1),
   nn.Conv2d(16,32,3,stride=(2,2),padding=1),
   nn.Conv2d(32,48,3,stride=(2,1),padding=1),
   nn.Conv2d(48,64,(2,3),padding=(0,1)),
   nn.Conv2d(64,64,(1,3),padding=(0,1)),
   nn.Conv2d(64,len(LABELS)+1,(1,3),padding=(0,1)),
  ] if WIDE else [
   nn.Conv2d(1,12,3,stride=(2,1),padding=1),
   nn.Conv2d(12,20,3,stride=(2,2),padding=1),
   nn.Conv2d(20,32,3,stride=(2,1),padding=1),
   nn.Conv2d(32,40,(2,3),padding=(0,1)),
   nn.Conv2d(40,len(LABELS)+1,(1,3),padding=(0,1)),
  ])
 def forward(self,x):
  for l in self.layers[:-1]:x=F.relu(l(x))
  return self.layers[-1](x).squeeze(2).permute(2,0,1)
def generate(total):
 samples=[]
 while len(samples)<total:
  a=synth()
  if a is not None:samples.append(a)
 return samples
def batches(items,size,rng,shuffle=True):
 ids=list(range(len(items)))
 if shuffle:rng.shuffle(ids)
 # Similar-width batches minimize padding without encoding labels to the model.
 groups=[]
 for k in range(0,len(ids),size*16):
  block=sorted(ids[k:k+size*16],key=lambda i:items[i][0].shape[1])
  groups.extend([block[j:j+size] for j in range(0,len(block),size)])
 if shuffle:rng.shuffle(groups)
 for group in groups:
  widths=[items[i][0].shape[1] for i in group]
  maxw=max(widths);x=np.zeros((len(group),1,H,maxw),np.float32)
  targets=[];lengths=[];texts=[]
  for j,i in enumerate(group):
   p,text=items[i];x[j,0,:,:p.shape[1]]=p/255
   targets.extend([LABELS.index(ch)+1 for ch in text]);lengths.append(len(text));texts.append(text)
  yield torch.from_numpy(x),torch.tensor(targets,dtype=torch.long),torch.tensor([(w+1)//2 for w in widths]),torch.tensor(lengths),texts
def greedy(logits,lengths):
 ids=logits.argmax(-1).T.tolist();out=[]
 for arr,m in zip(ids,lengths.tolist()):
  prev=0;s=''
  for k in arr[:m]:
   if k!=0 and k!=prev:s+=LABELS[k-1]
   prev=k
  out.append(s)
 return out
def evaluate(model,data):
 model.eval();exact=0
 with torch.no_grad():
  for x,y,il,tl,texts in batches(data,96,R,False):
   exact+=sum(a==b for a,b in zip(greedy(model(x),il),texts))
 return exact/len(data)
def export(model):
 def pack(v):return base64.b64encode(np.round(v.detach().cpu().numpy()*4096).astype('<i2').tobytes()).decode()
 layers=[]
 for l in model.layers:
  layers.append(dict(input=l.in_channels,output=l.out_channels,kh=l.kernel_size[0],kw=l.kernel_size[1],sh=l.stride[0],sw=l.stride[1],ph=l.padding[0],pw=l.padding[1],weights=pack(l.weight.flatten()),bias=pack(l.bias)))
 header="/* Synthetic numeric-line classifier; see scripts/train-screenshot-lines.py. */\n(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.LoadnoteScreenshotLineModel=factory();})(globalThis,function(){\n 'use strict';\n const decode=text=>{const symbols='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',size=(text.length*3/4-(text.endsWith('==')?2:text.endsWith('=')?1:0))/2,out=new Float32Array(size);let acc=0,bits=0,low=-1,i=0;for(const ch of text){if(ch==='=')break;acc=(acc<<6)|symbols.indexOf(ch);bits+=6;if(bits>=8){bits-=8;const b=(acc>>bits)&255;if(low<0)low=b;else{let n=low|(b<<8);if(n>=32768)n-=65536;out[i++]=n/4096;low=-1;}}}return out;};\n const layers="
 body=json.dumps(layers,ensure_ascii=False,separators=(',',':'))
 if WIDE:header=header.replace('LoadnoteScreenshotLineModel','LoadnoteScreenshotNotationModel').replace('Synthetic numeric-line classifier; see scripts/train-screenshot-lines.py','Synthetic notation and text line classifier; see scripts/train-screenshot-notation.py')
 elif HARD:header=header.replace('LoadnoteScreenshotLineModel','LoadnoteScreenshotRefinedLineModel')
 Path('screenshot-notation-model.js').write_text(header+body+";\n return layers.map(l=>({...l,weights:decode(l.weights),bias:decode(l.bias)}));\n});\n")
def main():
 count=int(os.environ.get('LN_LINE_SAMPLES','16000'));epochs=int(os.environ.get('LN_LINE_EPOCHS','12'))
 train=generate(count);valid=generate(1600)
 print('Generated',len(train),'training and',len(valid),'validation lines',flush=True)
 model=LineReader()
 resume=os.environ.get("LN_LINE_RESUME")
 if resume:model.load_state_dict(torch.load(resume,map_location="cpu",weights_only=True))
 opt=torch.optim.AdamW(model.parameters(),lr=.0007 if resume else .002)
 lossfn=nn.CTCLoss(blank=0,zero_infinity=True)
 best=evaluate(model,valid) if resume else 0.
 if resume:print("Resume initial synthetic validation",best,flush=True)
 for epoch in range(epochs):
  start=time.time();model.train();avg=0;n=0
  for x,y,il,tl,texts in batches(train,96,R):
   opt.zero_grad();log=model(x).log_softmax(-1)
   loss=lossfn(log,y,il,tl);loss.backward();nn.utils.clip_grad_norm_(model.parameters(),4);opt.step()
   avg+=loss.item();n+=1
  acc=evaluate(model,valid)
  print('epoch',epoch+1,'loss',avg/n,'whole synthetic validation',acc,'seconds',round(time.time()-start,1),flush=True)
  if acc>best:
   best=acc;torch.save(model.state_dict(),'v754-synthetic-notation.pt');export(model)
  if epoch in ([8,13] if WIDE else [5,9]):opt.param_groups[0]['lr']*=.5
if __name__=='__main__':main()
