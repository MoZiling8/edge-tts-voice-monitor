import {spawn, type ChildProcessWithoutNullStreams} from 'node:child_process';
import {existsSync,readFileSync} from 'node:fs';
import {freemem,cpus} from 'node:os';
import {join,isAbsolute} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const root=fileURLToPath(new URL('./data/lily/',import.meta.url));
const marker=join(root,'runtime.json');
const script=fileURLToPath(new URL('./zip-worker.py',import.meta.url));
let child:ChildProcessWithoutNullStreams|undefined;
let idle:ReturnType<typeof setTimeout>|undefined;
let busy=false, retry=0;
function sample(){
  let total=0,free=0;
  for(const {times:t} of cpus()){total+=t.user+t.nice+t.sys+t.idle+t.irq;free+=t.idle}
  return {total,free,at:Date.now()};
}
let prev=sample();
function overloaded(){
  const cur=sample(),last=prev;prev=cur;
  return freemem()<1200*1048576 || (cur.at-last.at>=250 && cur.total>last.total &&
    (cur.free-last.free)/(cur.total-last.total)<.08);
}
export function tierState(){
  if(!existsSync(marker))return undefined;
  return {zip:child?'running':retry>Date.now()?'cooldown':existsSync(join(root,'model/decoder.int8.onnx'))?'standby':'missing',
    green:existsSync(join(root,'lily.mjs'))&&existsSync(join(root,'web/models/lvdou.lvd'))?'installed':'missing'};
}
function stop(p=child){
  if(p && child===p){clearTimeout(idle);child=undefined;p.kill()}
}
export function closeZip(){stop()}
function generate(text:string,signal:AbortSignal){
  const started=!child;
  if(!child){
    const {python,ffmpeg}=JSON.parse(readFileSync(marker,'utf8').replace(/^\uFEFF/,''));
    if(![python,ffmpeg].every(p=>isAbsolute(p)&&existsSync(p)))throw Error('语音依赖未安装');
    const p=spawn(python,['-I','-u',script,ffmpeg],{windowsHide:true,cwd:root,
      env:{...process.env,OMP_NUM_THREADS:'3',OPENBLAS_NUM_THREADS:'1'}});
    child=p;
    p.stderr.resume();
    p.stdin.on('error',()=>stop(p));
    p.once('error',()=>stop(p));
    p.once('exit',()=>{if(child===p)child=undefined});
  }
  const p=child;
  clearTimeout(idle);
  return new Promise<{bytes:Buffer;started:boolean}>((resolve,reject)=>{
    let line='',done=false;
    const finish=(ok=false)=>{
      if(done)return;
      done=true;clearTimeout(timer);signal.removeEventListener('abort',abort);
      p.stdout.off('data',read);p.off('close',abort);p.off('error',abort);
      if(!ok){stop(p);reject(Error('ZipVoice 未完成'));return}
      idle=setTimeout(()=>stop(p),90000);idle.unref();
      resolve({bytes:Buffer.from(line.trim(),'base64'),started});
    };
    const abort=()=>finish();
    const read=(b:Buffer)=>{
      line+=b.toString('ascii');
      if(line.length>24000000)return abort();
      if(line.includes('\n'))finish(line.trim()!=='ERROR');
    };
    const timer=setTimeout(abort,Math.min(60000,(started?16000:9000)+text.length*115));
    p.once('close',abort);p.once('error',abort);p.stdout.on('data',read);
    signal.addEventListener('abort',abort,{once:true});
    if(signal.aborted)return abort();
    p.stdin.write(JSON.stringify(text)+'\n');
  });
}
let greenQueue=Promise.resolve();
export async function localSpeech(text:string,signal:AbortSignal,valid:(a:Buffer)=>boolean){
  signal.throwIfAborted();
  const start=Date.now();
  const engine=()=>import(pathToFileURL(join(root,'lily.mjs')).href);
  const high=overloaded();
  if(high&&!busy)stop();
  let reason=busy?'busy':high?'load':Date.now()<retry?'cooldown':'';
  if(!reason){
    busy=true;
    try{
      const normalized=await engine().then(m=>m.timeSpeech(text)).catch(()=>text);
      signal.throwIfAborted();
      const out=await generate(normalized,signal);
      signal.throwIfAborted();
      if(!valid(out.bytes))throw Error('invalid WAV');
      return {...out,name:'ZipVoice',reason:'',localMs:Date.now()-start};
    }catch{
      stop();signal.throwIfAborted();retry=Date.now()+30000;reason='zip-failed';
    }finally{busy=false}
  }
  const job=greenQueue.then(async()=>{
    const m=await engine();
    signal.throwIfAborted();
    const bytes=await m.speak(text,'lily');
    signal.throwIfAborted();
    if(!valid(bytes))throw Error('绿豆音频无效');
    return {bytes,started:false,name:'绿豆',reason,localMs:Date.now()-start};
  });
  greenQueue=job.then(()=>{},()=>{});
  return job;
}
