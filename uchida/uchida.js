/* 内田くんの動き。体は uchida.glb。角度はすべて「直立」からの回転（ラジアン） */
export const clamp=(v,a,b)=>v<a?a:v>b?b:v,ss=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const h1=n=>{const s=Math.sin(n*127.1)*43758.5453;return s-Math.floor(s)},nz=(t,k=0)=>{const i=Math.floor(t),f=ss(t-i);return(h1(i+k*17)*(1-f)+h1(i+1+k*17)*f)*2-1};
/* さびた関節：止まる → 力がたまって震える → 急に外れて行きすぎる → 戻る。keys=[[時刻,角度],…] */
export function grind(t,keys,{slip=.075,over=.13,tr=.020,fore=.34,seed=0}={}){let v=keys[0][1];for(let i=1;i<keys.length;i++){const[t1,b]=keys[i],a=keys[i-1][1];if(t<t1){const w=clamp((t-(t1-fore))/fore,0,1);return a+(b-a)*.07*w*w+nz(t*38,seed)*tr*w*w}const u=t-t1;v=b;if(i===keys.length-1||t<keys[i+1][0]){const d=b-a;if(u<slip){const q=u/slip;return a+d*(.07+(.93+over)*q*q*(3-2*q))}const e=u-slip;v=b+d*over*Math.exp(-e*11)*Math.cos(e*42);const nx=keys[i+1];if(nx&&t>nx[0]-fore){const w=(t-(nx[0]-fore))/fore;v+=(nx[1]-b)*.07*w*w+nz(t*38,seed+3)*tr*w*w}return v}}return v}
export class Uchida{
 constructor(T,root){this.T=T;this.root=root;this.b={};this.r={};this.p0={};root.traverse(o=>{this.b[o.name]=o});this.J=['Body','Chest','Head','UpperL','UpperR','ForeL','ForeR','HandL','HandR','ThighL','ThighR','ShinL','ShinR','FootL','FootR'];for(const k of this.J){this.r[k]=this.b[k].quaternion.clone();this.p0[k]=this.b[k].position.clone()}
  this.org=['heart','lung_L','lung_R','liver','stomach','colon','small_intestine','artery'].map((n,i)=>{const m=this.b['part_'+n];return{m,p:m.position.clone(),i}});this.E=['EyeL','EyeR'].map(n=>({m:this.b[n],p:this.b[n].position.clone()}));
  const P=this.b.Paper;P.geometry=P.geometry.clone();const a=P.geometry.attributes.position,F=new Float32Array(a.count*3);for(let i=0;i<a.count;i++){F[i*3]=a.getX(i);F[i*3+1]=a.getY(i);F[i*3+2]=a.getZ(i)}this.pv=F.slice();P.geometry.setAttribute('position',new T.BufferAttribute(F,3));P.geometry.setAttribute('normal',new T.BufferAttribute(new Float32Array(a.count*3),3));this.py=Math.max(...[...Array(a.count).keys()].map(i=>F[i*3+1]));P.frustumCulled=false;
  root.updateMatrixWorld(true);const inv=root.matrixWorld.clone().invert();this.sole={};for(const s of'LR'){const f=this.b['Foot'+s],w=new T.Vector3().setFromMatrixPosition(f.matrixWorld).applyMatrix4(inv);this.sole[s]=[[w.x,.018,w.z-.045],[w.x,.018,w.z+.125]].map(q=>f.worldToLocal(root.localToWorld(new T.Vector3(...q))))}
  this.imp=0;this.flap=0;this.q=new T.Quaternion();this.ax=[new T.Vector3(1,0,0),new T.Vector3(0,1,0),new T.Vector3(0,0,1)];this.eye=[0,0]}
 rest(){for(const k of this.J){this.b[k].quaternion.copy(this.r[k]);this.b[k].position.copy(this.p0[k])}}
 /* 直立の向きで見た x・y・z の回転を足す（手足の骨はもともと逆立ちしているので、ここで吸収） */
 set(k,x=0,y=0,z=0){const f=/Upper|Fore|Hand|Thigh|Shin/.test(k)?-1:1,b=this.b[k];b.quaternion.copy(this.r[k]);if(y)b.quaternion.multiply(this.q.setFromAxisAngle(this.ax[1],y*f));if(x)b.quaternion.multiply(this.q.setFromAxisAngle(this.ax[0],x));if(z)b.quaternion.multiply(this.q.setFromAxisAngle(this.ax[2],z*f))}
 /* 足の裏の角度を床に合わせる */
 flat(s,sum,k=1,lim=.7){this.set('Foot'+s,clamp(-sum*k,-lim,lim))}
 low(){this.root.updateMatrixWorld(true);const v=this.tv||(this.tv=new this.T.Vector3()),I=(this.ti4||(this.ti4=new this.T.Matrix4())).copy(this.root.matrixWorld).invert(),o={};let m=9,w='L';for(const s of'LR')for(const q of this.sole[s]){v.copy(q).applyMatrix4(this.b['Foot'+s].matrixWorld).applyMatrix4(I);if(v.y<m){m=v.y;w=s}}o.y=m;o.s=w;return o}
 ground(){const l=this.low();this.b.Body.position.y-=l.y;this.stance=l.s;return l}
 footAt(s){const v=this.sole[s][0].clone().add(this.sole[s][1]).multiplyScalar(.5);return this.b['Foot'+s].localToWorld(v)}
 hit(a){this.imp=Math.max(this.imp,a);this.ti=0}
 /* 立つ・背中向きから回る。t=0から。頭 → 胸 → 最後に腰から下 */
 turn(t){this.rest();const D=Math.PI/180,hd=grind(t,[[0,0],[.75,22*D],[1.25,58*D],[1.75,96*D],[2.15,180*D]],{tr:.03}),ch=grind(t,[[0,0],[2.95,38*D],[3.35,92*D],[3.8,180*D]],{over:.09,tr:.018,seed:5}),lg=grind(t,[[0,0],[4.75,180*D]],{slip:.15,over:.05,tr:.03,fore:.5,seed:9});
  this.set('Body',0,lg);this.set('Chest',0,ch-lg,0);const tilt=grind(t,[[0,0],[2.15,-.30],[3.8,.0]],{tr:.01});this.set('Head',0,hd-Math.min(ch,Math.PI),tilt);
  const w=(k)=>nz(t*30,k)*.02*clamp((t-2.6)/.3,0,1)*(t<4.9?1:0),lag=ch-grind(t-.09,[[0,0],[2.95,38*D],[3.35,92*D],[3.8,180*D]],{over:.09,tr:.018,seed:5});
  this.set('UpperL',w(1)-lag*.5,0,.05+Math.abs(lag)*.8);this.set('UpperR',w(2)+lag*.5,0,-.05-Math.abs(lag)*.8);this.set('ForeL',-.08-Math.abs(lag)*.6);this.set('ForeR',-.08-Math.abs(lag)*.6);this.ground();return lg}
 /* 引きずり歩き。p=0〜1で1周。右ひざが固まっている */
 walk(p){this.rest();p=((p%1)+1)%1;const L=(k,o)=>grind(p*1.5,k,{slip:.16,over:.10,tr:.02,fore:.22,...o});
  const tl=L([[0,.17],[.10,-.40],[.80,.17]],{slip:.24}),sl=p<.1?.1:p<.22?.1+.75*Math.sin((p-.067)/.153*Math.PI):.08,tr=L([[0,-.16],[.10,.30],[.80,-.16]],{slip:.30,seed:4}),sr=.05;
  const by=L([[0,.13],[.12,-.15],[.82,.13]],{seed:6}),bz=L([[0,-.05],[.14,.04],[.84,-.09]],{seed:7}),lean=-.03;
  this.set('Body',lean,by*.7,bz);this.set('Chest',0,-by*1.6);this.set('Head',.02,by*.9,L([[0,.0],[.5,.22],[1.0,.0]],{seed:8}));
  this.set('ThighL',tl-lean,-by*.7,-bz);this.set('ShinL',Math.max(0,sl));this.flat('L',tl+Math.max(0,sl));this.set('ThighR',tr-lean,-by*.7,-bz-.05);this.set('ShinR',sr);this.flat('R',tr+sr,tr>0?.35:1);
  this.set('UpperL',L([[0,-.30],[.24,.26],[.94,-.30]],{seed:2}),0,.07);this.set('UpperR',L([[0,.10],[.28,-.10],[.98,.10]],{seed:3}),0,-.05);this.set('ForeL',L([[0,-.55],[.3,-.12],[1.02,-.55]]));this.set('ForeR',-.06);this.set('HandR',.35);this.ground()}
 /* 走り：背すじは伸びたまま少し後ろへ倒れ、手足だけ大げさ。腕は、指をそろえて伸ばした手を体の内側へ向け、端でピタッと止めながら振る。arm='bent'（ひじ直角で固定）／'straight'（腕ごと棒） */
 run(p,{lean=-.19,k=1,spin=0,arm='bent'}={}){this.rest();const a=p*Math.PI*2;
  /* −1と1で止まり、間を一瞬で切り返す。止まった直後に少しだけ震える */
  const sn=f=>{const c=((f/Math.PI-.5)%2+2)%2,d=c<1?1:-1,u=(c%1),m=.30;const e=u<m?ss(u/m):1,w=u>m?Math.exp(-(u-m)*13)*Math.sin((u-m)*46)*.09:0;return d*(-1+2*e)+d*w};
  /* 足は行進：腰の高さまでひざをカッと上げて止め、まっすぐ踏み下ろす。u=0〜.5 接地、.5〜1 上げ */
  const wob=x=>x>0?Math.exp(-x*22)*Math.sin(x*70)*.07:0;
  const leg=(s,o)=>{const x=(((p+o)%1)+1)%1;let th,kn;if(x<.5){th=-.30+.74*(x/.5);kn=.03}else{const y=(x-.5)*2,up=ss(y/.30),dn=ss((y-.70)/.30);th=.44+(-1.68-.44)*up+(1.68-.30)*dn+wob(y-.30);kn=.03+1.62*up-1.62*dn-wob(y-.30)}
   this.set('Thigh'+s,th*k-lean);this.set('Shin'+s,Math.max(0,kn)*k);this.flat(s,(th+kn)*k,.9,.6)};
  const st=(p*2)%1,jl=Math.exp(-st*9)*Math.sin(st*30)*.022;lean+=jl;this.set('Body',lean);leg('L',0);leg('R',.5);this.set('Chest',0,spin);this.set('Head',-lean*.75-jl*2,-spin);
  const ar=(s,f,g)=>{const v=sn(f);if(arm==='straight'){this.set('Upper'+s,(v>0?-1.45*v:-.95*v)*k,0,g*.07);this.set('Fore'+s,-.03)}else{this.set('Upper'+s,(v>0?-1.0*v:-1.15*v)*k,0,g*.07);this.set('Fore'+s,-1.5)}this.set('Hand'+s,0,g*Math.PI/2)};ar('L',a+Math.PI/2,1);ar('R',a-Math.PI/2,-1);this.ground()}
 /* 臓器・紙・黒目。毎コマ最後に1回 */
 after(dt,t,look,speed=0,pcs){if(pcs)for(const c of pcs)if(c.on&&c.organ)c.m.userData.fell=1;else if(c.organ)c.m.userData.fell=0;this.imp*=Math.exp(-dt*7);const A=this.imp;for(const o of this.org){if(o.m.userData.fell)continue;const w=t*(46+o.i*5)+o.i;o.m.position.set(o.p.x+Math.sin(w)*.0022*A,o.p.y+Math.sin(w*1.3)*.0026*A,o.p.z+Math.abs(Math.sin(w*.9))*.0030*A)}
  this.flap+=(clamp(speed*.23,0,1.15)-this.flap)*Math.min(1,dt*6);const P=this.b.Paper,a=P.geometry.attributes.position,F=a.array,S=this.pv,n=a.count/4;for(let r=0;r<n;r++){const u=r/(n-1);let y=0,z=0;for(let j=0;j<r;j++){const v=j/(n-1),g=(this.flap*(.35+v)+Math.sin(t*31-v*4.5)*.34*Math.min(1,this.flap*1.4)*v+A*.10*Math.sin(t*40)*v);y+=Math.cos(g);z+=Math.sin(g)}const L=.160/(n-1);for(let c=0;c<4;c++){const i=(r*4+c)*3,y0=S[c*3+1],bz=S[i+2];F[i]=S[i];F[i+1]=y0-y*L;F[i+2]=bz-z*L}}a.needsUpdate=true;P.geometry.computeVertexNormals();
  if(look){this.root.updateMatrixWorld(true);const H=this.b.part_Head,v=H.worldToLocal(look.clone()),l=v.length()||1;const x=clamp(v.x/Math.max(.05,v.z)*.012,-.0042,.0042)*(v.z>0?1:.6),y=clamp(v.y/l*.008,-.0022,.0022);const st=Math.min(1,dt*9);this.eye[0]+=(x-this.eye[0])*st;this.eye[1]+=(y-this.eye[1])*st;for(const e of this.E)e.m.position.set(e.p.x+this.eye[0],e.p.y+this.eye[1],e.p.z+.0004-this.eye[0]*Math.sign(e.p.x)*.42)}}
}

/* ---------- ゲームへのつなぎ ---------- */
export function material(T,o){const m=o.material.map;m.anisotropy=4;return/^Eye/.test(o.name)?new T.MeshLambertMaterial({map:m,color:0xb8b8b8,side:T.DoubleSide}):new T.MeshPhongMaterial({map:m,color:0xf3eee5,specular:0x2e2b26,shininess:30,side:T.DoubleSide})}
/* M＝MANN。今までの Walk・Run・首・構え・かくれんぼの処理はそのまま使い、骨の動かし方だけ新しくする */
export function attach(M,T,g,E={}){const U=M.U=new Uchida(T,g),b=U.b,TAU=Math.PI*2;
 b.part_Torso.attach(b.Paper);U.after(0,0);
 /* 体育座り：お尻と足の裏を床に付けて、ひざを抱える */
 M.POSE={...M.POSE,knees:{ThighL:[-2.5,0,-.05],ThighR:[-2.5,0,.05],ShinL:[1.64,0,0],ShinR:[1.64,0,0],FootL:[.86,0,0],FootR:[.86,0,0],UpperL:[-1.08,0,.30],UpperR:[-1.08,0,-.30],ForeL:[-.25,0,0],ForeR:[-.25,0,0],Head:[.45,0,0]}};
 M.pupils=U.E.map(e=>({m:e.m,base:e.p.clone()}));M.rest.Chest=b.Chest.quaternion.clone();
 const eye0=()=>{for(const p of M.pupils)p.m.position.copy(p.base)};M.restPose=()=>{U.rest();g.position.z=0;M.chY=0;eye0()};
 /* 黒目：顔の丸みに沿って動かす（まっすぐ横へ動かすと、片方が顔の中へもぐって消える） */
 M.eyesTo=(c,k)=>{const H=b.part_Head;H.updateWorldMatrix(true,false);const v=H.worldToLocal(c.clone()),l=v.length()||1,ox=clamp(v.x/l*.0075,-.0036,.0036)*k,oy=clamp(v.y/l*.0070,-.0020,.0020)*k;for(const p of M.pupils){const s=Math.sign(p.base.x);p.m.position.set(p.base.x+ox,p.base.y+oy,p.base.z+.0007*Math.min(1,k*3)-ox*s*(ox*s>0?.50:.62)+Math.abs(oy)*.12)}};
 /* 引きずり歩きの、1周の進み方 */
 const N=120,A=[0];{let pf=null;for(let i=0;i<=N;i++){U.walk(i/N);g.updateMatrixWorld(true);const I=g.matrixWorld.clone().invert(),q=['L','R'].map(s=>U.footAt(s).applyMatrix4(I).z);if(i)A[i]=A[i-1]+Math.max(0,pf[0]-q[0],pf[1]-q[1]);pf=q}}
 const S={Walk:A[N]*M.SCALE,Run:1.24*M.SCALE},at=p=>{const x=p*N,i=Math.min(N-1,x|0);return(A[i]+(A[i+1]-A[i])*(x-i))*M.SCALE};U.stride=S;
 let lo=9,hi=-9;for(let i=0;i<=N;i++){const e=at(i/N*.99999)-i/N*S.Walk;lo=Math.min(lo,e);hi=Math.max(hi,e)}const mid=(lo+hi)/2;U.lag=hi-lo;
 const mk=(n,d)=>({n,d,time:0,timeScale:1,getClip(){return{name:n,duration:d}},setEffectiveWeight(){return this},setEffectiveTimeScale(k){this.timeScale=k;return this},stopFading(){return this},stopWarping(){return this},fadeIn(){return this},fadeOut(){return this},reset(){this.time=0;return this},play(){mix.cur=this;return this},stop(){if(mix.cur===this)mix.cur=null;return this},crossFadeTo(){mix.snap();return this},isRunning(){return mix.cur===this}});
 const lp=new T.Vector3(),np=new T.Vector3();let v=0,has=false;
 const mix={cur:null,timeScale:1,bl:1,from:null,stopAllAction(){this.cur=null;this.bl=1},snap(){this.from=U.J.map(k=>b[k].quaternion.clone());this.fy=b.Body.position.y;this.bl=0},
  update(dt){M.root.getWorldPosition(np);const d=has?Math.hypot(np.x-lp.x,np.z-lp.z):0;lp.copy(np);has=true;if(dt>0)v+=((d>1?0:d/dt)-v)*Math.min(1,dt*10);U.v=v;const c=this.cur;if(!c)return;dt*=this.timeScale;const r=c.timeScale/c.d;c.time+=dt*c.d*(r?clamp(v/S[c.n],r*.75,r*1.6):0);const p=((c.time/c.d)%1+1)%1;
   if(c.n==='Walk'){U.walk(p);g.position.z=(at(p)-p*S.Walk-mid)*(r?clamp(v/(S.Walk*r),0,1):1)}else{U.run(c.time/c.d);g.position.z*=.8}
   if(this.bl<1){this.bl=Math.min(1,this.bl+dt/.16);const k=ss(this.bl);U.J.forEach((n,i)=>b[n].quaternion.slerpQuaternions(this.from[i],U.q2.copy(b[n].quaternion),k))}
   if(U.stance!==this.st){this.st=U.stance;U.hit(c.n==='Run'?1:.7)}}};U.q2=new T.Quaternion();M.mixer=mix;M.act={Walk:mk('Walk',1.45),Run:mk('Run',.8)};
 /* 床・天井に合わせる：箱ではなく、実際の形のいちばん低い（高い）点で */
 const fv=new T.Vector3();M.fitTo=function(y,side){this.apply();this.root.updateMatrixWorld(true);let lo=1e9,hi=-1e9;for(const c of this.pcs)if(!c.on){const p=c.m.geometry.attributes.position;for(let i=0;i<p.count;i++){fv.fromBufferAttribute(p,i).applyMatrix4(c.m.matrixWorld);if(fv.y<lo)lo=fv.y;if(fv.y>hi)hi=fv.y}}if(hi<-1e8)return;this.pos.y+=y-(side==='max'?hi:lo);this.apply();this.root.updateMatrixWorld(true)};
 /* 構え：前へ踏み出した足が床に沈まないように、腰の高さを足に合わせる */
 const st0=M.stance;M.stance=function(...a){const x=st0.apply(this,a);const X=U.ax[0],rot=(n,a)=>b[n].quaternion.multiply(U.q2.setFromAxisAngle(X,a)),I=new T.Matrix4(),y=s=>{g.updateMatrixWorld(true);I.copy(g.matrixWorld).invert();return U.sole[s].map(q=>fv.copy(q).applyMatrix4(b['Foot'+s].matrixWorld).applyMatrix4(I).y)},flat=s=>{const h=y(s);rot('Foot'+s,Math.atan2(h[1]-h[0],.17))},low=s=>Math.min(...y(s));
  flat('L');flat('R');const l=low('L'),h=low('R'),s=l>h?'L':'R';for(let i=0;i<5;i++){const e=low(s)-Math.min(l,h);if(Math.abs(e)<.004)break;rot('Thigh'+s,.03);const k=(low(s)-Math.min(l,h)-e)/.03;rot('Thigh'+s,-.03+(Math.abs(k)>.05?clamp(-e/k,-.25,.25):0));flat(s)}
  this.jumpY=-U.low().y*this.SCALE;return x};
 /* 腰から上だけを回す（SNEAK 用。a＝回す角度） */
 U.twist=a=>{b.Chest.quaternion.multiply(U.q2.setFromAxisAngle(U.ax[1],a))};
 /* その場で上半身を回す：腰から上だけ回り、足は小さく行進 */
 M.creepPose=(dt,still)=>{M.spinA+=dt*(still?9:M.creep?8:6);M.cph+=dt*(M.creep?.8:1.35);U.run(M.cph,{k:still?0:.55,lean:-.10,spin:M.spinA});g.position.z=0;
  M.armT-=dt;if(M.armT<=0){M.armT=.14+Math.random()*.1;const P=[-.7,-.3,.2,.6],F=[0,-.8,-1.4],k=a=>a[Math.random()*a.length|0];M.arm=[k(P),k(F),k(P),k(F)];U.hit(.6);if(Math.random()<.5&&E.knock)E.knock(M.head(),.12)}
  const a=M.arm||[0,0,0,0];U.set('UpperR',a[0],0,-.38);U.set('ForeR',a[1]);U.set('UpperL',a[2],0,.38);U.set('ForeL',a[3]);U.set('Head',.08,-M.spinA,0);M.crT-=dt;if(M.crT<=0){M.crT=1.1;E.creak&&E.creak(M.head())}};
 /* 見つめ続けた時：首がさびた音に合わせて引っかかりながら回る。真後ろにいても回り、遅れて胸もついてくる */
 const s0=M.updStare;M.updStare=function(dt){if(!this.stare){this.chY=0;return s0.call(this,dt)}if(!this.root.visible||this.cur)return;const Q=this.stare;if(Q.h0===undefined){Q.h0=this.hy;Q.k=0}Q.t+=dt;const H=this.head(),c=E.camera.position,a=this.root.worldToLocal(np.copy(c)),h=this.root.worldToLocal(lp.copy(H));let ty=Math.atan2(a.x-h.x,a.z-h.z),tp=clamp(-Math.atan2(a.y-h.y,Math.hypot(a.x-h.x,a.z-h.z)),-.5,.5);while(ty-Q.h0>Math.PI+.4)ty-=TAU;while(ty-Q.h0<-Math.PI-.4)ty+=TAU;
  const K=[[0,0],[.40,.16],[.80,.40],[1.20,.62],[1.60,1]],f=grind(Q.t,K,{tr:.02,over:.08}),hy=Q.t<2.1?Q.h0+(ty-Q.h0)*f:this.hy+clamp(ty-this.hy,-1.2*dt,1.2*dt);const n=K.filter(k=>k[0]&&Q.t>=k[0]).length;if(n>Q.k){Q.k=n;U.hit(.8);E.knock&&E.knock(H,n===4?.4:.2)}
  this.hy=hy;this.hp+=clamp(tp-this.hp,-.6*dt,.6*dt);if(Q.t>2.6&&Math.abs(hy)>1.0){if(Q.c===undefined){Q.c=Q.t;Q.cy=hy*.82}const x=grind(Q.t-Q.c,[[0,0],[.5,.35],[1.0,1]],{over:.08});this.chY=Q.cy*x;const m=[.5,1].filter(k=>Q.t-Q.c>=k).length;if(m>(Q.m||0)){Q.m=m;U.hit(1);E.knock&&E.knock(H,.35)}}
  {const df=this.hy-(this.chY||0);if(Math.abs(df)>2.4)this.chY=(this.chY||0)+Math.sign(df)*Math.min(Math.abs(df)-2.4,1.6*dt);if(Q.cy!==undefined&&Q.t-Q.c>1.6)Q.cy=this.chY}
  U.set('Chest',0,this.chY||0,0);b.Head.quaternion.copy(U.r.Head).multiply(U.q2.setFromEuler(new T.Euler(this.hp,this.hy-(this.chY||0),0,'YXZ')));this.root.updateMatrixWorld(true);this.eyesTo(c,clamp((Q.t-.4)/.8,0,1))};
 const u0=M.update;M.update=function(dt){const r=u0.call(this,dt);if(this.root.visible&&this.st!=='gone'&&this.st!=='sealing')U.after(dt,E.time?E.time():performance.now()/1000,null,this.cur==='Run'?Math.max(2.5,U.v||0):U.v||0,this.pcs);return r};
 return U}
