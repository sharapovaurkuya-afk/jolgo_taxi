
package kg.jolgo.backend.controller;

import kg.jolgo.backend.entity.PaymentMethod;
import kg.jolgo.backend.service.PaymentMethodService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/payment-methods")
@CrossOrigin(origins = "http://localhost:5173")
public class PaymentMethodController {

    private final PaymentMethodService paymentMethodService;

    public PaymentMethodController(
            PaymentMethodService paymentMethodService
    ) {
        this.paymentMethodService = paymentMethodService;
    }

    // Привязка карты
    @PostMapping
    public ResponseEntity<?> addPaymentMethod(
            @RequestBody Map<String, String> request,
            Authentication authentication
    ) {
        try {
            String paymentProvider = request.get("paymentProvider");
            String lastFourDigits = request.get("lastFourDigits");

            PaymentMethod method =
                    paymentMethodService.addPaymentMethod(
                            authentication.getName(),
                            paymentProvider,
                            lastFourDigits
                    );

            return ResponseEntity.status(HttpStatus.CREATED).body(
                    Map.of(
                            "message", "Карта успешно привязана",
                            "id", method.getId(),
                            "paymentProvider", method.getPaymentProvider(),
                            "lastFourDigits", method.getLastFourDigits(),
                            "isDefault", method.isDefault()
                    )
            );

        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(
                    Map.of("message", e.getMessage())
            );
        }
    }

    // Получение карт текущего пользователя
    @GetMapping
    public ResponseEntity<?> getPaymentMethods(
            Authentication authentication
    ) {
        try {
            List<Map<String, Object>> methods =
                    paymentMethodService
                            .getPaymentMethods(authentication.getName())
                            .stream()
                            .map(method -> Map.<String, Object>of(
                                    "id", method.getId(),
                                    "paymentProvider", method.getPaymentProvider(),
                                    "lastFourDigits", method.getLastFourDigits(),
                                    "isDefault", method.isDefault(),
                                    "createdAt", method.getCreatedAt().toString()
                            ))
                            .toList();

            return ResponseEntity.ok(methods);

        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(
                    Map.of("message", e.getMessage())
            );
        }
    }
}
