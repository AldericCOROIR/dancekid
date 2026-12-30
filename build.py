"""Small offline builder for the DanceKid Android shell. Requires Python and cryptography."""
import struct,hashlib,zlib,zipfile,io,datetime,os
from pathlib import Path
def ints(*v):return struct.pack('<%dI'%len(v),*[i&0xffffffff for i in v])
def shorts(*v):return struct.pack('<%dH'%len(v),*v)
def u(n):return bytes([n]) if n<128 else bytes([128|n&127])+u(n>>7)
def pad(b):return b+b'\0'*(-len(b)%4)
def chunk(t,h,d=b''):return shorts(t,len(h)+8)+ints(len(h)+len(d)+8)+h+d
def manifest():
 ids=dict(theme=0,label=1,name=3,exported=16,screenOrientation=30,minSdkVersion=524,versionCode=539,versionName=540,targetSdkVersion=624,allowBackup=640)
 # Android framework resource IDs
 ids.update(minSdkVersion=0x20c,targetSdkVersion=0x270,allowBackup=0x280,versionCode=0x21b,versionName=0x21c)
 pool=list(ids)
 def idx(s):
  if s not in pool:pool.append(s)
  return pool.index(s)
 ns=idx('http://schemas.android.com/apk/res/android')
 def node(t,d):return chunk(t,ints(1,-1),d)
 namespace=ints(idx('android'),ns)
 def tag(n,*kids,**attrs):
  data=b''
  for k,v in sorted(attrs.items(),key=lambda kv:ids.get(kv[0],9999)):
   typ,val=(3,idx(v)) if isinstance(v,str) else (18,-int(v)) if type(v)==bool else (1 if k=='theme' else 16,v)
   data+=ints(ns if k in ids else -1,idx(k),val if typ==3 else -1,8|(typ<<24),val)
  name=ints(-1,idx(n))
  return node(0x102,name+shorts(20,20,len(attrs),0,0,0)+data)+b''.join(kids)+node(0x103,name)
 body=tag('manifest',tag('uses-sdk',minSdkVersion=24,targetSdkVersion=35),tag('uses-permission',name='android.permission.CAMERA'),
  tag('application',tag('activity',tag('intent-filter',tag('action',name='android.intent.action.MAIN'),tag('category',name='android.intent.category.LAUNCHER')),name='fr.dancekid.Main',screenOrientation=6,exported=True),label='DanceKid',allowBackup=False,theme=0x01030007),package='fr.dancekid',versionCode=3,versionName='2.1')
 offsets=[];data=b''
 for s in pool:
  offsets.append(len(data));data+=shorts(len(s))+s.encode('utf-16le')+shorts(0)
 strings=chunk(1,ints(len(pool),0,0,28+4*len(pool),0),ints(*offsets)+pad(data))
 return chunk(3,b'',strings+chunk(0x180,b'',ints(*(0x1010000+i for i in ids.values())))+node(0x100,namespace)+body+node(0x101,namespace))
A='Landroid/app/Activity;';M='Lfr/dancekid/Main;';C='Lfr/dancekid/Chrome;'
W='Landroid/webkit/WebView;';H='Landroid/webkit/WebChromeClient;';P='Landroid/webkit/PermissionRequest;'
S='Ljava/lang/String;';B='Landroid/os/Bundle;';V='Landroid/view/View;';G='Landroid/webkit/WebSettings;'
F='Landroid/webkit/ValueCallback;';I='Landroid/content/Intent;';X='Landroid/content/Context;';O='Ljava/lang/Object;'
parents={M:A,C:H}
strings={'pending'};types={F};protos=set();methods=set();code={}
def short(p):return ''.join(x if len(x)==1 else 'L' for x in p)
def method(t,n,*p):
 strings.update([n,short(p)]);types.update([t,*p]);protos.add(p);methods.add((t,n,p));return t,n,p
def typ(t):types.add(t);return ('t',t)
def literal(r,s):strings.add(s);return [0x1a+r*256,('s',s)]
def call(op,regs,t,n,*p):
 return [op+len(regs)*4096,('m',method(t,n,*p)),sum(x<<(4*i) for i,x in enumerate(regs))]
def virtual(*a):return call(0x6e,*a)
def init(r,t,*args):return call(0x70,[r]+[x for x,y in args],t,'<init>','V',*[y for x,y in args])
def add(t,n,p,regs,ops):
 code[method(t,n,*p)]=(regs,len(p),ops+([14] if p[0]=='V' else []))
for t,b in parents.items():add(t,'<init>',('V',),1,init(0,b))
# Activity v4=this, v5=state
add(M,'onCreate',('V',B),6,
 call(0x6f,[4,5],A,'onCreate','V',B)+[0x22,typ(W)]+init(0,W,(4,X))+
 virtual([0],W,'getSettings',G)+[0x10c,0x1212]+virtual([1,2],G,'setJavaScriptEnabled','V','Z')+
 [0x212]+virtual([1,2],G,'setMediaPlaybackRequiresUserGesture','V','Z')+
 [0x122,typ(C)]+init(1,C)+virtual([0,1],W,'setWebChromeClient','V',H)+
 [0x1112]+virtual([0,1],V,'setKeepScreenOn','V','Z')+[0x113,5894]+virtual([0,1],V,'setSystemUiVisibility','V','I')+
 virtual([4,0],A,'setContentView','V',V)+literal(1,'file:///android_asset/index.html')+virtual([0,1],W,'loadUrl','V',S)+
 literal(1,'android.permission.CAMERA')+virtual([4,1],A,'checkSelfPermission','I',S)+[0x20a,0x238,10,0x1024,typ('['+S),1,0x10c,0x1212]+virtual([4,1,2],A,'requestPermissions','V','['+S,'I'))
add(C,'onPermissionRequest',('V',P),3,literal(0,'android.webkit.resource.VIDEO_CAPTURE')+[0x1024,typ('['+S),0,0xc]+virtual([2,0],P,'grant','V','['+S))
# File picker. Chrome v3, webview v4, callback v5, parameters v6.
add(C,'onShowFileChooser',('Z',W,F,'Landroid/webkit/WebChromeClient$FileChooserParams;'),7,
 [0x569,0]+virtual([4],V,'getContext',X)+[0xc,0x1f,typ(A),0x122,typ(I)]+literal(2,'android.intent.action.GET_CONTENT')+init(1,I,(2,S))+
 literal(2,'audio/*')+virtual([1,2],I,'setType',I,S)+[0x1212]+virtual([0,1,2],A,'startActivityForResult','V',I,'I')+[0x20f])
add(M,'onActivityResult',('V','I','I',I),6,[0x62,0,0x38,12]+call(0x71,[4,5],'Landroid/webkit/WebChromeClient$FileChooserParams;','parseResult','[Landroid/net/Uri;','I',I)+[0x10c]+call(0x72,[0,1],F,'onReceiveValue','V',O)+[0x112,0x169,0])
def dex():
 T=sorted(types);S=sorted(strings|types);P=sorted(protos);D=sorted(methods);K=sorted(parents)
 tables=[(S,4),(T,4),(P,12),([0],8),(D,8),(K,32)]
 pos=112;maps=[(0,1,0)];header=[]
 for i,(l,size) in enumerate(tables):
  header.extend([len(l),pos]);maps.append((i+1,len(l),pos));pos+=len(l)*size
 data=bytearray()
 def put(b):
  off=pos+len(data);data.extend(b);return off
 def section(t,n):maps.append((t,n,put(b'')))
 section(0x2002,len(S));out=ints(*(put(u(len(s))+s.encode()+b'\0') for s in S))+ints(*(S.index(t) for t in T))
 put(b'\0'*(-len(data)%4));params=sorted(set(p[1:] for p in P if len(p)>1));section(0x1001,len(params))
 pointers={q:put(pad(ints(len(q))+shorts(*(T.index(t) for t in q)))) for q in params}
 out+=b''.join(ints(S.index(short(p)),T.index(p[0]),pointers.get(p[1:],0)) for p in P)
 out+=shorts(T.index(C),T.index(F))+ints(S.index('pending'))
 out+=b''.join(shorts(T.index(t),P.index(p))+ints(S.index(n)) for t,n,p in D)
 section(0x2001,len(code));locations={}
 for m,(regs,ins,ops) in code.items():
  values=[i if isinstance(i,int) else {'s':S,'t':T,'m':D}[i[0]].index(i[1]) for i in ops]
  locations[m]=put(pad(shorts(regs,ins,4,0)+ints(0,len(values))+shorts(*values)))
 section(0x2000,len(K))
 for t in K:
  vs=[m for m in D if m in code and m[0]==t and m[1]!='<init>']
  b=bytes([int(t==C),0,1,len(vs)])+(bytes([0,9]) if t==C else b'')
  last=0
  for m in [(t,'<init>',('V',)),*vs]:
   b+=u(D.index(m)-last)+u(65537 if m[1]=='<init>' else 1)+u(locations[m]);last=0 if m[1]=='<init>' else D.index(m)
  out+=ints(T.index(t),1,T.index(parents[t]),0,-1,0,put(b),0)
 put(b'\0'*(-len(data)%4));section(0x1000,1);mp=put(ints(len(maps))+b''.join(ints(*m) for m in maps))
 body=ints(pos+len(data),112,0x12345678,0,0,mp,*header,len(data),pos)+out+data
 body=hashlib.sha1(body).digest()+body
 return b'dex\n035\0'+ints(zlib.adler32(body))+body
def sign(raw):
 from cryptography import x509
 from cryptography.hazmat.primitives import serialization as ser,hashes
 from cryptography.hazmat.primitives.asymmetric import rsa,padding
 keypath=Path('local-key.pem')
 if not keypath.exists():
  key=rsa.generate_private_key(65537,2048)
  with open(os.open(keypath,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600),'wb') as f:f.write(key.private_bytes(ser.Encoding.PEM,ser.PrivateFormat.PKCS8,ser.NoEncryption()))
  name=x509.Name([x509.NameAttribute(x509.NameOID.COMMON_NAME,'DanceKid local')])
  cert=x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key()).serial_number(1).not_valid_before(datetime.datetime(2025,1,1)).not_valid_after(datetime.datetime(2055,1,1)).sign(key,hashes.SHA256())
  Path('local.der').write_bytes(cert.public_bytes(ser.Encoding.DER))
 key=ser.load_pem_private_key(keypath.read_bytes(),None)
 def lp(b):return ints(len(b))+b
 def q(i):return struct.pack('<Q',i)
 def sha(b):return hashlib.sha256(b).digest()
 cd=struct.unpack_from('<I',raw,len(raw)-6)[0]
 chunks=[s[i:i+1048576] for s in (raw[:cd],raw[cd:-22],raw[-22:]) for i in range(0,len(s),1048576)]
 digest=sha(b'\x5a'+ints(len(chunks))+b''.join(sha(b'\xa5'+lp(c)) for c in chunks))
 alg=ints(0x103)
 payload=lp(lp(alg+lp(digest)))+lp(lp(Path('local.der').read_bytes()))+lp(b'')
 sig=key.sign(payload,padding.PKCS1v15(),hashes.SHA256())
 x509.load_der_x509_certificate(Path('local.der').read_bytes()).public_key().verify(sig,payload,padding.PKCS1v15(),hashes.SHA256())
 signer=lp(payload)+lp(lp(alg+lp(sig)))+lp(key.public_key().public_bytes(ser.Encoding.DER,ser.PublicFormat.SubjectPublicKeyInfo))
 pair=ints(0x7109871a)+lp(lp(signer))
 size=q(32+len(pair))
 block=size+q(len(pair))+pair+size+b'APK Sig Block 42'
 return raw[:cd]+block+raw[cd:-6]+ints(cd+len(block))+raw[-2:]
if __name__=='__main__':
 buf=io.BytesIO()
 with zipfile.ZipFile(buf,'w') as z:
  for name,data in [('AndroidManifest.xml',manifest()),('classes.dex',dex())]+[(str(p),p.read_bytes()) for p in sorted(Path('assets').glob('*'))]:
   info=zipfile.ZipInfo(name)
   info.extra=b'\0'*(-(buf.tell()+30+len(name))%4)
   z.writestr(info,data)
 Path('DanceKid.apk').write_bytes(sign(buf.getvalue()))
