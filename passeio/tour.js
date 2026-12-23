// Tour 3D da casa. Medidas em metros; x = largura, z = -profundidade, y = altura.
'use strict';
(async()=>{
const TRES='https://cdn.jsdelivr.net/npm/three@0.186.1/build/three.module.js';
const $=i=>document.getElementById(i);
const reduz=matchMedia('(prefers-reduced-motion:reduce)').matches;
const toque=matchMedia('(pointer:coarse)').matches;
const celular=toque||Math.min(innerWidth,innerHeight)<500;

/* ---------- carga dos arquivos ---------- */
const PESO={'casa.glb':7.9e6,'luz.webp':2e6,'tour.json':2e4}, lido={};
function progresso(){let a=0,b=0;for(const k in PESO){b+=PESO[k];a+=Math.min(lido[k]||0,PESO[k])}$('barra').style.width=Math.max(2,a/b*94)+'%';$('cargatxt').textContent=`Carregando a casa: ${(a/1e6).toFixed(1).replace('.',',')} MB`}
async function baixa(n){
  const r=await fetch(n); if(!r.ok) throw Error(n+' '+r.status);
  if(!r.body) return r.arrayBuffer();
  const l=r.body.getReader(),p=[];let t=0;
  for(;;){const{done,value}=await l.read();if(done)break;p.push(value);t+=value.length;lido[n]=t;progresso()}
  lido[n]=PESO[n];progresso();const o=new Uint8Array(t);let k=0;for(const c of p){o.set(c,k);k+=c.length}return o.buffer;
}
const b64=s=>{const b=atob(s),o=new Uint8Array(b.length);for(let i=0;i<b.length;i++)o[i]=b.charCodeAt(i);return o.buffer};
function local(){ // aberto direto do computador, sem servidor
  return new Promise((ok,no)=>{const s=document.createElement('script');s.src='casa-local.js';s.onload=()=>{const c=window.CASA_LOCAL;ok([b64(c.glb),b64(c.luz),new TextEncoder().encode(JSON.stringify(c.tour)).buffer])};s.onerror=()=>no(Error('local'));document.head.append(s)});
}
let THREE,arq;
try{
  [THREE,arq]=await Promise.all([import(TRES),location.protocol==='file:'?local():Promise.all(['casa.glb','luz.webp','tour.json'].map(baixa)).catch(local)]);
}catch(e){console.error(e);$('cargatxt').textContent=navigator.onLine===false?'Sem internet. Conecte-se e recarregue a página.':'Não foi possível carregar a casa. Recarregue a página.';return}
$('cargatxt').textContent='Preparando os ambientes';
const DADOS=JSON.parse(new TextDecoder().decode(arq[2]));
const V3=THREE.Vector3, AMB=DADOS.ambientes, porId=Object.fromEntries(AMB.map(a=>[a.id,a]));

/* ---------- vídeo ---------- */
const tela=$('tela');
let gl;
try{gl=new THREE.WebGLRenderer({canvas:tela,antialias:true,powerPreference:'high-performance'})}
catch(e){$('cargatxt').textContent='Este navegador não abriu o 3D. Ative a aceleração gráfica ou tente outro navegador.';return}
gl.toneMapping=THREE.NeutralToneMapping;gl.toneMappingExposure=1;gl.info.autoReset=false;
let dpr=Math.min(devicePixelRatio||1,celular?1.6:2);
const cena=new THREE.Scene(),cam=new THREE.PerspectiveCamera(66,1,.06,400);cam.rotation.order='YXZ';
const SOL=new V3(DADOS.sol[0],DADOS.sol[2],-DADOS.sol[1]).normalize();

/* ---------- leitura do GLB ---------- */
const dv=new DataView(arq[0]),jl=dv.getUint32(12,true),J=JSON.parse(new TextDecoder().decode(new Uint8Array(arq[0],20,jl))),bin=28+jl;
const TA={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},NC={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
const ler=i=>{const a=J.accessors[i],v=J.bufferViews[a.bufferView];return new TA[a.componentType](arq[0],bin+v.byteOffset,a.count*NC[a.type])};
const aniso=Math.min(8,gl.capabilities.getMaxAnisotropy());
const TEX={};
await Promise.all(J.images.map(async im=>{const v=J.bufferViews[im.bufferView];
  const bm=await createImageBitmap(new Blob([new Uint8Array(arq[0],bin+v.byteOffset,v.byteLength)],{type:im.mimeType}));
  const t=new THREE.Texture(bm);t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=aniso;t.needsUpdate=true;TEX[im.name]=t}));
const bmL=await createImageBitmap(new Blob([arq[1]],{type:'image/webp'}),{colorSpaceConversion:'none',premultiplyAlpha:'none'});
const LUZ=new THREE.Texture(bmL);LUZ.flipY=false;LUZ.generateMipmaps=false;LUZ.minFilter=LUZ.magFilter=THREE.LinearFilter;LUZ.needsUpdate=true;

/* ---------- materiais ---------- */
const U={uLuz:{value:LUZ},uCuboA:{value:null},uCuboB:{value:null},uMix:{value:1},uCxA:{value:[new V3,new V3,new V3]},uCxB:{value:[new V3,new V3,new V3]},uCap:{value:0},uEsp:{value:null},uEspM:{value:new THREE.Matrix4},uEspH:{value:-99},uT:{value:0},uSol:{value:SOL}};
const VS=`attribute vec2 aUv1;attribute vec4 aLuz;attribute vec4 aCor;varying vec2 vUv;varying vec2 vUv1;varying vec4 vLuz;varying vec4 vCor;varying vec3 vN;varying vec3 vW;varying vec4 vE;uniform mat4 uEspM;
void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*normal;vUv=uv;vUv1=aUv1;vLuz=aLuz;vCor=aCor;vE=uEspM*w;gl_Position=projectionMatrix*viewMatrix*w;}`;
const CEU=`vec3 ceu(vec3 d){float t=pow(clamp(d.y,0.,1.),.5);vec3 c=mix(vec3(1.55,1.2,.86),vec3(.30,.52,.98),smoothstep(0.,.85,t));float g=max(dot(d,uSol),0.);c+=vec3(1.3,.8,.35)*pow(g,7.)*.55+vec3(5.,3.8,2.2)*pow(g,900.);return c;}`;
const FS=`varying vec2 vUv;varying vec2 vUv1;varying vec4 vLuz;varying vec4 vCor;varying vec3 vN;varying vec3 vW;varying vec4 vE;
uniform sampler2D uMap,uLuz,uEsp;uniform samplerCube uCuboA,uCuboB;uniform vec3 uCxA[3];uniform vec3 uCxB[3];uniform float uMix,uCap,uEspH,uT;uniform vec3 uSol;
${CEU}
#ifdef CHAMA
float hs(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
float ru2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}
#endif
vec3 caixa(vec3 r,vec3 c[3]){vec3 i=1./r,a=(c[1]-vW)*i,b=(c[0]-vW)*i,m=max(a,b);float d=min(m.x,min(m.y,m.z));return vW+r*max(d,.05)-c[2];}
vec3 amb(vec3 r,float ru){float l=ru*7.;return mix(textureLod(uCuboA,caixa(r,uCxA),l).rgb,textureLod(uCuboB,caixa(r,uCxB),l).rgb,uMix);}
void main(){
 vec3 N=normalize(vN);
 #ifdef DUPLA
 if(!gl_FrontFacing)N=-N;
 #endif
 vec3 V=normalize(cameraPosition-vW);
 vec3 L=pow(vLuz.a>.5?vLuz.rgb:texture2D(uLuz,vUv1).rgb,vec3(2.2))*4.;
 vec3 A=vCor.rgb;
 #ifdef MAPA
 vec2 uvm=vUv;
 #ifdef AGUA
 uvm+=vec2(sin(vUv.y*7.+uT*.7),cos(vUv.x*6.+uT*.6))*.018;
 #endif
 A*=texture2D(uMap,uvm).rgb;
 #endif
 float a=1.;vec3 C;
 float nv=max(dot(N,V),0.),fr=pow(1.-nv,5.),ru=vCor.a;
 #if defined(EMITE)
 C=A*2.6;
 #elif defined(CHAMA)
 {float h=(vW.y-1.082)/.33,x=vW.z*8.;float n=ru2(vec2(x,h*2.2-uT*2.4))*.62+ru2(vec2(x*2.6+7.,h*4.-uT*4.))*.38;float b=min(1.,min(vW.z+10.43,-9.42-vW.z)*9.);float k=smoothstep(.10,.50,n*(.75+.5*ru2(vec2(x*.7,uT*.8)))-h*.62+.06)*b;a=k;C=mix(vec3(2.6,.55,.06),vec3(3.4,2.1,.7),smoothstep(.25,.9,k*(1.15-h)));}
 #elif defined(VIDRO)
 {float F=.045+.75*fr;vec3 R=uCap>.5?vec3(.6):amb(reflect(-V,N),.05);C=R*F+vec3(.55,.68,.68)*.05;a=clamp(F+.05,0.,1.);C/=max(a,.001);}
 #elif defined(ESPELHO)
 C=uCap>.5?A*L:amb(reflect(-V,N),.0)*.92*A;
 #else
 C=A*L;
 #if defined(FOLHA)
 C*=1.25;
 #endif
 #if defined(PISO)
 if(uCap<.5){float F=.055+.62*fr;vec3 R;
  if(abs(vW.y-uEspH)<.03&&N.y>.9){vec2 p=vE.xy/vE.w;float d=length(cameraPosition-vW);vec2 o=vec2(.0016,.0030);
   R=(texture2D(uEsp,p+o).rgb+texture2D(uEsp,p-o).rgb+texture2D(uEsp,p+vec2(-o.x,o.y)).rgb+texture2D(uEsp,p+vec2(o.x,-o.y)).rgb+texture2D(uEsp,p).rgb*2.)/6.;R=min(R,vec3(6.));}
  else R=amb(reflect(-V,N),.12);
  C=C*(1.-F*.6)+R*F;}
 #elif defined(METAL)
 if(uCap<.5)C=A*mix(L*.55,amb(reflect(-V,N),ru),.85);else C=A*L;
 #elif defined(POLIDO)
 if(uCap<.5){float F=(.04+.6*fr)*(1.-ru*.75);C+=amb(reflect(-V,N),ru)*F;}
 #elif defined(AGUA)
 if(uCap<.5){vec3 n=normalize(N+vec3(sin(vW.x*5.+uT)*.03+sin(vW.z*9.-uT*1.3)*.02,0.,cos(vW.z*6.+uT*.8)*.03));C+=ceu(reflect(-V,n))*(.05+.7*pow(1.-max(dot(n,V),0.),5.));}
 #endif
 #endif
 gl_FragColor=vec4(C,a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const cacheM={};
function material(tipo,tex,metal){
  const k=[tipo,tex,metal].join('|'); if(cacheM[k])return cacheM[k];
  const D={};if(tex)D.MAPA=1;
  const t=tipo==='luz'?'EMITE':tipo==='chama'?'CHAMA':tipo==='vidro'?'VIDRO':tipo==='espelho'?'ESPELHO':tipo==='folha'?'FOLHA':tipo==='piso'?'PISO':tipo==='agua'?'AGUA':metal?'METAL':tipo==='polido'?'POLIDO':'';
  if(t)D[t]=1;if(tipo==='folha')D.DUPLA=1;
  const m=new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:FS,defines:D,uniforms:{...U,uMap:{value:tex?TEX[tex]:null}},side:tipo==='folha'?THREE.DoubleSide:THREE.FrontSide});
  if(tipo==='vidro'||tipo==='chama'){m.transparent=true;m.depthWrite=false}
  return cacheM[k]=m;
}

/* ---------- monta a casa, juntando peças do mesmo material ---------- */
function junta(lista){ // [{prim,T,cor}]
  let nv=0,ni=0;for(const l of lista){nv+=J.accessors[l.p.attributes.POSITION].count;ni+=J.accessors[l.p.indices].count}
  const pos=new Float32Array(nv*3),nor=new Float32Array(nv*3),uv=new Float32Array(nv*2),u1=new Uint16Array(nv*2),lz=new Uint8Array(nv*4),co=new Float32Array(nv*4),ix=new Uint32Array(ni);let v=0,i=0;
  for(const l of lista){const at=l.p.attributes,P=ler(at.POSITION),n=P.length/3;pos.set(P,v*3);nor.set(ler(at.NORMAL),v*3);uv.set(ler(at.TEXCOORD_0),v*2);u1.set(ler(at.TEXCOORD_1),v*2);lz.set(ler(at._LUZ),v*4);
    for(let k=0;k<n;k++)co.set(l.cor,(v+k)*4);const I=ler(l.p.indices);for(let k=0;k<I.length;k++)ix[i+k]=I[k]+v;v+=n;i+=I.length}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setAttribute('aUv1',new THREE.BufferAttribute(u1,2,true));g.setAttribute('aLuz',new THREE.BufferAttribute(lz,4,true));g.setAttribute('aCor',new THREE.BufferAttribute(co,4));g.setIndex(new THREE.BufferAttribute(ix,1));g.computeBoundingSphere();return g;
}
const solidos=[],PORTAS=[],grupos={};
const chave=p=>{const m=J.materials[p.material],b=m.pbrMetallicRoughness;return{t:m.extras.tipo,x:m.extras.tex,m:b.metallicFactor>.5?1:0,cor:[...b.baseColorFactor.slice(0,3),b.roughnessFactor]}};
for(const g of J.nodes.filter(n=>n.children&&n.name!=='Casa'))for(const c of g.children){
  const n=J.nodes[c],pr=J.meshes[n.mesh].primitives;
  if(n.extras&&n.extras.porta){
    const o=new THREE.Group();o.name=n.name;o.position.fromArray(n.translation);const por={};
    for(const p of pr){const k=chave(p),s=[k.t,k.x,k.m].join('|');(por[s]=por[s]||{k,l:[]}).l.push({p,cor:k.cor})}
    for(const s in por){const m=new THREE.Mesh(junta(por[s].l),material(por[s].k.t,por[s].k.x,por[s].k.m));m.name=n.name;if(por[s].k.t==='vidro')m.renderOrder=2;o.add(m)}
    cena.add(o);PORTAS.push({o,d:n.extras.porta,c:new V3().fromArray(n.extras.porta.c),base:o.position.clone(),t:0});
  }else for(const p of pr){const k=chave(p),s=[g.name,k.t,k.x,k.m].join('|');(grupos[s]=grupos[s]||{k,l:[]}).l.push({p,cor:k.cor})}
}
for(const s in grupos){const{k,l}=grupos[s],m=new THREE.Mesh(junta(l),material(k.t,k.x,k.m));m.name=s;m.matrixAutoUpdate=false;if(k.t==='vidro'||k.t==='chama')m.renderOrder=k.t==='chama'?1:2;else solidos.push(m);cena.add(m)}

/* ---------- jardim, rua, árvores e céu (fora do arquivo da casa) ---------- */
const fora=new THREE.Group();cena.add(fora);
const sorte=(s=>()=>{s=s*16807%2147483647;return s/2147483647})(77);
{
  const ceu=new THREE.Mesh(new THREE.SphereGeometry(300,40,20),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:U,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
    fragmentShader:`varying vec3 d;uniform vec3 uSol;${CEU}
    float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
    float f(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.1+3.7;a*=.5;}return s;}
    void main(){vec3 D=normalize(d);vec3 c=ceu(D);if(D.y>.01){vec2 p=D.xz/(D.y+.22)*1.5;float k=smoothstep(.50,.80,f(p*vec2(1.,1.7)+4.))*smoothstep(.02,.22,D.y);c=mix(c,mix(vec3(1.5,1.12,.86),vec3(1.7,1.6,1.5),smoothstep(0.,.6,D.y)),k*.72);}
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`}));ceu.renderOrder=-1;ceu.frustumCulled=false;fora.add(ceu);
  const mSimples=(tex,def)=>new THREE.ShaderMaterial({uniforms:{...U,uMap:{value:tex}},defines:def||{},vertexShader:'attribute vec3 color;varying vec3 c;varying vec2 u;varying vec3 w;void main(){c=color;u=uv;vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\np=modelMatrix*p;w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:`varying vec3 c;varying vec2 u;varying vec3 w;uniform sampler2D uMap;void main(){vec4 t=texture2D(uMap,u);
    #ifdef RECORTE
    if(t.a<.45)discard;
    #endif
    float n=smoothstep(28.,150.,length(w-cameraPosition));vec2 q=w.xz*.21;float va=.86+.16*sin(q.x+sin(q.y*1.7))*sin(q.y*1.3+1.)+.08*sin(q.x*3.1+q.y*2.3);gl_FragColor=vec4(mix(c*t.rgb*va,vec3(1.0,.88,.72),n*.6),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`,side:def&&def.RECORTE?THREE.DoubleSide:THREE.FrontSide});
  // faixas de terreno em volta do lote, com o mesmo perfil de altura
  const Q=[],cor=[],uvq=[],idx=[];const quad=(a,b,c,d,k,e)=>{const s=Q.length/3;for(const p of[a,b,c,d]){Q.push(p[0],p[2],-p[1]);cor.push(...k);uvq.push(p[0]/e,p[1]/e)}idx.push(s,s+1,s+2,s,s+2,s+3)};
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
  const cv=document.createElement('canvas');cv.width=cv.height=256;const x=cv.getContext('2d');
  for(let i=0;i<115;i++){const a=sorte()*6.283,r=Math.sqrt(sorte())*104,l=20+sorte()*20,v=.52+sorte()*.48;x.save();x.translate(128+Math.cos(a)*r,128+Math.sin(a)*r);x.rotate(a+(sorte()-.5)*2.2);x.fillStyle=`rgb(${122*v+34*sorte()|0},${158*v|0},${70*v|0})`;x.beginPath();x.ellipse(0,0,l,l*.36,0,0,7);x.fill();x.restore()}
  const tf=new THREE.CanvasTexture(cv);tf.colorSpace=THREE.SRGBColorSpace;tf.anisotropy=4;
  const folhagem=(bolas,tam,n,tronco)=>{const P=[],C=[],T=[],I=[];const add=(c,q,k,uvx)=>{const s=P.length/3;for(const p of q){P.push(...p)}C.push(...k,...k,...k,...k);T.push(...uvx);I.push(s,s+1,s+2,s,s+2,s+3)};
    for(const[bx,by,bz,rx,ry,rz]of bolas)for(let i=0;i<n;i++){const u=sorte()*2-1,f=sorte()*6.283,q=Math.sqrt(1-u*u),nx=q*Math.cos(f),ny=u,nz=q*Math.sin(f),rr=.72+.3*sorte();
      const c=new V3(bx+nx*rx*rr,by+ny*ry*rr,bz+nz*rz*rr),a=new V3(sorte()-.5+nx*.4,sorte()-.5+ny*.9,sorte()-.5+nz*.4).normalize(),b=new V3(0,1,0).cross(a).normalize(),d=a.clone().cross(b),s=tam*(.75+.5*sorte());
      const l=Math.max(0,nx*SOL.x+ny*SOL.y+nz*SOL.z),k=(.20+.42*(ny*.5+.5)+1.9*l*l)*(.62+.6*sorte());
      const w=(i,j)=>[c.x+b.x*s*i+d.x*s*j,c.y+b.y*s*i+d.y*s*j,c.z+b.z*s*i+d.z*s*j];add(c,[w(-.5,-.5),w(.5,-.5),w(.5,.5),w(-.5,.5)],[k*1.02,k*.98,k*.8],[0,0,1,0,1,1,0,1])}
    if(tronco)for(let j=0;j<7;j++){const a=j/7*6.283,b=(j+1)/7*6.283,[h,r]=tronco,k=.28+.5*Math.max(0,Math.cos(a)*SOL.x+Math.sin(a)*SOL.z);add(0,[[Math.cos(a)*r,-.3,Math.sin(a)*r],[Math.cos(b)*r,-.3,Math.sin(b)*r],[Math.cos(b)*r*.6,h,Math.sin(b)*r*.6],[Math.cos(a)*r*.6,h,Math.sin(a)*r*.6]],[k*1.1,k*.62,k*.9],[.5,.5,.5,.5,.5,.5,.5,.5])}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(T,2));g.setIndex(I);return g};
  const mf=mSimples(tf,{RECORTE:1}),q=celular?.55:1;
  const planta=(g,lista)=>{const m=new THREE.InstancedMesh(g,mf,lista.length),o=new THREE.Object3D;lista.forEach(([x,y,s,z],i)=>{o.position.set(x,z??.6,-y);o.rotation.y=(sorte()-.5)*.7;o.scale.setScalar(s);o.updateMatrix();m.setMatrixAt(i,o.matrix)});m.frustumCulled=false;fora.add(m)};
  const arv1=folhagem([[0,4.4,0,2.1,1.5,2.1],[1.3,3.7,.6,1.4,1.1,1.4],[-1.3,3.9,-.5,1.5,1.2,1.5],[.2,5.4,.3,1.3,1,1.3],[-.2,3.3,1.1,1.1,.8,1.1]],.74,Math.round(250*q),[3.6,.2]),arv2=folhagem([[0,3.5,0,1.5,1.7,1.5],[.7,4.8,-.3,1.1,1.1,1.1],[-.6,2.9,.4,1.1,.9,1.1]],.62,Math.round(240*q),[2.8,.15]);
  planta(arv1,[[-7,34,1.25],[2,36.5,1.4],[9.5,34.5,1.15],[17,33,1.3],[-10,20,1.3],[-9,8,1.1],[20,22,1.35],[17.5,9,1.05],[23,-1,1.3],[-13,-2,1.2],[-8,-17,1.4,.05],[4,-19,1.25,.05],[14,-17,1.45,.05],[28,12,1.6],[-20,14,1.7],[30,32,1.7],[-20,36,1.8],[24,-20,1.6,.05]]);
  planta(arv2,[[-4.6,33.5,1.1],[5.6,34,1.05],[13.5,35.5,1.2],[-6.5,14,1.05],[-6.2,27,1.1],[16,15.5,1.05],[16.5,28,1.1],[15.5,2.5,.95],[-7,1.5,.9],[-1,-15,1.1,.05],[9,-15.5,1.05,.05],[20,-14,1.15,.05]]);
  const sebe=folhagem([[0,.55,0,.62,.62,.42]],.36,Math.round(170*q)),s=[];for(let x=-1.7;x<12;x+=.95)s.push([x,30.05,1+.14*sorte()]);for(let y=4;y<14;y+=.95){s.push([-2.75,y,1.25+.15*sorte()]);s.push([12.65,y,1.25+.15*sorte()])}for(let y=15;y<29.6;y+=1.9){s.push([-2.0,y,.7+.2*sorte()]);s.push([11.9,y,.7+.2*sorte()])}planta(sebe,s);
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
const OLHO=1.6,eu={x:6.4,y:-3.6,z:.2,yaw:0,pitch:0,zs:.2,anda:0};
const olhar=(ax,ay,az)=>{const dx=ax-eu.x,dy=ay-eu.y;return[Math.atan2(-dx,dy),Math.atan2(az-(eu.z+OLHO),Math.hypot(dx,dy))]}; // yaw 0 = para o fundo do lote
const volta=a=>Math.atan2(Math.sin(a),Math.cos(a));
function mover(dx,dy){const t=(x,y)=>{const k=pisar(x,y,eu.z);if(k<0)return false;eu.x=x;eu.y=y;eu.z=ALT[k];return true};
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.04));for(let i=0;i<n;i++){const a=dx/n,b=dy/n;if(!t(eu.x+a,eu.y+b)&&!t(eu.x+a,eu.y)&&!t(eu.x,eu.y+b))return}}
let rota=null; // {p,i,ao,olha}
let guia=null;
function ondeEstou(){const l=eu.z>3?'S':'T';let r=null,a=1e9;for(const m of AMB){if(m.andar!==l)continue;for(const[x0,y0,x1,y1]of m.ret)if(eu.x>=x0-.05&&eu.x<=x1+.05&&eu.y>=y0-.05&&eu.y<=y1+.05){const s=(x1-x0)*(y1-y0);if(s<a){a=s;r=m}}}return r||(eu.z>1.1&&eu.z<3.9?{id:'escada',nome:'Escada',area:'17 degraus até o superior',andar:l}:{id:'fora',nome:'Jardim',area:'Área externa',andar:l})}

/* ---------- reflexos ---------- */
const cubos=new Map,TC=celular?128:256;let salaCubo=null,mixV=1;
const vazio=new THREE.WebGLCubeRenderTarget(4).texture;U.uCuboA.value=U.uCuboB.value=vazio;
function cuboDe(m){const id=m.id==='escada'?'sala':m.id==='closet'?'suite_1':m.id==='jantar'?'cozinha':m.id;if(cubos.has(id))return cubos.get(id);
  const am=porId[id],rt=new THREE.WebGLCubeRenderTarget(TC,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});
  let cx_,mn,mx;const ext=!am||['varanda','entrada','abrigo','sacada_1','sacada_2'].includes(id);
  if(ext){cx_=new V3(eu.x,eu.z+1.6,-eu.y);mn=new V3(-60,-4,-60);mx=new V3(70,60,60)}
  else{const r=id==='cozinha'?[1.74,11.73,9.73,16.63]:am.ret[0],z0=am.andar==='T'?.9:4.05,z1=id==='sala'?5.2:am.andar==='T'?3.9:7.05;mn=new V3(r[0],z0,-r[3]);mx=new V3(r[2],z1,-r[1]);cx_=mn.clone().add(mx).multiplyScalar(.5);cx_.y=z0+1.35;if(id==='sala')cx_.z=-8.2}
  const cc=new THREE.CubeCamera(.05,320,rt);cc.position.copy(cx_);const a=U.uCuboA.value,b=U.uCuboB.value,e=U.uEsp.value;U.uCuboA.value=U.uCuboB.value=vazio;U.uEsp.value=null;U.uCap.value=1;cc.update(gl,cena);U.uCap.value=0;U.uCuboA.value=a;U.uCuboB.value=b;U.uEsp.value=e;
  const r={t:rt.texture,c:[mn,mx,cx_]};cubos.set(id,r);return r}
function trocaCubo(m){const c=cuboDe(m);if(salaCubo===c)return;U.uCuboA.value=U.uCuboB.value;U.uCxA.value=U.uCxB.value;U.uCuboB.value=c.t;U.uCxB.value=c.c;if(!salaCubo){U.uCuboA.value=c.t;U.uCxA.value=c.c}salaCubo=c;mixV=0}
let espelha=!celular;const rtE=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,generateMipmaps:false,samples:0}),camE=new THREE.PerspectiveCamera;
const plano=new THREE.Plane,v4=new THREE.Vector4,q4=new THREE.Vector4,alvo=new V3,dir=new V3;
function espelhar(h){ // desenha a casa vista por baixo do piso
  const e=cam.position;camE.position.set(e.x,2*h-e.y,e.z);cam.getWorldDirection(dir);alvo.copy(e).add(dir);alvo.y=2*h-alvo.y;const c=new V3(0,1,0).applyQuaternion(cam.quaternion);c.y*=-1;camE.up.copy(c);camE.lookAt(alvo);camE.updateMatrixWorld();camE.projectionMatrix.copy(cam.projectionMatrix);camE.matrixWorldInverse.copy(camE.matrixWorld).invert();
  U.uEspM.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(camE.projectionMatrix).multiply(camE.matrixWorldInverse);
  plano.setFromNormalAndCoplanarPoint(new V3(0,1,0),new V3(0,h+.004,0)).applyMatrix4(camE.matrixWorldInverse);v4.set(plano.normal.x,plano.normal.y,plano.normal.z,plano.constant);const p=camE.projectionMatrix;
  q4.set((Math.sign(v4.x)+p.elements[8])/p.elements[0],(Math.sign(v4.y)+p.elements[9])/p.elements[5],-1,(1+p.elements[10])/p.elements[14]);v4.multiplyScalar(2/v4.dot(q4));p.elements[2]=v4.x;p.elements[6]=v4.y;p.elements[10]=v4.z+1;p.elements[14]=v4.w;camE.projectionMatrixInverse.copy(p).invert();
  U.uEspH.value=-99;U.uEsp.value=null;U.uCap.value=1;gl.setRenderTarget(rtE);gl.clear();gl.render(cena,camE);gl.setRenderTarget(null);U.uCap.value=0;U.uEsp.value=rtE.texture;U.uEspH.value=h;
}
const preto=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1);preto.needsUpdate=true;U.uEsp.value=preto;

/* ---------- tamanho ---------- */
function ajusta(){const w=innerWidth,h=innerHeight;gl.setPixelRatio(dpr);gl.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?78:w/h<1.4?70:62;cam.updateProjectionMatrix();rtE.setSize(Math.max(4,w*dpr*.6|0),Math.max(4,h*dpr*.6|0))}
addEventListener('resize',ajusta);ajusta();

/* ---------- entrada: teclado, mouse, toque ---------- */
const tec={};let pausadoPorOlhar=false;
const alvoCampo=e=>/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
addEventListener('keydown',e=>{if($('hud').hidden||alvoCampo(e)||e.ctrlKey||e.metaKey||e.altKey)return;const k=e.code;
  if(/^(Arrow|Key[WASD]$)/.test(k)){if(e.target.tagName==='BUTTON')e.target.blur();tec[k]=1;e.preventDefault();rota=null;if(guia&&!guia.pausa)pausa(true);some()}
  else if(k==='Space'&&guia&&e.target.tagName!=='BUTTON'){pausa(!guia.pausa);e.preventDefault()}
  else if(k==='Escape'){if(!$('painel').hidden)painel(false);else if(guia)sair()}});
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
function clicar(x,y){const k=mira(x,y);if(k<0)return;if(guia&&!guia.pausa)pausa(true);irPara(k,2.1)}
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
const painel=v=>{$('painel').hidden=!v;$('bamb').setAttribute('aria-pressed',v);if(v){abaMan=false;aba=eu.z>3?'S':'T';desenha()}if(toque)alav.hidden=v||!!guia;some()};
$('bamb').onclick=()=>painel($('painel').hidden);
$('abaT').onclick=()=>{aba='T';abaMan=true;desenha()};$('abaS').onclick=()=>{aba='S';abaMan=true;desenha()};
$('corpo').addEventListener('click',e=>{const b=e.target.closest('[data-id]');if(!b)return;const a=porId[b.dataset.id];if(guia)sair();salta(a);if(innerWidth<=640)painel(false)});
let saltando=0;
function poe(a){eu.x=a.pos[0];eu.y=a.pos[1];const k=perto(eu.x,eu.y,a.andar==='S'?4.05:.9);if(k>=0){eu.x=cx(k);eu.y=cy(k);eu.z=eu.zs=ALT[k]}[eu.yaw,eu.pitch]=olhar(...a.alvo);gira=null;rota=null;anel.visible=false}
function salta(a,ao){const n=++saltando;$('veu').classList.add('on');setTimeout(()=>{if(n!==saltando)return;poe(a);for(const p of PORTAS)p.t=quer(p)?1:0;setTimeout(()=>{$('veu').classList.remove('on');ao&&ao()},90)},230)}

/* ---------- visita guiada ---------- */
const ROT=DADOS.roteiro.map(i=>porId[i]),ESP=6.5;
function iniciaGuia(i=0){guia={i,pausa:false,fase:'vai',t:0};painel(false);$('guia').hidden=false;alav.hidden=true;if(i===0){salta(ROT[0],()=>{if(guia)chega()})}else vai();textoGuia()}
function textoGuia(){const a=ROT[guia.i];$('gnome').textContent=a.nome+', '+a.area[0].toLowerCase()+a.area.slice(1);$('gnum').textContent=`${guia.i+1} de ${ROT.length}`;$('gtexto').textContent=a.texto;$('gant').disabled=guia.i===0;$('gprox').textContent=guia.i===ROT.length-1?'Terminar':'Próximo';$('gpausa').textContent=guia.pausa?'Continuar':'Pausar'}
function vai(){const a=ROT[guia.i];guia.fase='vai';guia.t=0;if(reduz){salta(a,()=>guia&&chega());return}const k=perto(a.pos[0],a.pos[1],a.andar==='S'?4.05:.9);if(!irPara(k,1.55,chega))salta(a,()=>guia&&chega())}
function chega(){if(!guia)return;guia.fase='ve';guia.t=0;const a=ROT[guia.i],[y,p]=olhar(...a.alvo);gira={y,p}}
function passo(d){if(!guia)return;const i=guia.i+d;if(i<0)return;if(i>=ROT.length){sair();return}guia.i=i;guia.pausa=false;vai();textoGuia()}
function pausa(v){if(!guia)return;guia.pausa=v;if(!v){const a=ROT[guia.i];if(guia.fase==='vai'||Math.hypot(a.pos[0]-eu.x,a.pos[1]-eu.y)>.7)vai();else{const t=guia.t;chega();guia.t=t}}else{rota=null}textoGuia()}
function sair(){guia=null;rota=null;gira=null;$('guia').hidden=true;if(toque)alav.hidden=false}
$('bguia').onclick=()=>guia?sair():iniciaGuia();$('gprox').onclick=()=>passo(1);$('gant').onclick=()=>passo(-1);$('gpausa').onclick=()=>pausa(!guia.pausa);$('gsai').onclick=sair;
if(!document.fullscreenEnabled)$('bcheia').hidden=true;
$('bcheia').onclick=()=>{const p=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();p&&p.catch(()=>{$('bcheia').hidden=true})};
let dicaT=0;const some=()=>{if(!$('dica').hidden&&performance.now()-dicaT>1800)$('dica').hidden=true};
function dica(){dicaT=performance.now();$('dicatxt').textContent=toque?'Arraste para olhar. Use o círculo para andar ou toque no chão para ir até lá.':'Arraste para olhar. Ande com as setas ou W A S D, ou clique no chão para ir até lá.';$('dica').classList.toggle('t',toque);$('dica').hidden=false}
$('dicaok').onclick=()=>{$('dica').hidden=true};

/* ---------- laço ---------- */
const quer=p=>{const h=Math.abs(p.c.y-eu.z);if(h>1.2)return false;const d=Math.hypot(p.c.x-eu.x,-p.c.z-eu.y);if(d<1.55)return true;if(rota&&d<2.6){const n=Math.min(rota.p.length-1,rota.i+36|0);for(let i=rota.i|0;i<=n;i+=6)if(Math.hypot(rota.p[i].x-p.c.x,rota.p[i].z+p.c.z)<.6)return true}return false};
let antes=performance.now(),quadros=0,soma=0,ult=0,tp=0;
function passoFrame(dt){
  // giro e andar
  let f=0,l=0;const r=(tec.ArrowLeft?1:0)-(tec.ArrowRight?1:0);if(r)eu.yaw+=r*1.9*dt;
  f=((tec.ArrowUp||tec.KeyW)?1:0)-((tec.ArrowDown||tec.KeyS)?1:0)-al.y;l=((tec.KeyD?1:0)-(tec.KeyA?1:0))+al.x;
  const m=Math.hypot(f,l),va=2.3;
  if(m>.08){rota=null;gira=null;anel.visible=false;const k=va*dt*Math.min(1,m)/m,s=Math.sin(eu.yaw),c=Math.cos(eu.yaw);mover((-s*f+c*l)*k,(c*f+s*l)*k);eu.anda+=dt*Math.min(1,m)}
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
  if(gira&&!(guia&&guia.pausa)){const k=1-Math.exp(-dt*2.4);let y=gira.y;if(guia&&guia.fase==='ve')y+=Math.sin(guia.t*.55)*.16;eu.yaw+=volta(y-eu.yaw)*k;eu.pitch+=(gira.p-eu.pitch)*k}
  if(guia&&!guia.pausa&&guia.fase==='ve'){guia.t+=dt;$('anda').style.width=Math.min(100,guia.t/ESP*100)+'%';if(guia.t>ESP)passo(1)}else if(guia&&guia.fase==='vai')$('anda').style.width='0';
  eu.zs+=(eu.z-eu.zs)*(1-Math.exp(-dt*9));
  for(const p of PORTAS){const q=quer(p)?1:0;if(p.t!==q){p.t+=Math.sign(q-p.t)*dt/(p.d.tipo==='giro'?.75:.9);p.t=Math.max(0,Math.min(1,p.t))}const s=p.t*p.t*(3-2*p.t);if(p.d.tipo==='giro')p.o.rotation.y=p.d.ang*Math.PI/180*s;else{p.o.position.set(p.base.x+p.d.d[0]*s,p.base.y,p.base.z+p.d.d[2]*s)}}
}
const EXPO={entrada:.74,abrigo:.8,varanda:.74,fora:.72,sacada_1:.8,sacada_2:.76,sala:.86,escada:.84,corredor_s:.82,suite_3:.92};let expoS=-1;
function desenhar(){
  const h=reduz?0:Math.sin(eu.anda*8.2)*.012;cam.position.set(eu.x,eu.zs+OLHO+h,-eu.y);cam.rotation.set(eu.pitch,eu.yaw,0);cam.updateMatrixWorld();
  const o=ondeEstou();if(!aqui||o.id!==aqui.id){aqui=o;$('lnome').textContent=o.nome;$('larea').textContent=o.area;if(!abaMan&&!$('painel').hidden&&o.andar!==aba){aba=o.andar;desenha()}marca()}
  trocaCubo(o);U.uMix.value=mixV;gl.toneMappingExposure+=((EXPO[o.id]||(o.id.startsWith('banho')?.95:1))-gl.toneMappingExposure)*(saltando!==expoS?1:.05);expoS=saltando;
  gl.info.reset();if(espelha)espelhar(eu.zs>2.6?4.05:.9);else U.uEspH.value=-99;gl.render(cena,cam);
  const p=$('pino');if(p&&!$('painel').hidden)p.setAttribute('transform',`translate(${eu.x*100} ${-eu.y*100}) rotate(${-eu.yaw*180/Math.PI})`);
}
function laco(t){
  requestAnimationFrame(laco);if(document.hidden)return;const bruto=(t-antes)/1000;antes=t;const dt=Math.min(.05,Math.max(0,bruto));U.uT.value+=dt;mixV=Math.min(1,mixV+dt*2.5);
  if($('hud').hidden){if(t-ult<900)return;ult=t}
  passoFrame(dt);
  if(passa&&!dedo&&!rota&&t-tp>90&&!$('hud').hidden){tp=t;const k=mira(passa[0],passa[1]);if(k>=0){anel.position.set(cx(k),ALT[k]+.02,-cy(k));anel.visible=true}else anel.visible=false}else if(!passa&&!rota)anel.visible=false;
  desenhar();
  // se o aparelho não acompanha, reduz a definição e depois o reflexo
  quadros++;soma+=bruto;if(soma>2.5){const q=quadros/soma;quadros=soma=0;if(q<26&&!window.TESTE){if(dpr>1){dpr=Math.max(1,dpr*.75);ajusta()}else if(espelha)espelha=false;else if(dpr>.7){dpr=.7;ajusta()}}}
}
poe(porId.entrada);trocaCubo(ondeEstou());desenhar();
$('carga').hidden=true;$('entrar').disabled=$('guiar').disabled=false;
const abre=f=>{$('capa').classList.add('sai');setTimeout(()=>$('capa').hidden=true,650);$('hud').hidden=false;quadros=soma=0;tela.focus({preventScroll:true});f()};
$('entrar').onclick=()=>abre(()=>{salta(porId.sala,dica)});
$('guiar').onclick=()=>abre(()=>iniciaGuia(0));
requestAnimationFrame(laco);
window.TOUR={eu,poe,porId,PORTAS,irPara,perto,pisar,mover,ALT,NN,cx,cy,get guia(){return guia},get rota(){return rota},passoFrame,desenhar,gl,U,cam,caminho,set espelha(v){espelha=v},iniciaGuia,sair,passo,aberto:abre,ondeEstou,quer,cena,THREE};
})();
