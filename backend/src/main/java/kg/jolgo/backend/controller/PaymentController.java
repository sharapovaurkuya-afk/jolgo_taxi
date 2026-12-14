
package kg.jolgo.backend.controller;

import kg.jolgo.backend.entity.Payment;
import kg.jolgo.backend.service.PaymentService;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/payments")
@CrossOrigin(origins = "http://localhost:5173")
public class PaymentController {

    private final PaymentService paymentService;

    public PaymentController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    @PostMapping("/demo")
    public ResponseEntity<?> createDemoPayment(
            @RequestBody Map<String, Object> request,
            Authentication authentication
    ) {
        try {
            Long orderId = Long.valueOf(
                    request.get("orderId").toString()
            );

            String paymentMethod = request.get("paymentMethod").toString();

            Payment payment = paymentService.createDemoPayment(
                    authentication.getName(),
                    orderId,
                    paymentMethod
            );

            return ResponseEntity.ok(Map.of(
                    "message", "Демонстрационная оплата успешна",
                    "paymentId", payment.getId(),
                    "orderId", payment.getOrder().getId(),
                    "amount", payment.getAmount(),
                    "paymentMethod", payment.getPaymentMethod(),
                    "status", payment.getStatus()
            ));

        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(
                    Map.of("message", e.getMessage())
            );
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(
                    Map.of("message", "Ошибка при обработке платежа")
            );
        }
    }
}
