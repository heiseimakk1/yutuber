/* 少女の霊：1つの体で、立つ・しゃがむ・座るの3姿勢。スカートは形を計算して、いつも足をおおう
   build(THREE, gltf.scene) → { root, meshes, mat, pose(k), update(dt, {found,look}), reset() } */
export const HEIGHT=1.25;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
/* スカートの線：[前へ, 高さ]。前・横・後ろの3本を、向きに応じてまぜる */
const DR={
 crouching:{hip:[0,.285,-.075],F:[[.075,.285],[.15,.345],[.235,.352],[.283,.29],[.292,.19],[.297,.085]],S:[[.088,.285],[.150,.270],[.185,.200],[.200,.120],[.212,.045],[.235,.006]],B:[[.075,.285],[.120,.235],[.142,.150],[.160,.075],[.185,.015],[.225,.004]]},
 sitting:{hip:[0,.125,-.06],F:[[.075,.125],[.160,.150],[.245,.135],[.300,.075],[.330,.018],[.372,.004]],S:[[.088,.125],[.140,.115],[.185,.075],[.225,.028],[.270,.008],[.318,.004]],B:[[.075,.125],[.115,.100],[.145,.055],[.180,.018],[.225,.007],[.275,.004]]}};
/* 体の曲げ（x前後, y左右の向き, z傾き）と、手を置く所 */
const PO={
 standing:{b:{Neck:[.10,0,0],Head:[.10,0,.05]}},
 crouching:{b:{Spine:[.30,0,0],Chest:[.26,0,0],Neck:[.10,0,0],Head:[.10,.06,.05]},h:[.050,.395,.165],e:[1,-.1,-.2],w:[-1.3,.35,.9]},
 sitting:{b:{Spine:[.13,0,0],Chest:[.22,0,0],Neck:[.26,0,0],Head:[.24,.05,.06]},h:[.052,.195,.085],e:[1,0,-.5],w:[-.5,.5,.9]}};
export function build(T,scene){
 const root=new T.Group();root.add(scene);const N={},meshes=[];scene.traverse(o=>{N[o.name]=o;if(o.isMesh)meshes.push(o)});
 const map=meshes[0].material.map;if(map){map.anisotropy=4;map.colorSpace=T.SRGBColorSpace}
 const mat=new T.MeshLambertMaterial({map,color:0xe6e8ea,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.05,transparent:true,depthWrite:false,side:T.DoubleSide});
 /* 窓ごしの時だけ使う、ほんの少しの底上げ（暗い髪とスカートが背景に溶けて、首なしに見えるのを防ぐ）。輪郭のほうを少し強く。ふだんは0 */
 const lift0={value:0};mat.onBeforeCompile=c=>{c.uniforms.uLift=lift0;c.fragmentShader=c.fragmentShader.replace('#include <common>','#include <common>\nuniform float uLift;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uLift*vec3(.86,.95,1.)*(.45+.9*pow(1.-abs(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))).z),1.5));')};mat.customProgramCacheKey=()=>'shoujo1';
 for(const o of meshes){o.material=mat;o.castShadow=o.receiveShadow=false;o.frustumCulled=false}
 const body=N.Body,bones={};for(const b of body.skeleton.bones)bones[b.name]=b;
 const rest={};for(const k in bones)rest[k]=bones[k].position.clone();
 /* 圧縮された点を元の大きさに戻す（形を作り直すため） */
 const HF=.62,CY=.6;let P0;
 const weld=g=>{const p=g.attributes.position,m=new Map(),id=new Uint16Array(p.count);let n=0;for(let i=0;i<p.count;i++){const k=Math.round(p.getX(i)*3e4)+','+Math.round(p.getY(i)*3e4)+','+Math.round(p.getZ(i)*3e4);let v=m.get(k);if(v===undefined)m.set(k,v=n++);id[i]=v}return{id,n}};
 const norm=(g,w)=>{const p=g.attributes.position.array,ix=g.index.array,a=new Float32Array(w.n*3);for(let i=0;i<ix.length;i+=3){const A=ix[i]*3,B=ix[i+1]*3,C=ix[i+2]*3,x=p[B]-p[A],y=p[B+1]-p[A+1],z=p[B+2]-p[A+2],u=p[C]-p[A],v=p[C+1]-p[A+1],q=p[C+2]-p[A+2],nx=y*q-z*v,ny=z*u-x*q,nz=x*v-y*u;for(const j of[A,B,C]){const k=w.id[j/3]*3;a[k]+=nx;a[k+1]+=ny;a[k+2]+=nz}}
  const o=new Float32Array(p.length);for(let i=0;i<w.id.length;i++){const k=w.id[i]*3,l=Math.hypot(a[k],a[k+1],a[k+2])||1;o[i*3]=a[k]/l;o[i*3+1]=a[k+1]/l;o[i*3+2]=a[k+2]/l}if(g.attributes.normal&&g.attributes.normal.array.length===o.length){g.attributes.normal.array.set(o);g.attributes.normal.needsUpdate=true}else g.setAttribute('normal',new T.BufferAttribute(o,3))};
 const W=new Map();for(const o of meshes){const g=o.geometry,p=g.attributes.position,s=o===body?HF:1,c=o===body?CY:0,a=new Float32Array(p.count*3);W.set(g,weld(g));for(let i=0;i<p.count;i++){a[i*3]=p.getX(i)*s;a[i*3+1]=p.getY(i)*s+c;a[i*3+2]=p.getZ(i)*s}g.setAttribute('position',new T.BufferAttribute(a,3));norm(g,W.get(g));if(o===body)P0=a.slice()}
 {const m=new T.Matrix4().makeTranslation(0,CY,0).multiply(new T.Matrix4().makeScale(HF,HF,HF)).invert();for(const b of body.skeleton.boneInverses)b.multiply(m)}
 const S=HEIGHT/1.187;scene.scale.setScalar(S);
 /* すその点だけ選ぶ（腕と手は動かさない） */
 const si=body.geometry.attributes.skinIndex,sw=body.geometry.attributes.skinWeight,hem=[];const hi=body.skeleton.bones.indexOf(bones.Hips);for(let i=0;i<P0.length/3;i++){let w=0;for(let j=0;j<4;j++)if(si.getComponent(i,j)===hi)w+=sw.getComponent(i,j);if(w>.98&&P0[i*3+1]<.652)hem.push(i)}
 /* 高さと向きごとの平均の太さ（ひだの凹凸を残すため） */
 const NA=24,NY=16,Y0=.652,Y1=.292,R=new Float32Array((NY+1)*NA),C=new Float32Array((NY+1)*NA),pol=i=>{const x=P0[i*3],y=P0[i*3+1],z=P0[i*3+2];return[Math.atan2(x,z),clamp((Y0-y)/(Y0-Y1),0,1.05),Math.hypot(x,z)]};
 for(const i of hem){const[a,t,r]=pol(i),u=(a/6.28319+1)%1*NA,v=clamp(t,0,1)*NY;for(let j=-1;j<=2;j++)for(let k=-1;k<=1;k++){const y=Math.round(v)+k;if(y<0||y>NY)continue;const q=y*NA+((Math.floor(u)+j+NA)%NA),w=1/(1+Math.abs(u-Math.floor(u)-j)+Math.abs(v-y));R[q]+=r*w;C[q]+=w}}
 for(let q=0;q<R.length;q++)R[q]=C[q]?R[q]/C[q]:0;
 const mean=(a,t)=>{const u=(a/6.28319+1)%1*NA,v=clamp(t,0,1)*NY,u0=Math.floor(u),v0=Math.min(NY-1,Math.floor(v)),f=u-u0,g=v-v0,q=(y,x)=>R[y*NA+(x+NA)%NA];return(q(v0,u0)*(1-f)+q(v0,u0+1)*f)*(1-g)+(q(v0+1,u0)*(1-f)+q(v0+1,u0+1)*f)*g};
 const line=(L,t,o)=>{const n=L.length-1,x=clamp(t,0,1)*n,i=Math.min(n-1,Math.floor(x)),f=x-i,a=L[Math.max(0,i-1)],b=L[i],c=L[i+1],d=L[Math.min(n,i+2)];for(let k=0;k<2;k++)o[k]=.5*(2*b[k]+(c[k]-a[k])*f+(2*a[k]-5*b[k]+4*c[k]-d[k])*f*f+(3*b[k]-a[k]-3*c[k]+d[k])*f*f*f);return o};
 const v=new T.Vector3(),q=new T.Quaternion(),e=new T.Euler();
 function skirt(k){const p=body.geometry.attributes.position,D=DR[k];p.array.set(P0);if(D){const f=[0,0],s=[0,0],b=[0,0],surf=(a,t,o)=>{const c=Math.cos(a),wf=c>0?Math.pow(c,1.15):0,wb=c<0?Math.pow(-c,1.15):0,ws=1-wf-wb;line(D.F,t,f);line(D.S,t,s);line(D.B,t,b);let r=f[0]*wf+s[0]*ws+b[0]*wb,y=f[1]*wf+s[1]*ws+b[1]*wb;
    /* 両ひざの山 */if(k==='crouching'){const kn=Math.exp(-Math.pow((Math.abs(a)-.27)/.2,2))*Math.exp(-Math.pow((t-.38)/.25,2));y+=kn*.016;r+=kn*.012}
    /* すそのうねり */const wv=ss(.55,1,t)*(Math.sin(a*7+1)+.6*Math.sin(a*11+2.4));r+=wv*.009;o[0]=r;o[1]=y;return o},A=[0,0],B=[0,0];
   for(const i of hem){const[a,t,r]=pol(i),d=(r-mean(a,t))*(1-.35*ss(.6,1,t));surf(a,t,A);surf(a,t+.02,B);let tx=B[0]-A[0],ty=B[1]-A[1],l=Math.hypot(tx,ty)||1;if(t>=1){tx=1;ty=0;l=1}const nr=-ty/l,ny=tx/l;let rr=A[0]+nr*d,y=A[1]+ny*d;y=Math.max(y,.004+Math.max(0,d)*.4);
    p.array[i*3]=Math.sin(a)*rr;p.array[i*3+1]=y-D.hip[1]+rest.Hips.y;p.array[i*3+2]=Math.cos(a)*rr}}
  p.needsUpdate=true;norm(body.geometry,W.get(body.geometry));body.geometry.computeBoundingSphere();body.geometry.computeBoundingBox()}
 /* 手を目的の所へ：上腕と前腕の2本で届かせる */
 function reach(s,h,ed,w){scene.updateWorldMatrix(true,true);const x=s==='L'?1:-1,U=bones['UpArm'+s],F=bones['Fore'+s],H=bones['Hand'+s];const inv=scene.matrixWorld.clone().invert(),gp=b=>b.getWorldPosition(new T.Vector3()).applyMatrix4(inv),A=gp(U),t=new T.Vector3(h[0]*x,h[1],h[2]),l1=F.position.length(),l2=H.position.length();let d=t.clone().sub(A),L=Math.min(d.length(),(l1+l2)*.985);d.normalize();t.copy(A).addScaledVector(d,L);const po=new T.Vector3(ed[0]*x,ed[1],ed[2]);po.addScaledVector(d,-po.dot(d)).normalize();const ca=(l1*l1+L*L-l2*l2)/(2*l1*L),sa=Math.sqrt(Math.max(0,1-ca*ca)),E=A.clone().addScaledVector(d,l1*ca).addScaledVector(po,l1*sa);
  const aim=(b,ch,from,to)=>{const pq=b.parent.getWorldQuaternion(new T.Quaternion()).premultiply(scene.getWorldQuaternion(new T.Quaternion()).invert()),dir=to.clone().sub(from).normalize().applyQuaternion(pq.invert());b.quaternion.setFromUnitVectors(ch.position.clone().normalize(),dir);b.updateMatrixWorld(true)};aim(U,F,A,E);aim(F,H,E,t);
  /* 前腕のひねり（手のひらを下へ）と手首 */H.quaternion.setFromEuler(e.set(-w[0]*.35,w[1]*x,w[2]*.0));const tw=q.setFromAxisAngle(H.position.clone().normalize(),-w[2]*x);H.quaternion.premultiply(tw)}
 /* 一歩ふみ出す足（2026-12-26 追加）：前半は片足、後半はもう片足が前へ。付け根は動かさず、足先ほど大きく動かす */
 let LB=null;const legs=(u,D)=>{const L=N.Legs;if(!L)return;const a=L.geometry.attributes.position;if(!u){if(LB){a.array.set(LB);LB=null;a.needsUpdate=true}return}if(!LB)LB=a.array.slice();const y0=L.geometry.boundingBox?.min.y??(L.geometry.computeBoundingBox(),L.geometry.boundingBox.min.y),y1=L.geometry.boundingBox.max.y,sz=L.scale.z*S,sy=L.scale.y*S,f=[ss(0,.52,u),ss(.48,1,u)],up=[Math.sin(Math.PI*clamp(u/.52,0,1)),Math.sin(Math.PI*clamp((u-.48)/.52,0,1))];
  for(let i=0;i<LB.length;i+=3){const s=LB[i]>0?0:1,w=clamp((y1-LB[i+1])/(y1-y0),0,1);a.array[i+2]=LB[i+2]+(f[s]-u)*D*w/sz;a.array[i+1]=LB[i+1]+up[s]*.035*w/sy}a.needsUpdate=true};
 /* 歩き（2026-12-26 追加）：進んだ長さに合わせて足を交互に出すので、足が滑らない。ST＝1歩の長さ(m) */
 const ST=.30;let wd=0;const walkLegs=()=>{const L=N.Legs;if(!L)return;const g=L.geometry,a=g.attributes.position;if(!g.boundingBox)g.computeBoundingBox();if(!LB)LB=a.array.slice();const y0=g.boundingBox.min.y,y1=g.boundingBox.max.y,sz=L.scale.z*S,sy=L.scale.y*S,at=p=>{p=((p%1)+1)%1;return p<.5?[ST/2-ST*p*2,0]:[-ST/2+ST*ss(.5,1,p),Math.sin((p-.5)*2*Math.PI)*.04]},f=[at(wd/(2*ST)),at(wd/(2*ST)+.5)];
  for(let i=0;i<LB.length;i+=3){const s=f[LB[i]>0?0:1],w=clamp((y1-LB[i+1])/(y1-y0),0,1);a.array[i+2]=LB[i+2]+s[0]*w/sz;a.array[i+1]=LB[i+1]+s[1]*w/sy}a.needsUpdate=true};
 let legZ=0,K='standing',tm=0,lift=0,look=0,gig=0,arm=null;const base={};
 const A={root,meshes,mat,bones,setLift(v){lift0.value=v},HEAD:null,
  pose(k){if(!PO[k])k='standing';K=k;legs(0);wd=0;for(const n in bones){bones[n].position.copy(rest[n]);bones[n].quaternion.identity()}const D=DR[k],p=PO[k];if(D)bones.Hips.position.set(...D.hip);for(const n in p.b)bones[n].quaternion.setFromEuler(e.set(...p.b[n]));skirt(k);if(p.h){reach('L',p.h,p.e,p.w);reach('R',p.h,p.e,p.w)}for(const n in bones)base[n]=bones[n].quaternion.clone();
   /* 腕を前へ出した形も先に計算しておく（立っている時だけ） */arm=null;if(k==='standing'){const A=['UpArmL','ForeL','HandL','UpArmR','ForeR','HandR'];reach('L',[.085,.99,.60],[.5,-1,0],[.1,.1,.2]);reach('R',[.095,.95,.60],[.5,-1,0],[.1,.1,.2]);arm={};for(const n of A){arm[n]=bones[n].quaternion.clone();bones[n].quaternion.copy(base[n])}}
   if(N.Under)N.Under.visible=k==='standing';if(N.Legs){N.Legs.visible=k!=='sitting';const z=k==='crouching'?.155:0,p=N.Legs.geometry.attributes.position;if(z!==legZ){for(let i=2;i<p.array.length;i+=3)p.array[i]+=(z-legZ)/N.Legs.scale.z;legZ=z;p.needsUpdate=true}}scene.position.z=k==='crouching'?-.11:0;lift=look=gig=0;scene.updateMatrixWorld(true)},
  /* 毎コマ：わずかな息。見つかったら、うつむいた顔をゆっくり上げてこちらへ向け、肩を小さくふるわせて笑う */
  update(dt,o={}){tm+=dt;const f=o.found?1:0;lift+=(f-lift)*Math.min(1,dt*(f?4.2:2));gig+=(f-gig)*Math.min(1,dt*6);if(f&&o.look!==undefined)look+=(clamp(o.look,-.75,.75)-look)*Math.min(1,dt*3);
   const br=Math.sin(tm*1.5)*.012,g=gig*Math.sin(tm*23)*.011*(.6+.4*Math.sin(tm*5)),set=(n,x,y,z)=>bones[n].quaternion.copy(base[n]).multiply(q.setFromEuler(e.set(x,y,z)));
   const up=K==='standing'?.26+.34*(o.reach||0):K==='crouching'?.86:1.0;set('Chest',br+g,0,0);set('Neck',-lift*up*.45,look*.35,0);set('Head',-lift*up*.55+g*1.5,look*.65,lift*.10);
   /* 歩く（o.walk＝このコマで進んだ長さm、o.look＝顔の向き） */
   if(o.walk!==undefined){wd+=o.walk;walkLegs();const c=Math.cos(wd/ST*Math.PI),h=Math.abs(Math.sin(wd/ST*Math.PI));bones.Hips.position.y=rest.Hips.y-(1-h)*.008;bones.Hips.quaternion.copy(base.Hips).multiply(q.setFromEuler(e.set(0,-c*.07,c*.012)));set('UpArmL',c*.20,0,0);set('UpArmR',-c*.20,0,0);const k=clamp(o.look||0,-1.25,1.25);set('Neck',0,k*.4,0);set('Head',-.10*Math.abs(k),k*.6,0)}
   /* 腕を前へ出しながら一歩（o.reach・o.step＝0〜1、o.D＝進む長さm） */
   if(o.reach!==undefined&&arm){for(const n in arm){const l=n.endsWith('L'),x=ss(l?0:.12,l?.82:.95,o.reach);bones[n].quaternion.slerpQuaternions(base[n],arm[n],x)}const u=o.step,h=Math.sin(u*Math.PI*2);bones.Hips.position.y=rest.Hips.y-Math.abs(h)*.010;bones.Hips.quaternion.copy(base.Hips).multiply(q.setFromEuler(e.set(.03*Math.sin(u*Math.PI),h*.05,h*.02)));bones.Spine.quaternion.copy(base.Spine).multiply(q.setFromEuler(e.set(.10*ss(0,.7,u),0,0)));legs(Math.max(1e-4,u),o.D||.5)}},
  reset(){tm=0}};
 A.pose('standing');return A}
