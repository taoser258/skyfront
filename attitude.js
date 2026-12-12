
import * as T from 'three'
const local=new T.Quaternion(),level=new T.Quaternion(),axis=new T.Vector3(),euler=new T.Euler(0,0,0,'YXZ')
const damper=T.MathUtils.damp
// Integrate local angular displacement. Euler angles are readouts only.
export function attitude(g,yaw,pitch,roll,dt,reset){
 const q=g.q
 if(reset){
  g.rollRate=g.yawRate=g.pitchRate=0
  level.setFromAxisAngle(axis.set(0,1,0),g.heading)
  q.slerp(level,1-Math.exp(-6*dt))
  if(q.angleTo(level)<.001)q.copy(level)
 }else{
  axis.set(pitch,-yaw,roll)
  const travel=axis.length()
  if(travel>1e-10)q.multiply(local.setFromAxisAngle(axis.multiplyScalar(1/travel),travel)).normalize()
 }
 euler.setFromQuaternion(q,'YXZ')
 if(Math.abs(Math.cos(euler.x))>.0006)g.heading=euler.y
 g.pitch=euler.x;g.bank=euler.z
}
export function followCamera(cam,g,first,distance,dt){
 const view=g.view
 view.x=damper(view.x,view.azimuth,21,dt)
 view.y=damper(view.y,view.elevation,21,dt)
 cam.quaternion.copy(g.q)
 if(first)cam.position.set(0,1.52,-4.9).applyQuaternion(g.q)
 // Leave part of the bank visible in chase view without a world-up lookAt snap.
 if(!first)cam.rotateZ(-.46*2*(g.q.x*g.q.y+g.q.w*g.q.z))
 cam.rotateY(view.x);cam.rotateX(view.y)
 if(!first)cam.position.set(0,5.3,distance).applyQuaternion(cam.quaternion)
}

