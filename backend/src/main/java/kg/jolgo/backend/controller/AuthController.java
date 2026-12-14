
package kg.jolgo.backend.controller;

import kg.jolgo.backend.dto.AuthResponse;
import kg.jolgo.backend.dto.LoginRequest;
import kg.jolgo.backend.dto.RegisterRequest;
import kg.jolgo.backend.dto.RefreshTokenRequest;
import kg.jolgo.backend.entity.User;
import kg.jolgo.backend.entity.Role;
import kg.jolgo.backend.service.AuthService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "http://localhost:5173")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    // ==========================================
    // РЕГИСТРАЦИЯ
    // ==========================================

    @PostMapping("/register")
    public ResponseEntity<?> register(
            @RequestBody RegisterRequest request
    ) {
        try {
            // Проверка обязательных полей
            if (request.getFullName() == null ||
                    request.getFullName().isBlank() ||
                    request.getPhone() == null ||
                    request.getPhone().isBlank() ||
                    request.getPassword() == null ||
                    request.getPassword().length() < 6 ||
                    request.getRole() == null) {

                return ResponseEntity.badRequest().body(
                        Map.of(
                                "message",
                                "Заполните все обязательные поля. Пароль должен содержать минимум 6 символов."
                        )
                );
            }

            // Запрет публичной регистрации администратора
            if (request.getRole() == Role.ADMIN) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(
                        Map.of(
                                "message",
                                "Регистрация администратора запрещена"
                        )
                );
            }

            // Проверка данных автомобиля водителя
            if (request.getRole() == Role.DRIVER) {

                if (request.getCarModel() == null ||
                        request.getCarModel().isBlank() ||
                        request.getCarColor() == null ||
                        request.getCarColor().isBlank() ||
                        request.getCarNumber() == null ||
                        request.getCarNumber().isBlank()) {

                    return ResponseEntity.badRequest().body(
                            Map.of(
                                    "message",
                                    "Для регистрации водителя укажите марку, цвет и номер автомобиля."
                            )
                    );
                }
            }

            // Создание пользователя
            User user = authService.register(
                    request.getFullName(),
                    request.getPhone(),
                    request.getPassword(),
                    request.getRole(),
                    request.getCarModel(),
                    request.getCarColor(),
                    request.getCarNumber()
            );

            return ResponseEntity.status(HttpStatus.CREATED).body(
                    Map.of(
                            "message", "Регистрация прошла успешно",
                            "id", user.getId(),
                            "fullName", user.getFullName(),
                            "phone", user.getPhone(),
                            "role", user.getRole()
                    )
            );

        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(
                    Map.of("message", e.getMessage())
            );
        }
    }

    // ==========================================
    // ВХОД В АККАУНТ
    // ==========================================

    @PostMapping("/login")
    public ResponseEntity<?> login(
            @RequestBody LoginRequest request
    ) {
        try {
            if (request.getPhone() == null ||
                    request.getPhone().isBlank() ||
                    request.getPassword() == null ||
                    request.getPassword().isBlank()) {

                return ResponseEntity.badRequest().body(
                        Map.of(
                                "message",
                                "Введите номер телефона и пароль"
                        )
                );
            }

            AuthResponse response = authService.login(
                    request.getPhone(),
                    request.getPassword()
            );

            return ResponseEntity.ok(response);

        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(
                    Map.of("message", e.getMessage())
            );
        }
    }

    // ==========================================
    // ОБНОВЛЕНИЕ JWT-ТОКЕНОВ
    // ==========================================

    @PostMapping("/refresh")
    public ResponseEntity<?> refresh(
            @RequestBody RefreshTokenRequest request
    ) {
        try {
            if (request.getRefreshToken() == null ||
                    request.getRefreshToken().isBlank()) {

                return ResponseEntity.badRequest().body(
                        Map.of(
                                "message",
                                "Refresh-токен не указан"
                        )
                );
            }

            AuthResponse response = authService.refresh(
                    request.getRefreshToken()
            );

            return ResponseEntity.ok(response);

        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(
                    Map.of("message", e.getMessage())
            );
        }
    }
}
