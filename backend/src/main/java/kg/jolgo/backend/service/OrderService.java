
package kg.jolgo.backend.service;

import kg.jolgo.backend.dto.CreateOrderRequest;
import kg.jolgo.backend.entity.OrderStatus;
import kg.jolgo.backend.entity.Role;
import kg.jolgo.backend.entity.TaxiOrder;
import kg.jolgo.backend.entity.User;
import kg.jolgo.backend.repository.OrderRepository;
import kg.jolgo.backend.repository.UserRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class OrderService {

    private final OrderRepository orderRepository;
    private final UserRepository userRepository;

    public OrderService(
            OrderRepository orderRepository,
            UserRepository userRepository
    ) {
        this.orderRepository = orderRepository;
        this.userRepository = userRepository;
    }

    // ========================================
    // СОЗДАНИЕ ЗАКАЗА ПАССАЖИРОМ
    // ========================================

    public TaxiOrder createOrder(
            String phone,
            CreateOrderRequest request
    ) {
        User passenger = getUser(phone);

        if (passenger.getRole() != Role.PASSENGER) {
            throw new IllegalArgumentException(
                    "Создавать заказы могут только пассажиры"
            );
        }

        if (request.getPickupAddress() == null ||
                request.getPickupAddress().isBlank() ||
                request.getDestinationAddress() == null ||
                request.getDestinationAddress().isBlank() ||
                request.getTariff() == null ||
                request.getPrice() == null ||
                request.getPrice().signum() <= 0) {

            throw new IllegalArgumentException(
                    "Проверьте адреса, тариф и стоимость поездки"
            );
        }

        if (!List.of("STANDARD", "COMFORT", "BUSINESS")
                .contains(request.getTariff().toUpperCase())) {
            throw new IllegalArgumentException("Неизвестный тариф");
        }

        TaxiOrder order = new TaxiOrder();
        order.setPassenger(passenger);
        order.setPickupAddress(request.getPickupAddress());
        order.setDestinationAddress(request.getDestinationAddress());
        order.setTariff(request.getTariff().toUpperCase());
        order.setPrice(request.getPrice());
        order.setStatus(OrderStatus.SEARCHING);

        return orderRepository.save(order);
    }

    // ========================================
    // ПРОСМОТР СВОБОДНЫХ ЗАКАЗОВ
    // ========================================

    public List<TaxiOrder> getAvailableOrders(String phone) {
        User driver = getUser(phone);

        if (driver.getRole() != Role.DRIVER) {
            throw new IllegalArgumentException(
                    "Просматривать заказы могут только водители"
            );
        }

        return orderRepository.findByStatusOrderByCreatedAtAsc(
                OrderStatus.SEARCHING
        );
    }

    // ========================================
    // ПРИНЯТИЕ ЗАКАЗА
    // ========================================

    @Transactional
    public TaxiOrder acceptOrder(String phone, Long orderId) {
        User driver = getUser(phone);

        if (driver.getRole() != Role.DRIVER) {
            throw new IllegalArgumentException(
                    "Принимать заказы могут только водители"
            );
        }

        TaxiOrder order = getOrder(orderId);

        if (order.getStatus() != OrderStatus.SEARCHING) {
            throw new IllegalArgumentException(
                    "Заказ уже принят или отменён"
            );
        }

        order.setDriver(driver);
        order.setStatus(OrderStatus.ACCEPTED);

        return orderRepository.save(order);
    }

    // ========================================
    // ВОДИТЕЛЬ ПРИБЫЛ
    // ========================================

    @Transactional
    public TaxiOrder driverArrived(String phone, Long orderId) {
        TaxiOrder order = getDriverOrder(phone, orderId);

        if (order.getStatus() != OrderStatus.ACCEPTED) {
            throw new IllegalArgumentException(
                    "Нельзя изменить статус этого заказа"
            );
        }

        order.setDriverArrivedAt(LocalDateTime.now());
        order.setStatus(OrderStatus.DRIVER_ARRIVED);

        return orderRepository.save(order);
    }

    // ========================================
    // НАЧАЛО ПОЕЗДКИ
    // ========================================

    @Transactional
    public TaxiOrder startTrip(String phone, Long orderId) {
        TaxiOrder order = getDriverOrder(phone, orderId);

        if (order.getStatus() != OrderStatus.DRIVER_ARRIVED) {
            throw new IllegalArgumentException(
                    "Сначала необходимо отметить прибытие"
            );
        }

        order.setTripStartedAt(LocalDateTime.now());
        order.setStatus(OrderStatus.IN_PROGRESS);

        return orderRepository.save(order);
    }

    // ========================================
    // ЗАВЕРШЕНИЕ ПОЕЗДКИ
    // ========================================

    @Transactional
    public TaxiOrder completeTrip(String phone, Long orderId) {
        TaxiOrder order = getDriverOrder(phone, orderId);

        if (order.getStatus() != OrderStatus.IN_PROGRESS) {
            throw new IllegalArgumentException(
                    "Поездка ещё не началась"
            );
        }

        order.setStatus(OrderStatus.COMPLETED);

        return orderRepository.save(order);
    }

    // ========================================
    // ОТМЕНА ЗАКАЗА ПАССАЖИРОМ
    // ========================================

    @Transactional
    public TaxiOrder cancelOrder(String phone, Long orderId) {
        User passenger = getUser(phone);
        TaxiOrder order = getOrder(orderId);

        if (passenger.getRole() != Role.PASSENGER ||
                !order.getPassenger().getId().equals(passenger.getId())) {
            throw new IllegalArgumentException(
                    "Вы не можете отменить этот заказ"
            );
        }

        if (order.getStatus() != OrderStatus.SEARCHING &&
                order.getStatus() != OrderStatus.ACCEPTED &&
                order.getStatus() != OrderStatus.DRIVER_ARRIVED) {
            throw new IllegalArgumentException(
                    "Этот заказ уже нельзя отменить"
            );
        }

        order.setStatus(OrderStatus.CANCELLED);

        return orderRepository.save(order);
    }

    // ========================================
    // ИСТОРИЯ ПАССАЖИРА
    // ========================================

    public List<TaxiOrder> getPassengerOrders(String phone) {
        User passenger = getUser(phone);

        if (passenger.getRole() != Role.PASSENGER) {
            throw new IllegalArgumentException(
                    "Доступно только пассажирам"
            );
        }

        return orderRepository.findByPassengerOrderByCreatedAtDesc(
                passenger
        );
    }

    // ========================================
    // ИСТОРИЯ ВОДИТЕЛЯ
    // ========================================

    public List<TaxiOrder> getDriverOrders(String phone) {
        User driver = getUser(phone);

        if (driver.getRole() != Role.DRIVER) {
            throw new IllegalArgumentException(
                    "Доступно только водителям"
            );
        }

        return orderRepository.findByDriverOrderByCreatedAtDesc(
                driver
        );
    }

    // ========================================
    // ОБНОВЛЕНИЕ GPS-КООРДИНАТ ВОДИТЕЛЯ
    // ========================================

    @Transactional
    public TaxiOrder updateDriverLocation(
            String phone,
            Long orderId,
            Double latitude,
            Double longitude
    ) {
        // Проверяем, что заказ принадлежит этому водителю
        TaxiOrder order = getDriverOrder(phone, orderId);

        if (order.getStatus() != OrderStatus.ACCEPTED &&
                order.getStatus() != OrderStatus.DRIVER_ARRIVED &&
                order.getStatus() != OrderStatus.IN_PROGRESS) {
            throw new IllegalArgumentException(
                    "Нельзя обновить координаты для этого заказа"
            );
        }

        // Проверяем корректность координат
        if (latitude == null ||
                longitude == null ||
                !Double.isFinite(latitude) ||
                !Double.isFinite(longitude) ||
                latitude < -90 ||
                latitude > 90 ||
                longitude < -180 ||
                longitude > 180) {

            throw new IllegalArgumentException(
                    "Некорректные GPS-координаты"
            );
        }

        order.setDriverLatitude(latitude);
        order.setDriverLongitude(longitude);
        order.setDriverLocationUpdatedAt(LocalDateTime.now());

        return orderRepository.save(order);
    }

    // ========================================
    // ПОЛУЧЕНИЕ GPS-КООРДИНАТ ВОДИТЕЛЯ ПАССАЖИРОМ
    // ========================================

    public TaxiOrder getDriverLocationForPassenger(
            String phone,
            Long orderId
    ) {
        User passenger = getUser(phone);

        if (passenger.getRole() != Role.PASSENGER) {
            throw new IllegalArgumentException(
                    "Доступно только пассажирам"
            );
        }

        TaxiOrder order = getOrder(orderId);

        // Проверяем, что заказ принадлежит этому пассажиру
        if (order.getPassenger() == null ||
                !order.getPassenger().getId().equals(passenger.getId())) {
            throw new IllegalArgumentException(
                    "Это не ваш заказ"
            );
        }

        if (order.getDriver() == null) {
            throw new IllegalArgumentException(
                    "Водитель ещё не назначен"
            );
        }

        return order;
    }

    // ========================================
    // ПРОВЕРКА ПРИНАДЛЕЖНОСТИ ЗАКАЗА ВОДИТЕЛЮ
    // ========================================

    private TaxiOrder getDriverOrder(String phone, Long orderId) {
        User driver = getUser(phone);

        if (driver.getRole() != Role.DRIVER) {
            throw new IllegalArgumentException(
                    "Операция доступна только водителям"
            );
        }

        TaxiOrder order = getOrder(orderId);

        if (order.getDriver() == null ||
                !order.getDriver().getId().equals(driver.getId())) {
            throw new IllegalArgumentException(
                    "Этот заказ назначен другому водителю"
            );
        }

        return order;
    }

    // ========================================
    // ПОИСК ЗАКАЗА
    // ========================================

    private TaxiOrder getOrder(Long id) {
        return orderRepository.findById(id)
                .orElseThrow(() ->
                        new IllegalArgumentException("Заказ не найден")
                );
    }

    // ========================================
    // ПОИСК ПОЛЬЗОВАТЕЛЯ
    // ========================================

    private User getUser(String phone) {
        return userRepository.findByPhone(phone)
                .orElseThrow(() ->
                        new IllegalArgumentException("Пользователь не найден")
                );
    }
}
