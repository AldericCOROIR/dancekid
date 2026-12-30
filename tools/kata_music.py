"""Composes the original score of the kata, 120 BPM, cut to the beats of SCRIPT in assets/kata.js. Needs numpy and ffmpeg."""
import subprocess
from pathlib import Path
import numpy as np
R=44100; BEAT=.5; BEATS=160; N=int(BEATS*BEAT*R)+R*3
rng=np.random.default_rng(3); dry=np.zeros((N,2)); wet=np.zeros((N,2))
def put(beat,x,gain=1.,pan=0.,rev=.25):
    i=int(beat*BEAT*R); n=min(len(x),N-i)
    if n<=0: return
    s=np.stack([x[:n]*min(1,1-pan),x[:n]*min(1,1+pan)],1)*gain; dry[i:i+n]+=s; wet[i:i+n]+=s*rev
def t(d): return np.arange(int(d*R))/R
def env(x,a,r): n=len(x); e=np.ones(n); A=int(a*R); L=int(r*R); e[:A]=np.linspace(0,1,A); e[-L:]*=np.linspace(1,0,L)**1.5; return x*e
def low(x,f):                                   # smooth low-pass in the frequency domain
    X=np.fft.rfft(x); q=np.fft.rfftfreq(len(x),1/R); return np.fft.irfft(X/(1+(q/f)**4),len(x))
def high(x,f): return x-low(x,f)
hz=lambda m:440*2**((m-69)/12)
def saw(f,d,det=(0,.07,-.07,.13,-.11)):
    k=t(d); return sum(2*((hz(f+x)*k+rng.random())%1)-1 for x in det)/len(det)
def taiko(p=1.): k=t(.9); return np.sin(2*np.pi*(52*p*k+34*p*(1-np.exp(-k*26))/26*4))*np.exp(-k*5.2)+low(rng.normal(size=len(k)),900)*np.exp(-k*42)*.9
def kick(): k=t(.35); return np.sin(2*np.pi*(46*k+7.5*(1-np.exp(-k*38))))*np.exp(-k*9)*1.1
def snare(): k=t(.3); return high(rng.normal(size=len(k)),1400)*np.exp(-k*17)*.34+np.sin(2*np.pi*190*k)*np.exp(-k*26)*.5
def hat(d=.05): k=t(d*2); return high(rng.normal(size=len(k)),7000)*np.exp(-k/d*2.2)*.16
def boom(d=3.5): k=t(d); return np.sin(2*np.pi*(30*k+9*(1-np.exp(-k*7))))*np.exp(-k*1.25)*1.2+low(rng.normal(size=len(k)),1600)*np.exp(-k*3)*.7
def riser(beats): d=beats*BEAT; k=t(d); u=k/d; return (high(rng.normal(size=len(k)),500+0)*u**2.6*.34+np.sin(2*np.pi*np.cumsum(110*2**(u*3))/R)*u**2*.16)
def brass(m,d,g=1.): k=t(d); x=saw(m,d); return env(low(x,700+0)*.6+low(x,2600)*.4*np.minimum(1,k*9)*np.exp(-k*1.1),.025,.12)*g
def strings(m,d): x=saw(m,d,(0,.09,-.09,.17,-.16)); return env(low(x,1900),.35,.5)*.5
def choir(m,d):
    k=t(d); f=hz(m)*(1+.006*np.sin(2*np.pi*5.2*k)); p=2*np.pi*np.cumsum(f)/R; x=sum(np.sin(p*h)/h**1.1*np.exp(-((hz(m)*h-750)/520)**2)+np.sin(p*h)/h**2*.5 for h in range(1,9)); return env(x,.3,.5)*.5
def lead(m,d): k=t(d); f=hz(m)*(1+.005*np.sin(2*np.pi*5.5*k)*np.minimum(1,k*3)); p=np.cumsum(f)/R; x=2*(p%1)-1+.6*np.sign(np.sin(2*np.pi*p*.5)); return env(low(x,3400),.012,.10)*.42
CH=[(50,[62,65,69]),(46,[58,62,65]),(41,[60,65,69]),(48,[60,64,67])]          # Dm Bb F C
CH2=[(50,[62,65,69]),(46,[58,62,65]),(43,[62,67,70]),(45,[61,64,69])]         # Dm Bb Gm A
quiet=[(31,32),(63,64),(87,88),(103,104),(135,136)]                           # breath before each blow
hush=lambda b:any(a<=b<c for a,c in quiet)
def intensity(b): return .35 if b<16 else .6 if b<32 else .8 if b<64 else .9 if b<92 else .45 if b<104 else 1. if b<116 else .5 if b<128 else .75 if b<136 else 1. if b<144 else .9
for bar in range(40):
    b0=bar*4; root,notes=(CH if (bar//4)%2==0 else CH2)[bar%4]; I=intensity(b0)
    for n in notes: put(b0,strings(n,2.1),.13+.08*I,(n%3-1)*.4,.5)
    if b0>=32 or b0 in(16,20,24,28):
        for e in range(8):
            if not hush(b0+e*.5): put(b0+e*.5,env(low(saw(root-12,.24,(0,.05,-.05)),420 if e%2 else 900),.004,.08),.42*I+.1,0,.05)
    if I>=.75:
        for n in notes: put(b0,choir(n+12,2.05),.12*I,(n%3-1)*.5,.8)
    for k in range(4):
        b=b0+k
        if hush(b): continue
        if b<16 or 92<=b<104 or 116<=b<136:                                    # drums of the ceremony
            if k in(0,2) or b%16>=12: put(b,taiko(1+.12*(k%2)),.62+.25*I,0,.35)
            if k==3: put(b+.5,taiko(1.35),.42,.3,.35); put(b+.75,taiko(1.5),.36,-.3,.35)
        else:
            if k%2==0 or b>=64: put(b,kick(),.75,0,.03)
            if k%2: put(b,snare(),.62,0,.22)
            put(b,taiko(1+.2*(k==3)),.34*I+.1,(-1)**k*.25,.3)
            for h in range(4 if b>=64 else 2): put(b+h/(4 if b>=64 else 2),hat(.05 if h else .03),.5*I,.35)
# Hero theme
TH=[(0,69,1.5),(1.5,74,.5),(2,76,1),(3,77,1),(4,77,1.5),(5.5,76,.5),(6,74,2),(8,72,1.5),(9.5,69,.5),(10,72,1),(11,74,1),(12,76,3)]
for start,g,octave in((36,.5,0),(48,.5,0),(68,.6,0),(104,.72,0),(144,.8,12)):
    for b,m,d in TH:
        if start+b<BEATS-1 and not hush(start+b): put(start+b,lead(m+octave*0,d*BEAT*.96),g*.62,.12,.45); put(start+b,brass(m-12,d*BEAT*.96),g*.5,-.15,.3)
# Rising calls while energy gathers
for s,n in((92,3),(116,5)):
    for q in range(n):
        for i,m in enumerate((62,65,69,74)): put(s+q*4+i,brass(m-12+q*(1 if s==92 else 2)%5,.9),.34+.05*q,(i%2-.5)*.5,.5)
for at,l in((32,4),(64,4),(88,8),(104,10),(136,12)): put(at-l,riser(l-.5),.62,0,.3)
for at in(32,64,88,104,136,140,144):
    put(at,boom(4 if at!=140 else 5),.95,0,.6)
    for m in(38,50,57,62): put(at,brass(m,2.2),.36,(m%3-1)*.3,.6)
for at in(20,22,24,26,40,44,48,50,52,54,72,76): put(at,brass(50,.3),.35,0,.3); put(at,boom(.8),.3,0,.2)
for m in(50,57,62,66,69,74): put(152,strings(m,3.6),.3,0,.6); put(152,brass(m-12,3.2),.24,0,.6)
put(152,boom(4),.8,0,.6)
k=t(2.2); ir=rng.normal(size=(len(k),2))*np.exp(-k*2.6)[:,None]; L=N+len(k); space=np.fft.irfft(np.fft.rfft(wet,L,axis=0)*np.fft.rfft(ir,L,axis=0),L,axis=0)[:N]
mix=dry+space/np.abs(space).max()*.5*np.abs(dry).max()*.5
mix=np.tanh(mix/np.percentile(np.abs(mix),99.7)*1.15)*.93; end=int(159*BEAT*R); mix=mix[:end]; mix[-R:]*=np.linspace(1,0,R)[:,None]
out=Path(__file__).resolve().parent.parent/'assets/3.mp3'
subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(R),'-ac','2','-i','-','-b:a','160k',str(out)],input=mix.astype('<f4').tobytes(),check=True)
