// Private ancillary PNG chunk. The host picture stays viewable in ordinary image viewers.
// Only flight samples and game-generated numbers leave the browser.
const signature = [137,80,78,71,13,10,26,10]
const encoder = new TextEncoder()
const chunkName = 'sfRT'
const ruleVersion = 'skyfront/sunset-1'
const noTrace = '这张图没有挑战轨迹。请使用新版本导出的 PNG 原文件，聊天软件压缩的图片或截图无法导入。'
const damaged = '挑战卡不完整或已损坏，请让朋友重新发送原文件。'
const limit = 256 * 1024
export const fileLimit = 6 * 1024 * 1024

const checkTable = Uint32Array.from({length:256}, (_,i) => {
  let n = i
  for (let k=0;k<8;k++) n = (n>>>1) ^ ((n&1) ? 0xedb88320 : 0)
  return n
})
function crc32(bytes) {
  let n = -1
  for (const b of bytes) n = checkTable[(n^b)&255] ^ (n>>>8)
  return (n ^ -1) >>> 0
}

export function validTrace(record) {
  if (!record || typeof record!=='object') return false
  const {samples,model,total,splits}=record
  if (!Number.isInteger(model)||model<0||model>3||!Number.isFinite(total)||total<26||total>197) return false
  if (!Array.isArray(splits)||splits.length!==12||!Array.isArray(samples)||samples.length<150||samples.length>2400) return false
  if (splits.some((time,i)=>!Number.isFinite(time)||time-(splits[i-1]||0)<2.20)) return false
  if (Math.abs(splits[11]-total)>.003) return false
  let last=0
  for (const frame of samples) {
    if (!Array.isArray(frame)||frame.length!==8||!frame.every(Number.isFinite)) return false
    const [t,x,y,z,qx,qy,qz,qw]=frame
    if (t<0||t>180.08||t<last||t-last>.16||Math.hypot(x,y,z)>32000) return false
    if (Math.abs(Math.hypot(qx,qy,qz,qw)-1)>.004) return false
    last=t
  }
  return true
}

function validated(obj) {
  if (!obj||obj.rule!==ruleVersion) throw new Error('挑战卡版本不匹配，请双方使用同一版本的游戏。')
  const {course,model,total,splits,samples,hits,perfect}=obj
  if (!Number.isInteger(course)||course<0||course>=6||!validTrace(obj)) throw new Error(damaged)
  if (!Number.isInteger(hits)||hits<8||hits>12||!Number.isInteger(perfect)||perfect<0||perfect>hits) throw new Error(damaged)
  let prev=[0,0,0,0]
  for (const row of samples) {
    const dt=row[0]-prev[0]
    // Quantized milliseconds and positions allow a small rounding margin.
    if (dt<0||Math.hypot(row[1]-prev[1],row[2]-prev[2],row[3]-prev[3])>dt*177+.3) throw new Error(damaged)
    prev=row
  }
  if (Math.abs(prev[3]+4740)>.02||Math.abs(total-prev[0]-4*(12-hits))>.005) throw new Error(damaged)
  return {rule:ruleVersion,course,model,total,splits,samples,hits,perfect}
}

export function packCard(png,trace) {
  const clean=validated({...trace,rule:ruleVersion})
  const payload=encoder.encode(JSON.stringify(clean))
  if (payload.length>limit) throw new Error('轨迹过长，无法写入挑战卡。')
  const insert=png.length-12
  const out=new Uint8Array(png.length+12+payload.length)
  const dv=new DataView(out.buffer)
  out.set(png.subarray(0,insert))
  dv.setUint32(insert,payload.length)
  out.set(encoder.encode(chunkName),insert+4)
  out.set(payload,insert+8)
  dv.setUint32(insert+8+payload.length,crc32(out.subarray(insert+4,insert+8+payload.length)))
  out.set(png.subarray(insert),insert+12+payload.length)
  return out
}

export function unpackCard(bytes) {
  if (bytes.length>fileLimit||signature.some((v,i)=>bytes[i]!==v)) throw new Error(noTrace)
  const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  let trace
  for(let i=8;i+12<=bytes.length;){
    const len=dv.getUint32(i), end=i+8+len
    if (end+4>bytes.length) throw new Error(damaged)
    const name=String.fromCharCode(...bytes.subarray(i+4,i+8))
    if(name===chunkName){
      if(trace||len>limit||dv.getUint32(end)!==crc32(bytes.subarray(i+4,end)))throw new Error(damaged)
      let parsed
      try{parsed=JSON.parse(new TextDecoder().decode(bytes.subarray(i+8,end)))}catch{throw new Error(damaged)}
      trace=validated(parsed)
    }
    if(name==='IEND'){
      if(len!==0||end+4!==bytes.length) throw new Error(damaged)
      if(!trace) throw new Error(noTrace)
      return trace
    }
    i=end+4
  }
  throw new Error(damaged)
}

export function cardUrl(canvas,trace) {
  const raw=atob(canvas.toDataURL('image/png').split(',')[1])
  const bytes=new Uint8Array(raw.length)
  for(let i=0;i<bytes.length;i++) bytes[i]=raw.charCodeAt(i)
  const packed=packCard(bytes,trace)
  let binary=''
  for(let i=0;i<packed.length;i+=0x4000) binary+=String.fromCharCode(...packed.subarray(i,i+0x4000))
  return 'data:image/png;base64,'+btoa(binary)
}
