"""Offline four-step ZipVoice. Private stdio, one job at a time."""
import base64, io, json, os, re, subprocess, sys, wave
from pathlib import Path

root = Path(__file__).resolve().parent / 'data' / 'lily'
sys.path.insert(0, str(root / 'lib'))
import numpy as np
import sherpa_onnx as s

def render(text):
    if not text.strip() or len(text) > 1200:
        raise ValueError('length')
    pieces = []
    for line in re.findall(r'.{1,68}(?:[。！？；，、\s]|$)|.{1,69}', text, re.S):
        if not line.strip():
            continue
        y = model.generate(line.strip(), config)
        data = np.asarray(y.samples, dtype='<f4')
        if y.sample_rate != 24000 or not np.isfinite(data).all() or not data.size or np.max(abs(data)) < .01:
            raise ValueError('audio')
        tempo = .83 if any(w in line for w in ('晚安','慢慢','休息')) else .89 if '？' in line else .87
        out = subprocess.check_output([ffmpeg,'-v','error','-f','f32le','-ar','24000','-ac','1','-i','pipe:0',
            '-af',f'atempo={tempo},apad=pad_dur=0.12','-f','f32le','pipe:1'],input=data.tobytes(),
            creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0), timeout=8)
        a = np.frombuffer(out,dtype='<f4')
        pieces.append((a*(.93/max(.93,abs(a).max()))*32767).astype('<i2').tobytes())
    buf = io.BytesIO()
    with wave.open(buf,'wb') as f:
        f.setparams((1,2,24000,0,'NONE','NONE'))
        f.writeframes(b''.join(pieces))
    return base64.b64encode(buf.getvalue()).decode('ascii')

ffmpeg = sys.argv[1]
z = str(root/'model')+'/'
cfg = s.OfflineTtsZipvoiceModelConfig(tokens=z+'tokens.txt',encoder=z+'encoder.int8.onnx',
    decoder=z+'decoder.int8.onnx',lexicon=z+'lexicon.txt',data_dir=z+'espeak-ng-data',vocoder=z+'vocos_24khz.onnx')
model = s.OfflineTts(s.OfflineTtsConfig(model=s.OfflineTtsModelConfig(zipvoice=cfg,num_threads=5,provider='cpu')))
config = s.GenerationConfig()
config.reference_text = '要不要一起去散散步？'
with wave.open(str(root/'b.wav'),'rb') as f:
    assert (f.getnchannels(),f.getsampwidth(),f.getframerate()) == (1,2,24000)
    ref = np.frombuffer(f.readframes(f.getnframes()),dtype='<i2').astype('float32')/32768
config.reference_audio = ref
config.reference_sample_rate = 24000
config.num_steps = 4
config.speed = .96
for raw in sys.stdin.buffer:
    try:
        result = render(json.loads(raw))
    except Exception:
        result = 'ERROR'
    print(result, flush=True)
