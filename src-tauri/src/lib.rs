use rusqlite::{types::Value, Connection};
use serde_json::{Map, Value as JsonValue};
use std::sync::Mutex;
use tauri::{Manager, State};

struct DbState {
    conn: Mutex<Connection>,
}

fn json_to_sql_values(params: Vec<JsonValue>) -> Vec<Value> {
    params
        .into_iter()
        .map(|v| match v {
            JsonValue::Null => Value::Null,
            JsonValue::Bool(b) => Value::Integer(if b { 1 } else { 0 }),
            JsonValue::Number(n) => {
                if let Some(i) = n.as_i64() {
                    Value::Integer(i)
                } else if let Some(f) = n.as_f64() {
                    Value::Real(f)
                } else {
                    Value::Null
                }
            }
            JsonValue::String(s) => Value::Text(s),
            other => Value::Text(other.to_string()),
        })
        .collect()
}

#[tauri::command]
fn db_execute(
    state: State<'_, DbState>,
    sql: String,
    params: Vec<JsonValue>,
) -> Result<usize, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let sql_params = json_to_sql_values(params);
    conn.execute(&sql, rusqlite::params_from_iter(sql_params))
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn db_query(
    state: State<'_, DbState>,
    sql: String,
    params: Vec<JsonValue>,
) -> Result<Vec<JsonValue>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let sql_params = json_to_sql_values(params);
    let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;
    let col_names: Vec<String> = stmt
        .column_names()
        .iter()
        .map(|s| s.to_string())
        .collect();

    let rows = stmt
        .query_map(rusqlite::params_from_iter(sql_params), |row| {
            let mut obj = Map::new();
            for (i, name) in col_names.iter().enumerate() {
                let val = match row.get_ref(i)? {
                    rusqlite::types::ValueRef::Null => JsonValue::Null,
                    rusqlite::types::ValueRef::Integer(n) => JsonValue::from(n),
                    rusqlite::types::ValueRef::Real(f) => JsonValue::from(f),
                    rusqlite::types::ValueRef::Text(bytes) => {
                        JsonValue::String(String::from_utf8_lossy(bytes).into_owned())
                    }
                    rusqlite::types::ValueRef::Blob(bytes) => JsonValue::from(bytes.to_vec()),
                };
                obj.insert(name.clone(), val);
            }
            Ok(JsonValue::Object(obj))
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
            let app_dir = app
                .path()
                .app_data_dir()
                .expect("failed to resolve app data dir");
            std::fs::create_dir_all(&app_dir)?;
            let db_path = app_dir.join("trap-pik.db");
            let conn = Connection::open(db_path).expect("failed to open native SQLite database");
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
            )
            .expect("failed to initialize SQLite schema");

            app.manage(DbState {
                conn: Mutex::new(conn),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![db_execute, db_query])
        .run(tauri::generate_context!())
        .expect("error while running Trap-Pik desktop app");
}
