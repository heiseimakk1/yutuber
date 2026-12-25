/* 這い方：足は本物の壁・天井をつかむ。低い所は体を下げてくぐる。階段は壁を這う */
import * as T from 'three';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ss=t=>{t=cl(t);return t*t*(3-2*t)};
export function crawler(k,env){const R=k.root,S=R.scale.x,Z=env.size||1/* 体の大きさの倍率。低い所・壁の角を探す範囲も、体に合わせて広げる */,m4=new T.Matrix4(),qt=new T.Quaternion();const c={n:V(0,-1,0),p:V(),f:V(0,0,1),first:true,foot:[],free:0};
 const basis=(n,f)=>{const z=f.clone().addScaledVector(n,-f.dot(n)),zl=z.length();if(c.pf){const o=c.pf.clone().addScaledVector(n,-c.pf.dot(n)).normalize();z.lerp(o,1-cl((zl-.15)/.45))}if(z.lengthSq()<1e-6)z.set(1,0,0).addScaledVector(n,-n.x);z.normalize();c.pf=z.clone();const x=V().crossVectors(n,z);return qt.setFromRotationMatrix(m4.makeBasis(x,n,z))};
 const vis=(a,b)=>env.hit(a,b);
 /* 頭の上の低い所 */
 c.top=(x,z,gy,cy)=>{const h=vis(V(x,gy+1.15,z),V(x,cy+.05,z));if(!h||h.p.y<(cy-2.7)+1.75||h.p.y>cy-.06)return cy;/* 仕切りのように上が空いている物は、上を通る */const d=vis(V(x,cy-.04,z),V(x,h.p.y-.02,z));if(d&&d.p.y>h.p.y+.012&&cy-d.p.y>.60*Z&&!vis(V(x-.45,cy-.35,z),V(x+.45,cy-.35,z))&&!vis(V(x,cy-.35,z-.45),V(x,cy-.35,z+.45)))return cy;return h.p.y};
 c.low=(x,z,f,gy,cy)=>{const q=c.lc;if(q&&Math.hypot(q.x-x,q.z-z)<.07&&q.f.dot(f)>.985&&q.cy===cy)return q.y;const y=c.low0(x,z,f,gy,cy);c.lc={x,z,f:f.clone(),cy,y};return y};
 c.low0=(x,z,f,gy,cy)=>{let y=cy;const sx=f.z,sz=-f.x;for(let s=-1.75*Z;s<=1.76*Z;s+=.21){const e=Math.max(0,Math.abs(s)-1.0*Z)*1.15;if(cy-e*0<y-1)continue;for(const w of[-.2*Z,.2*Z]){const t=c.top(x+f.x*s+sx*w,z+f.z*s+sz*w,gy,cy);if(t<cy-.06)y=Math.min(y,t+e)}}return Math.min(cy,y)};
 const _rq=new T.Quaternion(),RQ=()=>R.getWorldQuaternion(_rq);const reach=k.legs.map(L=>(L.a+L.b+L.c)*S);
 const find=(L,i,off)=>{const hip=R.localToWorld(L.dbg?L.dbg[0].clone():L.hip.clone()),up=V(0,1,0).applyQuaternion(RQ()),id=R.localToWorld(V(L.home.x,0,L.home.z+c.lead));if(off){const h=vis(hip,hip.clone().addScaledVector(off,1.3));if(!h){hip.add(off);id.add(off)}}const d0=V().subVectors(id,hip),out=V(L.s,0,0).applyQuaternion(RQ());let best=null,bs=1e9;
  if(env.floorY!==null){const p=id.clone();p.y=env.floorY+.004*c.n.y;return{p,n:c.n.clone()}}const opts=[[0,0],[-.35,0],[-.7,-.1],[.3,.15],[0,-.25],[.35,-.1],[0,.45],[.55,.3],[-.35,-.35],[-1.1,0]];
  for(const[u,o]of opts){const dir=d0.clone().addScaledVector(up,u).addScaledVector(out,o).normalize();const h=vis(hip,hip.clone().addScaledVector(dir,reach[i]*.93));if(!h)continue;const D=h.t*reach[i]*.93;if(D<.30*Z)continue;const co=h.p.distanceTo(id)+(D<.45?.25:0)+(h.n.dot(up)<-.3?1:0);if(co<bs){bs=co;best={p:h.p.addScaledVector(h.n,.006),n:h.n.clone()}}if(u===0&&o===0&&co<.12)break}
  return best||{p:hip.clone().addScaledVector(d0.normalize(),reach[i]*.70).addScaledVector(up,.10),n:up.clone(),air:true}};
 c.reset=()=>{c.first=true;c.foot=[];c.pf=null;c.ro=null;c.ly=c.lp=0;for(const L of k.legs)L.pol=null};
 /* p：乗っている面の上の点、n：面の向き（部屋の内側へ）、f：進む向き */
 c.update=(dt,p,n,f,speed,o={})=>{if(o.wall){const b=p.clone().addScaledVector(n,.36),F=f.clone().addScaledVector(n,-f.dot(n)).normalize();p=p.clone();n=n.clone();for(const s of[1.15+(Z-1)*.57,-1.18]){const h=vis(b,b.clone().addScaledVector(F,s));if(h){const dp=(1-h.t)*Math.abs(s);p.addScaledVector(h.n,dp*(1+(Z-1)*1.14)+.05);n.addScaledVector(h.n,dp*(Z>1?.3:1.5)/* 大きい体は、傾けると背中が壁に入るので、傾けずに離す */)}}n.normalize()}const e=c.first?1:1-Math.exp(-dt*(9+speed*2));c.p.lerp(p,c.first?1:1-Math.exp(-dt*(o.wall?24:14)));c.n.lerp(n,e).normalize();c.f.lerp(f,o.pivot?1-Math.exp(-dt*60):e).normalize();k.z=0;k.v=0;env.place(c.p,basis(c.n,c.f));/* 歩き方：4本ずつ交互。同じ組の中は、うしろの脚から順に少しずらす */
  const stride=(.34+.10*cl(speed/1.6))*(o.wall?.72:1),duty=.60,cyc=o.pivot?.23:cl(stride/(duty*Math.max(speed,.12)),.26,1.6),Tsw=cyc*(1-duty);const mv=speed>.03||o.pivot;c.lead=o.pivot?0:stride*.5/S*cl(speed/.3);
  if(c.ph===undefined||c.first)c.ph=0;if(mv&&!o.still)c.ph+=dt/cyc;const vel=V(0,0,1).applyQuaternion(RQ()).multiplyScalar(speed);
  k.legs.forEach((L,i)=>{const fp=c.ph+L.g*.5+(3-L.i)*-.055,n=Math.floor(fp),u=fp-n;let q=c.foot[i];if(!q||c.first){const a=find(L,i);q=c.foot[i]={a,b:a,t:1,n:n,T:Tsw};L.ov={p:a.p.clone(),n:a.n.clone()}}
   const hip=R.localToWorld(L.hip.clone()),D=q.b.p.distanceTo(hip),far=q.b.p.distanceTo(R.localToWorld(V(L.home.x,0,L.home.z)));
   if(o.arms&&L.i<2){const g=q.b,m=o.arms,j=Math.sin((c.at=(c.at||0)+dt/4)*31+i*2)*.018+Math.sin(c.at*7+i)*.05,t0=L.s,f={p:R.localToWorld(V(t0*[.40,.86][L.i]+j,[.98,.70][L.i]+j,[.74,.50][L.i])),n:V(-t0*[.10,.55][L.i],[-.88,-.55][L.i],-.35).normalize().applyQuaternion(RQ())};const nn=g.n.clone().lerp(f.n,m);if(nn.lengthSq()<.01)nn.copy(f.n);L.ov={p:g.p.clone().lerp(f.p,m),n:nn.normalize()};q.t=1;q.air=true;return}const go=(b)=>{q.a={p:L.ov.p.clone(),n:L.ov.n.clone()};q.b=b;q.t=0;q.T=Math.max(.06,Tsw);q.w=(q.w||0)+1};
   if(q.air){q.air=false;go(find(L,i))}if(q.t>=1&&!o.still){if(mv&&n>q.n){q.n=n;if(far>.05||q.b.air)go(find(L,i,vel.clone().multiplyScalar(Tsw)))}/* 伸びきった時だけ、順番を待たずに踏み替える */else if(D>reach[i]*1.02&&k.legs.filter((_,j)=>c.foot[j]&&c.foot[j].t<1).length<4)go(find(L,i,vel.clone().multiplyScalar(Tsw)));else if(!mv&&far>.30&&k.legs.filter((_,j)=>c.foot[j]&&c.foot[j].t<1).length<2)go(find(L,i))}
   if(q.t<1){q.t=Math.min(1,q.t+dt/q.T);const w=ss(cl(q.t*1.12)),pp=q.a.p.clone().lerp(q.b.p,w),nn=q.a.n.clone().lerp(q.b.n,w);if(nn.lengthSq()<.01)nn.copy(c.n);nn.normalize();pp.addScaledVector(c.n,Math.sin(Math.min(1,q.t*1.05)*Math.PI)**.8*(o.pivot?.07:.13)*Z);L.ov={p:pp,n:nn}}else if(q.b.air&&mv){/* 空中の脚は体と一緒に動く */q.b.p.addScaledVector(vel,dt);L.ov={p:q.b.p,n:q.b.n}}else L.ov={p:q.b.p,n:q.b.n}});
  {const B=new T.Quaternion();k.body.getWorldQuaternion(B);const u=V(0,1,0).applyQuaternion(B.clone().invert()),want=Math.hypot(u.x,u.y)>.25?Math.atan2(-u.x,u.y):(c.ro??Math.PI);if(c.ro===null)c.ro=want;if((c.hold||0)>0){c.hold-=dt}else{const dr=Math.atan2(Math.sin(want-c.ro),Math.cos(want-c.ro));if(Math.abs(dr)>1.2&&!o.wall&&env.floorY!==null){c.tw=(c.tw||0)+dt;if(c.tw<.14||c.tw>.36)c.ro+=dr*(1-Math.exp(-dt*(c.tw<.14?7:30)))}else{c.tw=0;c.ro+=dr*(1-Math.exp(-dt*(env.floorY!==null?22:9)))}}o.roll=c.ro;
   if(o.face){const h=k.head.getWorldPosition(V()),d=o.face.clone().sub(h).normalize().applyQuaternion(B.invert()),beh=d.z;d.applyAxisAngle(V(0,0,1),-c.ro);/* 顔の座標：z＝前 */let y=Math.atan2(-d.x,d.z),pt=-Math.asin(cl(d.y,-1,1));pt=-pt;const g=cl((beh+.75)/.5);const soft=(v,m)=>m*Math.tanh(v/m);y=soft(y,.92)*g;pt=soft(pt,.55)*g;const q=1-Math.exp(-dt*11);c.ly+=(y-c.ly)*q;c.lp+=(pt-c.lp)*q;const j=o.look||[0,0,0];o.look=[c.ly+Math.sin(c.jt=(c.jt||0)+dt*31)*.035,c.lp+Math.sin(c.jt*1.31)*.03,(j[2]||0)+Math.sin(c.jt*.77)*.05]}}
  c.first=false;k.step(dt,{act:1,v:0,plane:Z>1&&!o.wall,...o});R.updateMatrixWorld(true)};
 return c}
/* 進み方を決める：天井／低い所／階段の壁 */
export function route(c,env,x,z,yaw,gy){const f=V(Math.sin(yaw),0,Math.cos(yaw)),st=env.stair(x,z);
 if(st){const zm=(st.room[2]+st.room[3])/2,hz=(st.room[3]-st.room[2])/2;/* 手前の並びは手前の壁、踊り場は奥の壁、上の並びは向こうの壁 */
  const xl=(x-st.room[0]);const m=ss((2.35-xl)/1.45),sg=z>zm?1:-1;const d=V(-m,0,sg*(1-m)).normalize();const o=V(x,Math.min(gy+1.85,5.35),z),h=env.hit(o,o.clone().addScaledVector(d,3.2));if(h){const w=ss((st.room[1]-.75-x)/1.15),cy=(gy>1.6?3.2:0)+2.7,A=V(x,c.low(x,z,f,gy>1.6?3.2:0,cy),z);const wn=V(h.n.x,0,h.n.z).normalize(),n=V(0,-1,0).lerp(wn,w);n.normalize();return{p:A.lerp(h.p,w),n,f:V(f.x,(env.slope||0)*w,f.z).normalize(),wall:w>0}}}
 const cy=(gy>1.6?3.2:0)+2.7;return{p:V(x,c.low(x,z,f,gy>1.6?3.2:0,cy),z),n:V(0,-1,0),f}}

/* 曲がり角：頭が先に向き、体は小刻みに数回で回る。かかる時間は今のゲームの曲がり方とほぼ同じ */
export function turner(){const s={yaw:null,on:false,t:0,k:0,n:0,a:0,d:0,look:0};
 s.step=(dt,want,wall)=>{if(s.yaw===null)s.yaw=want;const dh=Math.atan2(Math.sin(want-s.yaw),Math.cos(want-s.yaw));
  if(wall)s.on=false;if(!wall&&!s.on&&Math.abs(dh)>.55){s.on=true;s.t=0;s.a=s.yaw;s.d=dh;s.n=Math.max(2,Math.round(Math.abs(dh)/.40))}
  if(s.on){s.t+=dt;const T=.088,t0=.07;const u=(s.t-t0)/T;if(u>=0){const i=Math.floor(u),f=ss(Math.min(1,(u-i)/.48));s.yaw=s.a+s.d*Math.min(1,(Math.min(i,s.n)+(i<s.n?f:0))/s.n);if(i>=s.n){s.on=false;s.yaw=s.a+s.d}}s.look+=((s.a+s.d-s.yaw)*.75-s.look)*(1-Math.exp(-dt*45))}
  else{s.yaw+=Math.max(-4.5*dt,Math.min(4.5*dt,dh));s.look+=(cl(dh*.6,-.5,.5)-s.look)*(1-Math.exp(-dt*14))}
  return s};return s}
