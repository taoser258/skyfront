
const fs = require('node:fs')
const {spawnSync} = require('node:child_process')
const path = require('node:path')
const tests = [
 ['build.cjs'],
 ['menu-test.cjs'],
 ['touch-test.cjs'],
 ['paint-test.cjs'],
 ['verify.cjs'],
 ['controls-test.cjs'],
 ['attitude-test.cjs'],
 ['fleet-test.cjs'],
 ['hd-test.cjs'],
 ['canopy-test.cjs','regression-'],
 ['race-test.cjs'],
 ['challenge-test.cjs'],
 ['race-test.cjs','苍穹前线-高清版.html'],
 ['clearance-test.cjs'],
 ['race-test.cjs','苍穹前线.html','--coast'],
 ['challenge-test.cjs','--coast'],
 ['coast-release-test.cjs'],
 ['race-test.cjs','苍穹前线-高清版.html','--coast'],
 ['land-test.cjs'],
 ['voyage-test.cjs'],
 ['voyage-test.cjs','hd']
]
fs.mkdirSync('previews',{recursive:true})
fs.mkdirSync('artifacts',{recursive:true})
const results=[]
for(const args of tests){
 const name=args.join(' '),start=Date.now()
 console.log('Running',name)
 const run=spawnSync(process.execPath,args,{cwd:__dirname,encoding:'utf8',timeout:180000})
 const log=path.join('artifacts',args.join('-')+'.log')
 fs.writeFileSync(log,[run.stdout,run.stderr,run.error?.message].filter(Boolean).join('\n'))
 const result={name,passed:run.status===0,durationMs:Date.now()-start,log}
 results.push(result)
 console.log(result.passed?'OK':'FAIL',name,result.durationMs+'ms')
 fs.writeFileSync('artifacts/regression.json',JSON.stringify(results,null,2))
 if(!result.passed){console.error(fs.readFileSync(log,'utf8').slice(-1500));process.exitCode=1;break}
}

