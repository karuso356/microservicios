package com.example.citas;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.web.bind.annotation.*;
import org.springframework.beans.factory.annotation.Autowired;
import java.util.List;

@SpringBootApplication
public class CitasApplication {
    public static void main(String[] args) {
        SpringApplication.run(CitasApplication.class, args);
    }
}

@Entity
class Cita {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public String paciente;
    public String fecha;
}

interface CitaRepository extends JpaRepository<Cita, Long> {}

@RestController
@RequestMapping("/citas")
@CrossOrigin(origins = "*")
class CitaController {
    @Autowired CitaRepository repository;

    @GetMapping
    public List<Cita> listar() { return repository.findAll(); }

    @PostMapping
    public Cita crear(@RequestBody Cita cita) { return repository.save(cita); }
}