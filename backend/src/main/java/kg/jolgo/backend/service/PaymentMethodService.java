
package kg.jolgo.backend.service;

import kg.jolgo.backend.entity.PaymentMethod;
import kg.jolgo.backend.entity.Role;
import kg.jolgo.backend.entity.User;

import kg.jolgo.backend.repository.PaymentMethodRepository;
import kg.jolgo.backend.repository.UserRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class PaymentMethodService {

    private final PaymentMethodRepository paymentMethodRepository;
    private final UserRepository userRepository;

    public PaymentMethodService(
            PaymentMethodRepository paymentMethodRepository,
            UserRepository userRepository
    ) {
        this.paymentMethodRepository = paymentMethodRepository;
        this.userRepository = userRepository;
    }

    // Привязка демонстрационной карты
    @Transactional
    public PaymentMethod addPaymentMethod(
            String phone,
            String paymentProvider,
            String lastFourDigits
    ) {
        User user = getPassenger(phone);

        if (paymentProvider == null) {
            throw new IllegalArgumentException(
                    "Выберите платёжную систему"
            );
        }

        String provider = paymentProvider.toUpperCase(Locale.ROOT);

        if (!provider.equals("ELCART") &&
                !provider.equals("MBANK")) {
            throw new IllegalArgumentException(
                    "Доступные системы: ELCART или MBANK"
            );
        }

        if (lastFourDigits == null ||
                !lastFourDigits.matches("[0-9]{4}")) {
            throw new IllegalArgumentException(
                    "Введите последние четыре цифры карты"
            );
        }

        PaymentMethod paymentMethod = new PaymentMethod();

        paymentMethod.setUser(user);
        paymentMethod.setPaymentProvider(provider);
        paymentMethod.setLastFourDigits(lastFourDigits);

        // Демонстрационный токен.
        // Реальный токен должен выдавать платёжный провайдер.
        paymentMethod.setCardToken(UUID.randomUUID().toString());

        // Первая карта становится основной
        List<PaymentMethod> existingMethods =
                paymentMethodRepository
                        .findByUserOrderByCreatedAtDesc(user);

        paymentMethod.setDefault(existingMethods.isEmpty());

        return paymentMethodRepository.save(paymentMethod);
    }

    // Получение карт пользователя
    @Transactional(readOnly = true)
    public List<PaymentMethod> getPaymentMethods(String phone) {
        User user = getPassenger(phone);

        return paymentMethodRepository
                .findByUserOrderByCreatedAtDesc(user);
    }

    // Проверка пользователя и его роли
    private User getPassenger(String phone) {
        User user = userRepository.findByPhone(phone)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Пользователь не найден"
                        )
                );

        if (user.getRole() != Role.PASSENGER) {
            throw new IllegalArgumentException(
                    "Привязывать карты могут только пассажиры"
            );
        }

        return user;
    }
}
