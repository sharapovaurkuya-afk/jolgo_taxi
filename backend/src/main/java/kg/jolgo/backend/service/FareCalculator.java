
package kg.jolgo.backend.service;

import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;

@Service
public class FareCalculator {

    public BigDecimal calculate(
            String tariff,
            double distanceKm,
            int trafficMinutes,
            int waitingMinutes
    ) {

        if (distanceKm <= 0 ||
                trafficMinutes < 0 ||
                waitingMinutes < 0) {
            throw new IllegalArgumentException(
                    "Некорректные данные для расчёта поездки"
            );
        }

        BigDecimal baseFare;
        BigDecimal pricePerKm;
        BigDecimal trafficPrice;
        BigDecimal waitingPrice;

        switch (tariff.toUpperCase()) {

            case "STANDARD" -> {
                baseFare = BigDecimal.valueOf(70);
                pricePerKm = BigDecimal.valueOf(20);
                trafficPrice = BigDecimal.valueOf(4);
                waitingPrice = BigDecimal.valueOf(5);
            }

            case "COMFORT" -> {
                baseFare = BigDecimal.valueOf(100);
                pricePerKm = BigDecimal.valueOf(28);
                trafficPrice = BigDecimal.valueOf(5.6);
                waitingPrice = BigDecimal.valueOf(7);
            }

            case "BUSINESS" -> {
                baseFare = BigDecimal.valueOf(130);
                pricePerKm = BigDecimal.valueOf(36);
                trafficPrice = BigDecimal.valueOf(7.2);
                waitingPrice = BigDecimal.valueOf(9);
            }

            default -> throw new IllegalArgumentException(
                    "Неизвестный тариф"
            );
        }

        BigDecimal distanceCost = pricePerKm.multiply(
                BigDecimal.valueOf(distanceKm)
        );

        BigDecimal trafficCost = trafficPrice.multiply(
                BigDecimal.valueOf(trafficMinutes)
        );

        int paidWaitingMinutes = Math.max(0, waitingMinutes - 3);

        BigDecimal waitingCost = waitingPrice.multiply(
                BigDecimal.valueOf(paidWaitingMinutes)
        );

        return baseFare
                .add(distanceCost)
                .add(trafficCost)
                .add(waitingCost)
                .setScale(2, RoundingMode.HALF_UP);
    }
}
