package main

import (
	"encoding/json"
	"log"
	"net/http"
)

func main() {
	ConectarBD()

	http.HandleFunc("/planes", manejarPlanes)
	http.HandleFunc("/compras", manejarCompras)

	log.Println("Microservicio Go escuchando en puerto 8003...")
	http.ListenAndServe(":8003", nil)
}

func manejarPlanes(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case "GET":
		filas, _ := DB.Query("SELECT id, nombre, precio FROM planes")
		var planes []Plan

		for filas.Next() {
			var p Plan
			filas.Scan(&p.ID, &p.Nombre, &p.Precio)
			planes = append(planes, p)
		}

		json.NewEncoder(w).Encode(planes)

	case "POST":
		var p Plan
		json.NewDecoder(r.Body).Decode(&p)

		res, _ := DB.Exec("INSERT INTO planes (nombre, precio) VALUES (?, ?)", p.Nombre, p.Precio)
		id, _ := res.LastInsertId()
		p.ID = int(id)

		json.NewEncoder(w).Encode(p)
	}
}

func manejarCompras(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case "GET":
		filas, _ := DB.Query("SELECT id, usuario_id, plan_id FROM compras")
		var compras []Compra

		for filas.Next() {
			var c Compra
			filas.Scan(&c.ID, &c.UsuarioID, &c.PlanID)
			compras = append(compras, c)
		}

		json.NewEncoder(w).Encode(compras)

	case "POST":
		var c Compra
		json.NewDecoder(r.Body).Decode(&c)

		res, _ := DB.Exec("INSERT INTO compras (usuario_id, plan_id) VALUES (?, ?)", c.UsuarioID, c.PlanID)
		id, _ := res.LastInsertId()
		c.ID = int(id)

		json.NewEncoder(w).Encode(c)
	}
}
