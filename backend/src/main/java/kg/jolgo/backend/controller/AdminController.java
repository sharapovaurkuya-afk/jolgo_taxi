
package kg.jolgo.backend.controller;

import kg.jolgo.backend.entity.*;
import kg.jolgo.backend.repository.*;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final UserRepository userRepository;
    private final OrderRepository orderRepository;
    private final PaymentRepository paymentRepository;

    public AdminController(
            UserRepository userRepository,
            OrderRepository orderRepository,
            PaymentRepository paymentRepository
    ) {
        this.userRepository = userRepository;
        this.orderRepository = orderRepository;
        this.paymentRepository = paymentRepository;
    }

    // Статистика главной панели
    @GetMapping("/dashboard")
    public ResponseEntity<Map<String, Object>> getDashboard() {

        Map<String, Object> result = new LinkedHashMap<>();

        result.put("totalUsers", userRepository.count());
        result.put("totalPassengers",
                userRepository.countByRole(Role.PASSENGER));
        result.put("totalDrivers",
                userRepository.countByRole(Role.DRIVER));
        result.put("totalOrders", orderRepository.count());

        result.put("searchingOrders",
                orderRepository.countByStatus(OrderStatus.SEARCHING));
        result.put("activeOrders",
                orderRepository.countByStatus(OrderStatus.ACCEPTED)
                        + orderRepository.countByStatus(OrderStatus.DRIVER_ARRIVED)
                        + orderRepository.countByStatus(OrderStatus.IN_PROGRESS));
        result.put("completedOrders",
                orderRepository.countByStatus(OrderStatus.COMPLETED));

        List<Payment> payments = paymentRepository.findAll();

        BigDecimal totalPaid = payments.stream()
                .filter(payment -> "PAID".equalsIgnoreCase(payment.getStatus()))
                .map(Payment::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        result.put("totalPaid", totalPaid);
        result.put("totalPayments", payments.size());

        return ResponseEntity.ok(result);
    }

    // Все пользователи без паролей
    @GetMapping("/users")
    public ResponseEntity<List<Map<String, Object>>> getUsers() {

        List<Map<String, Object>> result = userRepository.findAll()
                .stream()
                .map(this::userToResponse)
                .toList();

        return ResponseEntity.ok(result);
    }

    // Все пассажиры
    @GetMapping("/passengers")
    public ResponseEntity<List<Map<String, Object>>> getPassengers() {

        return ResponseEntity.ok(
                userRepository.findByRoleOrderByCreatedAtDesc(Role.PASSENGER)
                        .stream()
                        .map(this::userToResponse)
                        .toList()
        );
    }

    // Все водители
    @GetMapping("/drivers")
    public ResponseEntity<List<Map<String, Object>>> getDrivers() {

        return ResponseEntity.ok(
                userRepository.findByRoleOrderByCreatedAtDesc(Role.DRIVER)
                        .stream()
                        .map(this::userToResponse)
                        .toList()
        );
    }

    // Все заказы
    @GetMapping("/orders")
    public ResponseEntity<List<Map<String, Object>>> getOrders() {

        List<Map<String, Object>> result = orderRepository
                .findAllByOrderByCreatedAtDesc()
                .stream()
                .map(this::orderToResponse)
                .toList();

        return ResponseEntity.ok(result);
    }

    // Все платежи
    @GetMapping("/payments")
    public ResponseEntity<List<Map<String, Object>>> getPayments() {

        List<Map<String, Object>> result = paymentRepository.findAll()
                .stream()
                .map(this::paymentToResponse)
                .toList();

        return ResponseEntity.ok(result);
    }

    private Map<String, Object> userToResponse(User user) {

        Map<String, Object> result = new LinkedHashMap<>();

        result.put("id", user.getId());
        result.put("fullName", user.getFullName());
        result.put("phone", user.getPhone());
        result.put("role", user.getRole());
        result.put("carModel", user.getCarModel());
        result.put("carColor", user.getCarColor());
        result.put("carNumber", user.getCarNumber());
        result.put("createdAt", user.getCreatedAt());

        return result;
    }

    private Map<String, Object> orderToResponse(TaxiOrder order) {

        Map<String, Object> result = new LinkedHashMap<>();

        result.put("id", order.getId());
        result.put("passengerName",
                order.getPassenger().getFullName());
        result.put("passengerPhone",
                order.getPassenger().getPhone());

        result.put("driverName",
                order.getDriver() != null
                        ? order.getDriver().getFullName()
                        : null);

        result.put("driverPhone",
                order.getDriver() != null
                        ? order.getDriver().getPhone()
                        : null);

        result.put("pickupAddress", order.getPickupAddress());
        result.put("destinationAddress", order.getDestinationAddress());
        result.put("tariff", order.getTariff());
        result.put("price", order.getPrice());
        result.put("status", order.getStatus());
        result.put("createdAt", order.getCreatedAt());

        return result;
    }

    private Map<String, Object> paymentToResponse(Payment payment) {

        Map<String, Object> result = new LinkedHashMap<>();

        result.put("id", payment.getId());
        result.put("orderId", payment.getOrder().getId());
        result.put("passengerName",
                payment.getOrder().getPassenger().getFullName());
        result.put("amount", payment.getAmount());
        result.put("paymentMethod", payment.getPaymentMethod());
        result.put("status", payment.getStatus());
        result.put("createdAt", payment.getCreatedAt());

        return result;
    }
}
