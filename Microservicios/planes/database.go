package main

import (
	"database/sql"
	"log"

	_ "github.com/mattn/go-sqlite3"
)

var DB *sql.DB

func ConectarBD() {
	var err error
	DB, err = sql.Open("sqlite3", "./planes.db")
	if err != nil {
		log.Fatal(err)
	}

	if err := DB.Ping(); err != nil {
		log.Fatal("No se pudo conectar a la base:", err)
	}

	crearTablas()
}

func crearTablas() {
	DB.Exec(`CREATE TABLE IF NOT EXISTS planes (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		nombre TEXT,
		precio REAL
	)`)

	DB.Exec(`CREATE TABLE IF NOT EXISTS compras (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		usuario_id INTEGER,
		plan_id INTEGER
	)`)
}
