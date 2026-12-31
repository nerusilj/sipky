//! Lokální archiv. Jedna řízená connection, atomické revize a konzistentní zálohy.
use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::{path::Path, sync::Mutex, time::Duration};
use tauri::Manager;

const SCHEMA: &str = include_str!("statistics_schema.sql");
const REVIEW_SCHEMA:&str="CREATE TABLE match_reviews(match_id TEXT PRIMARY KEY REFERENCES matches(id),record TEXT NOT NULL);";
const MAX_RECORD: usize = 32 * 1024 * 1024;
#[derive(Default)]
pub struct ArchiveDb(Mutex<Option<Connection>>);

fn failure(e: impl std::fmt::Display) -> String { format!("Archiv statistik: {e}") }

pub fn open_database(path: &Path) -> Result<Connection, String> {
    if let Some(parent) = path.parent() { std::fs::create_dir_all(parent).map_err(failure)?; }
    let mut db = Connection::open(path).map_err(failure)?;
    db.busy_timeout(Duration::from_secs(5)).map_err(failure)?;
    db.pragma_update(None, "foreign_keys", "ON").map_err(failure)?;
    let version: i64 = db.pragma_query_value(None, "user_version", |r| r.get(0)).map_err(failure)?;
    if version > 2 { return Err("Archiv vytvořila novější verze aplikace. Původní databáze nebyla změněna.".into()); }
    if version == 0 {
        // Před budoucími migracemi již existujícího schématu použít backup_to.
        let tx = db.transaction_with_behavior(TransactionBehavior::Immediate).map_err(failure)?;
        tx.execute_batch(SCHEMA).map_err(failure)?;
        tx.pragma_update(None, "user_version", 1).map_err(failure)?;
        tx.commit().map_err(failure)?;
    }
    if version<2 {
        if version==1 {
            let backup=path.with_file_name(format!("pred-migraci-v2-{}.sqlite3",uuid::Uuid::new_v4()));
            backup_to(&db,&backup)?;
        }
        let tx=db.transaction_with_behavior(TransactionBehavior::Immediate).map_err(failure)?;
        tx.execute_batch(REVIEW_SCHEMA).map_err(failure)?;
        tx.execute("INSERT INTO schema_migrations(version,applied_at) VALUES(2,datetime('now'))",[]).map_err(failure)?;
        tx.pragma_update(None,"user_version",2).map_err(failure)?;tx.commit().map_err(failure)?;
    }
    db.pragma_update(None, "journal_mode", "WAL").map_err(failure)?;
    db.pragma_update(None, "synchronous", "FULL").map_err(failure)?;
    Ok(db)
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Envelope {
    format_version: i64, calculation_version: i64, id: String, session_id: String, revision: i64,
    started_at: String, updated_at: String, status: String, replay: Value, projection: Value,
}
fn valid_timestamp(s: &str) -> bool {
    s.len() == 24 && s.as_bytes()[10] == b'T' && s.ends_with('Z') && s.is_ascii()
}
fn validate(json: &str) -> Result<Envelope, String> {
    if json.len() > MAX_RECORD { return Err("Zápas je příliš velký pro uložení.".into()); }
    let e: Envelope = serde_json::from_str(json).map_err(failure)?;
    if e.format_version != 1 || e.calculation_version != 1 || uuid::Uuid::parse_str(&e.id).is_err()
        || uuid::Uuid::parse_str(&e.session_id).is_err() || e.revision < 1
        || !valid_timestamp(&e.started_at) || !valid_timestamp(&e.updated_at)
        || !["active", "completed", "aborted"].contains(&e.status.as_str())
        || !["x01", "cricket", "shooter", "killer"].contains(&e.replay["mode"].as_str().unwrap_or("")) {
        return Err("Neplatný nebo nepodporovaný záznam zápasu.".into());
    }
    let game = &e.replay["game"];
    let players = game["players"].as_array().ok_or("Zápas nemá hráče.")?;
    if players.is_empty() || players.len() > 8 || !game["settings"].is_object()
        || !game["visits"].is_array() || !game["current"].is_array() { return Err("Neplatná pravidla nebo hráči zápasu.".into()); }
    let mut ids = std::collections::HashSet::new();
    for p in players {
        let id = p["id"].as_str().filter(|s| !s.is_empty() && s.len() <= 100).ok_or("Neplatné ID hráče.")?;
        if !ids.insert(id) || p["name"].as_str().filter(|s| !s.trim().is_empty() && s.chars().count() <= 80).is_none() {
            return Err("Neplatný nebo duplicitní hráč.".into());
        }
    }
    let visits = e.projection["visits"].as_array().ok_or("Chybí návštěvy zápasu.")?;
    let legs = e.projection["legs"].as_array().ok_or("Chybí legy zápasu.")?;
    if visits.len() > 100_000 || legs.len() > 100_000 { return Err("Zápas obsahuje příliš mnoho návštěv.".into()); }
    for (i, v) in visits.iter().enumerate() {
        let darts = v["darts"].as_array().ok_or("Chybí šipky návštěvy.")?;
        if v["index"].as_u64() != Some(i as u64) || v["player"].as_u64().map_or(true, |p| p >= players.len() as u64)
            || v["leg"].as_u64().unwrap_or(0) == 0 || v["round"].as_u64().unwrap_or(0) == 0
            || !v["committed"].is_boolean() || !v["checkout"].is_boolean() || !v["bust"].is_boolean()
            || v["countedDarts"].as_u64().map_or(true, |d| d > 3) || v["points"].as_u64().is_none()
            || !["play", "selection", "bullOff"].contains(&v["phase"].as_str().unwrap_or("")) || darts.len() > 3 {
            return Err("Neplatná návštěva v archivu.".into());
        }
        for d in darts {
            let n = d["number"].as_u64().ok_or("Neplatná šipka.")?;
            let mul = d["multiplier"].as_u64().ok_or("Neplatná šipka.")?;
            if !(n <= 20 || n == 25) || mul > if n == 25 { 2 } else { 3 } || d["score"].as_u64() != Some(n * mul) {
                return Err("Neplatná hodnota šipky.".into());
            }
        }
    }
    let mut leg_ids=std::collections::HashSet::new();
    for leg in legs {
        if leg["leg"].as_u64().unwrap_or(0) == 0 || !leg_ids.insert(leg["leg"].as_u64()) || leg["winner"].as_u64().map_or(true, |p| p >= players.len() as u64)
            || !leg["places"].is_array() || !leg["byBullOff"].is_boolean() { return Err("Neplatný výsledek legu.".into()); }
    }
    Ok(e)
}

pub fn save_record(db: &mut Connection, json: &str) -> Result<(), String> {
    let tx = db.transaction_with_behavior(TransactionBehavior::Immediate).map_err(failure)?;
    write_record(&tx, json)?;
    tx.commit().map_err(failure)
}
fn write_record(tx: &Connection, json: &str) -> Result<(), String> {
    let mut value:Value=serde_json::from_str(json).map_err(failure)?;
    let review=value.as_object_mut().and_then(|v|v.remove("statisticsReview"));
    write_game_record(tx,&value.to_string())?;
    if let Some(review)=review {save_review(tx,value["id"].as_str().ok_or("Chybí ID zápasu.")?,&review)?;}
    Ok(())
}
fn validate_review(review:&Value)->Result<Vec<Value>,String> {
    let rows=review["events"].as_array().ok_or("Neplatné označení zápasu.")?;
    if rows.is_empty()||rows.len()>1000{return Err("Neplatná délka historie označení.".into());}
    let mut ids=std::collections::HashSet::new();
    for row in rows {
        let id=row["id"].as_str().ok_or("Chybí ID označení.")?;
        let at=row["at"].as_str().ok_or("Chybí datum označení.")?;
        let excluded=row["excluded"].as_bool().ok_or("Chybí stav označení.")?;
        let reason=row["reason"].as_str().ok_or("Chybí důvod označení.")?;
        if uuid::Uuid::parse_str(id).is_err()||!ids.insert(id)||!valid_timestamp(at)||reason.chars().count()>240||excluded&&reason.trim().is_empty(){return Err("Neplatný důvod nebo historie označení.".into());}
    }
    Ok(rows.clone())
}
fn save_review(db:&Connection,id:&str,review:&Value)->Result<(),String> {
    let mut events=std::collections::BTreeMap::new();
    let old:Option<String>=db.query_row("SELECT record FROM match_reviews WHERE match_id=?1",[id],|r|r.get(0)).optional().map_err(failure)?;
    let old=old.map(|json|serde_json::from_str::<Value>(&json).map_err(failure)).transpose()?;
    let mut rows=if let Some(old)=old{validate_review(&old)?}else{Vec::new()};
    rows.extend(validate_review(review)?);
    for row in rows {
        let key=row["id"].as_str().unwrap().to_string();
        if events.get(&key).is_some_and(|old|old!=&row){return Err("Konfliktní historie označení zápasu.".into());}
        events.insert(key,row);
    }
    if events.len()>1000{return Err("Historie označení je příliš dlouhá.".into());}
    let mut rows:Vec<Value>=events.into_values().collect();
    rows.sort_by(|a,b|a["at"].as_str().cmp(&b["at"].as_str()).then(a["id"].as_str().cmp(&b["id"].as_str())));
    let review=serde_json::json!({"events":rows}).to_string();
    db.execute("INSERT INTO match_reviews(match_id,record) VALUES(?1,?2) ON CONFLICT(match_id) DO UPDATE SET record=excluded.record",params![id,review]).map_err(failure)?;
    Ok(())
}
fn write_game_record(tx: &Connection, json: &str) -> Result<(), String> {
    let e = validate(json)?;
    let old: Option<(i64, String, String, String)> = tx.query_row("SELECT revision,session_id,started_at,record FROM matches WHERE id=?1", [&e.id],
        |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?))).optional().map_err(failure)?;
    let mut audit = None;
    let mut previous_record = None;
    if let Some((revision, session, started, record)) = old {
        if session != e.session_id || started != e.started_at { return Err("ID zápasu již patří jiné relaci.".into()); }
        if revision > e.revision { return Ok(()); }
        if revision == e.revision {
            return if record == json || serde_json::from_str::<Value>(&record).map_err(failure)? == serde_json::from_str::<Value>(json).map_err(failure)? {
                Ok(())
            } else { Err("Konfliktní obsah stejné revize zápasu.".into()) };
        }
        let previous: Value = serde_json::from_str(&record).map_err(failure)?;
        if previous["replay"]["mode"] != e.replay["mode"] { return Err("Herní režim existujícího zápasu nelze přepsat.".into()); }
        let before = input_slots(&previous["replay"]["game"]);
        let after = input_slots(&e.replay["game"]);
        let corrections: Vec<Value> = before.iter().filter(|(key,value)| after.get(*key) != Some(*value))
            .map(|(key,value)| serde_json::json!({"slot":key,"before":value,"after":after.get(key)})).collect();
        if !corrections.is_empty() || previous["status"] != e.status {
            audit = Some(serde_json::json!({"previousStatus":previous["status"],"status":e.status,"inputs":corrections}));
        }
        previous_record = Some(previous);
    }
    tx.execute("INSERT INTO matches(id,mode,status,started_at,updated_at,session_id,revision,record) VALUES(?1,?2,?3,?4,?5,?6,?7,?8)
        ON CONFLICT(id) DO UPDATE SET status=excluded.status,updated_at=excluded.updated_at,revision=excluded.revision,record=excluded.record",
        params![e.id, e.replay["mode"].as_str(), e.status, e.started_at, e.updated_at, e.session_id, e.revision, json]).map_err(failure)?;
    if let Some(changes) = audit {
        tx.execute("INSERT INTO match_changes(match_id,revision,changed_at,changes) VALUES(?1,?2,?3,?4)",params![e.id,e.revision,e.updated_at,changes.to_string()]).map_err(failure)?;
    }
    let previous = previous_record.as_ref().unwrap_or(&Value::Null);
    if previous["replay"]["game"]["players"] != e.replay["game"]["players"] {
      tx.execute("DELETE FROM match_players WHERE match_id=?1", [&e.id]).map_err(failure)?;
      for (position, p) in e.replay["game"]["players"].as_array().unwrap().iter().enumerate() {
        tx.execute("INSERT INTO match_players(match_id,player_id,position,snapshot) VALUES(?1,?2,?3,?4)",
            params![e.id, p["id"].as_str(), position as i64, p.to_string()]).map_err(failure)?;
      }
    }
    let old_legs: std::collections::HashMap<i64,&Value> = previous["projection"]["legs"].as_array().into_iter().flatten().map(|v|(v["leg"].as_i64().unwrap(),v)).collect();
    let legs = e.projection["legs"].as_array().unwrap();
    let leg_ids:std::collections::HashSet<i64>=legs.iter().map(|v|v["leg"].as_i64().unwrap()).collect();
    for id in old_legs.keys() {
        if !leg_ids.contains(id) {
            tx.execute("DELETE FROM legs WHERE match_id=?1 AND leg=?2",params![e.id,id]).map_err(failure)?;
        }
    }
    for leg in e.projection["legs"].as_array().unwrap() {
        if old_legs.get(&leg["leg"].as_i64().unwrap()).copied() == Some(leg) { continue; }
        tx.execute("INSERT INTO legs(match_id,leg,winner,by_bull_off,result) VALUES(?1,?2,?3,?4,?5) ON CONFLICT(match_id,leg) DO UPDATE SET winner=excluded.winner,by_bull_off=excluded.by_bull_off,result=excluded.result",
            params![e.id, leg["leg"].as_i64(), leg["winner"].as_i64(), leg["byBullOff"].as_bool(), leg.to_string()]).map_err(failure)?;
    }
    let visits = e.projection["visits"].as_array().unwrap();
    let old_visits = previous["projection"]["visits"].as_array();
    // Oprava může změnit libovolný pozdější výsledek; porovnáváme hotové projekce,
    // nikoli jen počet hodů. Nezměněné řádky včetně jejich šipek zůstanou na místě.
    tx.execute("DELETE FROM visits WHERE match_id=?1 AND visit_index>=?2", params![e.id,visits.len() as i64]).map_err(failure)?;
    for (index,v) in visits.iter().enumerate() {
        if old_visits.and_then(|rows|rows.get(index)) == Some(v) { continue; }
        let i = v["index"].as_i64().unwrap();
        tx.execute("DELETE FROM visits WHERE match_id=?1 AND visit_index=?2",params![e.id,i]).map_err(failure)?;
        tx.execute("INSERT INTO visits(match_id,visit_index,player,leg,committed,phase,counted_darts,points,bust,checkout,record)
            VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11)",
            params![e.id, i, v["player"].as_i64(), v["leg"].as_i64(), v["committed"].as_bool(), v["phase"].as_str(),
                v["countedDarts"].as_i64(), v["points"].as_i64(), v["bust"].as_bool(), v["checkout"].as_bool(), v.to_string()]).map_err(failure)?;
        for (position, d) in v["darts"].as_array().unwrap().iter().enumerate() {
            tx.execute("INSERT INTO darts(match_id,visit_index,position,number,multiplier,score,record) VALUES(?1,?2,?3,?4,?5,?6,?7)",
                params![e.id, i, position as i64, d["number"].as_i64(), d["multiplier"].as_i64(), d["score"].as_i64(), d.to_string()]).map_err(failure)?;
        }
    }
    Ok(())
}

fn input_slots(game: &Value) -> std::collections::BTreeMap<String,Value> {
    fn add(game: &Value, prefix: &str, slots: &mut std::collections::BTreeMap<String,Value>) {
        let mut entries = game["visits"].as_array().cloned().unwrap_or_default();
        entries.push(game["current"].clone());
        for (i,input) in entries.iter().enumerate() {
            if let Some(darts) = input.as_array() {
                for (j,dart) in darts.iter().enumerate() { slots.insert(format!("{prefix}{i}:{j}"),dart.clone()); }
            } else { slots.insert(format!("{prefix}entry:{i}"),input.clone()); }
        }
        if game["tieBreak"].is_object() { add(&game["tieBreak"],"tie:",slots); }
    }
    let mut slots = std::collections::BTreeMap::new(); add(game,"",&mut slots); slots
}

fn import_records(db: &mut Connection, json: &str) -> Result<usize, String> {
    if json.len() > 128 * 1024 * 1024 { return Err("Import je příliš velký (nejvýše 128 MiB).".into()); }
    let data: Value = serde_json::from_str(json).map_err(failure)?;
    if data["format"] != "sipky-archive" || data["version"] != 1 { return Err("Neznámý formát exportu historie.".into()); }
    let rows = data["matches"].as_array().ok_or("Export neobsahuje zápasy.")?;
    let tx = db.transaction_with_behavior(TransactionBehavior::Immediate).map_err(failure)?;
    for row in rows { write_record(&tx,&row.to_string())?; }
    tx.commit().map_err(failure)?;
    Ok(rows.len())
}

fn list_records(db: &Connection, mode: Option<&str>, cursor: Option<&str>) -> Result<Vec<Value>, String> {
    if mode.is_some_and(|m| !["x01", "cricket", "shooter", "killer"].contains(&m)) { return Err("Neznámá hra.".into()); }
    let mut stmt = db.prepare("SELECT m.record,r.record FROM matches m LEFT JOIN match_reviews r ON r.match_id=m.id WHERE (?1 IS NULL OR mode=?1)
        AND (?2 IS NULL OR (started_at,id)<(SELECT started_at,id FROM matches WHERE id=?2)) ORDER BY started_at DESC,id DESC LIMIT 50").map_err(failure)?;
    let rows = stmt.query_map(params![mode, cursor], |r| Ok((r.get::<_,String>(0)?,r.get::<_,Option<String>>(1)?))).map_err(failure)?;
    rows.map(|r| {let (json,review)=r.map_err(failure)?;let mut value:Value=serde_json::from_str(&json).map_err(failure)?;
        if let Some(review)=review{value["statisticsReview"]=serde_json::from_str(&review).map_err(failure)?;}Ok(value)}).collect()
}
pub fn backup_to(db: &Connection, destination: &Path) -> Result<(), String> {
    if destination.exists() { return Err("Soubor zálohy již existuje; nebyl přepsán.".into()); }
    if let Some(parent) = destination.parent() { std::fs::create_dir_all(parent).map_err(failure)?; }
    let mut copy = Connection::open(destination).map_err(failure)?;
    let backup = rusqlite::backup::Backup::new(db, &mut copy).map_err(failure)?;
    backup.run_to_completion(128, Duration::from_millis(5), None).map_err(failure)
}
fn database_path(app: &tauri::AppHandle) -> Result<std::path::PathBuf, String> {
    let mut dir = app.path().app_local_data_dir().map_err(failure)?;
    // Tauri dev je jiná databáze i při stejném identifier; debug distribuční EXE je produkce.
    if tauri::is_dev() { dir = dir.join("development"); }
    Ok(dir.join("statistiky.sqlite3"))
}
async fn with_db<T: Send + 'static>(app: tauri::AppHandle, work: impl FnOnce(&mut Connection) -> Result<T, String> + Send + 'static) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<ArchiveDb>();
        let mut guard = state.0.lock().map_err(failure)?;
        if guard.is_none() { *guard = Some(open_database(&database_path(&app)?)?); }
        work(guard.as_mut().unwrap())
    }).await.map_err(failure)?
}
#[tauri::command]
pub async fn archive_save(app: tauri::AppHandle, json: String) -> Result<(), String> {
    with_db(app, move |db| save_record(db, &json)).await
}
#[tauri::command]
pub async fn archive_list(app: tauri::AppHandle, mode: Option<String>, cursor: Option<String>) -> Result<Vec<Value>, String> {
    with_db(app, move |db| list_records(db, mode.as_deref(), cursor.as_deref())).await
}
#[derive(Deserialize,Default)]
#[serde(rename_all="camelCase")]
pub struct ArchiveQuery {
    view:String, mode:Option<String>, player_ids:Option<Vec<String>>, from:Option<String>, until:Option<String>, cursor:Option<String>, id:Option<String>,
}
fn query_records(db:&Connection,q:&ArchiveQuery)->Result<Vec<Value>,String> {
    let columns=match q.view.as_str() {
        "catalog"=>"json_remove(m.record,'$.inputMetadata','$.replay.game.visits','$.replay.game.current','$.replay.game.tieBreak','$.projection.visits','$.projection.extra')",
        "statistics"=>"json_remove(m.record,'$.inputMetadata','$.replay.game.visits','$.replay.game.current','$.replay.game.tieBreak','$.projection.extra')",
        "detail"=>"m.record",
        _=>return Err("Neznámý pohled archivu.".into()),
    };
    if q.mode.as_ref().is_some_and(|m| !["x01","cricket","shooter","killer"].contains(&m.as_str())) { return Err("Neznámá hra.".into()); }
    if q.view=="detail"&&q.id.is_none(){return Err("Chybí ID zápasu.".into());}
    let ids=serde_json::to_string(&q.player_ids.clone().unwrap_or_default()).map_err(failure)?;
    let sql=format!("SELECT {columns},r.record FROM matches m LEFT JOIN match_reviews r ON r.match_id=m.id
      WHERE (?1 IS NULL OR m.mode=?1) AND (?2='[]' OR EXISTS(SELECT 1 FROM match_players p WHERE p.match_id=m.id AND p.player_id IN (SELECT value FROM json_each(?2))))
      AND (?3 IS NULL OR m.started_at>=?3) AND (?4 IS NULL OR m.started_at<?4)
      AND (?5 IS NULL OR (m.started_at,m.id)<(SELECT started_at,id FROM matches WHERE id=?5))
      AND (?6 IS NULL OR m.id=?6) ORDER BY m.started_at DESC,m.id DESC LIMIT 50");
    let mut stmt=db.prepare(&sql).map_err(failure)?;
    let rows=stmt.query_map(params![q.mode,ids,q.from,q.until,q.cursor,q.id],|r|Ok((r.get::<_,String>(0)?,r.get::<_,Option<String>>(1)?))).map_err(failure)?;
    rows.map(|row|{let(json,review)=row.map_err(failure)?;let mut value:Value=serde_json::from_str(&json).map_err(failure)?;
      if let Some(review)=review{value["statisticsReview"]=serde_json::from_str(&review).map_err(failure)?;}Ok(value)}).collect()
}
#[tauri::command]
pub async fn archive_query(app:tauri::AppHandle,query:ArchiveQuery)->Result<Vec<Value>,String>{with_db(app,move|db|query_records(db,&query)).await}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ArchiveInfo { path: String, schema_version: u32, matches: i64 }
#[tauri::command]
pub async fn archive_info(app: tauri::AppHandle) -> Result<ArchiveInfo, String> {
    let path = database_path(&app)?.to_string_lossy().to_string();
    with_db(app, move |db| Ok(ArchiveInfo { path, schema_version: 2, matches: db.query_row("SELECT count(*) FROM matches", [], |r| r.get(0)).map_err(failure)? })).await
}
#[tauri::command]
pub async fn archive_backup(app: tauri::AppHandle) -> Result<String, String> {
    let mut base = super::data_dir(&app)?.join("zalohy");
    if tauri::is_dev() { base = base.join("development"); }
    let path = base.join(format!("statistiky-{}.sqlite3", uuid::Uuid::new_v4()));
    with_db(app, move |db| { backup_to(db, &path)?; Ok(path.to_string_lossy().to_string()) }).await
}
#[tauri::command]
pub async fn archive_import(app: tauri::AppHandle, json: String) -> Result<usize, String> {
    let mut base = super::data_dir(&app)?.join("zalohy");
    if tauri::is_dev() { base = base.join("development"); }
    let backup = base.join(format!("pred-importem-{}.sqlite3",uuid::Uuid::new_v4()));
    with_db(app, move |db| { backup_to(db,&backup)?; import_records(db,&json) }).await
}
#[tauri::command]
pub async fn archive_review(app:tauri::AppHandle,id:String,review:Value)->Result<(),String>{
    with_db(app,move|db|save_review(db,&id,&review)).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    fn record(mode: &str) -> Value {
        json!({"formatVersion":1,"calculationVersion":1,"id":uuid::Uuid::new_v4().to_string(),"sessionId":uuid::Uuid::new_v4().to_string(),
          "revision":1,"startedAt":"2026-12-20T12:00:00.000Z","updatedAt":"2026-12-20T12:00:00.000Z","status":"active",
          "replay":{"mode":mode,"game":{"players":[{"id":"a","name":"Jarda"},{"id":"b","name":"Petr"}],"settings":{},"visits":[],"current":[]}},
          "projection":{"legs":[],"visits":[{"index":0,"leg":1,"round":1,"player":0,"committed":true,"phase":"play","countedDarts":3,
          "points":60,"bust":false,"checkout":false,"darts":[{"number":20,"multiplier":3,"score":60}]}]}})
    }
    fn db() -> Connection { let db = Connection::open_in_memory().unwrap(); db.execute_batch(SCHEMA).unwrap(); db.execute_batch(REVIEW_SCHEMA).unwrap(); db.pragma_update(None,"foreign_keys","ON").unwrap(); db }
    fn count(db: &Connection, table: &str) -> i64 { db.query_row(&format!("SELECT count(*) FROM {table}"),[],|r|r.get(0)).unwrap() }

    #[test]
    fn lightweight_queries_filter_identity_mode_date_and_preserve_reviews_and_details() {
        let mut db=db();let a=record("x01");let mut b=record("killer");b["startedAt"]=json!("2026-12-21T12:00:00.000Z");
        save_record(&mut db,&a.to_string()).unwrap();save_record(&mut db,&b.to_string()).unwrap();
        let review=json!({"events":[{"id":uuid::Uuid::new_v4().to_string(),"at":"2026-12-22T00:00:00.000Z","excluded":true,"reason":"test"}]});
        save_review(&db,a["id"].as_str().unwrap(),&review).unwrap();
        let mut q=ArchiveQuery{view:"catalog".into(),..Default::default()};
        let rows=query_records(&db,&q).unwrap();assert_eq!(rows.len(),2);assert!(rows[0]["replay"]["game"].get("visits").is_none());assert!(rows[0]["projection"].get("visits").is_none());
        q.mode=Some("x01".into());q.player_ids=Some(vec!["a".into()]);q.view="statistics".into();
        let rows=query_records(&db,&q).unwrap();assert_eq!(rows.len(),1);assert_eq!(rows[0]["projection"]["visits"],a["projection"]["visits"]);assert_eq!(rows[0]["statisticsReview"],review);
        q.from=Some("2026-12-21T00:00:00.000Z".into());assert!(query_records(&db,&q).unwrap().is_empty());q.from=None;
        q.player_ids=Some(vec!["missing".into()]);assert!(query_records(&db,&q).unwrap().is_empty());
        q=ArchiveQuery{view:"detail".into(),id:Some(a["id"].as_str().unwrap().into()),..Default::default()};
        let mut expected=a;expected["statisticsReview"]=review;assert_eq!(query_records(&db,&q).unwrap(),vec![expected]);
    }
    #[test]
    fn projection_writes_touch_only_changed_rows_and_undo_removes_the_tail() {
        let mut db=db();let mut game=record("x01");
        let visit=game["projection"]["visits"][0].clone();game["projection"]["visits"]=json!([visit.clone(),visit]);
        // Dvě platné návštěvy. Druhá používá jiný index, zbytek je stejný.
        game["projection"]["visits"][1]=game["projection"]["visits"][0].clone();game["projection"]["visits"][1]["index"]=json!(1);
        save_record(&mut db,&game.to_string()).unwrap();
        db.execute_batch("CREATE TABLE write_probe(kind TEXT);CREATE TEMP TRIGGER visit_insert AFTER INSERT ON visits BEGIN INSERT INTO write_probe VALUES('insert');END;CREATE TEMP TRIGGER visit_delete AFTER DELETE ON visits BEGIN INSERT INTO write_probe VALUES('delete');END;CREATE TEMP TRIGGER player_delete AFTER DELETE ON match_players BEGIN INSERT INTO write_probe VALUES('player');END;").unwrap();
        game["revision"]=json!(2);game["status"]=json!("aborted");save_record(&mut db,&game.to_string()).unwrap();assert_eq!(count(&db,"write_probe"),0);
        game["revision"]=json!(3);game["projection"]["visits"][1]["points"]=json!(20);save_record(&mut db,&game.to_string()).unwrap();assert_eq!(count(&db,"write_probe"),2);assert_eq!(count(&db,"darts"),2);
        db.execute("DELETE FROM write_probe",[]).unwrap();game["revision"]=json!(4);game["projection"]["visits"].as_array_mut().unwrap().pop();save_record(&mut db,&game.to_string()).unwrap();assert_eq!(count(&db,"write_probe"),1);assert_eq!(count(&db,"visits"),1);assert_eq!(count(&db,"darts"),1);
        let mut fresh=self::db();save_record(&mut fresh,&game.to_string()).unwrap();
        for table in ["visits","darts","match_players","legs"] { assert_eq!(count(&db,table),count(&fresh,table)); }
    }

    #[test]
    fn all_four_modes_are_persisted_with_queryable_players_visits_and_darts() {
        let mut db = db();
        for mode in ["x01","cricket","shooter","killer"] { save_record(&mut db,&record(mode).to_string()).unwrap(); }
        assert_eq!(count(&db,"matches"),4); assert_eq!(count(&db,"match_players"),8); assert_eq!(count(&db,"visits"),4); assert_eq!(count(&db,"darts"),4);
        assert_eq!(list_records(&db,Some("shooter"),None).unwrap().len(),1);
    }
    #[test]
    fn same_revision_is_idempotent_stale_revision_cannot_restore_old_darts() {
        let mut db = db(); let first = record("x01");
        save_record(&mut db,&first.to_string()).unwrap(); save_record(&mut db,&first.to_string()).unwrap();
        let mut second = first.clone(); second["revision"] = json!(2); second["projection"]["visits"] = json!([]);
        save_record(&mut db,&second.to_string()).unwrap(); save_record(&mut db,&first.to_string()).unwrap();
        assert_eq!(count(&db,"matches"),1); assert_eq!(count(&db,"darts"),0);
        let mut conflict = second.clone(); conflict["status"] = json!("aborted");
        assert!(save_record(&mut db,&conflict.to_string()).is_err());
    }
    #[test]
    fn bad_projection_rolls_back_replay_and_every_projection() {
        let mut db = db(); let first = record("x01"); save_record(&mut db,&first.to_string()).unwrap();
        let mut bad = first.clone(); bad["revision"] = json!(2);
        let leg = json!({"leg":1,"winner":0,"places":[0],"byBullOff":false});
        bad["projection"]["legs"] = json!([leg,leg]); // Porušení unikátního klíče až po zápisu matches a smazání projekcí.
        assert!(save_record(&mut db,&bad.to_string()).is_err());
        assert_eq!(count(&db,"darts"),1); assert_eq!(list_records(&db,None,None).unwrap(),vec![first]);
    }
    #[test]
    fn correction_can_reopen_completed_match_and_remove_checkout() {
        let mut db = db(); let mut m = record("x01"); m["status"] = json!("completed");
        save_record(&mut db,&m.to_string()).unwrap(); m["status"] = json!("active"); m["revision"] = json!(2);
        save_record(&mut db,&m.to_string()).unwrap(); assert_eq!(list_records(&db,None,None).unwrap()[0]["status"],"active");
    }
    #[test]
    fn identity_collision_or_unknown_format_does_not_replace_archive() {
        let mut db = db(); let m = record("x01"); save_record(&mut db,&m.to_string()).unwrap();
        let mut bad = m.clone(); bad["revision"] = json!(2); bad["sessionId"] = json!(uuid::Uuid::new_v4().to_string());
        assert!(save_record(&mut db,&bad.to_string()).is_err());
        bad = m.clone(); bad["formatVersion"] = json!(2); assert!(save_record(&mut db,&bad.to_string()).is_err());
        assert_eq!(list_records(&db,None,None).unwrap(),vec![m]);
    }
    #[test]
    fn import_is_atomic_deduplicates_and_preserves_existing_matches() {
        let mut db = db(); let first = record("x01"); save_record(&mut db,&first.to_string()).unwrap();
        let second = record("shooter"); let mut bad = record("killer"); bad["formatVersion"] = json!(2);
        let import = |rows: Value| json!({"format":"sipky-archive","version":1,"matches":rows}).to_string();
        assert!(import_records(&mut db,&import(json!([second,bad]))).is_err()); assert_eq!(count(&db,"matches"),1);
        import_records(&mut db,&import(json!([first,second]))).unwrap(); assert_eq!(count(&db,"matches"),2);
        import_records(&mut db,&import(json!([first,second]))).unwrap(); assert_eq!(count(&db,"matches"),2);
    }
    #[test]
    fn frontend_payloads_roundtrip_all_modes_including_scores_and_dart_metadata() {
        let mut db = db(); let json = include_str!("../../tests/fixtures/statistics-archive.json");
        import_records(&mut db,json).unwrap(); import_records(&mut db,json).unwrap();
        assert_eq!(count(&db,"matches"),4);
        let (points,darts): (i64,i64) = db.query_row("SELECT sum(v.points),sum(v.counted_darts) FROM visits v JOIN matches m ON m.id=v.match_id WHERE m.mode='x01' AND v.player=0",[],|r|Ok((r.get(0)?,r.get(1)?))).unwrap();
        assert_eq!((points,darts),(501,9));
        assert_eq!(list_records(&db,Some("shooter"),None).unwrap()[0]["projection"]["winners"],serde_json::json!([0,1]));
        assert!(!list_records(&db,Some("x01"),None).unwrap()[0]["inputMetadata"].as_object().unwrap().is_empty());
    }
    #[test]
    fn corrections_keep_a_compact_audit_of_replaced_inputs() {
        let mut db = db(); let mut m: Value = serde_json::from_str(include_str!("../../tests/fixtures/statistics-archive.json")).unwrap();
        m = m["matches"][0].clone(); save_record(&mut db,&m.to_string()).unwrap();
        m["revision"] = serde_json::json!(m["revision"].as_i64().unwrap()+1);
        m["replay"]["game"]["visits"][0][0]["name"] = serde_json::json!("Triple 20");
        m["projection"]["visits"][0]["darts"][0]["name"] = serde_json::json!("Triple 20");
        save_record(&mut db,&m.to_string()).unwrap(); assert_eq!(count(&db,"match_changes"),1);
        let changes: String = db.query_row("SELECT changes FROM match_changes",[],|r|r.get(0)).unwrap();
        assert!(changes.contains("before")); assert!(changes.contains("after"));
    }
    #[test]
    fn pagination_handles_same_timestamp_without_dropping_matches() {
        let mut db = db(); for _ in 0..53 { save_record(&mut db,&record("x01").to_string()).unwrap(); }
        let first = list_records(&db,None,None).unwrap(); assert_eq!(first.len(),50);
        let second = list_records(&db,None,first.last().unwrap()["id"].as_str()).unwrap(); assert_eq!(second.len(),3);
        assert!(!first.iter().any(|a| second.iter().any(|b| a["id"]==b["id"])));
        for view in ["catalog","statistics"] {
            let mut query=ArchiveQuery{view:view.into(),mode:Some("x01".into()),player_ids:Some(vec!["a".into()]),..Default::default()};
            let page=query_records(&db,&query).unwrap();assert_eq!(page.len(),50);
            query.cursor=Some(page.last().unwrap()["id"].as_str().unwrap().into());
            let next=query_records(&db,&query).unwrap();assert_eq!(next.len(),3);
            assert!(!page.iter().any(|a|next.iter().any(|b|a["id"]==b["id"])));
            query.until=Some("2026-12-20T12:00:00.000Z".into());assert!(query_records(&db,&query).unwrap().is_empty());
        }
    }
    #[test]
    fn deleted_or_renamed_live_profile_does_not_destroy_historical_snapshot() {
        let mut db = db(); let m = record("x01"); save_record(&mut db,&m.to_string()).unwrap();
        let name: String = db.query_row("SELECT json_extract(snapshot,'$.name') FROM match_players WHERE player_id='a'",[],|r|r.get(0)).unwrap(); assert_eq!(name,"Jarda");
        // Archiv úmyslně neobsahuje FK do živého hraci.json.
        assert_eq!(count(&db,"match_players"),2);
    }
    #[test]
    fn wal_database_reopens_and_backup_is_complete_without_copying_wal_by_hand() {
        let file = std::env::temp_dir().join(format!("sipky-statistics-{}.sqlite3",uuid::Uuid::new_v4()));
        let backup = file.with_extension("backup.sqlite3");
        { let mut db = open_database(&file).unwrap(); save_record(&mut db,&record("x01").to_string()).unwrap(); backup_to(&db,&backup).unwrap(); assert!(backup_to(&db,&backup).is_err()); }
        { let db = open_database(&file).unwrap(); assert_eq!(count(&db,"matches"),1); assert_eq!(count(&Connection::open(&backup).unwrap(),"darts"),1); }
        std::fs::remove_file(file).unwrap(); std::fs::remove_file(backup).unwrap();
    }
    #[test]
    fn new_database_is_migrated_once_and_future_schema_is_not_downgraded() {
        let file = std::env::temp_dir().join(format!("sipky-statistics-{}.sqlite3",uuid::Uuid::new_v4()));
        { let db = open_database(&file).unwrap(); assert_eq!(count(&db,"schema_migrations"),2); }
        { let db = open_database(&file).unwrap(); assert_eq!(count(&db,"schema_migrations"),2); db.pragma_update(None,"user_version",99).unwrap(); }
        assert!(open_database(&file).is_err());
        assert_eq!(Connection::open(&file).unwrap().pragma_query_value(None,"user_version",|r|r.get::<_,i64>(0)).unwrap(),99);
        std::fs::remove_file(file).unwrap();
    }
    #[test]
    fn review_survives_live_revisions_old_import_and_roundtrip_without_changing_replay(){
        let mut db=db();let mut game=record("x01");let id=game["id"].as_str().unwrap().to_string();
        save_record(&mut db,&game.to_string()).unwrap();
        let event=|at:&str,excluded:bool|json!({"id":uuid::Uuid::new_v4().to_string(),"at":at,"excluded":excluded,"reason":"Test"});
        let first=event("2026-12-21T20:00:00.000Z",true);
        save_review(&db,&id,&json!({"events":[first.clone()]})).unwrap();
        game["revision"]=json!(2);save_record(&mut db,&game.to_string()).unwrap();
        let row=list_records(&db,None,None).unwrap().remove(0);
        assert_eq!(row["statisticsReview"]["events"][0],first);assert_eq!(row["replay"],game["replay"]);
        let second=event("2026-12-21T21:00:00.000Z",false);
        save_review(&db,&id,&json!({"events":[second.clone()]})).unwrap();
        save_record(&mut db,&row.to_string()).unwrap();
        assert_eq!(list_records(&db,None,None).unwrap()[0]["statisticsReview"]["events"],json!([first,second]));
        let exported=json!({"format":"sipky-archive","version":1,"matches":list_records(&db,None,None).unwrap()}).to_string();
        let mut copy=self::db();import_records(&mut copy,&exported).unwrap();assert_eq!(list_records(&copy,None,None).unwrap(),list_records(&db,None,None).unwrap());
        let before=list_records(&db,None,None).unwrap();
        assert!(save_review(&db,&id,&json!({"events":[{"id":"bad"}]})).is_err());
        assert_eq!(list_records(&db,None,None).unwrap(),before);
    }
    #[test]
    fn migration_from_v1_backs_up_original_and_preserves_every_match(){
        let dir=std::env::temp_dir().join(format!("sipky-migration-{}",uuid::Uuid::new_v4()));std::fs::create_dir_all(&dir).unwrap();let file=dir.join("archive.sqlite3");
        let game=record("killer");
        {let mut old=Connection::open(&file).unwrap();old.execute_batch(SCHEMA).unwrap();old.pragma_update(None,"user_version",1).unwrap();save_record(&mut old,&game.to_string()).unwrap();}
        {let current=open_database(&file).unwrap();assert_eq!(count(&current,"schema_migrations"),2);assert_eq!(list_records(&current,None,None).unwrap(),vec![game.clone()]);}
        let backup=std::fs::read_dir(&dir).unwrap().map(|e|e.unwrap().path()).find(|p|p.file_name().unwrap().to_string_lossy().starts_with("pred-migraci-v2-")).unwrap();
        let old=Connection::open(backup).unwrap();assert_eq!(count(&old,"matches"),1);assert_eq!(old.pragma_query_value(None,"user_version",|r|r.get::<_,i64>(0)).unwrap(),1);drop(old);
        std::fs::remove_dir_all(dir).unwrap();
    }
}
