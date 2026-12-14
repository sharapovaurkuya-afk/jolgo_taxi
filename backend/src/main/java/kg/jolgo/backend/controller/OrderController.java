
package kg.jolgo.backend.controller;

import kg.jolgo.backend.dto.CreateOrderRequest;
import kg.jolgo.backend.entity.TaxiOrder;
import kg.jolgo.backend.service.OrderService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    // ==========================================
    // СОЗДАНИЕ ЗАКАЗА ПАССАЖИРОМ
    // ==========================================

    @PostMapping
    public ResponseEntity<?> createOrder(
            Authentication authentication,
            @RequestBody CreateOrderRequest request
    ) {
        try {
            TaxiOrder order = orderService.createOrder(
                    authentication.getName(),
                    request
            );

            return ResponseEntity.status(HttpStatus.CREATED)
                    .body(toResponse(order));

        } catch (IllegalArgumentException e) {
            return error(e, HttpStatus.BAD_REQUEST);
        }
    }

    // ==========================================
    // ПОЛУЧЕНИЕ ДОСТУПНЫХ ЗАКАЗОВ ВОДИТЕЛЕМ
    // ==========================================

    @GetMapping("/available")
    public ResponseEntity<?> getAvailableOrders(
            Authentication authentication
    ) {
        try {
            return ResponseEntity.ok(
                    orderService.getAvailableOrders(authentication.getName())
                            .stream()
                            .map(this::toResponse)
                            .toList()
            );

        } catch (IllegalArgumentException e) {
            return error(e, HttpStatus.FORBIDDEN);
        }
    }

    // ==========================================
    // ПРИНЯТИЕ ЗАКАЗА ВОДИТЕЛЕМ
    // ==========================================

    @PostMapping("/{id}/accept")
    public ResponseEntity<?> acceptOrder(
            Authentication authentication,
            @PathVariable Long id
    ) {
        try {
            TaxiOrder order = orderService.acceptOrder(
                    authentication.getName(),
                    id
            );

            return ResponseEntity.ok(toResponse(order));

        } catch (IllegalArgumentException e) {
            return error(e, HttpStatus.BAD_REQUEST);
        }
    }

    // ==========================================
    // ВОДИТЕЛЬ ПРИБЫЛ
    // ==========================================

    @PostMapping("/{id}/arrived")
    public ResponseEntity<?> driverArrived(
            Authentication authentication,
            @PathVariable Long id
    ) {
        try {
            TaxiOrder order = orderService.driverArrived(
                    authentication.getName(),
                    id
            );

            return ResponseEntity.ok(toResponse(order));

        } catch (IllegalArgumentException e) {
            return error(e, HttpStatus.BAD_REQUEST);
        }
    }

    // ==========================================
    // НАЧАЛО ПОЕЗДКИ
    // ==========================================

    @PostMapping("/{id}/start")
    public ResponseEntity<?> startTrip(
            Authentication authentication,
            @PathVariable Long id
    ) {
        try {
            TaxiOrder order = orderService.startTrip(
                    authentication.getName(),
                    id
            );

            return ResponseEntity.ok(toResponse(order));

        } catch (IllegalArgumentException e) {
            return error(e, HttpStatus.BAD_REQUEST);
        }
    }

    // ==========================================
    // ЗАВЕРШЕНИЕ ПОЕЗДКИ
    // ==========================================

    @PostMapping("/{id}/complete")
    public ResponseEntity<?> completeTrip(
            Authentication authentication,
            @PathVariable Long id
    ) {
        try {
            TaxiOrder order = orderService.completeTrip(
                    authentication.getName(),
                    id
            );

            return ResponseEntity.ok(toResponse(order));

        } catch (IllegalArgumentException e) {
            return error(e, HttpStatus.BAD_REQUEST);
        }
    }

    // ==========================================
    // ОТМЕНА ЗАКАЗА
    // ==========================================

    @PostMapping("/{id}/cancel")
    public ResponseEntity<?> cancelOrder(
            Authentication authentication,
            @PathVariable Long id
    ) {
        try {
            TaxiOrder order = orderService.cancelOrder(
                    authentication.getName(),
                    id
            );

            return ResponseEntity.ok(toResponse(order));

        } catch (IllegalArgumentException e) {
            return error(e, HttpStatus.BAD_REQUEST);
        }
    }

    // ==========================================
    // ИСТОРИЯ ЗАКАЗОВ ПАССАЖИРА
    // ==========================================

    @GetMapping("/passenger/history")
    public ResponseEntity<?> passengerHistory(
            Authentication authentication
    ) {
        try {
            return ResponseEntity.ok(
                    orderService.getPassengerOrders(authentication.getName())
                            .stream()
                            .map(this::toResponse)
                            .toList()
            );

        } catch (IllegalArgumentException e) {
            return error(e, HttpStatus.FORBIDDEN);
        }
    }

    // ==========================================
    // ИСТОРИЯ ЗАКАЗОВ ВОДИТЕЛЯ
    // ==========================================

    @GetMapping("/driver/history")
    public ResponseEntity<?> driverHistory(
            Authentication authentication
    ) {
        try {
            return ResponseEntity.ok(
                    orderService.getDriverOrders(authentication.getName())
                            .stream()
                            .map(this::toResponse)
                            .toList()
            );

        } catch (IllegalArgumentException e) {
            return error(e, HttpStatus.FORBIDDEN);
        }
    }

    // ==========================================
    // GPS: ВОДИТЕЛЬ ОТПРАВЛЯЕТ КООРДИНАТЫ
    // ==========================================

    @PostMapping("/{id}/location")
    public ResponseEntity<?> updateDriverLocation(
            Authentication authentication,
            @PathVariable Long id,
            @RequestBody DriverLocationRequest request
    ) {
        try {
            TaxiOrder order = orderService.updateDriverLocation(
                    authentication.getName(),
                    id,
                    request.latitude(),
                    request.longitude()
            );

            Map<String, Object> response = new LinkedHashMap<>();

            response.put("latitude", order.getDriverLatitude());
            response.put("longitude", order.getDriverLongitude());
            response.put("updatedAt", order.getDriverLocationUpdatedAt());

            return ResponseEntity.ok(response);

        } catch (IllegalArgumentException e) {
            return error(e, HttpStatus.BAD_REQUEST);
        }
    }

    // ==========================================
    // GPS: ПАССАЖИР ПОЛУЧАЕТ КООРДИНАТЫ
    // ==========================================

    @GetMapping("/{id}/location")
    public ResponseEntity<?> getDriverLocation(
            Authentication authentication,
            @PathVariable Long id
    ) {
        try {
            TaxiOrder order = orderService.getDriverLocationForPassenger(
                    authentication.getName(),
                    id
            );

            if (order.getDriverLatitude() == null
                    || order.getDriverLongitude() == null) {
                return ResponseEntity.noContent().build();
            }

            Map<String, Object> response = new LinkedHashMap<>();

            response.put("latitude", order.getDriverLatitude());
            response.put("longitude", order.getDriverLongitude());
            response.put("updatedAt", order.getDriverLocationUpdatedAt());

            return ResponseEntity.ok(response);

        } catch (IllegalArgumentException e) {
            return error(e, HttpStatus.FORBIDDEN);
        }
    }

    // ==========================================
    // DTO ДЛЯ GPS-КООРДИНАТ
    // ==========================================

    public record DriverLocationRequest(
            Double latitude,
            Double longitude
    ) {}

    // ==========================================
    // ФОРМИРОВАНИЕ ОТВЕТА О ЗАКАЗЕ
    // ==========================================

    private Map<String, Object> toResponse(TaxiOrder order) {

        Map<String, Object> response = new LinkedHashMap<>();

        response.put("id", order.getId());

        // Информация о пассажире
        response.put(
                "passengerName",
                order.getPassenger().getFullName()
        );

        response.put(
                "passengerPhone",
                order.getPassenger().getPhone()
        );

        // Информация о водителе
        response.put(
                "driverName",
                order.getDriver() == null
                        ? ""
                        : order.getDriver().getFullName()
        );

        response.put(
                "driverPhone",
                order.getDriver() == null
                        ? ""
                        : order.getDriver().getPhone()
        );

        // Информация об автомобиле водителя
        response.put(
                "driverCarModel",
                order.getDriver() == null
                        ? ""
                        : order.getDriver().getCarModel()
        );

        response.put(
                "driverCarColor",
                order.getDriver() == null
                        ? ""
                        : order.getDriver().getCarColor()
        );

        response.put(
                "driverCarNumber",
                order.getDriver() == null
                        ? ""
                        : order.getDriver().getCarNumber()
        );

        // Информация о маршруте
        response.put("pickupAddress", order.getPickupAddress());
        response.put("destinationAddress", order.getDestinationAddress());

        // Информация о заказе
        response.put("tariff", order.getTariff());
        response.put("price", order.getPrice());
        response.put("status", order.getStatus().name());
        response.put("createdAt", order.getCreatedAt());

        // GPS-координаты водителя
        response.put("driverLatitude", order.getDriverLatitude());
        response.put("driverLongitude", order.getDriverLongitude());
        response.put(
                "driverLocationUpdatedAt",
                order.getDriverLocationUpdatedAt()
        );

        return response;
    }

    // ==========================================
    // ОБРАБОТКА ОШИБОК
    // ==========================================

    private ResponseEntity<?> error(
            IllegalArgumentException e,
            HttpStatus status
    ) {
        return ResponseEntity.status(status).body(
                Map.of("message", e.getMessage())
        );
    }
}
