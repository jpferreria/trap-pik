use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::sync::Mutex;
use tauri::{Manager, State};

struct DbState {
    conn: Mutex<Connection>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CityScoreRow {
    city_id: String,
    best_score: i64,
    best_exited: i64,
    updated_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct IncidentRow {
    id: String,
    city_id: String,
    sim_time_sec: f64,
    cause: String,
    created_at: String,
}

#[tauri::command]
fn save_signal_rules(
    state: State<'_, DbState>,
    city_id: String,
    rules_json: String,
    updated_at: String,
) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT OR REPLACE INTO intersection_rules (city_id, rules_json, updated_at) VALUES (?1, ?2, ?3)",
        params![city_id, rules_json, updated_at],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn load_signal_rules(state: State<'_, DbState>, city_id: String) -> Result<Option<String>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT rules_json FROM intersection_rules WHERE city_id = ?1")
        .map_err(|e| e.to_string())?;
    let mut rows = stmt.query(params![city_id]).map_err(|e| e.to_string())?;
    if let Some(row) = rows.next().map_err(|e| e.to_string())? {
        let json: String = row.get(0).map_err(|e| e.to_string())?;
        Ok(Some(json))
    } else {
        Ok(None)
    }
}

#[tauri::command]
fn save_city_score(
    state: State<'_, DbState>,
    city_id: String,
    score: i64,
    exited: i64,
    updated_at: String,
) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO city_scores (city_id, best_score, best_exited, updated_at)
         VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT(city_id) DO UPDATE SET
           best_score = MAX(city_scores.best_score, excluded.best_score),
           best_exited = MAX(city_scores.best_exited, excluded.best_exited),
           updated_at = excluded.updated_at",
        params![city_id, score, exited, updated_at],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn get_city_scores(state: State<'_, DbState>) -> Result<Vec<CityScoreRow>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT city_id, best_score, best_exited, updated_at FROM city_scores")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok(CityScoreRow {
                city_id: row.get(0)?,
                best_score: row.get(1)?,
                best_exited: row.get(2)?,
                updated_at: row.get(3)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    for r in rows {
        out.push(r.map_err(|e| e.to_string())?);
    }
    Ok(out)
}

#[tauri::command]
fn log_incident(
    state: State<'_, DbState>,
    id: String,
    city_id: String,
    sim_time_sec: f64,
    cause: String,
    created_at: String,
) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT OR REPLACE INTO incident_log (id, city_id, sim_time_sec, cause, created_at) VALUES (?1, ?2, ?3, ?4, ?5)",
        params![id, city_id, sim_time_sec, cause, created_at],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn get_recent_incidents(
    state: State<'_, DbState>,
    city_id: String,
    limit: i64,
) -> Result<Vec<IncidentRow>, String> {
    let clamped_limit = limit.clamp(1, 100);
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT id, city_id, sim_time_sec, cause, created_at
             FROM incident_log
             WHERE city_id = ?1
             ORDER BY created_at DESC
             LIMIT ?2",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![city_id, clamped_limit], |row| {
            Ok(IncidentRow {
                id: row.get(0)?,
                city_id: row.get(1)?,
                sim_time_sec: row.get(2)?,
                cause: row.get(3)?,
                created_at: row.get(4)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    for r in rows {
        out.push(r.map_err(|e| e.to_string())?);
    }
    Ok(out)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let app_dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&app_dir)?;
            let db_path = app_dir.join("trap-pik.db");
            let conn = Connection::open(db_path)?;
            conn.execute_batch(
                "
                CREATE TABLE IF NOT EXISTS intersection_rules (
                    city_id TEXT PRIMARY KEY,
                    rules_json TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS city_scores (
                    city_id TEXT PRIMARY KEY,
                    best_score INTEGER NOT NULL,
                    best_exited INTEGER NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS incident_log (
                    id TEXT PRIMARY KEY,
                    city_id TEXT NOT NULL,
                    sim_time_sec REAL NOT NULL,
                    cause TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                ",
            )?;

            app.manage(DbState {
                conn: Mutex::new(conn),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            save_signal_rules,
            load_signal_rules,
            save_city_score,
            get_city_scores,
            log_incident,
            get_recent_incidents
        ])
        .run(tauri::generate_context!())
        .expect("error while running Trap-Pik desktop app");
}
