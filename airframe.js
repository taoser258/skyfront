import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'
const pi=Math.PI
function paint(id){
 let c=document.createElement('canvas'); c.width=c.height=2048
 let g=c.getContext('2d')
 g.fillStyle=['#f4ca55','#efd67a','#f1cf69','#f5ce62'][id];g.fillRect(0,0,2048,2048)
 g.translate(1024,1024);g.scale(100,100)
 function line(points,width=.009,color='#8c641f88'){
  g.beginPath();points.forEach(p=>g.lineTo(...p));g.strokeStyle=color;g.lineWidth=width;g.stroke()
 }
 for(let s of [1,-1]){
  g.save();g.scale(s,1)
  for(let z of [-7.58,-6.45,-5.96,-3.16,-2.8,-1.5,.4,2.8,4.6,6.55,7.94,8.7]){
   let w=z<-3?1.35:z<2?2.6:2
   line([[0,z],[w*.7,z],[w*.81,z-.12],[w,z-.12]])
   for(let x=.06;x<w*.69;x+=.11)line([[x,z+.04],[x+.016,z+.04]],.017)
  }
  for(let x of [.26,.65,1.18,1.55,1.96])line([[x*.45,-3.15],[x,.4],[x,6.55],[x*.71,8.7]])
  for(let x of [2.9,3.05,4.52,5.85,7.32])line([[x,x-2.7],[x,5.4],[x+.13,5.6],[x+.13,8]])
  for(let z of [-2.18,-2.04,-1.24])line([[2,z+2],[8.3,z+8.3]],.017)
  line([[2,6.15],[4,5.55],[8.3,5.55]],.018)
  for(let z of [-5.6,-2.52,1.1,4.9,7.1]){
   let x=z<-3?.8:1.42
   g.beginPath();g.roundRect(x,z,.36,.5,.06);g.stroke()
   g.fillStyle='#47391f';g.fillRect(x+.065,z+.08,.16,.035)
  }
  for(let z of [-1.1,3.44,5.7])for(let j=0;j<9;j++)line([[1.28,z+j*.055],[1.72,z+j*.055+.06]],.026,'#523b1ab0')
  if(id===1){
   line([[2.13,5.3],[1.25,9.3]],.15,'#32876a')
   line([[1.14,-7],[2.68,-3.32]],.13,'#32876a')
  }
  if(id){g.restore();continue}
  g.translate(5.66,4.38)
  g.fillStyle='#232d39';g.beginPath();g.moveTo(-.9,-.2);g.lineTo(0,.03);g.lineTo(.9,-.2);g.lineTo(.31,.15);g.lineTo(0,.21);g.lineTo(-.31,.15);g.fill()
  line([[-.51,-.46],[0,-.25],[.51,-.46]],.12,'#273240')
  g.restore()
 }
 // Subtle finish variations break up large areas of paint.
 const pix=g.getImageData(0,0,c.width,c.height)
 let seed=108
 for(let i=0;i<pix.data.length;i+=4){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  const x=i/4%2048,y=i>>13
  const tone=(seed/4294967296-.5)*12+2.2*Math.sin(.054*x+.017*y)+1.5*Math.cos(.018*y-.03*x)
  for(let j=0;j<3;j++)pix.data[i+j]+=tone
 }
 g.putImageData(pix,0,0)
 return new T.CanvasTexture(c)
}
export function makeJet(env,id=0){
 const mint=id===1,ripple=id===2,tandem=id===3,single=mint||tandem
 const serialNo='0'+(id+1)
 const jet=new T.Group(),flaps=[],doors=[],fires=[],tips=[],stores=[]
 const mat=(color,metalness=.22,roughness=.46,props={})=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide,...props})
 let map=paint(id);map.anisotropy=8
 const yellow=mat(0xffffff,.29,.38,{map,envMap:env,envMapIntensity:.28}),gold=mat(0xefca63),white=mat(0xe1e6ec),black=mat(0x202733,.38),rubber=mat(0x10151f),silver=mat(0x8995a2,.68),dark=mat(0x303848,.66),green=mat(0x63b494),inside=mat(0x080e17),amber=mat(0xff892a)
 function add(geo,m,x=0,y=0,z=0,parent=jet){
  let o=new T.Mesh(geo,m);o.position.set(x,y,z);parent.add(o);o.castShadow=o.receiveShadow=true;return o
 }
 function box(x,y,z,w,h,l,m,p){return add(new T.BoxGeometry(w,h,l),m,x,y,z,p)}
 function ball(x,y,z,w,h,l,m,p){let a=add(new T.SphereGeometry(1,32,20),m,x,y,z,p);a.scale.set(w,h,l);return a}
 function tube(x,y,z,r,R,l,m,p){let o=add(new T.CylinderGeometry(r,R,l,48),m,x,y,z,p);o.rotation.x=pi/2;return o}
 function surface(rows,m,parent=jet){
  let pos=[],uv=[],idx=[],k=rows[0].length
  rows.forEach((row,i)=>row.forEach(([x,y,z],j)=>{
   let q=i*k+j;pos.push(x,y,z);uv.push(.5+x/20.48,.5-z/20.48)
   if(i*j)idx.push(q-k-1,q-k,q,q,q-1,q-k-1)
  }))
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals()
  return add(g,m,0,0,0,parent)
 }
 function flat(points,m,p){for(let j=2;j<points.length;j++)surface([[points[0],points[j-1]],[points[j],points[j]]],m,p)}
 function seam(points,r,m,p){add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a))),32,r,7,false),m,0,0,0,p)}
 function loft(data,m,sign=1,power=1){
  let pow=a=>Math.sign(a)*Math.abs(a)**power
  surface(data.map(([z,w,y,h,x=0])=>Array.from({length:41},(_,i)=>[x+w*pow(Math.cos(pi*i/40)),y+sign*h*pow(Math.sin(pi*i/40)),z])),m)
 }
 let hull=[[-10,.006,-.29,.005],[-9.35,.31,-.21,.23],[-8.52,.66,-.12,.48],[-7.72,.91,-.03,.63],[-6.65,1.11,.02,.81],[-5.25,1.29,.07,.95],[-3.82,1.42,.12,1.07],[-2.5,1.57,.15,1.14],[-1,1.95,.16,1.15],[.8,2.54,.15,1.05],[3.25,2.77,.14,.88],[5.4,2.56,.12,.77],[7,1.95,.09,.61],[8.65,1.3,.05,.42],[9.68,.09,.02,.12]]
 if(mint)hull=[[-10,.01,-.22,.01],[-9,.46,-.13,.25],[-8, .94,-.06,.48],[-7,1.4,0,.7],[-5.5,1.94,.07,.88],[-3,2.91,.12,1.06],[-1,3.46,.14,1.21],[1,3.58,.14,1.16],[3,3.12,.13,1],[5,2.52,.11,.92],[7,1.86,.08,.8],[8.81,1.15,.02,.86],[9.01,.93,.01,.78]]
 if(tandem)hull.splice(9,6,[.8,2.46,.13,1.11],[3.4,2.17,.13,1.01],[5.5,1.76,.07,.93],[7,1.28,.04,.9],[8.8,.94,0,.86])
 if(ripple)hull=hull.map(([z,w,y,h])=>[z,z< -4?w*.91:w,y,h])
 for(let s of [1,-1]){
  let d=hull.map(([z,w,y,h])=>[z,w,y,h*(s<0?1.17:1)])
  loft(d.slice(0,4),mint?(s>0?yellow:white):black,s,.91);loft(d.slice(3),s>0?yellow:white,s,.84)
  seam(hull.slice(2,-1).map(([z,w,y])=>[w*s,y,z]),.018,dark)
 }
 let hood=[[-6.52,.04,.8,.02],[-6.24,.34,.82,.28],[-5.88,.51,.87,.5],[-5.15,.65,.94,.74],[-4.45,.69,1,.75],[-3.62,.64,1.05,.59],[-2.96,.46,1.11,.35],[-2.54,.12,1.2,.06]]
 if(mint){
  hood=hood.map(([z,w,y,h])=>[z-.83,w*1.11,y-.13,h*.73])
  const scoop=[[-2.02,.75,1.06,.54],[-1.3,.73,1.12,.52],[.04,.72,1.1,.36],[1.8,.45,1.05,.07]]
  loft(scoop,yellow,1,.42)
  flat([[-.74,1.1,-2.02],[.74,1.1,-2.02],[.69,1.55,-2.02],[-.69,1.55,-2.02]],inside)
  seam([[-.75,1.12,-2.03],[-.68,1.55,-2.03],[0,1.6,-2.03],[.68,1.55,-2.03],[.75,1.12,-2.03]],.046,gold)
 }
 if(tandem)hood=[[-7.28,.09,.62,.05],[-6.89,.41,.71,.36],[-6.37,.63,.8,.56],[-5.55,.75,.9,.8],[-4.77,.81,1,.88],[-3.97,.84,1.05,.92],[-3.11,.81,1.09,.88],[-2.29,.7,1.16,.69],[-1.67,.55,1.23,.41],[-1.19,.12,1.29,.06]]
 let glass=new T.MeshPhysicalMaterial({color:0x192c43,metalness:.38,roughness:.085,envMap:env,envMapIntensity:1.95,clearcoat:1,clearcoatRoughness:.065,transparent:true,opacity:.69,side:T.DoubleSide})
 if(tandem){
  glass.color.setHex(0x2e475c);glass.envMapIntensity=1.15;glass.opacity=.76
  glass.roughness=.17;glass.clearcoat=.72;glass.clearcoatRoughness=.14
  loft(hood.map(([z,w,y,h])=>[z,w*.997,y,h*.24]),rubber)
 }
 loft(hood,glass)
 for(let s of [-1,1])seam(hood.map(([z,w,y])=>[s*w,y,z]),.058,black)
 for(let j of tandem?[2,5,8]:mint?[3,5]:[2,5,6]){
  let [z,w,y,h]=hood[j];seam(Array.from({length:21},(_,i)=>[w*Math.cos(i*pi/20),y+h*Math.sin(i*pi/20),z]),j===6?.068:.031,black)
 }
 if(!mint&&!tandem){
 ball(0,1.07,-4.56,.57,.28,1.43,black)
 box(0,1.31,-4.08,.63,.43,.31,rubber).rotation.x=-.23
 ball(0,1.45,-4.56,.235,.26,.26,silver);ball(0,1.47,-4.68,.221,.14,.17,inside)
 box(0,1.19,-5.56,.61,.23,.28,black)
 for(let i=-2;i<=2;i++)box(i*.104,1.25,-5.405,.078,.07,.022,new T.MeshBasicMaterial({color:0x60ffe1}))
 box(0,1.36,-5.52,.36,.21,.019,mat(0x69fce7,.2,.2,{transparent:true,opacity:.42})).rotation.x=.3
 }else{
  for(let [z,y] of mint?[[-5.51,1.02]]:[[-5.28,1.33],[-3.25,1.51]]){
   ball(0,y-.24,z,.54,.27,1.04,black)
   box(0,y-.04,z+.42,.67,.54,.21,rubber).rotation.x=-.19
   ball(0,y+.1,z,.228,.219,.24,silver)
   ball(0,y+.11,z-.13,.221,.126,.15,inside)
   box(0,y-.05,z-.74,.48,.18,.23,black)
   for(let j=-1;j<=1;j++)box(j*.127,y-.032,z-.605,.104,.099,.015,green)
  }
 }
 for(let s of [-1,1]){
  const P=(x,y,z)=>[s*x,y,z]
  if(!mint){
  let pod=[[-3.18,.69,-.04,.27,1.63],[-2.6,.99,.03,.45,1.57],[-1.5,1.13,.06,.58,1.54],[.2,1.25,.09,.7,1.52],[3,1.31,.12,.83,1.48],[5.4,1.14,.09,.83,1.26],[7.45,.88,.02,.77,1.02],[8.75,.77,0,.74,.96]].map(([z,w,y,h,x])=>[z,w,y,h,x*s])
  if(tandem)pod.splice(5,3,[5.4,.97,.05,.64,1.23*s],[7.5,.59,.01,.45,1.15*s],[9.46,.16,0,.06,1.42*s])
  loft(pod,yellow,1,.8);loft(pod.map(([z,w,y,h,x])=>[z,w,y,z<6?1.32+(z<-2?-.2:0):h*1.14,x]),white,-1,.66)
  // Small painted markings follow the curved cheek of the fuselage.
  const plate=document.createElement('canvas');plate.width=512;plate.height=128
  const label=plate.getContext('2d');label.fillStyle='#1e2733';label.font='italic 900 84px Arial';label.fillText('CF-'+serialNo,14,85)
  label.fillRect(22,98,205,6)
  for(let j=0;j<3;j++){
    label.fillStyle=['#c83922','#202936','#202936'][j];label.fillRect(324,33+j*22,140-j*24,12)
  }
  const serial=add(new T.PlaneGeometry(1.04,.26),new T.MeshBasicMaterial({map:new T.CanvasTexture(plate),transparent:true}),...P(ripple?1.15:1.253,.39,-5.48))
  serial.rotation.order="ZYX";serial.rotation.y=s*1.69;serial.rotation.z=s*.29;serial.castShadow=false
  let mouth=[P(1.16,.28,-3.66),P(2.32,.15,-3.02),P(1.98,-.93,-2.98),P(1.37,-1.15,-3.54)]
  flat(mouth,inside)
  let ring=mouth.map(([x,y,z])=>[x*1.14-s*.236,y*1.15+.05,z+.04])
  for(let i=0;i<4;i++){
   let j=(i+1)%4
   flat([mouth[i],mouth[j],ring[j],ring[i]],i===0?gold:silver);flat([mouth[i],mouth[j],P(1.77,-.4,-2.49)],rubber)
   flat([ring[i],ring[j],[ring[j][0]+s*.16,ring[j][1],-1.2],[ring[i][0]+s*.16,ring[i][1],-1.2]],i===0?yellow:white)
  }
  seam([P(2.42,-.53,-2.38),P(2.66,-.58,-.45),P(2.71,-.57,3),P(2.17,-.49,5.66)],.055,green)
  }
  if(!id){
  let wing=[[1.45,-1.70],[2.86,-.26],[8.26,5.26],[8.26,6.69],[7.62,7.01],[7.62,6.26],[3.22,6.26],[1.6,6.13]]
  const point=([x,z],b=1)=>P(x,.16+b*(.31-x*.031),z)
  for(let i=0;i<wing.length;i++){
   let a=wing[i],b=wing[(i+1)%wing.length]
   for(let h of [-1,1])flat([point([7.63,5.61],h),point(a,h),point(b,h)],h>0?yellow:white)
   flat([point(a),point(b),point(b,-1),point(a,-1)],i<3?black:white)
  }
  for(let h of [-1,1]){
   const stripe=arr=>flat(arr.map(([x,z])=>point([x,z],h*1.001).map((v,i)=>i===1?v+.012*h:v)),black)
   stripe([[2.86,-.26],[8.26,5.26],[7.62,5.09],[2.74,.15]])
   stripe([[7.62,5.09],[8.26,5.26],[8.26,6.69],[7.62,7.01]])
  }
  for(let [a,b,c,d] of [[3.28,5.78,7.74,6.74],[5.94,7.6,7.85,7.02]]){
   let flap=new T.Group();jet.add(flap);flaps.push(flap);flap.position.z=6.26
   let flapPoints=[[a,6.26],[b,6.26],[b,d],[a,c]]
   let side=(i,h)=>{let [x,z]=flapPoints[i];return P(x,h*(.31-x*.031)*(i<2?1:.22),z-6.26)}
   flap.position.y=.16
   for(let h of [-1,1])flat(flapPoints.map((_,i)=>side(i,h)),white,flap)
   for(let i=0;i<4;i++){let j=(i+1)%4;flat([side(i,1),side(i,-1),side(j,-1),side(j,1)],silver,flap)}
   seam([P(a,.503-a*.031,6.26),P(b,.503-b*.031,6.26)],.018,black)
  }
  }else{
   // Each span station describes leading edge, hinge, trailing edge, thickness and dihedral.
   const sections=mint?
    [[.96,-7.9,8.1,9.96,.52,.05],[2.1,-5.35,7.7,9.38,.39,.11],[3.12,-2.55,7.22,8.97,.29,.12],[5,-.95,6.48,8.01,.22,.12],[7.52,1.33,5.46,7.04,.163,.08],[9.94,3.53,6.19,7.77,.103,.02],[11.18,4.77,6.28,6.28,.048,-.01]]:
    ripple?
    [[1.4,-2.48,5.4,7,.39,.1],[3,-2.05,5.33,6.92,.26,.14],[4.5,-1.06,5.15,6.59,.19,.15],[6.8,.42,4.91,6.18,.155,.16],[9.81,2.52,4.58,5.62,.092,.16],[10.62,3.04,4.43,5.45,.05,.16]]:
    [[1.42,-2.66,5.74,7.81,.36,.13],[2.64,-.69,5.91,7.34,.28,.16],[4.85,1.5,5.96,6.89,.18,.16],[6.91,3.59,5.93,6.52,.11,.13],[7.63,4.24,5.86,6.14,.058,.11]]
   const pt=(a,t,h)=>P(a[0],a[5]+a[4]*h*(.18+.82*Math.sin(Math.pow(t,.64)*2.58)),a[1]+t*(a[2]-a[1]))
   for(let i=1;i<sections.length;i++){
    let a=sections[i-1],b=sections[i]
    for(let h of [-1,1]){
     const edge=(r)=>pt(r,Math.min(1,.42/(r[2]-r[1])),h)
     const tip=!mint&&i===sections.length-1
     surface([a,b].map(r=>[pt(r,0,h),edge(r)]),mint?yellow:black)
     surface([a,b].map(r=>[edge(r),...[.29,.54,.77,1].map(t=>pt(r,t,h))]),tip?black:h>0?yellow:white)
    }
    flat([pt(a,0,1),pt(b,0,1),pt(b,0,-1),pt(a,0,-1)],mint?gold:black)
    const f=new T.Group();jet.add(f);flaps.push(f)
    f.position.set(0,(a[5]+b[5])/2,(a[2]+b[2])/2)
    const local=v=>v.map((z,k)=>z-f.position.getComponent(k))
    let aft=(r,h)=>P(r[0],r[5]+h*.024,r[3]-(mint&&i===3&&r===b?.63:0))
    for(let h of [-1,1])flat([pt(a,1,h),pt(b,1,h),aft(b,h),aft(a,h)].map(local),mint?black:ripple?yellow:white,f)
    flat([aft(a,1),aft(a,-1),aft(b,-1),aft(b,1)].map(local),dark,f)
    seam([pt(a,1,1),pt(b,1,1)],.018,dark)
    if(i===sections.length-1)flat([pt(b,0,1),pt(b,1,1),pt(b,1,-1),pt(b,0,-1)],mint?gold:black)
   }
   if(mint){
    for(let h of [-1,1])flat([P(9.18,0,5.86),P(10.14,1.26*h,6.69),P(10.41,1.26*h,7.35),P(9.42,0,7.39)],black)
   }else{
    const tail=tandem?[[1.2,5.44],[3.36,8.34],[3.36,9.98],[1.24,9.47]]:[[1.55,4.43],[4.35,7.19],[4.35,8.74],[3.08,9.92],[1.55,8.88]]
    for(let h of [-1,1])flat(tail.map(([x,z])=>P(x,.1+h*.078,z)),h>0?yellow:white)
    for(let j=0;j<4;j++){
     const a=tail[j],b=tail[(j+1)%4]
     flat([P(a[0],.178,a[1]),P(b[0],.178,b[1]),P(b[0],.022,b[1]),P(a[0],.022,a[1])],black)
    }
    flat([1,2].map(j=>P(tail[j][0],.181,tail[j][1])).concat([P(tail[2][0]-.32,.181,tail[2][1]-.12),P(tail[1][0]-.32,.181,tail[1][1])]),black)
   }
  }
  if(!mint){
  let fp=(u,v,t)=>P((ripple?2.73:tandem?1.74:2.07)+(ripple?.56:.448)*v+t,v*(ripple?1.36:1)+.29,u-(ripple?.68:0))
  let fin=[[5.18,0],[7.86,2.64],[9.37,2.64],[8.83,0]]
  for(let t of [-.09,.09]){
   flat(fin.map(([u,v])=>fp(u,v,t)),gold)
   flat([[5.18,0],[7.86,2.64],[9.37,2.64],[9.29,2.18],[7.86,2.18],[5.61,0]].slice(1,-1).map(([u,v])=>fp(u,v,t*1.04)),black)
   flat([[5.18,0],[7.86,2.64],[8.12,2.64],[5.5,0]].map(([u,v])=>fp(u,v,t*1.05)),black)
   seam([fp(8.32,.06,t),fp(8.68,2.16,t)],.013,dark)
  }
  for(let i=0;i<4;i++){let a=fin[i],b=fin[(i+1)%4];flat([fp(...a,.09),fp(...b,.09),fp(...b,-.09),fp(...a,-.09)],i<2?black:gold)}
    const decal=document.createElement("canvas");decal.width=384;decal.height=256
  const ctx=decal.getContext("2d");ctx.fillStyle="#252935";ctx.font="italic 900 134px Arial";ctx.textAlign="center";ctx.fillText(serialNo,192,162);ctx.font="bold 25px Arial";ctx.fillText("S K Y F R O N T",192,201)
  const mark=add(new T.PlaneGeometry(1.55,1.12),new T.MeshBasicMaterial({map:new T.CanvasTexture(decal),transparent:true,side:T.DoubleSide}),...fp(7.56,1.39,.11))
  mark.rotation.order="ZYX";mark.rotation.y=s*pi/2;mark.rotation.z=-s*.421;mark.castShadow=false
  const badge=mark.clone();badge.position.set(...fp(7.56,1.39,-.12));badge.rotateY(pi);jet.add(badge)
  }
  if(!single||s===1){
  let x=single?0:s*.96
  const engineStart=jet.children.length
  tube(x,0,8.86,.78,.79,.29,dark);tube(x,0,9.06,.779,.785,.12,silver)
  tube(x,0,9.38,.669,.75,.59,inside)
  for(let i=0;i<28;i++){
   let pt=(j,r,z)=>[x+r*Math.sin(j*pi/14),r*Math.cos(j*pi/14),z]
   flat([pt(i,.787,9.11),pt(i+.94,.787,9.11),pt(i+.94,.693,9.72),pt(i,.693,9.72)],i%2?dark:black)
  }
  for(let k=0;k<4;k++)add(new T.TorusGeometry(.625-k*.086,.027,8,48),k?dark:silver,x,0,9.69+k*.002)
  let fire=new T.Group();fire.position.set(x,0,9.74);jet.add(fire);fires.push(fire)
  if(single)for(let child of jet.children.slice(engineStart)){
   child.scale.x*=1.21;child.scale.y*=1.21
  }
  }
  let door=new T.Group();jet.add(door);door.position.set(s*.84,-1.29,1.16);doors.push(door)
  box(-s*.41,0,0,.81,.086,4.9,white,door)
  let store=new T.Group();jet.add(store);store.position.set(.42*s,-1.34,1.2);stores.push(store)
  tube(0,0,0,.158,.158,3.28,silver,store);tube(0,0,-1.86,.158,.015,.46,amber,store)
  tips.push(ball(s*[8.24,11.16,10.6,7.61][id],mint?.01:.2,[6.1,5.8,4.25,5.53][id],.056,.063,.17,new T.MeshBasicMaterial({color:s===1?0x44ffba:0xff3030})))
 }
 box(0,-1.235,1.16,1.69,.12,4.96,inside)
 // Batch static surfaces by material while keeping moving parts independent.
 const groups=new Map()
 for(const o of [...jet.children]){
  if(!o.isMesh||o.material.transparent||tips.includes(o))continue
  o.updateMatrix()
  if(!groups.has(o.material))groups.set(o.material,[])
  groups.get(o.material).push(o.geometry.clone().applyMatrix4(o.matrix))
  jet.remove(o)
 }
 for(let [m,geos] of groups)add(mergeGeometries(geos),m)
 return {jet,doors,fires,tips,stores,flaps,paintMaterials:[yellow,gold]}
}

