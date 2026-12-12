// Used only by headless tests and the optional GLB exporter.
const {existsSync}=require('node:fs')
const {join}=require('node:path')
const candidates=[process.env.SKYFRONT_BROWSER]
if(process.platform==='win32'){
 for(const root of [process.env['ProgramFiles(x86)'],process.env.ProgramFiles,process.env.LOCALAPPDATA].filter(Boolean)){
  candidates.push(join(root,'Microsoft','Edge','Application','msedge.exe'),join(root,'Google','Chrome','Application','chrome.exe'))
 }
}else if(process.platform==='darwin'){
 candidates.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge')
}else{
 candidates.push('/usr/bin/chromium','/usr/bin/google-chrome','/usr/bin/chromium-browser','/usr/bin/microsoft-edge')
}
module.exports=candidates.find(p=>p&&existsSync(p))
if(!module.exports)throw new Error('Set SKYFRONT_BROWSER to a Chromium-based browser executable.')
