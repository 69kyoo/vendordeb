"""Cuts the licensed field recordings into game sounds: python tools/make_audio.py <folder with the originals>
Originals and licences: docs/ASSETS.md. Needs numpy, scipy and ffmpeg. Writes public/audio/*.mp3 and src/data-audio.ts."""
import json,os,subprocess as sp,sys
import numpy as np
from concurrent.futures import ThreadPoolExecutor
from scipy.ndimage import uniform_filter1d
from scipy.signal import butter,sosfiltfilt
S=sys.argv[1];R=os.path.join(os.path.dirname(__file__),'..');O=os.path.join(R,'public/audio');os.makedirs(O,exist_ok=True);SR=44100
def load(f,a=0,b=None,ch=2):
    r=sp.run(['ffmpeg','-loglevel','quiet','-ss',str(a),*(['-t',str(b-a)] if b else []),'-i',os.path.join(S,f),'-ac',str(ch),'-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
    return np.frombuffer(r[:len(r)//(4*ch)*4*ch],np.float32).reshape(-1,ch).astype(np.float64)
def save(n,a,kb):
    p=np.abs(a).max();a=a*min(1,.97/max(p,1e-9))
    sp.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(SR),'-ac',str(a.shape[1]),'-i','-','-map_metadata','-1','-c:a','libmp3lame','-b:a',f'{kb}k',os.path.join(O,n+'.mp3')],input=a.astype(np.float32).tobytes(),check=True)
def flt(a,lo=None,hi=None):
    if lo:a=sosfiltfilt(butter(3,lo,'hp',fs=SR,output='sos'),a,axis=0)
    if hi:a=sosfiltfilt(butter(3,hi,'lp',fs=SR,output='sos'),a,axis=0)
    return a
def fade(a,i,o):
    n,m=int(i*SR),int(o*SR);a=a.copy();a[:n]*=np.sin(np.linspace(0,np.pi/2,n))[:,None]**2;a[-m:]*=np.cos(np.linspace(0,np.pi/2,m))[:,None]**2;return a
rms=lambda a,db:a*10**(db/20)/np.sqrt((a**2).mean()+1e-12)
pk=lambda a,db:a*10**(db/20)/(np.abs(a).max()+1e-12)
def level(a):
    """Evens out slow loudness changes of a bed, so that no single car stands out and betrays a repeat."""
    e=np.sqrt(uniform_filter1d((a**2).mean(1),SR*3)+1e-9);g=(np.median(e)/e)**.65;return a*np.clip(g,.35,1.6)[:,None]
BEDS={ # name:(file,from,to,channels,low cut,high cut,kbit)
 'city1':('square.mp3',5,95,2,45,None,96),'city2':('square.mp3',112,205,2,45,None,96),'city3':('square.mp3',215,310,2,45,None,96),
 'road1':('square.mp3',30,110,1,60,6000,64),'road2':('traffic.mp3',45,133,1,60,2600,64),
 'wind1':('wind3.mp3',34,118,2,70,None,80),'wind2':('wind2.mp3',3,95,2,60,None,80),
 'birds1':('birds.wav',14,96,2,1100,None,96),'birds2':('birds.wav',98,200,2,1100,None,96),
 'water':('fountain.wav',20,110,1,90,None,80)}
def bed(k):
    f,a,b,c,lo,hi,kb=BEDS[k];x=rms(level(flt(load(f,a,b,c),lo,hi)),-24);save(k,fade(x,.05,.05),kb);return k,round(len(x)/SR,2)
SHOTS={ # sprite:(kbit,gap,[(file,from,to,low cut,high cut,fade in,fade out)])
 'cars':(80,[('avenue.wav',84,104,50,5000,5,6),('avenue.wav',111,127.5,50,5000,4,5),('avenue.wav',153,168.5,50,5000,4,5),('avenue.wav',187,206,50,5000,5,6),('avenue.wav',36,56,50,4500,5,6),('sparrow.wav',97,112,50,2600,3,6)]),
 'trams':(80,[('tram.mp3',27,47,60,5200,4,6),('tram.mp3',59.5,82,60,5200,3,8),('tram.mp3',178,200,60,5200,3,7)]),
 'blackbird':(80,[('blackbird.wav',3.35,6.3,900,None,.06,.4),('blackbird.wav',8.4,11.3,900,None,.05,.4),('blackbird.wav',15.4,19.9,900,None,.06,.5),('merula.mp3',7.6,10.4,1100,None,.2,.4),('merula.mp3',17.8,20.4,1100,None,.2,.4)]),
 'sparrow':(80,[('sparrow.wav',a,b,2200,None,.08,.3) for a,b in((5,8.2),(12,14.4),(21,24.6),(33,36.8),(41,43.6),(63,67),(76,79.2),(87,89.4),(92,94.8))]),
 'tit':(80,[('tit.mp3',.25,2.6,2500,None,.04,.25),('tit.mp3',3.75,6.6,2500,None,.04,.25)]),
 'stone':(96,[(f'fant/Fantozzi-footsteps/flac/Fantozzi-Stone{s}{n}.flac',0,.6,60,None,.002,.08) for s in'LR' for n in(1,2,3)]+[(f'fs/footsteps/boots/{n}.ogg',0,.6,60,None,.002,.08) for n in range(9)]),
 'grass':(96,[(f'fs/footsteps/grass/{n}.ogg',0,.6,60,None,.002,.08) for n in range(9)]),
 'gravel':(96,[(f'fs/footsteps/gravel/{n}.ogg',0,.6,60,None,.002,.08) for n in range(10)])}
def shot(k):
    kb,l=SHOTS[k];out=[];t=.1;ix=[];out.append(np.zeros((int(.1*SR),1)));step=k in('stone','grass','gravel')
    for f,a,b,lo,hi,i,o in l:
        x=load(f,a,b,1);n=len(x);x=np.vstack([x,np.zeros((max(0,int(.12*SR)-n),1))]);x=flt(x,lo,hi)
        if step: # start at the first contact
            e=np.abs(x[:,0]);s=max(0,int(np.argmax(e>e.max()*.12))-int(.004*SR));x=x[s:];o=min(o,len(x)/SR/2);x=pk(x,-7)
        else:x=rms(x,-23 if k in('cars','trams') else -25)
        x=fade(x,i,o);ix.append([round(t,4),round(len(x)/SR,3)]);out+=[x,np.zeros((int(.15*SR),1))];t+=(len(x)+int(.15*SR))/SR
    save(k,np.vstack(out),kb);return k,ix
with ThreadPoolExecutor(6) as p:beds=dict(p.map(bed,BEDS));shots=dict(p.map(shot,SHOTS))
open(os.path.join(R,'src/data-audio.ts'),'w',encoding='utf8',newline='\n').write('// Written by tools/make_audio.py: bed lengths and [start, length] of every sound in the sprites, in seconds.\nexport const BEDS: Record<string, number> = '+json.dumps(beds)+'\nexport const SHOTS: Record<string, [number, number][]> = '+json.dumps(shots)+'\n')
print(beds,{k:len(v) for k,v in shots.items()},sum(os.path.getsize(os.path.join(O,f)) for f in os.listdir(O))//1000,'kB')
