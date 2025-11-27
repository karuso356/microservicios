package main

type Plan struct {
	ID     int     `json:"id"`
	Nombre string  `json:"nombre"`
	Precio float64 `json:"precio"`
}

type Compra struct {
	ID        int `json:"id"`
	UsuarioID int `json:"usuario_id"`
	PlanID    int `json:"plan_id"`
}
