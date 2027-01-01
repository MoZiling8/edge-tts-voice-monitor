import fs from 'node:fs';
import {setReader,toReading,say,PLAIN,SR} from './web/js/engine.js';
setReader(async u=>{
 const file=u.split('?')[0];
 if(!/^\.\/(?:models\/)?[\w-]+\.(wasm|zg2u|lvd)$/.test(file))throw Error('unexpected model path');
 return new Uint8Array(fs.readFileSync(new URL('./web/'+file,import.meta.url)));
});
const digit='零一二三四五六七八九';
const num=n=>n<10?digit[n]:(n<20?'':digit[Math.floor(n/10)])+'十'+(n%10?digit[n%10]:'');
const pad=n=>(n<10?'零':'')+num(n);
const clock=(h,m,s)=>{
 if(h>24||m>59||s>59||h===24&&(m||s))return null;
 return (h===2?'两':num(h))+'点'+(s!=null?(m?pad(m):'零')+'分'+(s?pad(s):'零')+'秒':m===0?'整':m===30?'半':pad(m)+'分');
};
export function timeSpeech(text){
 return text.replace(/(?:https?|ftp):\/\/[^\s，。！？]+|(?<![\d０-９.])(?<![\d０-９][:：])([0-9０-９]{1,2})[:：]([0-9０-９]{2})(?:[:：]([0-9０-９]{2}))?(?![0-9０-９:：]|\.\d)|(?<!\d)(\d{1,2})点(\d{2})分(?:([0-5]\d)秒)?/gu,
 (v,h,m,s,a,b,c,i,raw)=>{
  if(!h&&!a)return v;
  const pre=raw.slice(Math.max(0,i-18),i),post=raw.slice(i+v.length);
  if(/(?:\d+:|\d+：)$/.test(pre)||/(?:比分|比例|配比|比值|赔率|端口|版本|战胜|时长|进度|耗时|用时|倒计时|视频第|localhost|比分为)[是为到：:\s]*$/i.test(pre)||/^(?:战胜|获胜|落败|的比分|的比例)/.test(post))return v;
  const n=x=>Number(x.normalize('NFKC'));
  return clock(n(h??a),n(m??b),s||c?n(s??c):undefined)??v;
 });
}
const voices={
 soft:{pitch:.65,tract:1.018,range:1.14,speed:.95,air:1.13,cord:.97},
 bright:{pitch:1.55,tract:1.05,range:1.27,speed:1.02,air:1.06,cord:1},
 warm:{pitch:-.35,tract:.995,range:1.1,speed:.91,air:1.22,cord:.96}
};
export async function readingOf(unit){
 let reading=await toReading(unit);
 // Align Han characters to syllables before correcting 间. Never alter 实践 or 事件.
 const chars=unit.match(/\p{Script=Han}/gu)??[];
 const syllables=reading.match(/[a-zü:]+[1-5]/gi)??[];
 if(unit.includes('时间')&&syllables.length===chars.length){
  let i=-1;
  reading=reading.replace(/[a-zü:]+[1-5]/gi,p=>{i++;return chars[i-1]==='时'&&chars[i]==='间'&&p==='jian4'?'jian1':p});
 }
 return reading;
}
export async function render(raw,style='lily'){
 if(!['lv','lily',...Object.keys(voices)].includes(style))throw Error('invalid voice');
 const text=style==='lv'?raw:timeSpeech(raw);
 if(style==='lv')return (await say(await toReading(text),PLAIN)).pcm;
 const parts=[];
 for(const unit of text.match(/[^。！？!?；\n]+[。！？!?；\n]*/gu)??[]){
  const v={...PLAIN,...voices[style==='lily'?'soft':style]};
  if(style==='lily'){
   if(/[?？]/.test(unit)){v.pitch+=.3;v.range=1.23;v.speed=.98;v.tail=1.05}
   else if(/晚安|休息|辛苦|没关系|别急/.test(unit)){v.pitch-=.42;v.speed=.925;v.air=1.18;v.tail=-.65}
   else if(/[!！]/.test(unit)){v.pitch+=.48;v.speed=.98;v.range=1.22;v.tail=.45}
   if(/点(?:半|整|[零一二三四五六七八九十]+分)/.test(unit)){v.range=1.06;v.speed=.94;v.tail=0}
  }
  const r=await say(await readingOf(unit),v);if(!r)continue;
  if(parts.length)parts.push(new Float32Array(Math.round(SR*(style==='lily'?.32:.255))));
  parts.push(r.pcm);
 }
 if(!parts.length)throw Error('no speech');
 const pcm=new Float32Array(parts.reduce((n,x)=>n+x.length,0)+Math.round(.12*SR));let at=0;
 for(const part of parts){pcm.set(part,at);at+=part.length}return pcm;
}
function wav(p){
 let h=Buffer.alloc(44+p.length*2);h.write('RIFF');h.writeUInt32LE(h.length-8,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(1,22);h.writeUInt32LE(24000,24);h.writeUInt32LE(48000,28);h.writeUInt16LE(2,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(p.length*2,40);
 p.forEach((v,i)=>h.writeInt16LE(Math.round(Math.min(1,Math.max(-1,v))*32767),44+2*i));return h
}
export async function speak(text,style='lily'){return wav(await render(text,style))}
