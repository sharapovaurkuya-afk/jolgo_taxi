
package kg.jolgo.backend.controller;

import kg.jolgo.backend.dto.UpdateProfileRequest;
import kg.jolgo.backend.entity.User;
import kg.jolgo.backend.repository.UserRepository;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/users")
public class ProfileController {

    private final UserRepository userRepository;

    public ProfileController(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    // Получение профиля
    @GetMapping("/me")
    public ResponseEntity<?> getProfile(Authentication authentication) {

        User user = getCurrentUser(authentication);

        return ResponseEntity.ok(
                Map.of(
                        "id", user.getId(),
                        "fullName", user.getFullName(),
                        "phone", user.getPhone(),
                        "role", user.getRole().name(),
                        "createdAt", user.getCreatedAt()
                )
        );
    }

    // Редактирование профиля
    @PutMapping("/me")
    public ResponseEntity<?> updateProfile(
            Authentication authentication,
            @RequestBody UpdateProfileRequest request
    ) {

        User user = getCurrentUser(authentication);

        if (request.getFullName() != null &&
                !request.getFullName().isBlank()) {
            user.setFullName(request.getFullName());
        }

        if (request.getPhone() != null &&
                !request.getPhone().isBlank()) {

            if (!user.getPhone().equals(request.getPhone()) &&
                    userRepository.existsByPhone(request.getPhone())) {

                return ResponseEntity.badRequest().body(
                        Map.of(
                                "message",
                                "Этот номер телефона уже используется"
                        )
                );
            }

            user.setPhone(request.getPhone());
        }

        User savedUser = userRepository.save(user);

        return ResponseEntity.ok(
                Map.of(
                        "message", "Профиль успешно обновлён",
                        "id", savedUser.getId(),
                        "fullName", savedUser.getFullName(),
                        "phone", savedUser.getPhone(),
                        "role", savedUser.getRole().name()
                )
        );
    }

    private User getCurrentUser(Authentication authentication) {

        return userRepository.findByPhone(authentication.getName())
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Пользователь не найден"
                        )
                );
    }
}
