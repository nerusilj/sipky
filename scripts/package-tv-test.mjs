// Připraví kompletní Windows složku a ověřený statický receiver. ZIP se vytváří až po kontrole.
import {cp,mkdir,readFile,writeFile,readdir,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
const root=process.cwd(), version=JSON.parse(await readFile('package.json','utf8')).version;
if(!/^\d+\.\d+\.\d+$/.test(version))throw Error('Neplatná verze.');
const windows=path.join(root,'outputs/windows',version),tv=path.join(root,'outputs/tv',version,'tv-release'),out=path.join(root,'outputs/release-tv',version);
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
async function files(dir,prefix=''){const result=[];for(const e of await readdir(dir,{withFileTypes:true})){const name=prefix+e.name;if(e.isDirectory())result.push(...await files(path.join(dir,e.name),name+'/'));else if(e.isFile())result.push(name);}return result.sort();}
const sourceCommit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
await mkdir(windows,{recursive:true});await mkdir(tv,{recursive:true});await mkdir(out,{recursive:true});
await cp('src-tauri/target/debug/sipky.exe',path.join(windows,'sipky.exe'));
await cp('src-tauri/tts-runtime',path.join(windows,'tts'),{recursive:true,filter:file=>!file.split(path.sep).some(p=>p==='__pycache__'||p.endsWith('.pyc'))});
await cp('public/sounds',path.join(windows,'sounds'),{recursive:true});
for(const [a,b]of [['player-speech-worker.py','worker.py'],['speech_engine.py','speech_engine.py'],['supertonic_backend.py','supertonic_backend.py']]){
 if(sha(await readFile('scripts/'+a))!==sha(await readFile(path.join(windows,'tts',b))))throw Error('Zastaralý hlasatel: '+b);
}
for(const required of ['python.exe','worker.py','assets/onnx/duration_predictor.onnx','assets/voice_styles/F1.json','assets/voice_styles/M1.json'])await stat(path.join(windows,'tts',required));
for(const name of (await files(path.join(windows,'sounds'))).filter(x=>x.endsWith('.wav'))){const wav=await readFile(path.join(windows,'sounds',name));if(wav.length<44||wav.toString('ascii',0,4)!=='RIFF'||wav.toString('ascii',8,12)!=='WAVE')throw Error('Neplatný WAV '+name);}
await cp('dist-cast',tv,{recursive:true});await cp(path.join(tv,'receiver.html'),path.join(tv,'index.html'));
const build={version,sourceCommit,builtAt:new Date().toISOString(),kind:'windows-and-chromecast-test'};
await writeFile(path.join(tv,'BUILD.json'),JSON.stringify(build,null,2)+'\n');
await writeFile(path.join(windows,'SPUSTENI.txt'),`Šipky ${version} — zkušební Windows + TV vydání\n\nSpusťte sipky.exe z této složky. Zachovejte sounds a tts. Node.js ani Vite nejsou potřeba.\nPro TV použijte Domů → Připojit k TV; po aktualizaci odpojte a znovu připojte Chromecast.\nVyžaduje Microsoft Edge WebView2 Runtime.\n\nZdroj: ${sourceCommit}\n`);
for(const [dir,filename]of [[tv,'SHA256SUMS'],[windows,'SHA256SUMS.txt']]){
 const records=[];for(const name of (await files(dir)).filter(n=>n!==filename)){const bytes=await readFile(path.join(dir,name));records.push(`${sha(bytes)}  ${name}`);}await writeFile(path.join(dir,filename),records.join('\n')+'\n');
}
const manifest={...build,windowsDirectory:path.relative(root,windows).replaceAll('\\','/'),tvDirectory:path.relative(root,tv).replaceAll('\\','/'),windowsFiles:(await files(windows)).length,tvFiles:(await files(tv)).length,executableSha256:sha(await readFile(path.join(windows,'sipky.exe'))),tvBuildSha256:sha(await readFile(path.join(tv,'BUILD.json')))};
await writeFile(path.join(out,'release-manifest.json'),JSON.stringify(manifest,null,2)+'\n');console.log(JSON.stringify(manifest));
