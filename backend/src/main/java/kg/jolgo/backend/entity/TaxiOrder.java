
package kg.jolgo.backend.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "taxi_orders")
public class TaxiOrder {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Пассажир
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "passenger_id", nullable = false)
    private User passenger;

    // Водитель
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "driver_id")
    private User driver;

    private String pickupAddress;
    private String destinationAddress;

    @Column(nullable = false, length = 30)
    private String tariff;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal price;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private OrderStatus status;

    private LocalDateTime createdAt;
    private LocalDateTime driverArrivedAt;
    private LocalDateTime tripStartedAt;

    // GPS водителя
    private Double driverLatitude;
    private Double driverLongitude;
    private LocalDateTime driverLocationUpdatedAt;

    public TaxiOrder() {
    }

    @PrePersist
    public void onCreate() {
        createdAt = LocalDateTime.now();

        if (status == null) {
            status = OrderStatus.SEARCHING;
        }
    }

    public Long getId() {
        return id;
    }

    public User getPassenger() {
        return passenger;
    }

    public void setPassenger(User passenger) {
        this.passenger = passenger;
    }

    public User getDriver() {
        return driver;
    }

    public void setDriver(User driver) {
        this.driver = driver;
    }

    public String getPickupAddress() {
        return pickupAddress;
    }

    public void setPickupAddress(String pickupAddress) {
        this.pickupAddress = pickupAddress;
    }

    public String getDestinationAddress() {
        return destinationAddress;
    }

    public void setDestinationAddress(String destinationAddress) {
        this.destinationAddress = destinationAddress;
    }

    public String getTariff() {
        return tariff;
    }

    public void setTariff(String tariff) {
        this.tariff = tariff;
    }

    public BigDecimal getPrice() {
        return price;
    }

    public void setPrice(BigDecimal price) {
        this.price = price;
    }

    public OrderStatus getStatus() {
        return status;
    }

    public void setStatus(OrderStatus status) {
        this.status = status;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public LocalDateTime getDriverArrivedAt() {
        return driverArrivedAt;
    }

    public void setDriverArrivedAt(LocalDateTime driverArrivedAt) {
        this.driverArrivedAt = driverArrivedAt;
    }

    public LocalDateTime getTripStartedAt() {
        return tripStartedAt;
    }

    public void setTripStartedAt(LocalDateTime tripStartedAt) {
        this.tripStartedAt = tripStartedAt;
    }

    // GPS getters и setters
    public Double getDriverLatitude() {
        return driverLatitude;
    }

    public void setDriverLatitude(Double driverLatitude) {
        this.driverLatitude = driverLatitude;
    }

    public Double getDriverLongitude() {
        return driverLongitude;
    }

    public void setDriverLongitude(Double driverLongitude) {
        this.driverLongitude = driverLongitude;
    }

    public LocalDateTime getDriverLocationUpdatedAt() {
        return driverLocationUpdatedAt;
    }

    public void setDriverLocationUpdatedAt(LocalDateTime driverLocationUpdatedAt) {
        this.driverLocationUpdatedAt = driverLocationUpdatedAt;
    }
}
