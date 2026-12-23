// Tour 3D da casa. Medidas em metros; x = largura, z = -profundidade, y = altura.
'use strict';
(async()=>{
const TRES='https://cdn.jsdelivr.net/npm/three@0.186.1/build/three.module.js';
const $=i=>document.getElementById(i);
const reduz=matchMedia('(prefers-reduced-motion:reduce)').matches;
const toque=matchMedia('(pointer:coarse)').matches;
const celular=toque||Math.min(innerWidth,innerHeight)<500;
const LEVE=celular; // celular baixa mapas menores e dispensa os efeitos pesados
const suf=LEVE?'_m':'';
const SITE=parent!==window; // dentro da página do site (js/pagina.js), que conduz a câmera por TOUR.site
const avisa=(tipo,v)=>{if(SITE)parent.dispatchEvent(new parent.CustomEvent('tour',{detail:{tipo,v}}))};
const falha=t=>{$('cargatxt').textContent=t;avisa('erro',t)};

/* ---------- carga dos arquivos ---------- */
const CASA=window.TOUR_CASA||(window.DecompressionStream?'casa.bin':'casa.glb'); // casa.bin é o casa.glb compactado; casa.json serve onde os outros dois não são entregues
const PESO={[CASA]:{'casa.bin':6845141,'casa.glb':12758276,'casa.json':17011046}[CASA],['luz_tarde'+suf+'.webp']:LEVE?2e5:5e5,['luz_lamp'+suf+'.webp']:LEVE?2e5:5e5,'direcao.webp':1.7e5,'tour.json':2e4}, lido={};
if(LEVE)delete PESO['direcao.webp'];
function progresso(){let a=0,b=0;for(const k in PESO){b+=PESO[k];a+=Math.min(lido[k]||0,PESO[k])}$('barra').style.width=Math.max(2,a/b*94)+'%';avisa('progresso',a/b);$('cargatxt').textContent=`Carregando a casa: ${(a/1e6).toFixed(1).replace('.',',')} MB`}
async function baixa(n){
  const r=await fetch(n); if(!r.ok) throw Error(n+' '+r.status);
  if(!r.body) return r.arrayBuffer();
  const l=r.body.getReader(),p=[];let t=0;
  for(;;){const{done,value}=await l.read();if(done)break;p.push(value);t+=value.length;lido[n]=t;progresso()}
  lido[n]=PESO[n];progresso();const o=new Uint8Array(t);let k=0;for(const c of p){o.set(c,k);k+=c.length}return o.buffer;
}
const b64=s=>{const b=atob(s),o=new Uint8Array(b.length);for(let i=0;i<b.length;i++)o[i]=b.charCodeAt(i);return o.buffer};
let LOCAL=null;
function local(){ // aberto direto do computador, sem servidor
  return LOCAL=LOCAL||new Promise((ok,no)=>{const s=document.createElement('script');s.src='casa-local.js';s.onload=()=>ok(window.CASA_LOCAL);s.onerror=()=>no(Error('local'));document.head.append(s)});
}
async function arquivo(n){
  if(location.protocol==='file:'){const c=await local();return b64(c[n]||c[n.replace('_m','')])}
  if(n!=='casa.glb'||CASA===n)return baixa(n);
  if(CASA==='casa.json')return b64(JSON.parse(new TextDecoder().decode(await baixa(CASA))).glb);
  try{const b=await baixa(CASA);return new Uint8Array(b)[0]===0x1f?await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():b}catch(e){return baixa('casa.glb')}
}
let THREE,arq;
try{
  [THREE,...arq]=await Promise.all([import(TRES),...['casa.glb','tour.json','luz_tarde'+suf+'.webp','luz_lamp'+suf+'.webp',...(LEVE?[]:['direcao.webp'])].map(arquivo)]);
}catch(e){console.error(e);falha(navigator.onLine===false?'Sem internet. Conecte-se e recarregue a página.':'Não foi possível carregar a casa. Recarregue a página.');return}
$('cargatxt').textContent='Preparando os ambientes';
const DADOS=JSON.parse(new TextDecoder().decode(arq[1]));
const V3=THREE.Vector3, AMB=DADOS.ambientes, porId=Object.fromEntries(AMB.map(a=>[a.id,a]));

/* ---------- vídeo ---------- */
const tela=$('tela');
// curva de tom de filme, com as cores fortes preservadas
THREE.ShaderChunk.tonemapping_pars_fragment=THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',`
vec3 curvaF(vec3 x){vec3 a=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),b=x*1.45*(1.+x*.14)/(1.+x*1.25);return clamp(mix(a,b,.45),0.,1.);}
vec3 CustomToneMapping(vec3 color){color*=toneMappingExposure*.62*vec3(1.02,.982,1.012);float l=dot(color,vec3(.2126,.7152,.0722));vec3 a=curvaF(color),b=color/max(l,1e-4)*curvaF(vec3(l)).r;return clamp(mix(a,mix(b,vec3(1.),smoothstep(.75,1.6,max(b.r,max(b.g,b.b)))),.35),0.,1.);}`);
let gl;
try{gl=new THREE.WebGLRenderer({canvas:tela,antialias:LEVE,powerPreference:'high-performance'})}
catch(e){falha('Este navegador não abriu o 3D. Ative a aceleração gráfica ou tente outro navegador.');return}
gl.toneMapping=THREE.CustomToneMapping;gl.toneMappingExposure=1;gl.info.autoReset=false;gl.xr.enabled=true;gl.xr.setReferenceSpaceType('local-floor');
let dpr=Math.min(devicePixelRatio||1,celular?1.6:1.75);
const cena=new THREE.Scene(),cam=new THREE.PerspectiveCamera(66,1,.06,400),base=new THREE.Group();cam.rotation.order='YXZ';base.add(cam);cena.add(base);
const dirSol=s=>new V3(s[0],s[2],-s[1]).normalize();
const SOL=dirSol(DADOS.sol),SOL2=dirSol(DADOS.sol2);

/* ---------- horários ---------- */
const C3=(r,g,b)=>new V3(r,g,b);
const HORA={
 tarde:{t:1,d:C3(0,0,0),hor:C3(1.62,1.16,.78),zen:C3(.26,.46,.92),bri:C3(.80,.48,.20),disco:C3(9,6.4,3.4),nuA:C3(1.75,1.12,.80),nuB:C3(1.6,1.45,1.38),est:0,nev:C3(1.12,.90,.68),sol:SOL,chave:1,pisc:.0},
 dia:{t:0,d:C3(1,1,1),hor:C3(1.25,1.48,1.72),zen:C3(.20,.45,1.02),bri:C3(.42,.42,.38),disco:C3(16,15,13),nuA:C3(2.2,2.25,2.3),nuB:C3(1.9,1.95,2.05),est:0,nev:C3(1.05,1.22,1.36),sol:SOL2,chave:1.06,pisc:.0},
 noite:{t:0,d:C3(.013,.019,.036),hor:C3(.050,.066,.105),zen:C3(.008,.014,.036),bri:C3(.02,.03,.05),disco:C3(2.6,2.8,3.1),nuA:C3(.045,.055,.085),nuB:C3(.03,.038,.062),est:1,nev:C3(.030,.040,.066),sol:SOL2,chave:.62,pisc:1}};
const CT=new V3(...DADOS.campo[0]),CD=new V3(...DADOS.campo[1]);

/* ---------- leitura do GLB ---------- */
const dv=new DataView(arq[0]),jl=dv.getUint32(12,true),J=JSON.parse(new TextDecoder().decode(new Uint8Array(arq[0],20,jl))),bin=28+jl;
const TA={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},NC={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
const ler=i=>{const a=J.accessors[i],v=J.bufferViews[a.bufferView],T=TA[a.componentType],n=NC[a.type],p=v.byteStride?v.byteStride/T.BYTES_PER_ELEMENT:n;return{d:new T(arq[0],bin+v.byteOffset,a.count*p),p,n:a.count}};
const aniso=Math.min(LEVE?4:12,gl.capabilities.getMaxAnisotropy());
const TEX={};
const foto=async(buf,tipo,op)=>createImageBitmap(new Blob([buf],{type:tipo}),op);
await Promise.all(J.images.map(async im=>{const rel=im.name.endsWith('_n');if(rel&&LEVE)return;const v=J.bufferViews[im.bufferView];
  let bm=await foto(new Uint8Array(arq[0],bin+v.byteOffset,v.byteLength),im.mimeType,rel?{colorSpaceConversion:'none',premultiplyAlpha:'none'}:{});
  if(LEVE&&bm.width>1024)bm=await createImageBitmap(bm,{resizeWidth:bm.width/2,resizeHeight:bm.height/2,resizeQuality:'high'});
  const t=new THREE.Texture(bm);t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;if(!rel)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=aniso;t.needsUpdate=true;TEX[im.name]=t}));
const mapaLuz=async b=>{const t=new THREE.Texture(await foto(b,'image/webp',{colorSpaceConversion:'none',premultiplyAlpha:'none'}));t.flipY=false;t.generateMipmaps=false;t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t};
const um=(r,g,b)=>{const t=new THREE.DataTexture(new Uint8Array([r,g,b,255]),1,1);t.needsUpdate=true;return t};
const [luzT,luzL]=await Promise.all([mapaLuz(arq[2]),mapaLuz(arq[3])]),luzDir=LEVE?um(128,128,200):await mapaLuz(arq[4]);
let diaOk=false,diaP=null;const pegaDia=()=>diaP=diaP||arquivo('luz_dia'+suf+'.webp').then(mapaLuz).then(t=>{U.uDi.value=t;gl.initTexture(t);diaOk=true}).catch(e=>{diaP=null;throw e});

/* ---------- materiais ---------- */
const H0=HORA.tarde,U={uTa:{value:luzT},uDi:{value:um(0,0,0)},uLa:{value:luzL},uDir:{value:luzDir},uWt:{value:1},uWd:{value:new V3},uWl:{value:1},
 uCuboA:{value:null},uCuboB:{value:null},uMix:{value:1},uCxA:{value:[new V3,new V3,new V3]},uCxB:{value:[new V3,new V3,new V3]},uCap:{value:0},uEsp:{value:null},uEspM:{value:new THREE.Matrix4},uEspH:{value:-99},uT:{value:0},
 uSol:{value:H0.sol.clone()},uHor:{value:H0.hor.clone()},uZen:{value:H0.zen.clone()},uBri:{value:H0.bri.clone()},uDis:{value:H0.disco.clone()},uNuA:{value:H0.nuA.clone()},uNuB:{value:H0.nuB.clone()},uEst:{value:0},uNev:{value:H0.nev.clone()},uFora:{value:new V3(1,1,1)},uPisc:{value:0},uPas:{value:TEX.pastilha},uBrisa:{value:reduz?0:1},uCorSofa:{value:new V3(1,1,1)},uPisoR:{value:1},uRell:{value:LEVE?0:1},uOrb:{value:0}};
const DEC=`vec3 dec(vec3 c){return pow(c,vec3(2.2))*4.;}`;
const CEU=`uniform vec3 uSol,uHor,uZen,uBri,uDis;vec3 ceu(vec3 d){float t=pow(clamp(d.y,0.,1.),.5);vec3 c=mix(uHor,uZen,smoothstep(0.,.85,t));float g=max(dot(d,uSol),0.);c+=uBri*(pow(g,6.)*.8+pow(g,60.)*.7);return c;}`;
const RUIDO=`float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float ru2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}
float caus(vec2 p,float t){float a=ru2(p*2.1+vec2(t*.35,-t*.22)),b=ru2(p*2.1*1.31+vec2(-t*.28,t*.31)+7.),c=ru2(p*4.3+vec2(t*.2,t*.4)+3.);float v=1.-abs(a-b)*2.6;v=clamp(v,0.,1.);v*=v*v;float w=clamp(1.-abs(b-c)*3.,0.,1.);return v*.85+w*w*w*.3;}`;
const VS=`#ifdef VLUZ
attribute vec4 aLT,aLD,aLL;centroid varying vec3 vLz;varying vec3 vDi;uniform float uWt,uWl;uniform vec3 uWd;
${DEC}
#else
attribute vec2 aUv1;varying vec2 vUv1;
#endif
attribute vec4 aCor;varying vec2 vUv;varying vec4 vCor;varying vec3 vN,vW;varying vec4 vE;uniform mat4 uEspM;uniform float uT,uBrisa;
#ifdef CORTINA
uniform vec4 uCort;
#endif
void main(){vec3 P=position;vec3 No=normal;
#ifdef CORTINA
P.x=uCort.x+(P.x-uCort.x)*uCort.y;No.z*=uCort.y;No=normalize(No);{float h=1.-clamp((P.y-uCort.z)/uCort.w,0.,1.);P.z+=uBrisa*h*(sin(uT*.8+P.x*2.3)*.022+sin(uT*1.7+P.x*5.1)*.007);}
#endif
vec4 w=modelMatrix*vec4(P,1.);
#ifdef FOLHA
{float k=uv.y*uv.y*uBrisa;w.x+=k*sin(uT*1.1+w.x*3.+w.y*2.)*.008;w.z+=k*cos(uT*.9+w.z*3.+w.y*2.6)*.008;}
#endif
vW=w.xyz;vN=mat3(modelMatrix)*No;vUv=uv;vCor=aCor;vE=uEspM*w;
#ifdef VLUZ
vLz=dec(aLL.rgb)*uWl+dec(aLD.rgb)*uWd;if(uWt>0.)vLz+=dec(aLT.rgb)*uWt;vec2 o=vec2(aLT.a,aLD.a)*2.-1.;vec3 q=vec3(o.x,1.-abs(o.x)-abs(o.y),o.y);if(q.y<0.)q.xz=(1.-abs(q.zx))*vec2(q.x>=0.?1.:-1.,q.z>=0.?1.:-1.);vDi=normalize(q)*.75;
#else
vUv1=aUv1;
#endif
gl_Position=projectionMatrix*viewMatrix*w;}`;
const FS=`varying vec2 vUv;varying vec4 vCor;varying vec3 vN,vW;varying vec4 vE;
#ifdef VLUZ
centroid varying vec3 vLz;varying vec3 vDi;
#else
varying vec2 vUv1;uniform sampler2D uTa,uDi,uLa,uDir;
#endif
uniform float uWt,uWl;uniform vec3 uWd;
uniform sampler2D uMap,uEsp,uPas,uRel;uniform samplerCube uCuboA,uCuboB;uniform vec3 uCxA[3];uniform vec3 uCxB[3];uniform float uMix,uCap,uEspH,uT,uPisc,uPisoR,uRell;uniform vec3 uFora,uCorSofa;
${DEC}${CEU}
#if defined(CHAMA)||defined(AGUA)||defined(TETO)||defined(PISCINA)
${RUIDO}
#endif
vec3 caixa(vec3 r,vec3 c[3]){vec3 i=1./r,a=(c[1]-vW)*i,b=(c[0]-vW)*i,m=max(a,b);float d=min(m.x,min(m.y,m.z));return vW+r*max(d,.05)-c[2];}
vec3 amb(vec3 r,float ru){float l=ru*7.;return mix(textureLod(uCuboA,caixa(r,uCxA),l).rgb,textureLod(uCuboB,caixa(r,uCxB),l).rgb,uMix);}
void main(){
 vec3 N=normalize(vN);
 #ifdef DUPLA
 if(!gl_FrontFacing)N=-N;
 #endif
 vec3 V=normalize(cameraPosition-vW);float dist=length(cameraPosition-vW);
 #ifdef VLUZ
 vec3 L=max(vLz,vec3(0.)),Dl=vDi;
 #else
 vec3 L=dec(texture2D(uLa,vUv1).rgb)*uWl+dec(texture2D(uDi,vUv1).rgb)*uWd;if(uWt>0.)L+=dec(texture2D(uTa,vUv1).rgb)*uWt;
 #endif
 vec3 A=vCor.rgb;float ru=vCor.a,tl=1.;
 #ifdef MAPA
 vec3 tx=texture2D(uMap,vUv).rgb;A*=tx;tl=dot(tx,vec3(.3,.6,.1));
 #endif
 #ifdef SOFA
 A*=uCorSofa;
 #endif
 vec3 Nm=N;
 #ifdef RELEVO
 if(uCap<.5&&uRell>0.){
  #ifndef VLUZ
  vec3 dt=texture2D(uDir,vUv1).rgb*2.-1.;vec3 Dl=vec3(dt.x,dt.z,-dt.y);
  #endif
  vec3 d1=dFdx(vW),d2=dFdy(vW);vec2 u1=dFdx(vUv),u2=dFdy(vUv);vec3 a2=cross(d2,N),a1=cross(N,d1);vec3 T=a2*u1.x+a1*u2.x,B=a2*u1.y+a1*u2.y;float iv=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));
  vec3 m=texture2D(uRel,vUv).xyz*2.-1.;m.xy*=RELEVO*(1.-smoothstep(5.,20.,dist)*.85);Nm=normalize(T*iv*m.x+B*iv*m.y+N*max(m.z,.2));
  float co=length(Dl);vec3 Dn=Dl/max(co,1e-3);co=clamp(co,.35,1.);Dn=normalize(Dn+N*.12);float nd=max(dot(N,Dn),.28);L*=mix(1.,clamp(dot(Nm,Dn)/nd,.08,2.3),co*.9);
 }
 #endif
 float a=1.;vec3 C;
 float nv=clamp(dot(Nm,V),0.,1.),fr=pow(1.-nv,5.);
 #if defined(EMITE)
 C=A*(L*.0+.10*uFora+uWl*EMITE);
 #elif defined(CHAMA)
 {float h=(vW.y-1.082)/.33,x=vW.z*8.;float n=ru2(vec2(x,h*2.2-uT*2.4))*.62+ru2(vec2(x*2.6+7.,h*4.-uT*4.))*.38;float b=min(1.,min(vW.z+10.43,-9.42-vW.z)*9.);float k=smoothstep(.10,.50,n*(.75+.5*ru2(vec2(x*.7,uT*.8)))-h*.62+.06)*b;a=k;a=clamp(a,0.,1.);C=mix(vec3(3.2,.60,.06),vec3(6.5,3.6,1.1),smoothstep(.35,.95,k*(1.15-h)));}
 #elif defined(VIDRO)
 {float F=.045+.75*fr;vec3 R=uCap>.5?uHor*.4:amb(reflect(-V,N),.03);C=R*F+vec3(.55,.68,.68)*.04*uFora;a=clamp(F+.045,0.,1.);C/=max(a,.001);}
 #elif defined(ESPELHO)
 C=uCap>.5?A*vec3(.4)*(uFora*.5+uWl):amb(reflect(-V,N),.0)*.92*A;
 #elif defined(CORTINA)
 {float f=pow(clamp(1.-dot(N,V),0.,1.),1.6);C=A*L;a=mix(.74,.98,f);}
 #elif defined(AGUA)
 {vec2 p=vW.xz;float t=uT;vec2 g=vec2(0.);for(int i=0;i<3;i++){float f=float(i);vec2 q=p*(1.7+f*1.9)+vec2(t*(.32-f*.13),t*(.21+f*.17));float e=.05;float n0=ru2(q);g+=vec2(ru2(q+vec2(e,0.))-n0,ru2(q+vec2(0.,e))-n0)/e*(.060-.014*f);}
 vec3 n=normalize(vec3(-g.x,1.,-g.y));vec3 I=-V;vec3 rf=refract(I,n,.75);float pr=1.32;vec2 q=p+rf.xz/max(-rf.y,.35)*pr;vec2 bx=vec2(2.89,9.59),bz=vec2(-25.23,-22.23);vec2 qc=clamp(q,vec2(bx.x,bz.x),vec2(bx.y,bz.y));float parede=step(.001,length(q-qc));
 vec2 fo=abs(q-qc);vec2 ut=parede>.5?(fo.y>fo.x?vec2(qc.x,fo.y*.85):vec2(qc.y,fo.x*.85)):qc;vec3 tile=texture2D(uPas,ut/.6).rgb;float ca=caus(qc,t)*(1.-parede*.75);float d=pr*(1.+length(rf.xz));vec3 fundo=vec3(.20,.62,.72)*tile*mix(1.,.72,parede);vec3 ab=exp(-vec3(.42,.075,.045)*d);
 C=fundo*ab*(L*(.62+1.15*ca)+uPisc*vec3(.55,1.9,2.3)*(.75+.55*ca)*(.55+.75*exp(-abs(qc.x-6.24)*.16)));
 vec3 R=uCap>.5?uHor*.5:ceu(reflect(I,n));float F=.02+.98*pow(clamp(1.-dot(n,V),0.,1.),5.);C=mix(C,R,F*.9);C+=uDis*.16*pow(max(dot(reflect(I,n),uSol),0.),900.)*step(.0001,uWt+uWd.x*.2);}
 #else
 C=A*L;
 #if defined(FOLHA)
 C*=1.25;C+=A*vec3(.9,1.,.35)*L*.25*pow(max(dot(V,-uSol),0.),2.);
 #endif
 #if defined(PISCINA)
 C+=A*uPisc*vec3(.5,1.7,2.)*1.1*smoothstep(.75,.5,vW.y);
 #endif
 #if defined(TETO)
 if(vW.y<3.95&&vW.z<-16.75)C+=A*caus(vW.xz*.85,uT*1.2)*(uWt*vec3(.42,.30,.17)+uWd*vec3(.55,.58,.55)+uPisc*vec3(.05,.24,.30))*smoothstep(-16.6,-18.4,vW.z);
 #endif
 if(uCap<.5){
 #if defined(PISO)
  float F=(.055+.62*fr)*uPisoR;vec3 R;float rp=mix(.30,.10,uPisoR);
  if(abs(vW.y-uEspH)<.03&&N.y>.9){vec2 p=vE.xy/vE.w;p+=(tl-.75)*.006;vec2 o=vec2(.0022,.0042)*mix(3.2,1.,uPisoR);
   R=(texture2D(uEsp,p+o).rgb+texture2D(uEsp,p-o).rgb+texture2D(uEsp,p+vec2(-o.x,o.y)).rgb+texture2D(uEsp,p+vec2(o.x,-o.y)).rgb+texture2D(uEsp,p+vec2(0.,o.y*1.9)).rgb+texture2D(uEsp,p-vec2(0.,o.y*1.9)).rgb+texture2D(uEsp,p).rgb*2.)/8.;R=min(R,vec3(5.));}
  else R=amb(reflect(-V,N),rp);
  C=C*(1.-F*.6)+R*F;
 #elif defined(METAL)
  C=A*mix(L*.45,amb(reflect(-V,Nm),ru),.88);
 #else
  float oc=clamp(dot(L,vec3(.4))/(.18+dot(uFora,vec3(.05))),.12,1.);
  #ifdef POLIDO
  float r2=clamp(ru+(1.-tl)*.35-.05,.03,1.);float F=(.04+.6*fr)*(1.-r2*.7);
  #else
  float r2=clamp(ru+(.8-tl)*.2,.25,1.);float F=(.035+.35*fr)*(1.-r2)*(1.-r2*.5)*1.6+.02*fr;
  #endif
  C+=amb(reflect(-V,Nm),r2)*F*oc;
 #endif
 }
 #endif
 gl_FragColor=vec4(C,a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const cacheM={},RELF={pedra_rustica:1.15,pedra_clara:.9,concreto:.8,tecido:.9,boucle:1.,tapete:.8,madeira:.55,palhinha:1,tijolo:1,quadro:.9};
const materiais=[];
function material(k,vl,extra){
  const tipo=k.t,id=[tipo,k.x,k.m,vl].join('|'); if(!extra&&cacheM[id])return cacheM[id];
  const D={};if(k.x)D.MAPA=1;if(vl)D.VLUZ=1;
  const t={luz:'EMITE',chama:'CHAMA',vidro:'VIDRO',espelho:'ESPELHO',folha:'FOLHA',piso:'PISO',agua:'AGUA',piscina:'PISCINA',teto:'TETO',cortina:'CORTINA',sofa:'SOFA'}[tipo]||(k.m?'METAL':tipo==='polido'?'POLIDO':'');
  if(t)D[t]=t==='EMITE'?(LEVE?'2.6':'6.5'):1;if(tipo==='folha'||tipo==='cortina')D.DUPLA=1;
  const rel=TEX[k.x+'_n'];if(rel)D.RELEVO=(RELF[k.x]||1).toFixed(2);
  const m=new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:FS,defines:D,uniforms:{...U,uMap:{value:k.x?TEX[k.x]:null},uRel:{value:rel||null},...(extra||{})},side:D.DUPLA?THREE.DoubleSide:THREE.FrontSide});
  if(tipo==='vidro'||tipo==='chama'){m.transparent=true;m.depthWrite=false}if(tipo==='cortina')m.transparent=true;if(tipo==='sofa'||k.x==='tecido'||k.x==='boucle')m.side=THREE.DoubleSide;
  materiais.push(m);if(!extra)cacheM[id]=m;return m;
}

/* ---------- monta a casa, juntando peças do mesmo material ---------- */
function junta(lista,vl){ // [{p,cor,n}]
  let nv=0,ni=0;for(const l of lista){nv+=J.accessors[l.p.attributes.POSITION].count;ni+=J.accessors[l.p.indices].count}
  const pos=new Float32Array(nv*3),nor=new Int8Array(nv*4),uv=new Float32Array(nv*2),co=new Float32Array(nv*4),ix=new Uint32Array(ni),u1=vl?null:new Uint16Array(nv*2),lz=vl?[0,1,2].map(()=>new Uint8Array(nv*4)):null;let v=0,i=0;
  for(const l of lista){const at=l.p.attributes,P=ler(at.POSITION),n=P.n,q=J.accessors[at.POSITION].normalized?l.n:null,s=q?q.scale.map(x=>x/32767):[1,1,1],t=q?q.translation:[0,0,0];
    for(let k=0;k<n;k++)for(let c=0;c<3;c++)pos[(v+k)*3+c]=P.d[k*P.p+c]*s[c]+t[c];
    nor.set(ler(at.NORMAL).d,v*4);if('TEXCOORD_0' in at)uv.set(ler(at.TEXCOORD_0).d,v*2);
    if(vl){if('_LUZ_T' in at)['_LUZ_T','_LUZ_D','_LUZ_L'].forEach((a,k)=>lz[k].set(ler(at[a]).d,v*4))}else u1.set(ler(at._UV_LUZ??at.TEXCOORD_1).d,v*2);
    for(let k=0;k<n;k++)co.set(l.cor,(v+k)*4);const I=ler(l.p.indices).d;for(let k=0;k<I.length;k++)ix[i+k]=I[k]+v;v+=n;i+=I.length}
  const g=new THREE.BufferGeometry(),B=(n,a,s,z)=>g.setAttribute(n,new THREE.BufferAttribute(a,s,z));B('position',pos,3);B('normal',nor,4,true);B('uv',uv,2);B('aCor',co,4);if(vl)['aLT','aLD','aLL'].forEach((n,k)=>B(n,lz[k],4,true));else B('aUv1',u1,2,true);g.setIndex(new THREE.BufferAttribute(ix,1));g.computeBoundingSphere();return g;
}
const solidos=[],PORTAS=[],ARM=[],CORT=[],grupos={};
const chave=p=>{const m=J.materials[p.material],b=m.pbrMetallicRoughness;return{t:m.extras.tipo,x:m.extras.tex,m:b.metallicFactor>.5?1:0,cor:[...m.extras.cor,b.roughnessFactor],vl:'_UV_LUZ' in p.attributes||'TEXCOORD_1' in p.attributes?0:1}};
for(const g of J.nodes.filter(n=>n.children&&n.name!=='Casa'))for(const c of g.children){
  const n=J.nodes[c],pr=J.meshes[n.mesh].primitives;
  if(n.extras&&n.extras.cortina){const e=n.extras.cortina,k=chave(pr[0]),G=junta([{p:pr[0],cor:k.cor,n}],1);G.computeBoundingBox();const b=G.boundingBox,u={uCort:{value:new THREE.Vector4(e.ancora,1,b.min.y,b.max.y-b.min.y)}},m=new THREE.Mesh(G,material(k,1,u));m.name=n.name;m.renderOrder=1.5;m.frustumCulled=false;cena.add(m);CORT.push({u:u.uCort.value,f:(e.fecha-e.ancora)/(e.ponta-e.ancora),t:0})}
  else if(n.extras&&n.extras.porta){
    const o=new THREE.Group();o.name=n.name;o.position.fromArray(n.translation);const por={};
    for(const p of pr){const k=chave(p),s=[k.t,k.x,k.m,k.vl].join('|');(por[s]=por[s]||{k,l:[]}).l.push({p,cor:k.cor,n})}
    for(const s in por){const k=por[s].k,m=new THREE.Mesh(junta(por[s].l,k.vl),material(k,k.vl));m.name=n.name;if(k.t==='vidro')m.renderOrder=2;o.add(m)}
    cena.add(o);const q={o,d:n.extras.porta,c:new V3().fromArray(n.extras.porta.c),base:o.position.clone(),t:0,quer:0};
    if(q.d.movel){o.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(o);q.m=b.getCenter(new V3);q.vao=b;o.traverse(x=>x.userData.arm=q);ARM.push(q)}else PORTAS.push(q);
  }else for(const p of pr){const k=chave(p),s=[g.name,k.t,k.x,k.m,k.vl].join('|');(grupos[s]=grupos[s]||{k,l:[]}).l.push({p,cor:k.cor,n})}
}
let gramado=null;
for(const s in grupos){const{k,l}=grupos[s],m=new THREE.Mesh(junta(l,k.vl),material(k,k.vl));m.name=s;m.matrixAutoUpdate=false;if(k.x==='grama'&&!k.vl)gramado=m;if(k.t==='vidro'||k.t==='chama')m.renderOrder=k.t==='chama'?1:2;else solidos.push(m);cena.add(m)}

/* ---------- jardim, rua, árvores e céu (fora do arquivo da casa) ---------- */
const fora=new THREE.Group();cena.add(fora);let TUFOS=null;
const sorte=(s=>()=>{s=s*16807%2147483647;return s/2147483647})(77);
{
  const ceu=new THREE.Mesh(new THREE.SphereGeometry(300,48,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:U,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
    fragmentShader:`varying vec3 d;${CEU}uniform vec3 uNuA,uNuB;uniform float uEst;
    float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
    float f(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.1+3.7;a*=.5;}return s;}
    void main(){vec3 D=normalize(d);vec3 c=ceu(D);float sg=dot(D,uSol);if(uEst>0.&&D.y>0.){vec2 q=vec2(atan(D.z,D.x)*57.,asin(D.y)*57.)*2.2;vec2 i=floor(q);float s=h(i);vec2 o=vec2(h(i+3.1),h(i+7.7))*.6+.2;c+=vec3(.9,.95,1.1)*uEst*step(.955,s)*exp(-dot(fract(q)-o,fract(q)-o)*70.)*(s-.95)*22.*smoothstep(.02,.3,D.y);}c+=uDis*smoothstep(mix(.99985,.99962,uEst),mix(.99995,.99970,uEst),sg);if(D.y>.01){vec2 p=D.xz/(D.y+.22)*1.5;float k=smoothstep(.50,.80,f(p*vec2(1.,1.7)+4.))*smoothstep(.02,.22,D.y);c=mix(c,mix(uNuA,uNuB,smoothstep(0.,.6,D.y))+uBri*pow(max(sg,0.),8.)*.8,k*.72);}
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`}));ceu.renderOrder=-1;ceu.frustumCulled=false;fora.add(ceu);
  const mSimples=(tex,def)=>new THREE.ShaderMaterial({uniforms:{...U,uMap:{value:tex||um(255,255,255)}},defines:def||{},vertexShader:'attribute vec3 color;uniform float uT,uBrisa,uOrb;varying vec3 c;varying vec2 u;varying vec3 w;varying float vis;void main(){c=color;u=uv;vis=1.;vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\np=modelMatrix*p;w=p.xyz;\n#ifdef RECORTE\n{vec2 q=instanceMatrix[3].xz-cameraPosition.xz,v=vec2(4.95,-9.)-cameraPosition.xz;float t=dot(q,v)/dot(v,v);vis=1.-uOrb*(1.-smoothstep(0.,2.5,length(q-v*t)-mix(5.,11.,clamp(t,0.,1.))))*(1.-smoothstep(.72,.82,t));}\np.xz+=uBrisa*vec2(sin(uT*.8+w.x*.7+w.y*1.1),cos(uT*.7+w.z*.8+w.y))*.012*max(w.y-.6,0.);\n#endif\ngl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:`varying vec3 c;varying vec2 u;varying vec3 w;varying float vis;uniform sampler2D uMap;uniform vec3 uFora,uNev;uniform float uWl,uEst;void main(){vec4 t=texture2D(uMap,u);
    #ifdef RECORTE
    if(t.a<.45||(vis<.999&&fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)>=vis))discard;
    #endif
    float n=smoothstep(28.,150.,length(w-cameraPosition));vec2 q=w.xz*.21;float va=.86+.16*sin(q.x+sin(q.y*1.7))*sin(q.y*1.3+1.)+.08*sin(q.x*3.1+q.y*2.3);vec3 q3=c*uFora;if(w.x>-2.6&&w.x<12.5&&w.z<-13.&&w.z>-30.9){float y=max(w.y-.6,0.);float k=pow(.5+.5*cos((w.z<-29.4?w.x:w.z)*2.2),4.)*exp(-y*1.15)*smoothstep(-13.,-17.,w.z);q3+=vec3(1.5,.92,.46)*k*uWl*(.25+1.1*uEst);}gl_FragColor=vec4(mix(q3*t.rgb*va,uNev,n*.62),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`,side:def&&def.RECORTE?THREE.DoubleSide:THREE.FrontSide});
  // faixas de terreno em volta do lote, com o mesmo perfil de altura
  const Q=[],cor=[],uvq=[],idx=[];const quad=(a,b,c,d,k,e)=>{const s=Q.length/3,vt=Math.abs(a[2]-c[2])>.1&&Math.hypot(b[0]-c[0],b[1]-c[1])<.01;for(const p of[a,b,c,d]){Q.push(p[0],p[2],-p[1]);cor.push(...k);uvq.push(...(vt?[(p[0]+p[1])/e,p[2]/e]:[p[0]/e,p[1]/e]))}idx.push(s,s+1,s+2,s,s+2,s+3)};
  const V=[1.75,1.62,1.35],perf=[[-5,.15],[1.3,.62],[2.7,.65],[90,.65]];
  for(const[a,b]of[[-90,-2.05],[11.95,100]])for(let i=0;i<3;i++)quad([a,perf[i][0],perf[i][1]],[b,perf[i][0],perf[i][1]],[b,perf[i+1][0],perf[i+1][1]],[a,perf[i+1][0],perf[i+1][1]],V,2.2);
  quad([-2.05,30,.65],[11.95,30,.65],[11.95,90,.65],[-2.05,90,.65],V,2.2);quad([-90,-90,.05],[100,-90,.05],[100,-10.4,.05],[-90,-10.4,.05],V,2.2);
  const mk=(tex)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(Q,3));g.setAttribute('color',new THREE.Float32BufferAttribute(cor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvq,2));g.setIndex(idx.slice());const m=new THREE.Mesh(g,mSimples(tex));fora.add(m);solidos.push(m);Q.length=cor.length=uvq.length=idx.length=0};mk(TEX.grama);
  for(const[a,b]of[[-90,-2.05],[11.95,100]]){quad([a,-10.4,0],[b,-10.4,0],[b,-7,0],[a,-7,0],[.55,.52,.5],1.5);quad([a,-7,.15],[b,-7,.15],[b,-5,.15],[a,-5,.15],[1.7,1.5,1.25],2);quad([a,-7,0],[b,-7,0],[b,-7,.15],[a,-7,.15],[1.1,1,.85],2)}
  // muro claro do fundo e dos lados
  const muro=(x0,y0,x1,y1,k)=>{quad([x0,y0,.4],[x1,y1,.4],[x1,y1,2.75],[x0,y0,2.75],k,3)};
  muro(-2.4,30.6,12.3,30.6,[1.12,1.0,.85]);muro(-2.4,14,-2.4,30.6,[1.3,1.12,.86]);muro(12.3,30.6,12.3,14,[.82,.78,.74]);
  quad([-2.4,30.6,2.75],[12.3,30.6,2.75],[12.3,30.8,2.75],[-2.4,30.8,2.75],[1.5,1.34,1.1],3);mk(TEX.concreto);
  // tufo de folhas
  const cv=document.createElement('canvas');cv.width=cv.height=512;const x=cv.getContext('2d');
  for(let i=0;i<300;i++){const a=sorte()*6.283,r=Math.sqrt(sorte())*216,l=22+sorte()*20,v=(.42+.58*i/300)*(.8+.3*sorte());x.save();x.translate(256+Math.cos(a)*r,256+Math.sin(a)*r);x.rotate(a+(sorte()-.5)*2.6);x.fillStyle=`rgb(${118*v+30*sorte()|0},${158*v|0},${66*v|0})`;x.beginPath();x.moveTo(-l,0);x.quadraticCurveTo(0,-l*.62,l,0);x.quadraticCurveTo(0,l*.62,-l,0);x.fill();x.strokeStyle=`rgba(${190*v|0},${215*v|0},${130*v|0},.55)`;x.lineWidth=1.6;x.beginPath();x.moveTo(-l,0);x.lineTo(l,0);x.stroke();x.restore()}
  const tf=new THREE.CanvasTexture(cv);tf.colorSpace=THREE.SRGBColorSpace;tf.anisotropy=8;
  let tq=1;const folhagem=(bolas,tam,n,tronco)=>{const P=[],C=[],T=[],I=[];const add=(c,q,k,uvx)=>{const s=P.length/3;for(const p of q){P.push(...p)}C.push(...k,...k,...k,...k);T.push(...uvx);I.push(s,s+1,s+2,s,s+2,s+3)};
    for(const[bx,by,bz,rx,ry,rz]of bolas)for(let i=0;i<n;i++){const u=sorte()*2-1,f=sorte()*6.283,q=Math.sqrt(1-u*u),nx=q*Math.cos(f),ny=u,nz=q*Math.sin(f),rr=(.60+.42*Math.sqrt(sorte()))*(.90+.17*Math.sin(5*nx+bx*7+2)+.13*Math.sin(7*ny+bz*5)+.10*Math.sin(9*nz+by));
      const c=new V3(bx+nx*rx*rr,by+ny*ry*rr,bz+nz*rz*rr),a=new V3(sorte()-.5+nx*.4,sorte()-.5+ny*.9,sorte()-.5+nz*.4).normalize(),b=new V3(0,1,0).cross(a).normalize(),d=a.clone().cross(b),s=tam*tq*(.75+.5*sorte());
      const l=Math.max(0,nx*SOL.x+ny*SOL.y+nz*SOL.z),k=(.16+.40*(ny*.5+.5)+1.7*l*l)*(.55+.55*sorte())*(.55+.6*rr);
      const w=(i,j)=>[c.x+b.x*s*i+d.x*s*j,c.y+b.y*s*i+d.y*s*j,c.z+b.z*s*i+d.z*s*j];add(c,[w(-.5,-.5),w(.5,-.5),w(.5,.5),w(-.5,.5)],[k*1.02,k*.98,k*.8],[0,0,1,0,1,1,0,1])}
    if(tronco)for(let j=0;j<7;j++){const a=j/7*6.283,b=(j+1)/7*6.283,[h,r]=tronco,k=.28+.5*Math.max(0,Math.cos(a)*SOL.x+Math.sin(a)*SOL.z);add(0,[[Math.cos(a)*r,-.3,Math.sin(a)*r],[Math.cos(b)*r,-.3,Math.sin(b)*r],[Math.cos(b)*r*.6,h,Math.sin(b)*r*.6],[Math.cos(a)*r*.6,h,Math.sin(a)*r*.6]],[k*1.1,k*.62,k*.9],[.5,.5,.5,.5,.5,.5,.5,.5])}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(T,2));g.setIndex(I);return g};
  const mf=mSimples(tf,{RECORTE:1}),q=celular?.6:1.55;tq=celular?1:.80;
  const SOMB=[];const planta=(g,lista,so)=>{if(so)for(const[x,y,s,z]of lista)SOMB.push([x,y,s,z??.65]);const m=new THREE.InstancedMesh(g,mf,lista.length),o=new THREE.Object3D;lista.forEach(([x,y,s,z],i)=>{o.position.set(x,z??.6,-y);o.rotation.y=(sorte()-.5)*.7;o.scale.setScalar(s);o.updateMatrix();m.setMatrixAt(i,o.matrix)});m.frustumCulled=false;fora.add(m)};
  const arv1=folhagem([[0,4.4,0,2.1,1.5,2.1],[1.3,3.7,.6,1.4,1.1,1.4],[-1.3,3.9,-.5,1.5,1.2,1.5],[.2,5.4,.3,1.3,1,1.3],[-.2,3.3,1.1,1.1,.8,1.1]],.74,Math.round(250*q),[3.6,.2]),arv2=folhagem([[0,3.5,0,1.5,1.7,1.5],[.7,4.8,-.3,1.1,1.1,1.1],[-.6,2.9,.4,1.1,.9,1.1]],.62,Math.round(240*q),[2.8,.15]);
  planta(arv1,[[-7,34,1.25],[2,36.5,1.4],[9.5,34.5,1.15],[17,33,1.3],[-10,20,1.3],[-9,8,1.1],[20,22,1.35],[17.5,9,1.05],[23,-1,1.3],[-13,-2,1.2],[-8,-17,1.4,.05],[4,-19,1.25,.05],[14,-17,1.45,.05],[28,12,1.6],[-20,14,1.7],[30,32,1.7],[-20,36,1.8],[24,-20,1.6,.05]],1);
  planta(arv2,[[-4.6,33.5,1.1],[5.6,34,1.05],[13.5,35.5,1.2],[-6.5,14,1.05],[-6.2,27,1.1],[16,15.5,1.05],[16.5,28,1.1],[15.5,2.5,.95],[-7,1.5,.9],[-1,-15,1.1,.05],[9,-15.5,1.05,.05],[20,-14,1.15,.05]],1);
  { // sombra sob as árvores
    const cs=document.createElement('canvas');cs.width=cs.height=128;const z=cs.getContext('2d'),gr=z.createRadialGradient(64,64,4,64,64,62);gr.addColorStop(0,'rgba(0,0,0,.62)');gr.addColorStop(.55,'rgba(0,0,0,.40)');gr.addColorStop(1,'rgba(0,0,0,0)');z.fillStyle=gr;z.fillRect(0,0,128,128);const ts=new THREE.CanvasTexture(cs);
    const L=SOMB,m=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:ts,transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2}),L.length),o=new THREE.Object3D;L.forEach(([x,y,s,h],i)=>{o.position.set(x-.5*s,h+.012,-y-.4*s);o.rotation.set(-Math.PI/2,0,0);o.scale.set(s*5.2,s*4.6,1);o.updateMatrix();m.setMatrixAt(i,o.matrix)});m.frustumCulled=false;m.renderOrder=.5;fora.add(m);
    const far=[];for(let i=0;i<(celular?26:64);i++){const a=i/(celular?26:64)*6.283+sorte()*.08,r=52+sorte()*34;far.push([5+Math.cos(a)*r,10+Math.sin(a)*r,1.5+sorte()*1.1,Math.sin(a)*r<-20?.05:.6])}const lg=folhagem([[0,3.4,0,2.3,1.9,2.3],[1.5,2.6,.5,1.6,1.3,1.6],[-1.5,2.5,-.4,1.6,1.4,1.6],[0,1.2,0,2.2,1.1,2.2]],1.25,Math.round(70*q),[2.2,.2]);planta(lg,far);
  }
  const sebe=folhagem([[0,.55,0,.62,.62,.42]],.36,Math.round(170*q)),s=[];for(let x=-1.7;x<12;x+=.95)s.push([x,30.05,1+.14*sorte()]);for(let y=4;y<14;y+=.95){s.push([-2.75,y,1.25+.15*sorte()]);s.push([12.65,y,1.25+.15*sorte()])}for(let y=15;y<29.6;y+=1.9){s.push([-2.0,y,.7+.2*sorte()]);s.push([11.9,y,.7+.2*sorte()])}planta(sebe,s);
  if(!LEVE&&gramado){ // folhas de grama perto da casa, com a mesma luz do chão
    const G=gramado.geometry,P=G.attributes.position,Nn=G.attributes.normal,V=G.attributes.aUv1,I=G.index.array,T=[];let tot=0;
    if(V)for(let i=0;i<I.length;i+=3){const a=I[i],b=I[i+1],c=I[i+2];if(Nn.getY(a)<.9)continue;const ar=Math.abs((P.getX(b)-P.getX(a))*(P.getZ(c)-P.getZ(a))-(P.getX(c)-P.getX(a))*(P.getZ(b)-P.getZ(a)))/2;tot+=ar;T.push([a,b,c,tot])}
    const off=[],luv=[],nt=42000,dentro=(x,y)=>(x>-.1&&x<10&&y>-.1&&y<18.7&&!(x<1.13&&y>5.22&&y<11.5)&&!(x>7.6&&x<9.9&&y>1.2&&y<2.66))||(x>-.1&&x<11&&y>12.9&&y<27.5)||(x>.2&&x<7.65&&y<1.4)||(x<-.6&&y<-2.7);
    for(let n=0,k=0;n<nt&&k<nt*4;k++){const u=sorte()*tot;let lo=0,hi=T.length-1;while(lo<hi){const m=lo+hi>>1;T[m][3]<u?lo=m+1:hi=m}const[a,b,c]=T[lo];let r1=sorte(),r2=sorte();if(r1+r2>1){r1=1-r1;r2=1-r2}const q=(A,f)=>A[f](a)*(1-r1-r2)+A[f](b)*r1+A[f](c)*r2,x=q(P,'getX'),z=q(P,'getZ');if(dentro(x,-z))continue;off.push(x,q(P,'getY'),z,sorte());luv.push(q(V,'getX'),q(V,'getY'));n++}
    const g=new THREE.InstancedBufferGeometry(),vp=[],ii=[];for(let f=0;f<5;f++){const a=f*1.257+.3,dx=Math.cos(a),dz=Math.sin(a),b=vp.length/3,w=.0045,i=.018+.01*(f%3),h=.040+.016*((f*2)%5)/4;vp.push(dx*i-dz*w,0,dz*i+dx*w, dx*i+dz*w,0,dz*i-dx*w, dx*(i+.012),h,dz*(i+.012));ii.push(b,b+1,b+2)}
    g.setAttribute('position',new THREE.Float32BufferAttribute(vp,3));g.setIndex(ii);g.setAttribute('of',new THREE.InstancedBufferAttribute(new Float32Array(off),4));g.setAttribute('lu',new THREE.InstancedBufferAttribute(new Float32Array(luv),2));g.instanceCount=luv.length/2;
    const m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:{...U,uMap:{value:TEX.grama}},side:THREE.DoubleSide,vertexShader:`attribute vec4 of;attribute vec2 lu;uniform float uT,uBrisa;varying vec2 l;varying float h;varying vec3 o;void main(){l=lu;h=position.y/.056;float a=of.w*6.283,s=(.7+.7*fract(of.w*7.3))*(1.-smoothstep(9.,17.,distance(cameraPosition,of.xyz)));vec3 p=position*s;p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;p.x+=uBrisa*sin(uT*1.6+of.x*2.+of.z)*.006*h*h;o=of.xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p+of.xyz,1.);}`,
      fragmentShader:`uniform sampler2D uTa,uDi,uLa,uMap;uniform float uWt,uWl;uniform vec3 uWd;varying vec2 l;varying float h;varying vec3 o;${DEC}void main(){vec3 L=dec(texture2D(uLa,l).rgb)*uWl+dec(texture2D(uDi,l).rgb)*uWd+dec(texture2D(uTa,l).rgb)*uWt;vec3 g=texture2D(uMap,o.xz/2.2).rgb;gl_FragColor=vec4(mix(g,vec3(.19,.27,.06),.45)*(.45+1.15*h)*L,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`}));m.frustumCulled=false;m.name='tufos';TUFOS=m;fora.add(m)}
}

/* ---------- onde dá para andar ---------- */
const N=DADOS.nav;const mapa=await(async()=>{const im=new Image;im.src=N.png;await im.decode();const c=document.createElement('canvas');c.width=N.nx;c.height=N.ny;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);return x.getImageData(0,0,N.nx,N.ny).data})();
const NN=N.nx*N.ny,ALT=new Float32Array(NN*3).fill(NaN);
for(let i=0;i<NN;i++){const r=mapa[i*4],g=mapa[i*4+1],b=mapa[i*4+2];if(r)ALT[i]=r/100-.5;if(g)ALT[NN+i]=g/60+.5;if(b)ALT[2*NN+i]=b===2?4.05:4}
const cel=(x,y)=>{const i=Math.floor((x-N.x0)/N.s),j=Math.floor((y-N.y0)/N.s);return i<0||j<0||i>=N.nx||j>=N.ny?-1:j*N.nx+i};
const cx=k=>N.x0+(k%NN%N.nx+.5)*N.s,cy=k=>N.y0+(Math.floor(k%NN/N.nx)+.5)*N.s;
function pisar(x,y,z){const c=cel(x,y);if(c<0)return-1;let m=-1,d=.3;for(let l=0;l<3;l++){const a=ALT[l*NN+c],q=Math.abs(a-z);if(q<d){d=q;m=l*NN+c}}return m}
function perto(x,y,z,raio=2.2){let m=-1,d=1e9;const R=Math.ceil(raio/N.s),i0=Math.floor((x-N.x0)/N.s),j0=Math.floor((y-N.y0)/N.s);
  for(let j=Math.max(0,j0-R);j<=Math.min(N.ny-1,j0+R);j++)for(let i=Math.max(0,i0-R);i<=Math.min(N.nx-1,i0+R);i++)for(let l=0;l<3;l++){const k=l*NN+j*N.nx+i,a=ALT[k];if(a!==a)continue;const q=((i-i0)**2+(j-j0)**2)*N.s*N.s+((a-z)*2.5)**2;if(q<d){d=q;m=k}}return m}
// folga até o obstáculo, para o caminho não raspar nas paredes
const FOL=new Uint8Array(NN*3);for(let l=0;l<3;l++)for(let r=0;r<6;r++)for(let j=1;j<N.ny-1;j++)for(let i=1;i<N.nx-1;i++){const k=l*NN+j*N.nx+i;if(ALT[k]!==ALT[k]||FOL[k]<r)continue;const v=q=>ALT[q]===ALT[q]&&FOL[q]>=r;if(v(k-1)&&v(k+1)&&v(k-N.nx)&&v(k+N.nx))FOL[k]=r+1}
const gN=new Float32Array(NN*3),deN=new Int32Array(NN*3);
function caminho(a,b){ // A*
  if(a<0||b<0)return null;gN.fill(1e9);deN.fill(-1);const H=[],F=[],bx=cx(b),by=cy(b),bz=ALT[b];
  const h=k=>Math.hypot(cx(k)-bx,cy(k)-by,(ALT[k]-bz)*1.2);
  const up=(k,f)=>{let i=H.length;H.push(k);F.push(f);while(i){const p=i-1>>1;if(F[p]<=f)break;H[i]=H[p];F[i]=F[p];i=p}H[i]=k;F[i]=f};
  const pop=()=>{const r=H[0],k=H.pop(),f=F.pop(),n=H.length;if(n){let i=0;for(;;){let c=2*i+1;if(c>=n)break;if(c+1<n&&F[c+1]<F[c])c++;if(F[c]>=f)break;H[i]=H[c];F[i]=F[c];i=c}H[i]=k;F[i]=f}return r};
  gN[a]=0;up(a,h(a));const D=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[1,-1,1.414],[-1,1,1.414],[-1,-1,1.414]],fim=new Uint8Array(NN*3);
  while(H.length){const k=pop();if(k===b)break;if(fim[k])continue;fim[k]=1;const c=k%NN,z=ALT[k];
    for(const[dx,dy,w]of D){const m=c+dx+dy*N.nx;if(m<0||m>=NN)continue;for(let l=0;l<3;l++){const q=l*NN+m,e=ALT[q];if(e!==e||fim[q]||Math.abs(e-z)>.29)continue;const g=gN[k]+N.s*w*(1+[2.2,1.2,.7,.35,.15,.05,0][FOL[q]]);if(g<gN[q]){gN[q]=g;deN[q]=k;up(q,g+h(q))}}}}
  if(deN[b]<0&&a!==b)return null;const P=[];for(let k=b;k>=0;k=deN[k])P.push(new V3(cx(k),ALT[k],cy(k)));P.reverse();
  for(let r=0;r<14;r++)for(let i=1;i<P.length-1;i++){const x=(P[i-1].x+P[i].x*2+P[i+1].x)/4,y=(P[i-1].z+P[i].z*2+P[i+1].z)/4;if(pisar(x,y,P[i].y)>=0){P[i].x=x;P[i].z=y}}
  return P; // x, altura, profundidade
}

/* ---------- visitante ---------- */
const OLHO=1.6,eu={x:6.4,y:-3.6,z:.2,yaw:0,pitch:0,zs:.2,anda:0,vx:0,vy:0};
const olhar=(ax,ay,az)=>{const dx=ax-eu.x,dy=ay-eu.y;return[Math.atan2(-dx,dy),Math.atan2(az-(eu.z+OLHO),Math.hypot(dx,dy))]}; // yaw 0 = para o fundo do lote
const volta=a=>Math.atan2(Math.sin(a),Math.cos(a));
function mover(dx,dy){const t=(x,y)=>{const k=pisar(x,y,eu.z);if(k<0)return false;eu.x=x;eu.y=y;eu.z=ALT[k];return true};
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.04));for(let i=0;i<n;i++){const a=dx/n,b=dy/n;if(!t(eu.x+a,eu.y+b)&&!t(eu.x+a,eu.y)&&!t(eu.x,eu.y+b))return}}
let rota=null; // {p,i,ao,olha}
let guia=null;
function ondeEstou(){const l=eu.z>3?'S':'T';let r=null,a=1e9;for(const m of AMB){if(m.andar!==l)continue;for(const[x0,y0,x1,y1]of m.ret)if(eu.x>=x0-.05&&eu.x<=x1+.05&&eu.y>=y0-.05&&eu.y<=y1+.05){const s=(x1-x0)*(y1-y0);if(s<a){a=s;r=m}}}return r||(eu.z>1.1&&eu.z<3.9?{id:'escada',nome:'Escada',area:'17 degraus até o superior',andar:l}:{id:'fora',nome:'Jardim',area:'Área externa',andar:l})}

/* ---------- qualidade ---------- */
const qual={pos:!LEVE,espelho:!LEVE,tufos:!LEVE};
/* ---------- reflexos ---------- */
const cubos=new Map,velhos=[],TC=celular?128:256;let salaCubo=null,mixV=1;
const vazio=new THREE.WebGLCubeRenderTarget(4).texture;U.uCuboA.value=U.uCuboB.value=vazio;
function cuboDe(m){const id=m.id==='escada'?'sala':m.id==='closet'?'suite_1':m.id==='jantar'?'cozinha':m.id;if(cubos.has(id))return cubos.get(id);
  const am=porId[id],rt=new THREE.WebGLCubeRenderTarget(TC,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});
  let cx_,mn,mx;const ext=!am||['varanda','entrada','abrigo','sacada_1','sacada_2'].includes(id);
  if(ext){cx_=new V3(eu.x,eu.z+1.6,-eu.y);mn=new V3(-60,-4,-60);mx=new V3(70,60,60)}
  else{const r=id==='cozinha'?[1.74,11.73,9.73,16.63]:am.ret[0],z0=am.andar==='T'?.9:4.05,z1=id==='sala'?5.2:am.andar==='T'?3.9:7.05;mn=new V3(r[0],z0,-r[3]);mx=new V3(r[2],z1,-r[1]);cx_=mn.clone().add(mx).multiplyScalar(.5);cx_.y=z0+1.35;if(id==='sala')cx_.z=-8.2}
  const cc=new THREE.CubeCamera(.05,320,rt);cc.position.copy(cx_);const a=U.uCuboA.value,b=U.uCuboB.value,e=U.uEsp.value;U.uCuboA.value=U.uCuboB.value=vazio;U.uEsp.value=null;U.uCap.value=1;const xr=gl.xr.enabled;gl.xr.enabled=false;if(TUFOS)TUFOS.visible=false;cc.update(gl,cena);if(TUFOS)TUFOS.visible=qual.tufos;gl.xr.enabled=xr;U.uCap.value=0;U.uCuboA.value=a;U.uCuboB.value=b;U.uEsp.value=e;
  const r={t:rt.texture,rt,c:[mn,mx,cx_]};cubos.set(id,r);return r}
function renovaCubos(){for(const c of cubos.values())velhos.push(c);cubos.clear()}
function trocaCubo(m){const c=cuboDe(m);if(salaCubo===c)return;U.uCuboA.value=U.uCuboB.value;U.uCxA.value=U.uCxB.value;U.uCuboB.value=c.t;U.uCxB.value=c.c;if(!salaCubo){U.uCuboA.value=c.t;U.uCxA.value=c.c}salaCubo=c;mixV=0}
const rtE=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,generateMipmaps:false,samples:0}),camE=new THREE.PerspectiveCamera;
const plano=new THREE.Plane,v4=new THREE.Vector4,q4=new THREE.Vector4,alvo=new V3,dir=new V3;
function espelhar(h){ // desenha a casa vista por baixo do piso
  const e=cam.position;camE.position.set(e.x,2*h-e.y,e.z);cam.getWorldDirection(dir);alvo.copy(e).add(dir);alvo.y=2*h-alvo.y;const c=new V3(0,1,0).applyQuaternion(cam.quaternion);c.y*=-1;camE.up.copy(c);camE.lookAt(alvo);camE.updateMatrixWorld();camE.projectionMatrix.copy(cam.projectionMatrix);camE.matrixWorldInverse.copy(camE.matrixWorld).invert();
  U.uEspM.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(camE.projectionMatrix).multiply(camE.matrixWorldInverse);
  plano.setFromNormalAndCoplanarPoint(new V3(0,1,0),new V3(0,h+.004,0)).applyMatrix4(camE.matrixWorldInverse);v4.set(plano.normal.x,plano.normal.y,plano.normal.z,plano.constant);const p=camE.projectionMatrix;
  q4.set((Math.sign(v4.x)+p.elements[8])/p.elements[0],(Math.sign(v4.y)+p.elements[9])/p.elements[5],-1,(1+p.elements[10])/p.elements[14]);v4.multiplyScalar(2/v4.dot(q4));p.elements[2]=v4.x;p.elements[6]=v4.y;p.elements[10]=v4.z+1;p.elements[14]=v4.w;camE.projectionMatrixInverse.copy(p).invert();
  U.uEspH.value=-99;U.uEsp.value=null;U.uCap.value=1;if(TUFOS)TUFOS.visible=false;gl.setRenderTarget(rtE);gl.clear();gl.render(cena,camE);if(TUFOS)TUFOS.visible=qual.tufos;gl.setRenderTarget(null);U.uCap.value=0;U.uEsp.value=rtE.texture;U.uEspH.value=h;
}
const preto=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1);preto.needsUpdate=true;U.uEsp.value=preto;

/* ---------- entrada: teclado, mouse, toque ---------- */
const tec={};let pausadoPorOlhar=false;
const alvoCampo=e=>/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
addEventListener('keydown',e=>{if($('hud').hidden||alvoCampo(e)||e.ctrlKey||e.metaKey||e.altKey)return;const k=e.code;
  if(/^(Arrow|Key[WASD]$)/.test(k)){if(e.target.tagName==='BUTTON')e.target.blur();tec[k]=1;e.preventDefault();rota=null;if(guia&&!guia.pausa)pausa(true);some()}
  else if(k==='Space'&&guia&&e.target.tagName!=='BUTTON'){pausa(!guia.pausa);e.preventDefault()}
  else if(k==='Escape'){if(!$('ajustes').hidden)ajustes(false);else if(!$('painel').hidden)painel(false);else if(guia)sair();else avisa('fecha')}});
addEventListener('keyup',e=>{delete tec[e.code]});addEventListener('blur',()=>{for(const k in tec)delete tec[k]});
let dedo=null;
tela.addEventListener('pointerdown',e=>{if(dedo||$('hud').hidden)return;tela.focus({preventScroll:true});dedo={id:e.pointerId,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,t:performance.now(),m:0};tela.setPointerCapture(e.pointerId);tela.classList.add('arrasta')});
tela.addEventListener('pointermove',e=>{if(!dedo){if(e.pointerType==='mouse')passa=[e.clientX,e.clientY];return}if(e.pointerId!==dedo.id)return;const dx=e.clientX-dedo.x,dy=e.clientY-dedo.y;dedo.x=e.clientX;dedo.y=e.clientY;dedo.m+=Math.abs(dx)+Math.abs(dy);if(dedo.m<6)return;
  const k=cam.fov*Math.PI/180/innerHeight*1.15;eu.yaw+=dx*k;eu.pitch=Math.max(-1.2,Math.min(1.2,eu.pitch+dy*k));gira=null;if(guia&&!guia.pausa)pausa(true);some()});
const solta=e=>{if(!dedo||e.pointerId!==dedo.id)return;const d=dedo;dedo=null;tela.classList.remove('arrasta');if(e.type==='pointerup'&&d.m<8&&performance.now()-d.t<450)clicar(e.clientX,e.clientY)};
tela.addEventListener('pointerup',solta);tela.addEventListener('pointercancel',solta);
tela.addEventListener('pointerleave',()=>{passa=null});
let passa=null,gira=null;
const raio=new THREE.Raycaster,anel=new THREE.Mesh(new THREE.RingGeometry(.13,.17,40),new THREE.MeshBasicMaterial({color:0x0b7480,transparent:true,opacity:.9,depthTest:true,toneMapped:false}));anel.rotation.x=-Math.PI/2;anel.visible=false;anel.renderOrder=3;cena.add(anel);
function mira(x,y){raio.setFromCamera(new THREE.Vector2(x/innerWidth*2-1,1-y/innerHeight*2),cam);raio.far=22;const h=raio.intersectObjects(solidos,false)[0];if(!h)return-1;const k=perto(h.point.x,-h.point.z,h.point.y,h.face.normal.y>.7?.5:1.6);return k}
function clicar(x,y){const q=miraArm(x,y);if(q){abreArm(q);some();return}const k=mira(x,y);if(k<0)return;if(guia&&!guia.pausa)pausa(true);irPara(k,2.1)}
function irPara(k,v,ao){const a=perto(eu.x,eu.y,eu.z,.6),P=caminho(a,k);if(!P)return false;rota={p:P,s:0,v,ao,vel:0,len:P.reduce((s,p,i)=>s+(i?p.distanceTo(P[i-1]):0),0)};if(!ao){anel.position.set(cx(k),ALT[k]+.02,-cy(k));anel.visible=true}some();return true}
// alavanca de toque
const alav=$('alav'),al={x:0,y:0,id:null};
if(toque)alav.hidden=false;
const alMove=e=>{const r=alav.getBoundingClientRect(),m=r.width/2;let x=(e.clientX-r.left-m)/m,y=(e.clientY-r.top-m)/m;const h=Math.hypot(x,y);if(h>1){x/=h;y/=h}al.x=x;al.y=y;alav.firstElementChild.style.transform=`translate(${x*m*.6}px,${y*m*.6}px)`};
alav.addEventListener('pointerdown',e=>{al.id=e.pointerId;alav.setPointerCapture(e.pointerId);rota=null;if(guia&&!guia.pausa)pausa(true);alMove(e);some()});
alav.addEventListener('pointermove',e=>{if(e.pointerId===al.id)alMove(e)});
for(const t of['pointerup','pointercancel'])alav.addEventListener(t,()=>{al.id=null;al.x=al.y=0;alav.firstElementChild.style.transform=''});

/* ---------- planta e lista ---------- */
let aba='T',abaMan=false;
const PL=DADOS.planta,sv=(t,a)=>`<${t} ${Object.entries(a).map(([k,v])=>`${k}="${v}"`).join(' ')}/>`;
function desenha(){
  $('abaT').setAttribute('aria-selected',aba==='T');$('abaS').setAttribute('aria-selected',aba==='S');
  const p=PL[aba],T=aba==='T';let h=T?sv('rect',{x:0,y:-2740,width:1090,height:880,class:'fora','data-id':'varanda'})+sv('rect',{x:289,y:-2523,width:670,height:300,class:'pisc'}):'';
  h+=sv('rect',{x:0,y:-1860,width:T?990:1006,height:T?180:0,class:'fora','data-id':'varanda'});
  for(const a of AMB)if(a.andar===aba&&a.id!=='varanda'&&a.id!=='closet')for(const r of a.ret)h+=`<rect x="${r[0]*100|0}" y="${-r[3]*100|0}" width="${(r[2]-r[0])*100|0}" height="${(r[3]-r[1])*100|0}" class="amb" data-id="${a.id}"><title>${a.nome}</title></rect>`;
  for(const m of p.mob)h+=sv('rect',{x:m[0],y:m[1],width:m[2],height:m[3],rx:m[4]?Math.min(m[2],m[3])/2:8,class:'mob'});
  h+=sv('path',{d:p.vid,class:'vid'})+sv('path',{d:p.par,class:'par','fill-rule':'evenodd'})+(p.ped?sv('path',{d:p.ped,class:'par',style:'fill:#a58a68'}):'');
  h+='<g id="pino"><path d="M0 0L-95 -190A212 212 0 0 1 95 -190Z" fill="#0b7480" opacity=".28"/><circle r="34" fill="#0b7480" stroke="#fff" stroke-width="12"/></g>';
  $('planta').setAttribute('viewBox',T?'-40 -2760 1150 3290':'-40 -1720 1090 1760');$('planta').innerHTML=h;
  $('lista').innerHTML=AMB.filter(a=>a.andar===aba).map(a=>`<button data-id="${a.id}">${a.nome}</button>`).join('');marca()}
let aqui=null;
function marca(){for(const e of document.querySelectorAll('#planta [data-id],#lista [data-id]'))e.classList.toggle('aqui',!!aqui&&e.dataset.id===aqui.id);const p=$('pino');if(p)p.style.display=aqui&&aqui.andar===aba?'':'none'}
const painel=v=>{$('painel').hidden=!v;$('bamb').setAttribute('aria-pressed',v);if(v){ajustes(false);abaMan=false;aba=eu.z>3?'S':'T';desenha()}if(toque)alav.hidden=v||!!guia;some()};
$('bamb').onclick=()=>painel($('painel').hidden);
$('abaT').onclick=()=>{aba='T';abaMan=true;desenha()};$('abaS').onclick=()=>{aba='S';abaMan=true;desenha()};
$('corpo').addEventListener('click',e=>{const b=e.target.closest('[data-id]');if(!b)return;const a=porId[b.dataset.id];if(guia)sair();salta(a);if(innerWidth<=640)painel(false)});
let saltando=0;
function poe(a){eu.x=a.pos[0];eu.y=a.pos[1];const k=perto(eu.x,eu.y,a.andar==='S'?4.05:.9);if(k>=0){eu.x=cx(k);eu.y=cy(k);eu.z=eu.zs=ALT[k]}[eu.yaw,eu.pitch]=olhar(...a.alvo);gira=null;rota=null;anel.visible=false;eu.vx=eu.vy=0;corte=true}
function salta(a,ao){const n=++saltando;$('veu').classList.add('on');setTimeout(()=>{if(n!==saltando)return;poe(a);for(const p of PORTAS)p.t=quer(p)?1:0;setTimeout(()=>{$('veu').classList.remove('on');ao&&ao()},90)},230)}

/* ---------- visita guiada ---------- */
const ROT=DADOS.roteiro.map(i=>porId[i]),ESP=6.5;
function iniciaGuia(i=0){guia={i,pausa:false,fase:'vai',t:0,muda:true};painel(false);ajustes(false);hora('tarde');pegaDia().catch(()=>{});$('horas').hidden=innerWidth<960;$('guia').hidden=false;alav.hidden=true;if(i===0){salta(ROT[0],()=>{if(guia)chega()})}else vai();textoGuia()}
function textoGuia(){const a=ROT[guia.i];$('gnome').textContent=a.nome+', '+a.area[0].toLowerCase()+a.area.slice(1);$('gnum').textContent=`${guia.i+1} de ${ROT.length}`;$('gtexto').textContent=a.texto;$('gant').disabled=guia.i===0;$('gprox').textContent=guia.i===ROT.length-1?'Terminar':'Próximo';$('gpausa').textContent=guia.pausa?'Continuar':'Pausar'}
function vai(){const a=ROT[guia.i];guia.fase='vai';guia.t=0;if(reduz){salta(a,()=>guia&&chega());return}const k=perto(a.pos[0],a.pos[1],a.andar==='S'?4.05:.9);if(!irPara(k,1.55,chega))salta(a,()=>guia&&chega())}
// o que a visita abre em cada parada e, nos quartos, para onde ela olha depois de mostrar a cama
const MOSTRA={dormitorio:{m:['armario_dormitorio'],v:[3.85,6.3,2.1]},lavanderia:{m:['lavanderia_moveis']},suite_3:{m:['armario_suite_3'],v:[2.5,4.4,5.1]},suite_2:{m:['armario_suite_2'],v:[3.85,7.9,5.2]},closet:{m:['armario_suite_1','closet_vidro']}},parada=()=>MOSTRA[ROT[guia.i].id]?.v?10:ESP;
function chega(){if(!guia)return;if(guia.muda)hora(ROT[guia.i].andar==='S'&&guia.i>=ROT.findIndex(a=>a.id==='suite_1')?'noite':'tarde');guia.fase='ve';guia.t=0;const a=ROT[guia.i],[y,p]=olhar(...a.alvo);gira={y,p}}
function passo(d){if(!guia)return;if(guia.arm){guia.arm=false;abreTudo(false)}const i=guia.i+d;if(i<0)return;if(i>=ROT.length){sair();return}guia.i=i;guia.pausa=false;vai();textoGuia()}
function pausa(v){if(!guia)return;guia.pausa=v;if(!v){const a=ROT[guia.i];if(guia.fase==='vai'||Math.hypot(a.pos[0]-eu.x,a.pos[1]-eu.y)>.7)vai();else{const t=guia.t;chega();guia.t=t}}else{rota=null}textoGuia()}
function sair(){if(guia&&guia.arm)abreTudo(false);guia=null;$('horas').hidden=false;rota=null;gira=null;$('guia').hidden=true;if(toque)alav.hidden=false}
$('bguia').onclick=()=>guia?sair():iniciaGuia();$('gprox').onclick=()=>passo(1);$('gant').onclick=()=>passo(-1);$('gpausa').onclick=()=>pausa(!guia.pausa);$('gsai').onclick=sair;
if(!document.fullscreenEnabled)$('bcheia').hidden=true;
$('bcheia').onclick=()=>{const p=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();p&&p.catch(()=>{$('bcheia').hidden=true})};
let dicaT=0;const some=()=>{if(!$('dica').hidden&&performance.now()-dicaT>1800)$('dica').hidden=true};
function dica(){dicaT=performance.now();$('dicatxt').textContent=toque?'Arraste para olhar. Toque no chão para ir até lá e nos armários para abrir.':'Arraste para olhar. Ande com as setas ou clique no chão. Clique nos armários para abrir.';$('dica').classList.toggle('t',toque);$('dica').hidden=false}
$('dicaok').onclick=()=>{$('dica').hidden=true};

/* ---------- laço ---------- */
const quer=p=>{const h=Math.abs(p.c.y-eu.z);if(h>1.2)return false;const d=Math.hypot(p.c.x-eu.x,-p.c.z-eu.y);if(d<1.55)return true;if(rota&&d<2.6){const n=Math.min(rota.p.length-1,rota.i+36|0);for(let i=rota.i|0;i<=n;i+=6)if(Math.hypot(rota.p[i].x-p.c.x,rota.p[i].z+p.c.z)<.6)return true}return false};
let antes=performance.now(),quadros=0,soma=0,ult=0,tp=0;
function passoPortas(dt){
  for(const p of PORTAS){const q=quer(p)?1:0;if(p.t!==q){p.t+=Math.sign(q-p.t)*dt/(p.d.tipo==='giro'?.75:.9);p.t=Math.max(0,Math.min(1,p.t))}const s=p.t*p.t*(3-2*p.t);if(p.d.tipo==='giro')p.o.rotation.y=p.d.ang*Math.PI/180*s;else{p.o.position.set(p.base.x+p.d.d[0]*s,p.base.y,p.base.z+p.d.d[2]*s)}}
}
function passoFrame(dt){
  // giro e andar
  let f=0,l=0;const r=(tec.ArrowLeft?1:0)-(tec.ArrowRight?1:0);if(r)eu.yaw+=r*1.9*dt;
  f=((tec.ArrowUp||tec.KeyW)?1:0)-((tec.ArrowDown||tec.KeyS)?1:0)-al.y;l=((tec.KeyD?1:0)-(tec.KeyA?1:0))+al.x;
  const m=Math.hypot(f,l),va=2.3;
  {const s=Math.sin(eu.yaw),c=Math.cos(eu.yaw),q=m>.08?va*Math.min(1,m)/m*(tec.ShiftLeft||tec.ShiftRight?1.7:1):0,k=1-Math.exp(-dt*(m>.08?7:9));if(m>.08){rota=null;gira=null;anel.visible=false}
    eu.vx+=((-s*f+c*l)*q-eu.vx)*k;eu.vy+=((c*f+s*l)*q-eu.vy)*k;const v=Math.hypot(eu.vx,eu.vy);if(v>.03&&!rota){const a=eu.x,b=eu.y;mover(eu.vx*dt,eu.vy*dt);const d=Math.hypot(eu.x-a,eu.y-b);eu.anda+=dt*Math.min(1,d/dt/va);if(d<v*dt*.2)eu.vx=eu.vy=0}else if(rota)eu.vx=eu.vy=0}
  if(rota&&!(guia&&guia.pausa&&rota.ao)){
    const R=rota,P=R.p;R.i=R.i||0;R.vel=Math.min(R.v,R.vel+dt*2.4);let falta=0;for(let i=Math.ceil(R.i+1e-6);i<P.length&&falta<1.2;i++)falta+=P[i].distanceTo(P[Math.max(0,i-1)]);
    let q=Math.min(R.vel,.35+falta*1.7)*dt;
    // espera a porta abrir
    for(const p of PORTAS)if(quer(p)&&p.t<.55&&Math.hypot(p.c.x-eu.x,-p.c.z-eu.y)<1.0&&p.t<1){let fr=false;for(let i=R.i|0;i<Math.min(P.length,(R.i|0)+24);i++)if(Math.hypot(P[i].x-p.c.x,P[i].z+p.c.z)<.45)fr=true;if(fr)q=0}
    while(q>0&&R.i<P.length-1){const i=Math.floor(R.i),a=P[i],b=P[i+1],d=Math.max(1e-4,a.distanceTo(b)),fr=R.i-i,re=(1-fr)*d;if(q<re){R.i+=q/d;q=0}else{R.i=i+1;q-=re}}
    const i=Math.min(P.length-1,Math.floor(R.i)),a=P[i],b=P[Math.min(P.length-1,i+1)],t=R.i-i;eu.x=a.x+(b.x-a.x)*t;eu.y=a.z+(b.z-a.z)*t;eu.z=a.y+(b.y-a.y)*t;eu.anda+=dt;
    if(R.ao){const fr=P[Math.min(P.length-1,i+26)],d=Math.hypot(fr.x-eu.x,fr.z-eu.y);if(d>.25){const y=Math.atan2(-(fr.x-eu.x),fr.z-eu.y),pt=Math.max(-.32,Math.min(.3,Math.atan2(fr.y-eu.z,d)*.55));const k=1-Math.exp(-dt*2.6);eu.yaw+=volta(y-eu.yaw)*k;eu.pitch+=(pt-eu.pitch)*k}}
    if(R.i>=P.length-1.001){rota=null;anel.visible=false;R.ao&&R.ao()}
  }
  if(gira&&!(guia&&guia.pausa)){const k=1-Math.exp(-dt*2.4);let y=gira.y;if(guia&&guia.fase==='ve'){y+=Math.sin(guia.t*.42)*.15;if(!reduz&&guia.t>.8&&guia.t<parada()-.6)mover(-Math.sin(eu.yaw)*.07*dt,Math.cos(eu.yaw)*.07*dt)}eu.yaw+=volta(y-eu.yaw)*k;eu.pitch+=(gira.p-eu.pitch)*k}
  if(guia&&!guia.pausa&&guia.fase==='ve'){guia.t+=dt;const T=parada(),M=MOSTRA[ROT[guia.i].id];if(M){if(M.v&&guia.t>4){const[y,p]=olhar(...M.v);gira={y,p}}const v=guia.t>(M.v?4.5:1.1)&&guia.t<T-1.2;if(v!==!!guia.arm){guia.arm=v;abreTudo(v,M.m)}}$('anda').style.width=Math.min(100,guia.t/T*100)+'%';if(guia.t>T)passo(1)}else if(guia&&guia.fase==='vai')$('anda').style.width='0';
  eu.zs+=(eu.z-eu.zs)*(1-Math.exp(-dt*9));
  passoPortas(dt);
}
const EXPO={entrada:.74,abrigo:.8,varanda:.74,fora:.72,sacada_1:.8,sacada_2:.76,sala:.86,escada:.84,corredor_s:.82,suite_3:.92};let expoS=-1,corte=true;
function desenhar(dt=0){
  const xr=gl.xr.isPresenting;
  if(xr){base.position.set(eu.x,eu.zs,-eu.y);base.rotation.y=eu.yaw}
  else{const h=reduz?0:Math.sin(eu.anda*8.2)*.011;cam.position.set(eu.x,eu.zs+OLHO+h,-eu.y);cam.rotation.set(eu.pitch,eu.yaw,reduz?0:Math.sin(eu.anda*4.1)*.0012);cam.updateMatrixWorld()}
  const o=ondeEstou();if(!aqui||o.id!==aqui.id){aqui=o;$('lnome').textContent=o.nome;$('larea').textContent=o.area;if(!abaMan&&!$('painel').hidden&&o.andar!==aba){aba=o.andar;desenha()}marca()}
  trocaCubo(o);U.uMix.value=mixV;if(mixV>=1)while(velhos.length){const c=velhos.pop();if(c!==salaCubo)c.rt.dispose()}
  gl.info.reset();
  if(qual.espelho&&!xr&&modo!=='orbita')espelhar(eu.zs>2.6?4.05:.9);else U.uEspH.value=-99;
  if(qual.pos&&!xr)posRender(dt);
  else{const no=horaAt==='noite',al=(EXPO[o.id]||(o.id.startsWith('banho')?.95:1))*(horaAt==='dia'?.82:no?(EXPO[o.id]&&o.id!=='sala'&&o.id!=='escada'?1.5:1.05):1);gl.toneMappingExposure+=(al-gl.toneMappingExposure)*(saltando!==expoS?1:.05);expoS=saltando;gl.setRenderTarget(null);gl.render(cena,cam)}
  corte=false;
  const p=$('pino');if(p&&!$('painel').hidden)p.setAttribute('transform',`translate(${eu.x*100} ${-eu.y*100}) rotate(${-eu.yaw*180/Math.PI})`);
}

/* ---------- acabamento da imagem no computador: brilho das luzes e olho que se adapta ---------- */
let P_=null;
function criaPos(){
  const HF=THREE.HalfFloatType,rt=(s=0)=>new THREE.WebGLRenderTarget(4,4,{type:HF,samples:s,depthBuffer:s>0,generateMipmaps:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
  const cn=new THREE.Scene,cm=new THREE.OrthographicCamera(-1,1,1,-1,0,1),q=new THREE.Mesh(new THREE.PlaneGeometry(2,2));q.frustumCulled=false;cn.add(q);
  const vs='varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',M=(f,un,tm)=>new THREE.ShaderMaterial({vertexShader:vs,fragmentShader:f,uniforms:un,depthTest:false,depthWrite:false,toneMapped:!!tm});
  const t=()=>({value:null}),p={value:new THREE.Vector2};
  const desce=M('varying vec2 u;uniform sampler2D a;uniform vec2 p;uniform float k;vec3 s(vec2 o){vec3 c=texture2D(a,u+o*p).rgb;c=min(c,vec3(24.));return k>0.?c/(1.+dot(c,vec3(.12))):c;}void main(){vec3 c=s(vec2(0.))*4.+s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.));gl_FragColor=vec4(c/8.,1.);}',{a:t(),p,k:{value:0}});
  const sobe=M('varying vec2 u;uniform sampler2D a,b;uniform vec2 p;void main(){vec3 c=texture2D(b,u+vec2(-2.,0.)*p).rgb+texture2D(b,u+vec2(2.,0.)*p).rgb+texture2D(b,u+vec2(0.,2.)*p).rgb+texture2D(b,u+vec2(0.,-2.)*p).rgb+2.*(texture2D(b,u+vec2(-1.,1.)*p).rgb+texture2D(b,u+vec2(1.,1.)*p).rgb+texture2D(b,u+vec2(1.,-1.)*p).rgb+texture2D(b,u+vec2(-1.,-1.)*p).rgb);gl_FragColor=vec4(mix(texture2D(a,u).rgb,c/12.,.62),1.);}',{a:t(),b:t(),p:{value:new THREE.Vector2}});
  const mede=M('uniform sampler2D a,b;uniform float k,mn,mx;void main(){float s=0.,w=0.;for(int i=0;i<8;i++)for(int j=0;j<8;j++){vec2 q=(vec2(float(i),float(j))+.5)/8.;float g=1.4-length(q-.5);s+=log(max(dot(texture2D(a,q).rgb,vec3(.2126,.7152,.0722)),.0015))*g;w+=g;}float l=clamp(exp(s/w),mn,mx);float o=texture2D(b,vec2(.5)).r;gl_FragColor=vec4(o>0.?mix(o,l,k):l,0.,0.,1.);}',{a:t(),b:t(),k:{value:1},mn:{value:.1},mx:{value:3}});
  const junta_=M(`varying vec2 u;uniform sampler2D a,b,l;uniform float chave,forca,t,noite;
   float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
   void main(){vec3 c=texture2D(a,u).rgb;vec3 g=texture2D(b,u).rgb;c=mix(c,g,forca);float m=texture2D(l,vec2(.5)).r;c*=chave/pow(m,.72);vec2 q=u-.5;c*=1.-dot(q,q)*.42;gl_FragColor=vec4(c,1.);
   #include <tonemapping_fragment>
   vec3 r=gl_FragColor.rgb;float y=dot(r,vec3(.2126,.7152,.0722));r=mix(vec3(y),r,.98);r=mix(r,r*r*(3.-2.*r),.14);gl_FragColor.rgb=r;
   #include <colorspace_fragment>
   gl_FragColor.rgb+=(hs(gl_FragCoord.xy+fract(t)*61.)-.5)*.013;}`,{a:t(),b:t(),l:t(),chave:{value:1},forca:{value:.055},t:U.uT,noite:U.uEst},true);
  const n=6;P_={hdr:rt(4),b:[...Array(n)].map(()=>rt()),c:[...Array(n-1)].map(()=>rt()),l:[rt(),rt()],i:0,q,cn,cm,desce,sobe,mede,junta:junta_,n};for(const l of P_.l){l.setSize(1,1);l.texture.minFilter=l.texture.magFilter=THREE.NearestFilter}
  tamPos();
}
function tamPos(){if(!P_)return;let w=Math.max(2,innerWidth*dpr|0),h=Math.max(2,innerHeight*dpr|0);P_.hdr.setSize(w,h);for(let i=0;i<P_.n;i++){w=Math.max(2,w>>1);h=Math.max(2,h>>1);P_.b[i].setSize(w,h);if(i<P_.n-1)P_.c[i].setSize(w,h)}}
const passe=(m,alvo)=>{P_.q.material=m;gl.setRenderTarget(alvo);gl.render(P_.cn,P_.cm)};
let chaveV=1;
function posRender(dt){
  if(!P_)criaPos();const p=P_;gl.setRenderTarget(p.hdr);gl.clear();gl.render(cena,cam);
  for(let i=0;i<p.n;i++){const a=i?p.b[i-1]:p.hdr;p.desce.uniforms.a.value=a.texture;p.desce.uniforms.p.value.set(1/a.width,1/a.height);p.desce.uniforms.k.value=i?0:1;passe(p.desce,p.b[i])}
  let g=p.b[p.n-1];for(let i=p.n-2;i>=0;i--){p.sobe.uniforms.a.value=p.b[i].texture;p.sobe.uniforms.b.value=g.texture;p.sobe.uniforms.p.value.set(1/g.width,1/g.height);passe(p.sobe,p.c[i]);g=p.c[i]}
  const o=p.l[p.i],n=p.l[p.i^=1],mu=p.mede.uniforms;mu.a.value=p.b[Math.min(3,p.n-1)].texture;mu.b.value=o.texture;mu.k.value=corte?1:1-Math.exp(-dt*1.5);const nt=horaAt==='noite';mu.mn.value=nt?.16:.22;mu.mx.value=3.2;passe(p.mede,n);
  chaveV+=((HORA[horaAt].chave*(luzes||!nt?1:.55))-chaveV)*(corte?1:1-Math.exp(-dt*2));
  const u=p.junta.uniforms;u.a.value=p.hdr.texture;u.b.value=g.texture;u.l.value=n.texture;u.chave.value=chaveV*.50;u.forca.value=nt?.085:.055;gl.toneMappingExposure=1;passe(p.junta,null);
}

/* ---------- armários: portas e gavetas que abrem com um clique ---------- */
const NOMEARM={bancada_cozinha:'armário da pia',lavanderia_moveis:'armário da lavanderia',closet_vidro:'closet'};
function abreArm(q,v=!q.quer){q.quer=v?1:0;if(v&&q.d.par)for(const p of ARM)if(p!==q&&p.d.par===q.d.par)p.quer=0;soarArm=true}
let soarArm=false;const _vao=new THREE.Vector3;
function abreTudo(v,movel){const ja=new Set;for(const q of ARM){if(movel&&!movel.includes(q.d.movel))continue;if(!v){q.quer=0;continue}if(q.d.gav||(q.d.par&&ja.has(q.d.par)))continue;if(q.d.par){ja.add(q.d.par)}abreArm(q,true)}}
function miraArm(x,y){ // porta ou gaveta sob o ponteiro, ao alcance do braço
  const l=ARM.filter(q=>Math.abs(q.m.y-eu.z-1.4)<2.2&&Math.hypot(q.m.x-eu.x,-q.m.z-eu.y)<4.2);if(!l.length)return null;raio.setFromCamera(new THREE.Vector2(x/innerWidth*2-1,1-y/innerHeight*2),cam);raio.far=4.6;const h=raio.intersectObjects(l.map(q=>q.o),true)[0];let r=h?h.object.userData.arm:null,d=h?h.distance:raio.far;
  for(const q of l)if(q.quer&&raio.ray.intersectBox(q.vao,_vao)){const e=_vao.distanceTo(raio.ray.origin);if(e<d-.05){d=e;r=q}} // o vão de uma porta aberta também serve para fechar
  if(!r)return null;const s=raio.intersectObjects(solidos,false)[0];return s&&s.distance<d-.02?null:r}
function passoArm(dt){let anda=false;for(const q of ARM){if(q.quer&&!guia&&Math.abs(q.m.y-eu.z-1.4)<2.2){ // fecha se o visitante for passar por ela
      const a=q.d.tipo==='giro'?q.d.ang*Math.PI/180*.5*q.t:0,vx=q.m.x-q.c.x,vz=q.m.z-q.c.z,x=q.c.x+vx*Math.cos(a)+vz*Math.sin(a),z=q.c.z-vx*Math.sin(a)+vz*Math.cos(a);if(q.d.tipo==='giro'&&q.t>.9&&Math.hypot(x-eu.x,-z-eu.y)<.30)q.quer=0}
    if(q.t!==q.quer){q.t+=Math.sign(q.quer-q.t)*dt/(reduz?.01:q.d.gav?.55:.8);q.t=Math.max(0,Math.min(1,q.t));if(Math.abs(q.t-q.quer)<.004)q.t=q.quer;const s=q.t*q.t*(3-2*q.t);if(q.d.tipo==='giro')q.o.rotation.y=q.d.ang*Math.PI/180*s;else q.o.position.set(q.base.x+q.d.d[0]*s,q.base.y,q.base.z+q.d.d[2]*s);anda=true}}
  if(!anda&&soarArm){soarArm=false;renova=.05}}

/* ---------- horário, luzes, cortinas e acabamentos ---------- */
let horaAt='tarde',luzes=true,cortF=0,anim=null;const E_=x=>x*x*(3-2*x);
function estado(h,l){const H=HORA[h],o={uWt:H.t,uWl:l?(h==='dia'?.38:1):0,uEst:H.est,uPisc:H.pisc*(l?1:0),uWd:H.d,uHor:H.hor,uZen:H.zen,uBri:H.bri,uDis:H.disco,uNuA:H.nuA,uNuB:H.nuB,uNev:H.nev,uSol:H.sol};o.uFora=new V3().copy(CT).multiplyScalar(H.t).add(CD.clone().multiply(H.d)).divide(CT);if(h==='noite')o.uFora.add(new V3(.004,.006,.010));return o}
function pinta(a,b,k){for(const n in b){const u=U[n];if(typeof b[n]==='number')u.value=a[n]+(b[n]-a[n])*k;else{u.value.copy(a[n]).lerp(b[n],k);if(n==='uSol')u.value.normalize()}}}
const agora=()=>{const o={};for(const n of Object.keys(estado('tarde',true)))o[n]=typeof U[n].value==='number'?U[n].value:U[n].value.clone();return o};
function muda(d=1.8){anim={a:agora(),b:estado(horaAt,luzes),t:0,d:reduz?.01:d}}
let pedido=0;
async function hora(h){const n=++pedido;marcaHora(h);if(h!=='tarde'&&!diaOk){$('horas').classList.add('espera');try{await pegaDia()}catch(e){if(n===pedido)marcaHora(horaAt);return}finally{$('horas').classList.remove('espera')}if(n!==pedido)return}if(h===horaAt)return;horaAt=h;muda(2.2)}
function acende(v){luzes=v;marcaAj();muda(.7)}
function marcaHora(h){for(const b of document.querySelectorAll('[data-hora]'))b.setAttribute('aria-pressed',b.dataset.hora===h)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-hora]');if(!b)return;if(guia)guia.muda=false;hora(b.dataset.hora)});
const PISOS={porcelanato:['porcelanato',1,2.4],marmore:['marmore_branco',1.05,2.4],madeira:['piso_madeira',.32,2.4]},SOFAS={areia:[1,1,1],cinza:[.62,.66,.74],terracota:[.86,.42,.27],verde:[.40,.50,.36],azul:[.30,.40,.56]};
const escolha={luz:'1',cort:'0',arm:'0',piso:'porcelanato',sofa:'areia',qual:LEVE?'leve':'alta'};
const matPiso=materiais.find(m=>m.defines.PISO&&m.uniforms.uMap.value===TEX.porcelanato);matPiso.uniforms.uPisoR={value:1};
let renova=0;
const APLICA={
  luz:v=>{luzes=v==='1';muda(.7)},arm:v=>abreTudo(v==='1'),cort:v=>{cortF=+v},
  piso:v=>{const p=PISOS[v];matPiso.uniforms.uMap.value=TEX[p[0]];matPiso.uniforms.uPisoR.value=p[1];renova=.05},
  sofa:v=>{U.uCorSofa.value.set(...SOFAS[v]);renova=.05},
  qual:v=>{const a=v==='alta';qual.pos=a;qual.espelho=a;qual.tufos=a&&!LEVE;U.uRell.value=a&&!LEVE?1:0;if(TUFOS)TUFOS.visible=qual.tufos;dpr=Math.min(devicePixelRatio||1,a?1.75:1.25);ajusta();corte=true}};
function marcaAj(){for(const b of document.querySelectorAll('[data-op]')){const[k,v]=b.dataset.op.split(':');b.setAttribute('aria-pressed',escolha[k]===v)}}
$('ajustes').addEventListener('click',e=>{const b=e.target.closest('[data-op]');if(!b)return;const[k,v]=b.dataset.op.split(':');if(escolha[k]===v)return;escolha[k]=v;APLICA[k](v);marcaAj()});
function ajustes(v){$('ajustes').hidden=!v;$('baj').setAttribute('aria-pressed',v);if(v){$('painel').hidden=true;$('bamb').setAttribute('aria-pressed',false)}$('horas').classList.toggle('sob',v);if(toque)alav.hidden=v||!!guia;some()}
$('baj').onclick=()=>ajustes($('ajustes').hidden);marcaAj();
let dito=null;function dizArm(q){const t=q?(q.quer?'Fechar ':'Abrir ')+(q.d.gav?'gaveta':NOMEARM[q.d.movel]||'armário'):'';if(t===dito)return;dito=t;$('acao').textContent=t;$('acao').hidden=!t}
function passoLuz(dt){
  passoArm(dt);
  if(anim){anim.t+=dt/anim.d;const k=Math.min(1,anim.t);pinta(anim.a,anim.b,E_(k));if(k>=1){anim=null;renova=.02}}
  if(renova>0&&(renova-=dt)<=0){renova=0;renovaCubos()}
  for(const c of CORT)if(c.t!==cortF){c.t+=Math.sign(cortF-c.t)*dt/(reduz?.01:1.6);c.t=Math.max(0,Math.min(1,c.t));if(Math.abs(c.t-cortF)<.001)c.t=cortF;c.u.y=1+(c.f-1)*E_(c.t);if(c.t===cortF)renova=.05}
}

/* ---------- dentro do site: a casa vista de fora na abertura e as paradas do percurso ---------- */
let modo=SITE?'orbita':'livre',voo=null,parado=false,fovB=66; // livre: o visitante anda; orbita: vista de fora; parada: a rolagem da página conduz
const ORB={az:.42,el:.2,mao:-1e9},lente={f:0,x:0,y:0,n:0};
const poseOrb=()=>{const r=innerWidth/innerHeight,d=r<1?62:r<1.4?38:34,c=Math.cos(ORB.el);return{x:4.95+Math.sin(ORB.az)*c*d,y:9-Math.cos(ORB.az)*c*d,z:3.5+Math.sin(ORB.el)*d-OLHO,yaw:ORB.az,pitch:-ORB.el,f:38,ox:r>1.25?.23:0,oy:r<.9?.24:0}};
const poseEu=()=>({x:eu.x,y:eu.y,z:eu.zs,yaw:eu.yaw,pitch:eu.pitch,f:lente.f,ox:lente.x,oy:lente.y});
const poseDe=a=>{const s={...eu};poe(a);const p={...poseEu(),f:fovB,ox:0,oy:0};Object.assign(eu,s);return p};
function poeLente(f,x,y){const n=modo==='orbita'&&!voo?.5:.06;if(f===lente.f&&x===lente.x&&y===lente.y&&n===lente.n)return;lente.f=f;lente.x=x;lente.y=y;lente.n=n;cam.fov=f;cam.near=n;const w=innerWidth,h=innerHeight;if(x||y)cam.setViewOffset(w,h,-w*x,h*y,w,h);else cam.clearViewOffset();cam.updateProjectionMatrix()}
function passoCam(dt){ // vista de fora e o voo entre ela e a entrada
  if(modo==='orbita'&&!voo&&!reduz&&performance.now()-ORB.mao>4000)ORB.az+=dt*Math.PI*2/75;
  let p=voo&&voo.ate||poseOrb();
  if(voo){voo.t+=dt/2.3;const k=E_(Math.min(1,voo.t)),a=voo.de,q={};for(const n in p)q[n]=n==='yaw'?a.yaw+volta(p.yaw-a.yaw)*k:a[n]+(p[n]-a[n])*k;p=q;if(voo.t>=1)voo=null}
  eu.x=p.x;eu.y=p.y;eu.z=eu.zs=p.z;eu.yaw=p.yaw;eu.pitch=p.pitch;poeLente(p.f,p.ox,p.oy);passoPortas(dt)}
const cancela=()=>{++saltando;$('veu').classList.remove('on')};
function escurece(f){const n=++saltando;$('veu').classList.add('on');setTimeout(()=>{if(n!==saltando)return;f();setTimeout(()=>$('veu').classList.remove('on'),90)},230)}
const noSite={
  orbita(ja){const vai=()=>{modo='orbita';rota=gira=voo=null;corte=true};if(ja)return vai();
    if(modo==='parada'&&!reduz&&aqui&&(aqui.id==='entrada'||voo)){cancela();const de=poseEu();ORB.az=.42;vai();voo={de,t:0};return}
    escurece(vai)},
  parada(id,ja){const a=porId[id];
    if(modo==='orbita'&&!ja&&!reduz&&id==='entrada'&&Math.abs(volta(ORB.az))<1.1){cancela();modo='parada';voo={de:poseEu(),ate:poseDe(a),t:0};return}
    if(modo==='parada'&&!voo&&!ja&&!reduz){ // perto o bastante: vai andando, e as portas abrem no caminho
      const k=perto(a.pos[0],a.pos[1],a.andar==='S'?4.05:.9);
      if(irPara(k,1,()=>{const[y,p]=olhar(...a.alvo);gira={y,p}})&&rota.len<15){rota.v=Math.max(1.8,Math.min(3.4,rota.len/3));cancela();return}
      rota=null}
    escurece(()=>{modo='parada';voo=null;poe(a);for(const p of PORTAS)p.t=quer(p)?1:0})},
  arrasta(dx,dy){if(voo)return;if(modo==='orbita'){ORB.mao=performance.now();ORB.az-=dx*.006;ORB.el=Math.max(.07,Math.min(.7,ORB.el+dy*.003))}
    else if(!rota){const k=cam.fov*Math.PI/180/innerHeight*1.15;gira=null;eu.yaw+=dx*k;eu.pitch=Math.max(-1.2,Math.min(1.2,eu.pitch+dy*k))}},
  para(v){parado=v},
  entra(){const fora=modo==='orbita'||voo;$('hud').hidden=false;tela.focus({preventScroll:true});
    if(fora)escurece(()=>{modo='livre';voo=null;poe(porId.sala);dica()});else{modo='livre';dica()}pegaDia().catch(()=>{})},
  sai(){if(guia)sair();painel(false);ajustes(false);$('dica').hidden=true;$('hud').hidden=true;passa=null;dizArm(null);tela.classList.remove('mao');for(const k in tec)delete tec[k];if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})}
};
$('bsite').onclick=()=>avisa('fecha');

/* ---------- tamanho ---------- */
function ajusta(){if(gl.xr.isPresenting)return;const w=innerWidth,h=innerHeight;gl.setPixelRatio(dpr);gl.setSize(w,h,false);cam.aspect=w/h;fovB=w<h?76:w/h<1.4?66:58;lente.f=0;if(modo==='orbita'){const p=poseOrb();poeLente(p.f,p.ox,p.oy)}else poeLente(fovB,0,0);rtE.setSize(Math.max(4,w*dpr*.6|0),Math.max(4,h*dpr*.6|0));tamPos()}
addEventListener('resize',ajusta);ajusta();

/* ---------- óculos de realidade virtual ---------- */
let virou=false;
if(navigator.xr)navigator.xr.isSessionSupported('immersive-vr').then(s=>{if(!s)return;$('bvr').hidden=false;$('bvr').onclick=async()=>{if(gl.xr.isPresenting){gl.xr.getSession().end();return}
  try{const s=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor','bounded-floor']});if(guia)sair();eu.pitch=0;cam.position.set(0,0,0);cam.rotation.set(0,0,0);await gl.xr.setSession(s);s.addEventListener('end',()=>{base.position.set(0,0,0);base.rotation.set(0,0,0);base.updateMatrixWorld();cam.scale.set(1,1,1);corte=true;setTimeout(ajusta,60)})}catch(e){$('bvr').hidden=true}}}).catch(()=>{});
function passoXR(dt){
  const s=gl.xr.getSession();if(!s)return;let mx=0,my=0,g=0;for(const i of s.inputSources){const a=i.gamepad&&i.gamepad.axes;if(!a||!a.length)continue;const x=a.length>2?a[2]:a[0],y=a.length>2?a[3]:a[1];if(i.handedness==='right')g=x;else{mx=x;my=y}}
  if(Math.hypot(mx,my)>.15){gl.xr.getCamera().getWorldDirection(dir);const y=Math.atan2(-dir.x,-dir.z),S=Math.sin(y),C=Math.cos(y),k=1.7*dt;mover((S*my+C*mx)*k,(-C*my+S*mx)*k)}
  if(Math.abs(g)>.6){if(!virou){eu.yaw-=Math.sign(g)*Math.PI/6;virou=true}}else if(Math.abs(g)<.3)virou=false;
}

/* ---------- laço ---------- */
let lento=0;
function laco(t){
  if((document.hidden||parado)&&!gl.xr.isPresenting)return;const bruto=(t-antes)/1000;antes=t;const dt=Math.min(.05,Math.max(0,bruto));U.uT.value+=dt;mixV=Math.min(1,mixV+dt*2.2);
  const hud=!$('hud').hidden,xr=gl.xr.isPresenting,vivo=hud||SITE;
  if(!vivo&&!xr){if(t-ult<900)return;ult=t}
  if(xr)passoXR(dt);if(modo==='orbita'||voo)passoCam(dt);else{poeLente(fovB,0,0);passoFrame(dt)}U.uOrb.value+=((modo==='orbita'||voo?1:0)-U.uOrb.value)*(1-Math.exp(-dt*3));passoLuz(dt);
  if(!xr){if(passa&&!dedo&&!rota&&t-tp>90&&hud){tp=t;const q=miraArm(passa[0],passa[1]);tela.classList.toggle('mao',!!q);dizArm(q);const k=q?-1:mira(passa[0],passa[1]);if(k>=0){anel.position.set(cx(k),ALT[k]+.02,-cy(k));anel.visible=true}else anel.visible=false}else if(!passa&&!rota){anel.visible=false;if(!toque)dizArm(null)}}else anel.visible=false;
  desenhar(dt);
  // se o aparelho não acompanha, reduz a definição e depois os efeitos
  if(bruto<1){quadros++;soma+=bruto}if(soma>2.5){const q=quadros/soma;quadros=soma=0;if(q<27&&vivo&&!xr&&!window.TESTE){lento++;if(dpr>1){dpr=Math.max(1,dpr*.78);ajusta()}else if(qual.espelho)qual.espelho=false;else if(qual.tufos){qual.tufos=false;if(TUFOS)TUFOS.visible=false}else if(qual.pos){qual.pos=false;corte=true;escolha.qual='leve';marcaAj()}else if(dpr>.7){dpr=.7;ajusta()}}}
}
if(SITE){U.uOrb.value=1;passoCam(0)}else poe(porId.entrada);trocaCubo(ondeEstou());desenhar();
$('carga').hidden=true;$('entrar').disabled=$('guiar').disabled=false;
const abre=f=>{$('capa').classList.add('sai');setTimeout(()=>$('capa').hidden=true,650);$('hud').hidden=false;quadros=soma=0;tela.focus({preventScroll:true});f();setTimeout(()=>pegaDia().catch(()=>{}),2500)};
$('entrar').onclick=()=>abre(()=>{salta(porId.sala,dica)});
$('guiar').onclick=()=>abre(()=>iniciaGuia(0));
window.TOUR={site:noSite,ORB,passoCam,get modo(){return modo},get voo(){return voo},eu,poe,porId,PORTAS,ARM,abreArm,abreTudo,miraArm,passoArm,CORT,irPara,perto,pisar,mover,ALT,NN,cx,cy,get guia(){return guia},get rota(){return rota},passoFrame,passoLuz,desenhar,gl,U,cam,base,caminho,qual,iniciaGuia,sair,passo,aberto:abre,ondeEstou,quer,cena,THREE,hora,acende,APLICA,escolha,pegaDia,get hora_(){return horaAt},pronto(h,l=true){horaAt=h;luzes=l;anim=null;pinta(estado(h,l),estado(h,l),1);renovaCubos();mixV=1;corte=true},corta(){corte=true},fixa(){mixV=1;U.uMix.value=1}};
gl.setAnimationLoop(laco);avisa('pronto');
})();
