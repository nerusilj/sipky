import Toggle from './Toggle.tsx';
import {setTelevisionSoundEnabled,useTelevisionSoundEnabled,useSoundEnabled} from '../settings.ts';
import {useTelevisionAudioStatus} from '../caller/televisionAudio.ts';

export default function TelevisionSoundControl(){
  const enabled=useTelevisionSoundEnabled(),sound=useSoundEnabled(),status=useTelevisionAudioStatus();
  const message=status.last==='preparing'?'Připravuji zvuk pro TV.':status.last==='handled'?'TV převzala poslední zvuk.':status.last==='fallback'?'TV poslední zvuk nepřevzala; použije se počítač.':status.last==='cancelled'?'Poslední zvuk byl zrušený.':'Zvuk zatím nebyl předaný.';
  return <div className="tv-sound-control"><Toggle checked={enabled} onChange={setTelevisionSoundEnabled}>Zvuk v TV</Toggle>
    <p className="small muted">{!sound?'Zvuk vypnutý':enabled&&status.connected?'Výstup: TV · při odmítnutí počítač':'Výstup: počítač'}</p>
    {status.connected&&<p className="small muted">{message} Potvrzení TV neověřuje slyšitelnou kvalitu.</p>}
  </div>;
}
