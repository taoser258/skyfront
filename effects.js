
import * as T from 'three'
const V=(...a)=>new T.Vector3(...a),rnd=(a,b)=>a+(b-a)*Math.random()
function makeMap(smoke){
 const c=document.createElement('canvas');c.width=c.height=128
 const g=c.getContext('2d')
 if(smoke){
  const pixels=g.createImageData(128,128)
  function field(){
   const cells=Float32Array.from({length:128*128},()=>Math.random()-.5)
   return (x,y)=>{
    const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,k=i+128*j
    return (cells[k]*(1-a)+cells[k+1]*a)*(1-b)+(cells[k+128]*(1-a)+cells[k+129]*a)*b
   }
  }
  const noise=field()
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
   let f=0,k=(x+y*128)*4
   for(let r=2;r<=64;r*=2)f+=noise(x/r,y/r)*Math.pow(r/64,.64)
   const d=Math.hypot(x-64,y-64)/64
   pixels.data[k]=pixels.data[k+1]=pixels.data[k+2]=255
   pixels.data[k+3]=255*Math.min(1,Math.max(0,(1-d+.31*f)*1.3))*Math.min(1,(1-d)*4)
  }
  g.putImageData(pixels,0,0)
 }else{
  let f=g.createRadialGradient(64,64,0,64,64,64)
  for(let [k,v] of [[0,1],[.1,.95],[.22,.46],[.43,.18],[1,0]])f.addColorStop(k,'rgba(255,255,255,'+v+')')
  g.fillStyle=f;g.fillRect(0,0,128,128)
 }
 return new T.CanvasTexture(c)
}
const mist=makeMap(true),flare=makeMap(false)
const tracer=new T.Group(),streak=new T.CylinderGeometry(.078,.019,1,6)
function part(parent,geo,color,z,opacity=1){
 let m=new T.Mesh(geo,new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity===1}))
 m.position.z=z;parent.add(m);return m
}
for(let i=0;i<2;i++){
 const strip=part(tracer,streak,i?0xeb7826:0xffcc73,-9,i?.43:1)
 strip.rotation.x=Math.PI/2;strip.scale.set(i?3:1,18,i?3:1)
}
const dart=new T.Group()
part(dart,new T.CylinderGeometry(.15,.16,3.6,12),0xc3c8c7,0).rotation.x=Math.PI/2
part(dart,new T.ConeGeometry(.15,.64,12),0x42454a,2.12).rotation.x=Math.PI/2
for(let i=0;i<2;i++)part(dart,new T.BoxGeometry(.95,.04,.48),0x667080,-1.45).rotation.z=i*Math.PI*.5
function glow(o,z,r,col){
 let a=new T.Sprite(new T.SpriteMaterial({map:flare,color:col,blending:T.AdditiveBlending,depthWrite:false}))
 a.position.z=z;a.scale.setScalar(r);o.add(a)
}
glow(dart,-1.93,3.2,0xff9c44);glow(dart,-2.29,1.82,0xffecc9)
for(let i=0;i<5;i++)glow(dart,-2.5-i*.39,1.42-.16*i,i<2?0xffcb75:0xff7632)
glow(tracer,0,1.05,0xffbd65)
const inbound=tracer.clone();inbound.scale.set(3,3,.32);glow(inbound,0,9,0xff5820)
export function createEffects(scene){
 const live=[],pool=[]
 function particle(p,v,r,life,color,opacity,style,grow=1){
  if(live.length>=540)return
  const o=pool.pop()||new T.Sprite(new T.SpriteMaterial({depthWrite:false,transparent:true}))
  o.material.map=style==='flare'?flare:mist
  o.material.color.setHex(color);o.material.rotation=rnd(0,6.28)
  o.material.blending=style==='flare'?T.AdditiveBlending:T.NormalBlending
  o.position.copy(p);o.material.opacity=opacity;o.scale.setScalar(r)
  scene.add(o);live.push({o,v,r,life,age:0,opacity,grow,style})
 }
 function reset(){for(let a of live){scene.remove(a.o);pool.push(a.o)}live.length=0}
 function update(dt){
  for(let i=live.length-1;i>=0;i--){
   const a=live[i],{o,v,style}=a
   const u=(a.age+=dt)/a.life
   if(u>=1){scene.remove(o);pool.push(o);live.splice(i,1);continue}
   o.position.addScaledVector(v,dt)
   o.scale.setScalar(a.r*(1+(a.grow-1)*u))
   o.material.opacity=Math.min(1,a.opacity*(1-u)**(style==='flare'?2:1.23))*(style==="smoke"?Math.min(1,o.position.length()/42):1)
   if(style==='fire')o.material.color.setRGB(1-u,.54*(1-u)**3,.065*(1-u))
   if(style==='smoke')o.material.rotation+=dt*.36
  }
 }
 function blast(p,large=false){
  const scale=large?1:.24
  for(let i=0;i<(large?22:5);i++){
   const v=V(rnd(-1,1),rnd(-.6,1),rnd(-1,1)).multiplyScalar(scale)
   particle(p.clone().addScaledVector(v,9),v.clone().multiplyScalar(16),rnd(8,24)*scale,rnd(.75,2.6),i%2?0x26262a:0x534c45,.87,'smoke',2.25)
   particle(p.clone().addScaledVector(v,8),v.clone().multiplyScalar(24),rnd(6,18)*scale,rnd(.24,.72),0xffa232,.98,'fire',1.5)
   particle(p,v.multiplyScalar(rnd(35,88)),rnd(2,6)*scale,rnd(.25,.9),0xffbc68,1,'flare',.19)
  }
  particle(p,V(),104*scale,.32,0xffb951,1,'flare',1.38)
 }
 function shot(p,kind){
  let o=[tracer,dart,inbound][kind].clone()
  o.position.copy(p);scene.add(o)
  if(kind!==2){
   particle(p,V(),kind?5.6:3.8,.095,0xff9335,1.2,'flare',.3)
   particle(p,V(0,.8,1),kind?2.4:.85,kind?.59:.17,0xaeaba7,.43,'smoke',2.1)
  }
  return o
 }
 function wake(from,to,kind){
  if(kind===0)return
  const n=Math.ceil(from.distanceTo(to)/2.1)
  for(let j=0;j<n;j++){
   let p=from.clone().lerp(to,(j+Math.random()*.64)/n);p.x+=rnd(-.21,.21);p.y+=rnd(-.22,.22)
   particle(p,V(rnd(-.55,.55),rnd(.14,.85),rnd(-.56,.56)),rnd(2.1,3.55),rnd(.88,1.47),j%5?0xd6d4cf:0xa7a9ad,kind===1?.56:.29,'smoke',2.46)
  }
 }
 return {shot,blast,wake,update,reset}
}
// Layer short filtered noise transients over the engine bed.
let noise
export function transient(ac,type){
 if(!noise){
  noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate)
  let data=noise.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
 }
 const t=ac.currentTime
 for(let i=0;i<2;i++){
  const source=ac.createBufferSource(),filter=ac.createBiquadFilter(),gain=ac.createGain()
  source.buffer=noise;source.loop=true;filter.type='lowpass'
  const len=[.16,.87,1.32][type]*(i?.52:1)
  filter.frequency.setValueAtTime(i?4600:530,t);filter.frequency.exponentialRampToValueAtTime(i?550:90,t+len)
  gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(i?.19:.78,t+(type===1?.045:.004))
  gain.gain.exponentialRampToValueAtTime(.0001,t+len)
  source.connect(filter).connect(gain).connect(ac.destination);source.start(t,Math.random());source.stop(t+len)
 }
}

