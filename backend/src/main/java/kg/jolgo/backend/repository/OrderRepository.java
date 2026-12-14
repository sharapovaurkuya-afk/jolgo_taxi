
package kg.jolgo.backend.repository;

import kg.jolgo.backend.entity.TaxiOrder;
import kg.jolgo.backend.entity.User;
import kg.jolgo.backend.entity.OrderStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface OrderRepository extends JpaRepository<TaxiOrder, Long> {

    List<TaxiOrder> findByPassengerOrderByCreatedAtDesc(User passenger);

    List<TaxiOrder> findByDriverOrderByCreatedAtDesc(User driver);

    List<TaxiOrder> findByStatusOrderByCreatedAtAsc(OrderStatus status);

    List<TaxiOrder> findAllByOrderByCreatedAtDesc();

    long countByStatus(OrderStatus status);
}
