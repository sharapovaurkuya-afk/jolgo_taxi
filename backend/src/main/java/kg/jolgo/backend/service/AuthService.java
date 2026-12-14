
package kg.jolgo.backend.service;

import kg.jolgo.backend.dto.AuthResponse;
import kg.jolgo.backend.entity.Role;
import kg.jolgo.backend.entity.User;
import kg.jolgo.backend.repository.UserRepository;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    // Регистрация пользователя
    public User register(
            String fullName,
            String phone,
            String password,
            Role role,
            String carModel,
            String carColor,
            String carNumber
    ) {

        if (userRepository.existsByPhone(phone)) {
            throw new IllegalArgumentException(
                    "Этот номер телефона уже зарегистрирован"
            );
        }

        if (role == null || role == Role.ADMIN) {
            throw new IllegalArgumentException(
                    "Недопустимая роль пользователя"
            );
        }

        // Проверяем данные автомобиля водителя
        if (role == Role.DRIVER) {

            if (carModel == null || carModel.isBlank()) {
                throw new IllegalArgumentException(
                        "Укажите марку и модель автомобиля"
                );
            }

            if (carColor == null || carColor.isBlank()) {
                throw new IllegalArgumentException(
                        "Укажите цвет автомобиля"
                );
            }

            if (carNumber == null || carNumber.isBlank()) {
                throw new IllegalArgumentException(
                        "Укажите государственный номер автомобиля"
                );
            }
        }

        User user = new User();

        user.setFullName(fullName);
        user.setPhone(phone);
        user.setPassword(passwordEncoder.encode(password));
        user.setRole(role);

        // Сохраняем автомобиль только для водителя
        if (role == Role.DRIVER) {
            user.setCarModel(carModel.trim());
            user.setCarColor(carColor.trim());
            user.setCarNumber(carNumber.trim().toUpperCase());
        }

        return userRepository.save(user);
    }

    // Вход пользователя
    public AuthResponse login(
            String phone,
            String password
    ) {

        User user = userRepository.findByPhone(phone)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Неверный номер телефона или пароль"
                        )
                );

        if (!passwordEncoder.matches(
                password,
                user.getPassword()
        )) {
            throw new IllegalArgumentException(
                    "Неверный номер телефона или пароль"
            );
        }

        String accessToken = jwtService.generateAccessToken(
                user.getPhone(),
                user.getRole().name()
        );

        String refreshToken = jwtService.generateRefreshToken(
                user.getPhone(),
                user.getRole().name()
        );

        return new AuthResponse(
                "Вход выполнен успешно",
                accessToken,
                refreshToken,
                user.getId(),
                user.getFullName(),
                user.getPhone(),
                user.getRole().name()
        );
    }

    // Обновление токенов
    public AuthResponse refresh(String refreshToken) {

        if (!jwtService.isRefreshToken(refreshToken)) {
            throw new IllegalArgumentException(
                    "Недействительный или просроченный токен обновления"
            );
        }

        var claims = jwtService.extractClaims(refreshToken);

        String phone = claims.getSubject();

        User user = userRepository.findByPhone(phone)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Пользователь не найден"
                        )
                );

        String role = user.getRole().name();

        String newAccessToken = jwtService.generateAccessToken(
                phone,
                role
        );

        String newRefreshToken = jwtService.generateRefreshToken(
                phone,
                role
        );

        return new AuthResponse(
                "Токены успешно обновлены",
                newAccessToken,
                newRefreshToken,
                user.getId(),
                user.getFullName(),
                phone,
                role
        );
    }
}
