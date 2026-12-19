use std::{collections::HashMap, time::Duration};
use serde::Deserialize;
use serde_json::{json, Value};
use tokio::{io::{AsyncRead, AsyncWrite}, sync::oneshot, time::Instant};
use super::channel::{Channel, NS_SCOREBOARD};

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "lowercase", deny_unknown_fields)]
pub enum Source {
    File { path: String },
    Wav { data: String },
    Wheel { #[serde(rename = "offsetMs")] offset_ms: f64 },
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Request { pub id: String, channel: String, source: Source, duration_ms: Option<f64> }
pub enum Command { Play(Request, oneshot::Sender<bool>), Cancel(String) }
struct Pending { started: bool, at: Instant, reply: oneshot::Sender<bool> }
#[derive(Default)]
pub struct Relay { pending: HashMap<String, Pending> }

pub fn valid_id(id: &str) -> bool { !id.is_empty() && id.len() <= 64 && id.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'-') }
fn valid_path(path: &str) -> bool {
    let parts: Vec<_> = path.split('/').collect();
    match parts.as_slice() {
        ["", "sounds", "game", file] => matches!(*file, "bust.wav" | "miss.wav" | "applause.wav" | "shooter-hit.wav"),
        ["", "sounds", "cs", voice, kind, file] if matches!(*voice, "eliska" | "martin") => match *kind {
            "fun" => matches!(*file, "gameon.wav" | "ambrozovina.wav"),
            "target" => *file == "bull.wav",
            "score" => file.strip_suffix(".wav").and_then(|n| n.parse::<u16>().ok()).is_some_and(|n| n <= 180 && *file == format!("{n}.wav")),
            _ => false,
        },
        _ => false,
    }
}
impl Request {
    pub fn valid(&self) -> bool {
        valid_id(&self.id) && matches!(self.channel.as_str(), "caller" | "checkout" | "wheel")
            && self.duration_ms.map_or(true, |ms| ms.is_finite() && ms > 0.0 && ms <= 15000.0)
            && match &self.source {
                Source::File { path } => valid_path(path),
                Source::Wheel { offset_ms } => offset_ms.is_finite() && *offset_ms >= 0.0 && *offset_ms <= 1600.0,
                Source::Wav { data } => !data.is_empty() && data.len() <= 2_800_000 && data.bytes().all(|c| c.is_ascii_alphanumeric() || matches!(c, b'+' | b'/' | b'=')),
            }
    }
}
impl Relay {
    pub async fn command<T: AsyncRead + AsyncWrite + Unpin>(&mut self, command: Command, supported: bool, channel: &mut Channel<T>, destination: &str) -> Result<(), String> {
        match command {
            Command::Cancel(id) => {
                if let Some(pending) = self.pending.remove(&id) { let _ = pending.reply.send(true); }
                channel.send(destination, NS_SCOREBOARD, json!({"v":1,"type":"audio-cancel","id":id})).await?;
            }
            Command::Play(request, reply) => {
                if !supported || self.pending.len() >= 8 || self.pending.contains_key(&request.id) { let _ = reply.send(false); return Ok(()); }
                let source = match request.source {
                    Source::File { path } => json!({"kind":"file","path":path}),
                    Source::Wheel { offset_ms } => json!({"kind":"wheel","offsetMs":offset_ms}),
                    Source::Wav { data } => {
                        let total = (data.len() + 23999) / 24000;
                        for (index, chunk) in data.as_bytes().chunks(24000).enumerate() {
                            channel.send(destination, NS_SCOREBOARD, json!({"v":1,"type":"audio-data","id":request.id,"index":index,"total":total,"data":std::str::from_utf8(chunk).unwrap()})).await?;
                        }
                        json!({"kind":"wav"})
                    }
                };
                let mut payload = json!({"v":1,"type":"audio","id":request.id,"channel":request.channel,"source":source});
                if let Some(duration) = request.duration_ms { payload["durationMs"] = duration.into(); }
                self.pending.insert(request.id, Pending { started: false, at: Instant::now(), reply });
                channel.send(destination, NS_SCOREBOARD, payload).await?;
            }
        }
        Ok(())
    }
    pub fn receive(&mut self, message: &Value) {
        let Some(id) = message["id"].as_str() else { return; };
        let Some(pending) = self.pending.get_mut(id) else { return; };
        match message["state"].as_str() {
            Some("started") => { pending.started = true; pending.at = Instant::now(); }
            Some("ended" | "cancelled" | "failed") => {
                let pending = self.pending.remove(id).unwrap();
                let handled = pending.started || message["state"] != "failed";
                let _ = pending.reply.send(handled);
            }
            _ => (),
        }
    }
    pub async fn expire<T: AsyncRead + AsyncWrite + Unpin>(&mut self, channel: &mut Channel<T>, destination: &str) -> Result<(), String> {
        let expired: Vec<_> = self.pending.iter().filter(|(_, pending)| pending.at.elapsed() > Duration::from_secs(if pending.started { 18 } else { 3 })).map(|(id, _)| id.clone()).collect();
        for id in expired {
            let pending = self.pending.remove(&id).unwrap();
            channel.send(destination, NS_SCOREBOARD, json!({"v":1,"type":"audio-cancel","id":id})).await?;
            let _ = pending.reply.send(pending.started);
        }
        Ok(())
    }
}
impl Drop for Relay { fn drop(&mut self) { for (_, pending) in self.pending.drain() { let _ = pending.reply.send(pending.started); } } }

#[cfg(test)]
mod tests {
    use super::*;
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
        let make = |id: &str| Request { id:id.into(), channel:"caller".into(), source:Source::File {path:"/sounds/cs/eliska/score/8.wav".into()}, duration_ms:None };
        let (send, receive) = oneshot::channel(); relay.command(Command::Play(make("old"), send), false, &mut channel, "tv").await.unwrap(); assert!(!receive.await.unwrap());
        let (send, mut receive) = oneshot::channel(); relay.command(Command::Play(make("new"), send), true, &mut channel, "tv").await.unwrap();
        assert_eq!(receiver.receive().await.unwrap().payload().unwrap()["type"], "audio"); assert!(receive.try_recv().is_err());
        relay.receive(&json!({"id":"new","state":"started"})); assert!(receive.try_recv().is_err());
        relay.receive(&json!({"id":"new","state":"ended"})); assert!(receive.await.unwrap());
        let (send, receive) = oneshot::channel(); relay.command(Command::Play(make("cancel"), send), true, &mut channel, "tv").await.unwrap();
        receiver.receive().await.unwrap(); relay.command(Command::Cancel("cancel".into()), true, &mut channel, "tv").await.unwrap();
        assert_eq!(receiver.receive().await.unwrap().payload().unwrap()["type"], "audio-cancel"); assert!(receive.await.unwrap());
    }

    #[tokio::test]
    async fn chunks_stay_below_cast_limit_and_optional_duration_is_not_null() {
        let (sender, receiver) = tokio::io::duplex(128 * 1024);
        let mut channel = Channel::new(sender, "sender".into());
        let mut receiver = Channel::new(receiver, "tv".into());
        let mut relay = Relay::default();
        let (reply, _completed) = oneshot::channel();
        let request = Request { id:"name".into(), channel:"caller".into(), source:Source::Wav { data:"A".repeat(60000) }, duration_ms:None };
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
            let request = Request { id:id.into(), channel:"caller".into(), source:Source::File {path:"/sounds/cs/eliska/score/8.wav".into()}, duration_ms:None };
            relay.command(Command::Play(request, reply), true, &mut channel, "tv").await.unwrap();
            receiver.receive().await.unwrap();
            if started { relay.receive(&json!({"id":id,"state":"started"})); }
            relay.pending.get_mut(id).unwrap().at = Instant::now() - Duration::from_secs(30);
            relay.expire(&mut channel, "tv").await.unwrap();
            assert_eq!(receiver.receive().await.unwrap().payload().unwrap()["type"], "audio-cancel");
            assert_eq!(completed.await.unwrap(), started);
        }
    }
}
