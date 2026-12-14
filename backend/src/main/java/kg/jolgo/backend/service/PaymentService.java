
package kg.jolgo.backend.service;

import kg.jolgo.backend.entity.Payment;
import kg.jolgo.backend.entity.TaxiOrder;
import kg.jolgo.backend.repository.OrderRepository;
import kg.jolgo.backend.repository.PaymentRepository;
import kg.jolgo.backend.repository.UserRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
public class PaymentService {

    private final PaymentRepository paymentRepository;
    private final OrderRepository orderRepository;
    private final UserRepository userRepository;

    public PaymentService(
            PaymentRepository paymentRepository,
            OrderRepository orderRepository,
            UserRepository userRepository
    ) {
        this.paymentRepository = paymentRepository;
        this.orderRepository = orderRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public Payment createDemoPayment(
            String phone,
            Long orderId,
            String paymentMethod
    ) {
        if (paymentMethod == null) {
            throw new IllegalArgumentException(
                    "Выберите способ оплаты"
            );
        }

        String method = paymentMethod.toUpperCase(Locale.ROOT);

        if (!method.equals("ELCART") && !method.equals("MBANK")) {
            throw new IllegalArgumentException(
                    "Доступные способы оплаты: ELCART или MBANK"
            );
        }

        var passenger = userRepository.findByPhone(phone)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Пользователь не найден"
                        )
                );

        TaxiOrder order = orderRepository.findById(orderId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Заказ не найден"
                        )
                );

        if (!order.getPassenger().getId().equals(passenger.getId())) {
            throw new IllegalArgumentException(
                    "Вы не можете оплатить чужой заказ"
            );
        }

        if (paymentRepository.findByOrderId(orderId).isPresent()) {
            throw new IllegalArgumentException(
                    "Для этого заказа платёж уже создан"
            );
        }

        Payment payment = new Payment();

        payment.setOrder(order);
        payment.setAmount(order.getPrice());
        payment.setPaymentMethod(method);

        // Демонстрационная оплата
        payment.setStatus("PAID");

        return paymentRepository.save(payment);
    }
}
