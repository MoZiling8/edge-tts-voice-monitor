param([Parameter(Mandatory)][string]$Root,[Parameter(Mandatory)][string]$Lab)
$ErrorActionPreference='Stop'
$dest=Join-Path $Root 'plugins/voice/data/lily'
if(Test-Path $dest){throw "Existing runtime: $dest"}
$z=Join-Path $Lab 'sherpa-onnx-zipvoice-distill-int8-zh-en-emilia'
$python=(Get-Command python.exe -CommandType Application|Select-Object -First 1).Source
$ff=(Get-Command ffmpeg.exe -CommandType Application|Select-Object -First 1).Source
& $python -I -c 'import numpy'
if($LASTEXITCODE){throw 'Python numpy missing'}
New-Item -ItemType Directory "$dest/model","$dest/lib"|Out-Null
Copy-Item "$Lab/tune1/b.wav","$Lab/tune1/lily.mjs","$Lab/tune1/web" $dest -Recurse
Copy-Item "$Lab/sh1/sherpa_onnx" "$dest/lib" -Recurse
Copy-Item "$z/encoder.int8.onnx","$z/decoder.int8.onnx","$z/lexicon.txt","$z/tokens.txt","$z/espeak-ng-data","$Lab/vocos_24khz.onnx" "$dest/model" -Recurse
@{python=$python;ffmpeg=$ff}|ConvertTo-Json|Set-Content "$dest/runtime.pending" -Encoding utf8
Rename-Item -LiteralPath "$dest/runtime.pending" -NewName runtime.json
