
import * as T from 'three'
import {EngineVoice} from './reuse/audio/EngineVoice'
import {AfterburnerVoice} from './reuse/audio/AfterburnerVoice'
import {WindVoice} from './reuse/audio/WindVoice'
import {NoiseBank} from './reuse/audio/Noise'

export function engineSound(ac,master){
 const bank=new NoiseBank(ac)
 const fan=new EngineVoice(ac,master,bank),burn=new AfterburnerVoice(ac,master,bank),wind=new WindVoice(ac,master,bank)
 return (dt,g,boost,inside)=>{
  const throttle=T.MathUtils.clamp((g.speed-30)/115,.15,1)
  const state={throttle,afterburner:!!boost,altitude:g.alt,mach:g.speed/340,stall:0,gLoad:1+Math.abs(g.bank)*3,onGround:false}
  const damping=inside?.38:1
  fan.update(dt,state,{damping})
  burn.update(dt,state,damping)
  wind.update(state,damping)
 }
}

// Original additive exhaust stack. Fit each glow to the active shell.
function halo(){
 const c=document.createElement('canvas')
 c.width=c.height=128
 const ctx=c.getContext('2d'),rad=ctx.createRadialGradient(64,64,0,64,64,64)
 for(const [n,a] of [[0,'ff'],[.23,'ed'],[.43,'99'],[.58,'44'],[1,'00']])rad.addColorStop(n,'#ffffff'+a)
 ctx.fillStyle=rad;ctx.fillRect(0,0,128,128)
 return new T.CanvasTexture(c)
}
const map=halo()
export function addPlume(group){
 group.clear()
 for(let i=0;i<10;i++){
  const o=new T.Sprite(new T.SpriteMaterial({map,blending:T.AdditiveBlending,depthWrite:false}))
  o.position.z=i*.103;group.add(o)
 }
 let amount=0,t=0
 group.visible=false
 group.userData.run=(dt,thrust,boost,radius)=>{
  group.visible=true
  amount=T.MathUtils.damp(amount,boost?1:0,boost?15:10,dt);t+=dt
  const size=radius/.58
  group.scale.set(1,1,(1.64+4.36*amount)*(1+.057*Math.sin(t*67)+.045*Math.sin(t*41)))
  group.children.forEach((o,i)=>{
   o.scale.setScalar((2.4-i*.12)*size)
   o.material.opacity=(.22+.44*amount)*(1-i*.104)
   if(i)o.material.color.copy(warm).lerp(cool,amount)
   else o.material.color.setHex(0xffc683)
  })
 }
 group.userData.off=()=>{amount=0;group.visible=false}
}
const warm=new T.Color(0xea6921),cool=new T.Color(0xaaa5fa)
