import fs from 'node:fs';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import os from 'node:os';
import {syncBuiltinESMExports} from 'node:module';
const load=p=>import(pathToFileURL(join(process.cwd(),'plugins/voice',p)));
const {normalize,edgeBase,synth}=await load('shared.ts');
const {apply}=await load('sub/speak/index.ts');
const {tierState,closeZip}=await load('local-voice.ts');
const cfg=normalize(JSON.parse(fs.readFileSync('plugins/voice/data/config.json','utf8')));
assert(tierState()&&cfg.edgeFirst);
const ctrl=new AbortController(),signal=ctrl.signal;
let count=0,attempts=0,mode='bad';
const tools=new Map();
apply({get:n=>n==='voice'?{config:()=>cfg}:n==='qq'?{sendMedia:async()=>{count++;throw Error('no receipt')}}:undefined,signal,tools:{register:t=>tools.set(t.name,t)},provide(){},web:{page(){},api(){}},logger:{info(){}}});
const orig=globalThis.fetch,free=os.freemem;
globalThis.fetch=async(url,opt)=>{
 assert.equal(url,edgeBase+'/audio/speech');
 attempts++;
 if(mode==='slow')return new Promise((_,reject)=>{const t=setTimeout(()=>reject(Error('test timeout')),12000);opt.signal.addEventListener('abort',()=>{clearTimeout(t);reject(opt.signal.reason)})});
 return new Response('bad wav');
};
const say=()=>synth({},cfg,'现在是08:05。',undefined,signal);
try{
 const setLow=low=>{os.freemem=low?()=>380*1048576:free;syncBuiltinESMExports()};
 setLow(true);
 const result=await tools.get('qq_say').run({userId:'10001',text:'语音接口测试。'},{channel:'qq',sender:'10001',id:'isolated',signal});
 assert.equal(result.status,'error');assert.equal(count,1);assert.equal(attempts,1);
 const green=await say();assert.equal(green.target.name,'绿豆');
 const cancel=new AbortController();cancel.abort();
 await assert.rejects(synth({},cfg,'撤销',undefined,cancel.signal),{name:'AbortError'});
 assert.equal(attempts,2);
 setLow(false);mode='slow';
 const zip=await say();console.log(zip.target.name,zip.timing);
 assert.equal(zip.target.name,'ZipVoice');assert(zip.timing.edgeMs>=5900&&zip.timing.edgeMs<8000);
 mode='bad';
 const pair=await Promise.all([say(),say()]);
 assert.deepEqual(pair.map(v=>v.target.name).sort(),['ZipVoice','绿豆'].sort());
 console.log('PASS cancel / no resend / bad WAV / low RAM / timeout / busy');
 if(process.argv.includes('--idle')){
  await new Promise(r=>setTimeout(r,92500));assert.equal(tierState().zip,'standby');console.log('PASS idle');
  assert.equal((await say()).target.name,'ZipVoice');console.log('PASS wake');
 }
}finally{closeZip();globalThis.fetch=orig;os.freemem=free;syncBuiltinESMExports()}
