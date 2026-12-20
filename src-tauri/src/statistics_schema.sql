CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL);
INSERT INTO schema_migrations VALUES(1,strftime('%Y-%m-%dT%H:%M:%fZ','now'));
CREATE TABLE matches(
 id TEXT PRIMARY KEY, mode TEXT NOT NULL CHECK(mode IN ('x01','cricket','shooter','killer')),
 status TEXT NOT NULL CHECK(status IN ('active','completed','aborted')),
 started_at TEXT NOT NULL, updated_at TEXT NOT NULL, session_id TEXT NOT NULL,
 revision INTEGER NOT NULL CHECK(revision>0), record TEXT NOT NULL CHECK(json_valid(record))
);
CREATE INDEX matches_date ON matches(started_at DESC,id DESC);
CREATE INDEX matches_mode_date ON matches(mode,started_at DESC,id DESC);
CREATE TABLE match_changes(
 match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
 revision INTEGER NOT NULL, changed_at TEXT NOT NULL, changes TEXT NOT NULL,
 PRIMARY KEY(match_id,revision)
);
CREATE TABLE match_players(
 match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
 player_id TEXT NOT NULL, position INTEGER NOT NULL, snapshot TEXT NOT NULL,
 PRIMARY KEY(match_id,player_id), UNIQUE(match_id,position)
);
CREATE INDEX match_players_identity ON match_players(player_id,match_id);
CREATE TABLE legs(
 match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
 leg INTEGER NOT NULL CHECK(leg>0), winner INTEGER NOT NULL, by_bull_off INTEGER NOT NULL,
 result TEXT NOT NULL, PRIMARY KEY(match_id,leg)
);
CREATE TABLE visits(
 match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
 visit_index INTEGER NOT NULL, player INTEGER NOT NULL, leg INTEGER NOT NULL,
 committed INTEGER NOT NULL, phase TEXT NOT NULL, counted_darts INTEGER NOT NULL,
 points INTEGER NOT NULL, bust INTEGER NOT NULL, checkout INTEGER NOT NULL, record TEXT NOT NULL,
 PRIMARY KEY(match_id,visit_index)
);
CREATE INDEX visits_player_leg ON visits(match_id,player,leg);
CREATE TABLE darts(
 match_id TEXT NOT NULL, visit_index INTEGER NOT NULL, position INTEGER NOT NULL,
 number INTEGER NOT NULL, multiplier INTEGER NOT NULL, score INTEGER NOT NULL, record TEXT NOT NULL,
 PRIMARY KEY(match_id,visit_index,position),
 FOREIGN KEY(match_id,visit_index) REFERENCES visits(match_id,visit_index) ON DELETE CASCADE
);
