
import * as T from 'three'

// A single light-space pass in island coordinates. No per-frame shadow scene or readback.
// The sea and land sample this independently of the close-up aircraft shadow map.
export function bakeSun(root,water,renderer,uniforms){
 const stage=new T.Scene()
 const sun=new T.OrthographicCamera(-3450,3450,3860,-3860,200,12800)
 const center=new T.Vector3(310,0,-3650)
 sun.position.copy(center).add(new T.Vector3(-.72,.85,-.37).normalize().multiplyScalar(6500))
 sun.lookAt(center);sun.updateMatrixWorld()
 const scale=Math.min(2048,renderer.capabilities.maxTextureSize)
 const target=new T.WebGLRenderTarget(scale,scale,{depthTexture:new T.DepthTexture(scale,scale,T.UnsignedIntType)})
 target.texture.generateMipmaps=false
 const caster=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide})
 stage.overrideMaterial=caster
 const save=renderer.getRenderTarget()
 const previousParent=root.parent,position=root.position.clone(),hide=[]
 stage.add(root);root.position.set(0,0,0)
 root.traverse(o=>{if(o===water||o.userData.dynamic){hide.push(o);o.visible=false}})
 try{
  renderer.setRenderTarget(target)
  renderer.clear()
  renderer.render(stage,sun)
 }finally{
  renderer.setRenderTarget(save)
  stage.remove(root)
  if(previousParent)previousParent.add(root)
  root.position.copy(position)
  for(let o of hide)o.visible=true
  caster.dispose()
 }
 uniforms.sunDepth.value=target.depthTexture
 uniforms.sunMatrix.value.multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse)
 uniforms.sunStep.value=1/scale
 return target
}

export const sunGLSL=`
uniform mat4 sunMatrix;
uniform highp sampler2D sunDepth;
uniform float sunStep;
float lit(vec3 p){
 vec3 q=(sunMatrix*vec4(p,1.)).xyz*.5+.5;
 float edge=max(abs(q.x-.5),abs(q.y-.5));
 if(edge>.5||sunStep==0.)return 1.;
 float result=0.;
 float z=q.z-.00031;
 for(int i=0;i<4;i++){
  vec2 offset=vec2(i<2?-.38:.38,(i==1||i==3)?.38:-.38);
  float closest=textureLod(sunDepth,q.xy+sunStep*offset,0.).r;
  result+=smoothstep(.0,.00025,z-closest);
 }
 return 1.-.145*result*(1.-smoothstep(.43,.5,edge));
}
`

