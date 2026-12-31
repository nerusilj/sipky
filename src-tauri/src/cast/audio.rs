use std::{collections::{HashMap, VecDeque}, sync::Arc, time::Duration};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use ring::digest;
use tokio::{io::{AsyncRead, AsyncWrite}, sync::oneshot, time::Instant};
use super::channel::{Channel, NS_SCOREBOARD};

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "lowercase", deny_unknown_fields)]
pub enum Source {
    File { path: String },
    Wav { data: String },
    Asset { key: String, data: Option<String> },
    Wheel { #[serde(rename = "offsetMs")] offset_ms: f64 },
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Request {
    pub id: String, channel: String, source: Source, duration_ms: Option<f64>,
    #[serde(default)] preload: bool,
}
#[derive(Debug, Serialize)]
#[serde(untagged)]
// Běžné přehrání zachovává původní bool. Missing je pouze chybějící
// nativní záznam před jakýmkoli odesláním na TV, nikdy chyba přehrávání.
pub enum Reply { Handled(bool), Missing { missing: bool } }
impl From<bool> for Reply { fn from(value: bool) -> Self { Self::Handled(value) } }
impl Reply { #[cfg(test)] fn handled(self) -> bool { matches!(self, Self::Handled(true)) } }
pub enum Command { Play(Request, oneshot::Sender<Reply>), Cancel(String) }
const ASSET_BYTES: usize = 8 * 1024 * 1024;
const ASSET_ENTRIES: usize = 64;
// Jedna cache na relaci. Arc sdílí stejná data i hash s čekajícím TV
// fallbackem; záznam se nesmí změnit pod již použitým klíčem.
struct Asset { data: String, hash: String }
impl Asset {
    fn new(data: String, hash: bool) -> Self {
        let hash = if hash { digest::digest(&digest::SHA256, data.as_bytes()).as_ref().iter().map(|b| format!("{b:02x}")).collect() } else { String::new() };
        Self { data, hash }
    }
}
#[derive(Default)]
struct Assets { items: VecDeque<(String, Arc<Asset>)>, bytes: usize }
impl Assets {
    fn resolve(&mut self, key: String, data: Option<String>) -> Result<Option<Arc<Asset>>, ()> {
        if let Some(index) = self.items.iter().position(|(id, _)| id == &key) {
            if data.as_ref().is_some_and(|data| data != &self.items[index].1.data) { return Err(()); }
            let entry = self.items.remove(index).unwrap();
            let asset = entry.1.clone(); self.items.push_back(entry); return Ok(Some(asset));
        }
        let Some(data) = data else { return Ok(None); };
        if data.len() > ASSET_BYTES { return Err(()); }
        let asset = Arc::new(Asset::new(data, true));
        while self.items.len() >= ASSET_ENTRIES || self.bytes + asset.data.len() > ASSET_BYTES {
            let (_, oldest) = self.items.pop_front().unwrap(); self.bytes -= oldest.data.len();
        }
        self.bytes += asset.data.len(); self.items.push_back((key, asset.clone())); Ok(Some(asset))
    }
}
struct Pending {
    started: bool, at: Instant, reply: oneshot::Sender<Reply>, preload: bool,
    key: Option<String>, resend: Option<Arc<Asset>>, payload: Value,
}
#[derive(Default)]
pub struct Relay { pending: HashMap<String, Pending>, cache_supported: bool, known: VecDeque<String>, assets: Assets }

pub fn valid_id(id: &str) -> bool { !id.is_empty() && id.len() <= 64 && id.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'-') }
fn valid_path(path: &str) -> bool {
    let parts: Vec<_> = path.split('/').collect();
    match parts.as_slice() {
        ["", "sounds", "game", file] => matches!(*file, "bust.wav" | "miss.wav" | "applause.wav" | "shooter-hit.wav"),
        ["", "sounds", "cs", voice, kind, file] if matches!(*voice, "eliska" | "martin") => match *kind {
            "fun" => matches!(*file, "gameon.wav" | "ambrozovina.wav"), "target" => *file == "bull.wav",
            "score" => file.strip_suffix(".wav").and_then(|n| n.parse::<u16>().ok()).is_some_and(|n| n <= 180 && *file == format!("{n}.wav")),
            _ => false,
        }, _ => false,
    }
}
impl Request {
    pub fn valid(&self) -> bool {
        valid_id(&self.id) && matches!(self.channel.as_str(), "caller" | "checkout" | "wheel")
            && self.duration_ms.map_or(true, |ms| ms.is_finite() && ms > 0.0 && ms <= 15000.0)
            && (!self.preload || self.duration_ms.is_none() && !matches!(self.source, Source::Wheel { .. }))
            && match &self.source {
                Source::File { path } => valid_path(path),
                Source::Wheel { offset_ms } => offset_ms.is_finite() && *offset_ms >= 0.0 && *offset_ms <= 1600.0,
                Source::Wav { data } => valid_data(data),
                Source::Asset { key, data } => valid_id(key) && data.as_ref().map_or(true, |data| valid_data(data)),
            }
    }
}
fn valid_data(data: &str) -> bool { !data.is_empty() && data.len() <= 2_800_000 && data.bytes().all(|c| c.is_ascii_alphanumeric() || matches!(c, b'+' | b'/' | b'=')) }
async fn send_chunks<T: AsyncRead + AsyncWrite + Unpin>(channel: &mut Channel<T>, destination: &str, id: &str, data: &str) -> Result<(), String> {
    let total = (data.len() + 23999) / 24000;
    for (index, chunk) in data.as_bytes().chunks(24000).enumerate() {
        channel.send(destination, NS_SCOREBOARD, json!({"v":1,"type":"audio-data","id":id,"index":index,"total":total,"data":std::str::from_utf8(chunk).unwrap()})).await?;
    }
    Ok(())
}
impl Relay {
    pub fn set_cache_support(&mut self, supported: bool) { self.cache_supported = supported; if !supported { self.known.clear(); } }
    pub async fn command<T: AsyncRead + AsyncWrite + Unpin>(&mut self, command: Command, supported: bool, channel: &mut Channel<T>, destination: &str) -> Result<(), String> {
        match command {
            Command::Cancel(id) => {
                if let Some(pending) = self.pending.remove(&id) { let _ = pending.reply.send(true.into()); }
                channel.send(destination, NS_SCOREBOARD, json!({"v":1,"type":"audio-cancel","id":id})).await?;
            }
            Command::Play(request, reply) => {
                if !supported || request.preload && !self.cache_supported || self.pending.len() >= 8 || self.pending.contains_key(&request.id) { let _ = reply.send(false.into()); return Ok(()); }
                let mut key = None; let mut resend = None;
                let source = match request.source {
                    Source::File { path } => json!({"kind":"file","path":path}),
                    Source::Wheel { offset_ms } => json!({"kind":"wheel","offsetMs":offset_ms}),
                    source @ (Source::Wav { .. } | Source::Asset { .. }) => {
                        let asset = match source {
                            Source::Wav { data } => Arc::new(Asset::new(data, self.cache_supported)),
                            Source::Asset { key, data } => match self.assets.resolve(key, data) {
                                Ok(Some(asset)) => asset,
                                Ok(None) => { let _ = reply.send(Reply::Missing { missing:true }); return Ok(()); }
                                Err(()) => { let _ = reply.send(false.into()); return Ok(()); }
                            },
                            _ => unreachable!(),
                        };
                        if self.cache_supported {
                            let retained: usize = self.pending.values().filter_map(|p| p.resend.as_ref()).map(|asset| asset.data.len()).sum();
                            let cached = self.known.contains(&asset.hash) && retained + asset.data.len() <= ASSET_BYTES;
                            key = Some(asset.hash.clone());
                            if cached { let source = json!({"kind":"cached","key":asset.hash}); resend = Some(asset); source }
                            else { send_chunks(channel, destination, &request.id, &asset.data).await?; json!({"kind":"wav","key":asset.hash}) }
                        } else { send_chunks(channel, destination, &request.id, &asset.data).await?; json!({"kind":"wav"}) }
                    }
                };
                let mut payload = json!({"v":1,"type":if request.preload {"audio-prepare"} else {"audio"},"id":request.id,"channel":request.channel,"source":source});
                if let Some(duration) = request.duration_ms { payload["durationMs"] = duration.into(); }
                self.pending.insert(request.id, Pending { started:false, at:Instant::now(), reply, preload:request.preload, key, resend, payload:payload.clone() });
                channel.send(destination, NS_SCOREBOARD, payload).await?;
            }
        }
        Ok(())
    }
    pub fn receive(&mut self, message: &Value) -> Option<String> {
        let id = message["id"].as_str()?;
        let pending = self.pending.get_mut(id)?;
        let state = message["state"].as_str()?;
        if state == "missing" && !pending.started { return Some(id.into()); }
        if state == "started" && !pending.preload || state == "ready" && pending.preload {
            if let Some(key) = &pending.key {
                self.known.retain(|entry| entry != key);
                if message["cached"] == true { self.known.push_back(key.clone()); }
                while self.known.len() > 64 { self.known.pop_front(); }
            }
        }
        match state {
            "started" if !pending.preload => { pending.started = true; pending.at = Instant::now(); pending.resend = None; }
            "ready" if pending.preload => { let pending = self.pending.remove(id).unwrap(); let _ = pending.reply.send(true.into()); }
            "ended" | "cancelled" | "failed" => {
                let pending = self.pending.remove(id).unwrap();
                let handled = pending.started || state != "failed"; let _ = pending.reply.send(handled.into());
            }
            _ => (),
        }
        None
    }
    pub async fn resend<T: AsyncRead + AsyncWrite + Unpin>(&mut self, id: &str, channel: &mut Channel<T>, destination: &str) -> Result<(), String> {
        let Some(pending) = self.pending.get_mut(id) else { return Ok(()); };
        let Some(asset) = pending.resend.take() else { let pending = self.pending.remove(id).unwrap(); let _ = pending.reply.send(false.into()); return Ok(()); };
        if let Some(key) = &pending.key { self.known.retain(|entry| entry != key); }
        pending.payload["source"] = json!({"kind":"wav","key":pending.key}); pending.at = Instant::now();
        send_chunks(channel, destination, id, &asset.data).await?;
        channel.send(destination, NS_SCOREBOARD, pending.payload.clone()).await
    }
    pub async fn expire<T: AsyncRead + AsyncWrite + Unpin>(&mut self, channel: &mut Channel<T>, destination: &str) -> Result<(), String> {
        let expired: Vec<_> = self.pending.iter().filter(|(_, pending)| pending.at.elapsed() > Duration::from_secs(if pending.started { 18 } else { 3 })).map(|(id, _)| id.clone()).collect();
        for id in expired {
            let pending = self.pending.remove(&id).unwrap();
            channel.send(destination, NS_SCOREBOARD, json!({"v":1,"type":"audio-cancel","id":id})).await?;
            let _ = pending.reply.send(pending.started.into());
        }
        Ok(())
    }
}
impl Drop for Relay { fn drop(&mut self) { for (_, pending) in self.pending.drain() { let _ = pending.reply.send(pending.started.into()); } } }
#[cfg(test)]
mod tests {
    use super::*;

    fn asset_request(id: &str, data: Option<&str>) -> Request {
        serde_json::from_value(json!({"id":id,"channel":"caller","source":{"kind":"asset","key":"blob-1","data":data}})).unwrap()
    }
    #[test]
    fn native_asset_cache_reuses_bytes_hash_and_has_lru_byte_and_item_bounds() {
        let mut assets = Assets::default();
        let first = assets.resolve("a".into(), Some("AAAA".into())).unwrap().unwrap();
        let hit = assets.resolve("a".into(), None).unwrap().unwrap();
        assert!(Arc::ptr_eq(&first, &hit), "žádná nová kopie WAV nebo přepočet hash");
        assert_eq!(first.hash.len(), 64); assert_eq!(assets.bytes, 4);
        assert!(assets.resolve("a".into(), Some("BBBB".into())).is_err(), "obsah klíče je neměnný");
        assert_eq!(assets.resolve("a".into(), None).unwrap().unwrap().data, "AAAA");
        for i in 0..63 { assets.resolve(format!("entry-{i}"), Some("BBBB".into())).unwrap(); }
        assets.resolve("a".into(), None).unwrap(); assets.resolve("new".into(), Some("CCCC".into())).unwrap();
        assert_eq!(assets.items.len(), 64); assert!(assets.resolve("entry-0".into(), None).unwrap().is_none());
        assert!(Arc::ptr_eq(&first, &assets.resolve("a".into(), None).unwrap().unwrap()));
        for i in 0..3 { assets.resolve(format!("large-{i}"), Some("A".repeat(2_800_000))).unwrap(); }
        assert_eq!(assets.items.len(), 2); assert_eq!(assets.bytes, 5_600_000); assert!(assets.bytes <= ASSET_BYTES);
        assert!(assets.resolve("large-0".into(), None).unwrap().is_none());
        let weak = Arc::downgrade(&assets.items[0].1); drop(assets); assert!(weak.upgrade().is_none(), "konec relace uvolní cache");
    }

    #[test]
    fn native_asset_protocol_validates_and_preserves_legacy_boolean_replies() {
        assert!(asset_request("upload", Some("AAAA")).valid()); assert!(asset_request("reference", None).valid());
        for source in [json!({"kind":"asset","key":"../bad"}), json!({"kind":"asset","key":"good","data":""}), json!({"kind":"asset","key":"good","data":"!"}), json!({"kind":"asset","key":"good","data":"A".repeat(2_800_001)})] {
            let request: Request = serde_json::from_value(json!({"id":"a","channel":"caller","source":source})).unwrap(); assert!(!request.valid());
        }
        assert_eq!(serde_json::to_value(Reply::from(true)).unwrap(), json!(true));
        assert_eq!(serde_json::to_value(Reply::from(false)).unwrap(), json!(false));
        assert_eq!(serde_json::to_value(Reply::Missing { missing:true }).unwrap(), json!({"missing":true}));
    }

    #[tokio::test]
    async fn native_miss_has_no_tv_side_effect_and_same_id_can_upload_once() {
        let (sender, receiver) = tokio::io::duplex(8192);
        let mut channel = Channel::new(sender, "sender".into()); let mut receiver = Channel::new(receiver, "tv".into());
        let mut relay = Relay::default(); relay.set_cache_support(true);
        let (reply, completed) = oneshot::channel(); relay.command(Command::Play(asset_request("name", None), reply), true, &mut channel, "tv").await.unwrap();
        assert!(matches!(completed.await.unwrap(), Reply::Missing { missing:true })); assert!(relay.pending.is_empty());
        assert!(tokio::time::timeout(Duration::from_millis(10), receiver.receive()).await.is_err());
        let (reply, completed) = oneshot::channel(); relay.command(Command::Play(asset_request("name", Some("AAAA")), reply), true, &mut channel, "tv").await.unwrap();
        assert_eq!(receiver.receive().await.unwrap().payload().unwrap()["data"], "AAAA");
        let play = receiver.receive().await.unwrap().payload().unwrap(); assert_eq!(play["source"]["kind"], "wav");
        let asset = relay.assets.resolve("blob-1".into(), None).unwrap().unwrap();
        assert_eq!(play["source"]["key"], asset.hash);
        relay.receive(&json!({"id":"name","state":"started","cached":true})); relay.receive(&json!({"id":"name","state":"ended"})); assert!(completed.await.unwrap().handled());
        let (reply, completed) = oneshot::channel(); relay.command(Command::Play(asset_request("repeat", None), reply), true, &mut channel, "tv").await.unwrap();
        assert_eq!(receiver.receive().await.unwrap().payload().unwrap()["source"], json!({"kind":"cached","key":asset.hash}));
        let pinned = relay.pending["repeat"].resend.as_ref().unwrap(); assert!(Arc::ptr_eq(pinned, &asset));
        relay.assets = Assets::default(); // Vyřazení native cache nesmí rozbít už odeslaný odkaz na TV.
        let id = relay.receive(&json!({"id":"repeat","state":"missing"})).unwrap(); relay.resend(&id, &mut channel, "tv").await.unwrap();
        assert_eq!(receiver.receive().await.unwrap().payload().unwrap()["data"], "AAAA");
        assert_eq!(receiver.receive().await.unwrap().payload().unwrap()["id"], "repeat");
        relay.receive(&json!({"id":"repeat","state":"started","cached":true})); relay.receive(&json!({"id":"repeat","state":"ended"})); assert!(completed.await.unwrap().handled());
        let (reply, completed) = oneshot::channel(); relay.command(Command::Play(asset_request("later", None), reply), true, &mut channel, "tv").await.unwrap();
        assert!(matches!(completed.await.unwrap(), Reply::Missing { missing:true })); assert!(relay.pending.is_empty());
        let mut reconnected = Relay::default(); reconnected.set_cache_support(true);
        let (reply, completed) = oneshot::channel(); reconnected.command(Command::Play(asset_request("reconnect", None), reply), true, &mut channel, "tv").await.unwrap();
        assert!(matches!(completed.await.unwrap(), Reply::Missing { missing:true }));
    }

    #[tokio::test]
    async fn native_references_work_with_old_tv_without_changing_legacy_wav_wire() {
        let (sender, receiver) = tokio::io::duplex(8192);
        let mut channel = Channel::new(sender, "sender".into()); let mut receiver = Channel::new(receiver, "tv".into());
        let mut relay = Relay::default(); let mut first: Option<Arc<Asset>> = None;
        for (id, data) in [("upload",Some("AAAA")),("reference",None)] {
            let (reply, completed) = oneshot::channel(); relay.command(Command::Play(asset_request(id, data), reply), true, &mut channel, "tv").await.unwrap();
            let asset = relay.assets.resolve("blob-1".into(), None).unwrap().unwrap();
            if let Some(first) = &first { assert!(Arc::ptr_eq(first, &asset)); } else { first = Some(asset); }
            assert_eq!(receiver.receive().await.unwrap().payload().unwrap()["data"], "AAAA");
            assert_eq!(receiver.receive().await.unwrap().payload().unwrap()["source"], json!({"kind":"wav"}));
            relay.receive(&json!({"id":id,"state":"ended"})); assert!(completed.await.unwrap().handled());
        }
    }

    fn name(id: &str, preload: bool) -> Request {
        Request { id:id.into(), channel:"caller".into(), source:Source::Wav { data:"AAAA".into() }, duration_ms:None, preload }
    }
    #[tokio::test]
    async fn acknowledged_cache_references_retry_once_and_reconnect_starts_empty() {
        let (sender, receiver) = tokio::io::duplex(8192);
        let mut channel = Channel::new(sender, "sender".into());
        let mut receiver = Channel::new(receiver, "tv".into());
        let mut relay = Relay::default(); relay.set_cache_support(true);
        let (reply, completed) = oneshot::channel();
        relay.command(Command::Play(name("warm", true), reply), true, &mut channel, "tv").await.unwrap();
        assert_eq!(receiver.receive().await.unwrap().payload().unwrap()["type"], "audio-data");
        let warm = receiver.receive().await.unwrap().payload().unwrap();
        assert_eq!(warm["type"], "audio-prepare"); let key = warm["source"]["key"].as_str().unwrap().to_string(); assert_eq!(key.len(), 64);
        assert!(relay.known.is_empty(), "odeslání samo o sobě nepotvrzuje cache");
        relay.receive(&json!({"id":"warm","state":"ready","cached":true})); assert!(completed.await.unwrap().handled());
        assert_eq!(relay.known.len(), 1);
        let (reply, mut completed) = oneshot::channel();
        relay.command(Command::Play(name("play", false), reply), true, &mut channel, "tv").await.unwrap();
        let cached = receiver.receive().await.unwrap().payload().unwrap();
        assert_eq!(cached["type"], "audio"); assert_eq!(cached["source"], json!({"kind":"cached","key":key}));
        let retry = relay.receive(&json!({"id":"play","state":"missing"})).unwrap(); assert_eq!(retry, "play");
        relay.resend(&retry, &mut channel, "tv").await.unwrap();
        let data = receiver.receive().await.unwrap().payload().unwrap(); assert_eq!(data["data"], "AAAA");
        let replay = receiver.receive().await.unwrap().payload().unwrap(); assert_eq!(replay["id"], "play"); assert_eq!(replay["source"], json!({"kind":"wav","key":key}));
        assert!(relay.known.is_empty()); assert!(completed.try_recv().is_err());
        relay.receive(&json!({"id":"play","state":"started","cached":true}));
        assert!(relay.receive(&json!({"id":"play","state":"missing"})).is_none(), "již spuštěný zvuk se neopakuje");
        relay.receive(&json!({"id":"play","state":"ended"})); assert!(completed.await.unwrap().handled());
        let (reply, completed) = oneshot::channel();
        relay.command(Command::Play(name("fail", false), reply), true, &mut channel, "tv").await.unwrap(); receiver.receive().await.unwrap();
        relay.resend("fail", &mut channel, "tv").await.unwrap(); receiver.receive().await.unwrap(); receiver.receive().await.unwrap();
        relay.resend("fail", &mut channel, "tv").await.unwrap(); assert!(!completed.await.unwrap().handled(), "plný přenos se neopakuje donekonečna");
        let mut reconnected = Relay::default(); reconnected.set_cache_support(true);
        let (reply, _completed) = oneshot::channel(); reconnected.command(Command::Play(name("reconnect", false), reply), true, &mut channel, "tv").await.unwrap();
        assert_eq!(receiver.receive().await.unwrap().payload().unwrap()["type"], "audio-data"); receiver.receive().await.unwrap();
    }

    #[tokio::test]
    async fn old_receiver_gets_legacy_wav_and_no_preload() {
        let (sender, receiver) = tokio::io::duplex(8192);
        let mut channel = Channel::new(sender, "sender".into()); let mut receiver = Channel::new(receiver, "tv".into());
        let mut relay = Relay::default();
        let (reply, completed) = oneshot::channel(); relay.command(Command::Play(name("warm", true), reply), true, &mut channel, "tv").await.unwrap(); assert!(!completed.await.unwrap().handled());
        for id in ["one", "two"] {
            let (reply, completed) = oneshot::channel(); relay.command(Command::Play(name(id, false), reply), true, &mut channel, "tv").await.unwrap();
            assert_eq!(receiver.receive().await.unwrap().payload().unwrap()["type"], "audio-data");
            assert_eq!(receiver.receive().await.unwrap().payload().unwrap()["source"], json!({"kind":"wav"}));
            relay.receive(&json!({"id":id,"state":"started","cached":true})); relay.receive(&json!({"id":id,"state":"ended"})); assert!(completed.await.unwrap().handled());
        }
    }

    #[test]
    fn preload_validation_and_confirmed_key_limit() {
        let mut request = name("warm", true); assert!(request.valid()); request.duration_ms = Some(100.0); assert!(!request.valid());
        request.duration_ms = None; request.source = Source::Wheel { offset_ms:0.0 }; assert!(!request.valid());
        let mut relay = Relay::default(); relay.set_cache_support(true);
        for i in 0..70 {
            let id = i.to_string(); let (reply, _) = oneshot::channel();
            relay.pending.insert(id.clone(), Pending { started:false, at:Instant::now(), reply, preload:true, key:Some(id.clone()), resend:None, payload:Value::Null });
            relay.receive(&json!({"id":id,"state":"ready","cached":true}));
        }
        assert_eq!(relay.known.len(), 64); assert_eq!(relay.known.front().unwrap(), "6");
        relay.set_cache_support(false); assert!(relay.known.is_empty());
    }
    #[test]
    fn bounded_recordings_and_no_arbitrary_urls() {
        for path in ["/sounds/cs/eliska/score/20.wav", "/sounds/cs/martin/target/bull.wav", "/sounds/game/shooter-hit.wav"] { assert!(valid_path(path)); }
        for path in ["https://example.com/a.wav", "/sounds/cs/../secret.wav", "/sounds/cs/martin/score/181.wav", "/sounds/cs/eliska/score/01.wav"] { assert!(!valid_path(path)); }
        assert!(valid_id("match-123")); assert!(!valid_id("../secret"));
        let precise: Request = serde_json::from_value(json!({"id":"wheel","channel":"wheel","source":{"kind":"wheel","offsetMs":3.25}})).unwrap();
        assert!(precise.valid());
    }
    #[tokio::test]
    async fn completion_cancellation_and_old_receivers() {
        let (sender, receiver) = tokio::io::duplex(8192);
        let mut channel = Channel::new(sender, "sender".into());
        let mut receiver = Channel::new(receiver, "tv".into());
        let mut relay = Relay::default();
        let make = |id: &str| Request { id:id.into(), channel:"caller".into(), source:Source::File {path:"/sounds/cs/eliska/score/8.wav".into()}, duration_ms:None, preload:false };
        let (send, receive) = oneshot::channel(); relay.command(Command::Play(make("old"), send), false, &mut channel, "tv").await.unwrap(); assert!(!receive.await.unwrap().handled());
        let (send, mut receive) = oneshot::channel(); relay.command(Command::Play(make("new"), send), true, &mut channel, "tv").await.unwrap();
        assert_eq!(receiver.receive().await.unwrap().payload().unwrap()["type"], "audio"); assert!(receive.try_recv().is_err());
        relay.receive(&json!({"id":"new","state":"started"})); assert!(receive.try_recv().is_err());
        relay.receive(&json!({"id":"new","state":"ended"})); assert!(receive.await.unwrap().handled());
        let (send, receive) = oneshot::channel(); relay.command(Command::Play(make("cancel"), send), true, &mut channel, "tv").await.unwrap();
        receiver.receive().await.unwrap(); relay.command(Command::Cancel("cancel".into()), true, &mut channel, "tv").await.unwrap();
        assert_eq!(receiver.receive().await.unwrap().payload().unwrap()["type"], "audio-cancel"); assert!(receive.await.unwrap().handled());
    }

    #[tokio::test]
    async fn chunks_stay_below_cast_limit_and_optional_duration_is_not_null() {
        let (sender, receiver) = tokio::io::duplex(128 * 1024);
        let mut channel = Channel::new(sender, "sender".into());
        let mut receiver = Channel::new(receiver, "tv".into());
        let mut relay = Relay::default();
        let (reply, _completed) = oneshot::channel();
        let request = Request { id:"name".into(), channel:"caller".into(), source:Source::Wav { data:"A".repeat(60000) }, duration_ms:None, preload:false };
        relay.command(Command::Play(request, reply), true, &mut channel, "tv").await.unwrap();
        for i in 0..3 {
            let frame = receiver.receive().await.unwrap().payload().unwrap();
            assert_eq!(frame["index"], i); assert_eq!(frame["total"], 3);
            assert!(frame.to_string().len() < 25000);
        }
        let play = receiver.receive().await.unwrap().payload().unwrap();
        assert_eq!(play["source"], json!({"kind":"wav"}));
        assert!(play.get("durationMs").is_none());
    }

    #[tokio::test]
    async fn missing_start_falls_back_but_already_started_audio_never_repeats_on_pc() {
        let (sender, receiver) = tokio::io::duplex(8192);
        let mut channel = Channel::new(sender, "sender".into());
        let mut receiver = Channel::new(receiver, "tv".into());
        let mut relay = Relay::default();
        for started in [false, true] {
            let (reply, completed) = oneshot::channel();
            let id = if started { "started" } else { "silent" };
            let request = Request { id:id.into(), channel:"caller".into(), source:Source::File {path:"/sounds/cs/eliska/score/8.wav".into()}, duration_ms:None, preload:false };
            relay.command(Command::Play(request, reply), true, &mut channel, "tv").await.unwrap();
            receiver.receive().await.unwrap();
            if started { relay.receive(&json!({"id":id,"state":"started"})); }
            relay.pending.get_mut(id).unwrap().at = Instant::now() - Duration::from_secs(30);
            relay.expire(&mut channel, "tv").await.unwrap();
            assert_eq!(receiver.receive().await.unwrap().payload().unwrap()["type"], "audio-cancel");
            assert_eq!(completed.await.unwrap().handled(), started);
        }
    }
}
