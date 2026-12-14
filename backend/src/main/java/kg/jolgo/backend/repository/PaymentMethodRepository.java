
package kg.jolgo.backend.repository;

import kg.jolgo.backend.entity.PaymentMethod;
import kg.jolgo.backend.entity.User;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PaymentMethodRepository
        extends JpaRepository<PaymentMethod, Long> {

    List<PaymentMethod> findByUserOrderByCreatedAtDesc(User user);

    boolean existsByCardToken(String cardToken);
}
