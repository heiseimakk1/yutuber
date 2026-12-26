/* 主人公（鏡・ガラス・インカメラに映る自分）の新しい体
   setup(THREE, H, gltf.scene, {LIP}) … H は makeGlbHuman('player') の入れ物。骨の名前（Head・Torso・UpperL…）は前の体と同じ */
const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),ss=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)};
/* 身長（m）。体・小物・スマホをまとめて縮める。もとの形は約1.685m */
export const HEIGHT=1.62;
export async function setup(T,H,scene,E={}){
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion(),N={},ms=[];scene.traverse(o=>{N[o.name]=o;if(o.isMesh)ms.push(o)});
 scene.position.set(0,0,0);scene.updateMatrixWorld(true);
 const bl=ms[0].skeleton.bones,names=bl.map(b=>b.name),P={};for(const b of bl)P[b.name]=b.getWorldPosition(V());
 /* 骨の向きをそろえる：+Y＝次の骨の方向、+Z＝手のひら側（腕）。前の体と同じ決まりなので、ゲームの腕の計算がそのまま使える */
 const NX={UpperL:'ForeL',ForeL:'HandL',HandL:'FingAL',FingAL:'FingBL',LegL:'ShinL',ShinL:'FootL'};const R={},M4=new T.Matrix4();
 const frame=(y,z)=>{y=y.clone().normalize();z=z.clone().addScaledVector(y,-z.dot(y)).normalize();const x=y.clone().cross(z);return Q().setFromRotationMatrix(M4.makeBasis(x,y,z))};
 for(const n of names){const s=/[LR]$/.test(n)?n.slice(-1):'',k=n.slice(0,-1),d=NX[k+'L']?NX[k+'L'].slice(0,-1)+s:'';let y=d?P[d].clone().sub(P[n]):null;if(k==='FingB'||k==='Thumb')y=P['FingB'+s].clone().sub(P['FingA'+s]);if(k==='Thumb')y=V(-.02*(s==='L'?1:-1),-.05,.01);R[n]=y?frame(y,V(0,0,/Leg|Shin/.test(k)?1:-1)):Q()}
 for(const b of bl){const p=b.parent,pn=p&&P[p.name]?p.name:null;const iq=pn?R[pn].clone().invert():Q();b.position.copy(P[b.name]).sub(pn?P[pn]:V()).applyQuaternion(iq);b.quaternion.copy(iq).multiply(R[b.name])}
 scene.updateMatrixWorld(true);const sk=new T.Skeleton(bl),rest={};for(const b of bl)rest[b.name]={p:b.position.clone(),q:b.quaternion.clone()};
 /* 形：圧縮を戻し、つなぎ目もなめらかな向きにする（体と顔をまたいで） */
 const map=new Map(),acc=[];for(const o of ms){const g=o.geometry,p=g.attributes.position,a=new Float32Array(p.count*3),v=V();o.userData.id=new Uint32Array(p.count);for(let i=0;i<p.count;i++){const X=p.getX(i),Y=p.getY(i),Z=p.getZ(i),k=Math.round(X*32767)+','+Math.round(Y*32767)+','+Math.round(Z*32767);let id=map.get(k);if(id===undefined){map.set(k,id=map.size);acc.push(0,0,0)}o.userData.id[i]=id;a[i*3]=X*.86;a[i*3+1]=Y*.86+.84;a[i*3+2]=Z*.86}g.setAttribute('position',new T.BufferAttribute(a,3))}
 for(const o of ms){const p=o.geometry.attributes.position.array,ix=o.geometry.index.array,I=o.userData.id;for(let i=0;i<ix.length;i+=3){const A=ix[i]*3,B=ix[i+1]*3,C=ix[i+2]*3,x=p[B]-p[A],y=p[B+1]-p[A+1],z=p[B+2]-p[A+2],u=p[C]-p[A],w=p[C+1]-p[A+1],q=p[C+2]-p[A+2],nx=y*q-z*w,ny=z*u-x*q,nz=x*w-y*u;for(const j of[A,B,C]){const k=I[j/3]*3;acc[k]+=nx;acc[k+1]+=ny;acc[k+2]+=nz}}}
 for(const o of ms){const I=o.userData.id,n=new Float32Array(I.length*3);for(let i=0;i<I.length;i++){const k=I[i]*3,l=Math.hypot(acc[k],acc[k+1],acc[k+2])||1;n[i*3]=acc[k]/l;n[i*3+1]=acc[k+1]/l;n[i*3+2]=acc[k+2]/l}o.geometry.setAttribute('normal',new T.BufferAttribute(n,3));o.geometry.boundingBox=o.geometry.boundingSphere=null;delete o.userData.id;
  const F=o.name==='Face',m=new T.MeshLambertMaterial({map:o.material.map,color:F?0xb4afad:0xc6c6c8,side:T.DoubleSide});m.map.anisotropy=4;o.material=m;o.userData.srcMat=F?'Face':'Uniform';o.bind(sk,new T.Matrix4());o.castShadow=true;o.frustumCulled=false;H.mats.push(m);H.meshes.push(o)}
 /* スマホ：深緑。前の体と同じ場所・同じ名前（金色のスマホ・リングライトのしくみがそのまま使える） */
 const PC=V(0,1.468,.322),W=.039,Hh=.0805,D=.0048,ti=names.indexOf('Torso');
 const skin=(g,col)=>{const n=g.attributes.position.count,c=new Float32Array(n*3),si=new Uint16Array(n*4),sw=new Float32Array(n*4);for(let i=0;i<n;i++){const k=col(g.attributes.position.getX(i),g.attributes.position.getY(i),g.attributes.position.getZ(i));c.set(k,i*3);si[i*4]=ti;sw[i*4]=1}g.setAttribute('color',new T.BufferAttribute(c,3));g.setAttribute('skinIndex',new T.BufferAttribute(si,4));g.setAttribute('skinWeight',new T.BufferAttribute(sw,4));g.translate(PC.x,PC.y,PC.z);return g};
 const rr=(w,h,r)=>{const s=new T.Shape();s.moveTo(-w+r,-h);s.lineTo(w-r,-h);s.quadraticCurveTo(w,-h,w,-h+r);s.lineTo(w,h-r);s.quadraticCurveTo(w,h,w-r,h);s.lineTo(-w+r,h);s.quadraticCurveTo(-w,h,-w,h-r);s.lineTo(-w,-h+r);s.quadraticCurveTo(-w,-h,-w+r,-h);return s};
 const add=(g,m,name,col)=>{g=skin(g.index?g:mergeIx(T,g),col);if(name.endsWith('_1')){const c=g.attributes.color,b=g.userData.dark;for(let i=b;i<c.count;i++)c.setXYZ(i,.06,.075,.112)}const o=new T.SkinnedMesh(g,m);o.name=name;o.bind(sk,new T.Matrix4());o.frustumCulled=false;o.castShadow=name.endsWith('_1');o.userData.srcMat='Phone';o.userData.phoneN=g.index.count;o.userData.phone=new Set(g.index.array);scene.add(o);H.meshes.push(o);H.mats.push(m);return o};
 const cams=[];for(const[x,y,r]of[[.02,.058,.0088],[.02,.036,.0088]]){const c=new T.CylinderGeometry(r,r,.003,12);c.rotateX(Math.PI/2);c.translate(-x,y,D+.0012);cams.push(c)}cams.push(new T.ShapeGeometry(rr(W-.0008,Hh-.0008,.0085),3).rotateY(Math.PI).translate(0,0,-D-.0003));
 const cg=mergeIx(T,new T.ExtrudeGeometry(rr(W-.0015,Hh-.0015,.009),{depth:D*2-.003,bevelEnabled:true,bevelThickness:.0015,bevelSize:.0015,bevelSegments:1,curveSegments:3}).translate(0,0,-D+.0015)),bg=joinGeo(T,[cg,...cams]);bg.userData.dark=cg.attributes.position.count;const body=add(bg,new T.MeshLambertMaterial({vertexColors:true}),'Schoolgirl_Protagonist_1',()=>[.028,.055,.045]);
 const scr=add(new T.ShapeGeometry(rr(W-.003,Hh-.003,.007),3).rotateY(Math.PI).translate(0,0,-D-.0006),new T.MeshBasicMaterial({color:0x51666c}),'phone_screen',()=>[1,1,1]);
 H.body.add(scene);for(const n in N)if(N[n].isBone)H.bones[n]=N[n];
 if(E.fix)await E.fix(H.meshes.filter(o=>o.material.map));
 if(E.LIP)try{E.LIP.setup(H)}catch(e){console.warn('口パクの準備',e)}
 const B=H.bones,lenU=P.UpperL.distanceTo(P.ForeL),lenF=P.ForeL.distanceTo(P.HandL),tW={};
 /* 腕：手首の場所・指の向き・手のひらの向きを決めると、肩とひじが決まる（胴の中の座標） */
 const TW=P.Torso,_q=Q(),_p=Q();
 function arm(s,w,f,p,ed){const x=s==='L'?1:-1,A=P['Upper'+s].clone().sub(TW),t=V(w[0]*x,w[1],w[2]).sub(TW),F=V(f[0]*x,f[1],f[2]),PN=V(p[0]*x,p[1],p[2]),d=t.clone().sub(A),L=Math.min(d.length(),(lenU+lenF)*.995);d.normalize();const po=V(ed[0]*x,ed[1],ed[2]);po.addScaledVector(d,-po.dot(d)).normalize();const ca=(lenU*lenU+L*L-lenF*lenF)/(2*lenU*L),E=A.clone().addScaledVector(d,lenU*ca).addScaledVector(po,lenU*Math.sqrt(Math.max(0,1-ca*ca))),W2=A.clone().addScaledVector(d,L);
  const u=E.clone().sub(A).normalize(),fo=W2.clone().sub(E).normalize();
  /* 上腕：もとの向きから最短で回す。前腕：手のひらの向きに半分合わせる */
  const r0=V(0,1,0).applyQuaternion(R['Upper'+s]),qu=Q().setFromUnitVectors(r0,u).multiply(R['Upper'+s]),qh=frame(F,PN),q1=frame(fo,PN),q0=(()=>{const y=V(0,1,0).applyQuaternion(qu);return Q().setFromUnitVectors(y,fo).multiply(qu)})(),qf=q0.slerp(q1,.7);
  return{['Upper'+s]:qu,['Fore'+s]:qu.clone().invert().multiply(qf),['Hand'+s]:qf.clone().invert().multiply(qh)}}
 const POSE={
  film:s=>({...arm(s,[.070,1.388,.292],[-.16,.80,.60],[-1,-.12,-.30],[.55,-1,-.1]),curl:[.75,1.05],th:[.15,0,-.35]}),
  down:s=>({...arm(s,[.215,.86,.03],[-.05,-1,.10],[-1,0,-.15],[.3,-.2,-1]),curl:[.35,.45],th:[0,0,0]})};
 const PS={film:{L:POSE.film('L'),R:POSE.film('R')},down:{L:POSE.down('L'),R:POSE.down('R')}};let kd=0,hw=0,tm=0,ph=0;const eu=new T.Euler();
 const arms=k=>{for(const s of['L','R']){const a=PS.film[s],b=PS.down[s];for(const n of['Upper','Fore','Hand']){const o=B[n+s];o.position.copy(rest[n+s].p);o.scale.set(1,1,1);o.quaternion.copy(a[n+s]);if(k>0)o.quaternion.slerp(b[n+s],k)}
   const c0=a.curl[0]+(b.curl[0]-a.curl[0])*k,c1=a.curl[1]+(b.curl[1]-a.curl[1])*k;B['FingA'+s].quaternion.copy(rest['FingA'+s].q).multiply(_q.setFromEuler(eu.set(c0,0,0)));B['FingB'+s].quaternion.copy(rest['FingB'+s].q).multiply(_q.setFromEuler(eu.set(c1,0,0)));const x=s==='L'?1:-1;if(s==='L'&&hw>0){B.HandL.quaternion.slerp(rest.HandL.q,hw);B.FingAL.quaternion.copy(rest.FingAL.q).multiply(_q.setFromEuler(eu.set(c0+(1.15-c0)*hw,0,0)));B.FingBL.quaternion.copy(rest.FingBL.q).multiply(_q.setFromEuler(eu.set(c1+(1.35-c1)*hw,0,0)))}
   B['Thumb'+s].quaternion.copy(rest['Thumb'+s].q).multiply(_q.setFromEuler(eu.set(a.th[0]*(1-k),a.th[1]*(1-k)*x,a.th[2]*(1-k)*x)))}};
 const legU=P.LegL.distanceTo(P.ShinL),legS=P.ShinL.distanceTo(P.FootL);
 /* 足：足首の場所を決めると、ひざが決まる */
 function leg(s,fy,fz,pitch,hy){const h=P['Leg'+s],a=P['Foot'+s],y=a.y+fy-(h.y+hy),z=a.z+fz-h.z,L=Math.min(Math.hypot(y,z),(legU+legS)*.9995),ca=cl((legU*legU+L*L-legS*legS)/(2*legU*L),-1,1),an=Math.atan2(z,-y),up=an+Math.acos(ca),cb=cl((legU*legU+legS*legS-L*L)/(2*legU*legS),-1,1),lo=up-(Math.PI-Math.acos(cb));
  const rx=(n,ang)=>{const r=R[n+s],v=V(0,1,0).applyQuaternion(r),a0=Math.atan2(v.z,-v.y);return Q().setFromAxisAngle(V(1,0,0),-(ang-a0)).multiply(r)};const qa=rx('Leg',up),qb=rx('Shin',lo);B['Leg'+s].quaternion.copy(qa);B['Shin'+s].quaternion.copy(_p.copy(qa).invert().multiply(qb));B['Foot'+s].quaternion.copy(_p.copy(qb).invert().multiply(_q.setFromAxisAngle(V(1,0,0),pitch)).multiply(R['Foot'+s]))}
 H.mixer={update(dt){tm+=dt;const c=H.c,w=c.walk||0,sp=c.speed||0;ph+=dt*cl(sp,.75,2.2)*(Math.PI*2/1.18)*(w>.02?1:0);
   const want=c.pose==='stand'?1:0;kd+=cl(want-kd,-dt*2.6,dt*2.6);hw=E.hw?E.hw():0;arms(ss(0,1,kd));body.visible=scr.visible=kd<.3;
   const br=Math.sin(tm*1.7),sh=(Math.sin(tm*.9)+.5*Math.sin(tm*2.3))*.006,bob=-Math.cos(ph*2)*.011*w,A=.175*w*cl(sp/1.3,.75,1.25);
   B.Root.position.copy(rest.Root.p);B.Root.position.y+=bob-.012*w;B.Root.position.x=Math.sin(ph)*.012*w;
   B.Torso.position.copy(rest.Torso.p);B.Torso.quaternion.setFromEuler(eu.set(.012*br*.5+.035*w,Math.sin(ph)*.045*w+sh,-Math.sin(ph)*.012*w));
   for(const[s,o]of[['L',0],['R',Math.PI]]){const a=((ph+o)/(Math.PI*2)%1+1)%1;let z,y=0,pt=0;if(a<.58){const u=a/.58;z=A*(1-2*u);pt=u>.7?(u-.7)/.3*.5:0;y=u>.7?Math.pow((u-.7)/.3,1.5)*.055:0}else{const u=(a-.58)/.42,e=u*u*(3-2*u);z=A*(2*e-1);y=.055*(1-e)+Math.sin(u*Math.PI)*.028;pt=.5*(1-u)-.22*Math.sin(u*Math.PI)}
    leg(s,y*w-B.Root.position.y,z,pt*w,0)}
  },stopAllAction(){}};
 H.mixer.update(0);H.root.scale.setScalar(E.height?E.height/1.685:HEIGHT/1.685);H.root.updateMatrixWorld(true);const hb=B.Head,wp=H.skull.getWorldPosition(V());hb.worldToLocal(wp);hb.add(H.skull);H.skull.position.copy(wp);H.headRest=hb.quaternion.clone();
 H.act={};H.N={P,rest,PS,body,setPose(k,s,o){PS[k][s]=o},arm};H.ready=true;return true}
function mergeIx(T,g){const n=g.attributes.position.count,i=new Uint16Array(n);for(let k=0;k<n;k++)i[k]=k;g.setIndex(new T.BufferAttribute(i,1));return g}
function joinGeo(T,a){let n=0,m=0;for(const g of a){n+=g.attributes.position.count;m+=g.index.count}const p=new Float32Array(n*3),q=new Float32Array(n*3),x=new Uint16Array(m);let o=0,k=0;for(const g of a){p.set(g.attributes.position.array,o*3);q.set(g.attributes.normal.array,o*3);for(let i=0;i<g.index.count;i++)x[k++]=g.index.array[i]+o;o+=g.attributes.position.count}const r=new T.BufferGeometry();r.setAttribute('position',new T.BufferAttribute(p,3));r.setAttribute('normal',new T.BufferAttribute(q,3));r.setIndex(new T.BufferAttribute(x,1));return r}
