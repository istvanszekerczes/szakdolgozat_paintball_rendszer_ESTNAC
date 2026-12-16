package com.paintball.app.car;

import java.util.List;
import java.util.Locale;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.paintball.app.common.ConflictException;
import com.paintball.app.common.NotFoundException;
import com.paintball.app.schedule.CrewCapacity;

/** Autók (Erőforrások → Autók). Elég egyszerű ahhoz, hogy a controller közvetlenül a repositoryt hívja. */
@RestController
@RequestMapping("/api/admin/cars")
public class CarController {

    private final CarRepository carRepository;
    private final CrewCapacity crewCapacity;

    public CarController(CarRepository carRepository, CrewCapacity crewCapacity) {
        this.crewCapacity = crewCapacity;
        this.carRepository = carRepository;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<CarResponse> list() {
        return carRepository.findAllByOrderByActiveDescPlateAsc().stream().map(CarResponse::from).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public CarResponse create(@Valid @RequestBody CarRequest request) {
        Car car = new Car();
        apply(car, request);
        Car saved = carRepository.save(car);
        // Eggyel több autó: a következő napokat újra elosztjuk az autók között.
        crewCapacity.assignCarsFromToday();
        return CarResponse.from(saved);
    }

    @PutMapping("/{id}")
    @Transactional
    public CarResponse update(@PathVariable Long id, @Valid @RequestBody CarRequest request) {
        Car car = carRepository.findById(id).orElseThrow(() -> new NotFoundException("Nincs ilyen autó: " + id));
        apply(car, request);
        crewCapacity.assignCarsFromToday();
        return CarResponse.from(car);
    }

    private void apply(Car car, CarRequest request) {
        String plate = request.plate().trim().toUpperCase(Locale.ROOT);
        carRepository.findByPlateIgnoreCase(plate)
                .filter(other -> !other.getId().equals(car.getId()))
                .ifPresent(other -> {
                    throw new ConflictException("Már van autó ezzel a rendszámmal: " + plate);
                });
        car.setPlate(plate);
        // Egy autóban mindig csak egy dolgozó van, így az ülések száma nem számít, a régi kliensek miatt maradt meg.
        if (request.seats() != null) {
            car.setSeats(request.seats());
        } else if (car.getSeats() <= 0) {
            car.setSeats(1);
        }
        car.setActive(request.active() == null || request.active());
    }

    public record CarRequest(
            @NotBlank(message = "Add meg a rendszámot.") @Size(max = 20) String plate,
            @Positive(message = "Legalább 1 férőhely kell.") @Max(value = 60, message = "Legfeljebb 60 férőhely.") Integer seats,
            Boolean active) {
    }

    public record CarResponse(Long id, String plate, int seats, boolean active) {

        static CarResponse from(Car car) {
            return new CarResponse(car.getId(), car.getPlate(), car.getSeats(), car.isActive());
        }
    }
}
