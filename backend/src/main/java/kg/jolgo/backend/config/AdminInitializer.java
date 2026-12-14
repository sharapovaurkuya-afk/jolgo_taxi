
package kg.jolgo.backend.config;

import kg.jolgo.backend.entity.Role;
import kg.jolgo.backend.entity.User;
import kg.jolgo.backend.repository.UserRepository;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
public class AdminInitializer {

    @Value("${app.admin.full-name:Администратор JolGo}")
    private String adminFullName;

    @Value("${app.admin.phone:}")
    private String adminPhone;

    @Value("${app.admin.password:}")
    private String adminPassword;

    @Bean
    public CommandLineRunner createAdmin(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder
    ) {
        return args -> {

            // Проверяем, указаны ли данные администратора
            if (adminPhone.isBlank() || adminPassword.isBlank()) {
                System.out.println(
                        "Данные администратора не указаны."
                );
                return;
            }

            // Проверяем, существует ли администратор
            boolean adminExists = userRepository.findAll()
                    .stream()
                    .anyMatch(user -> user.getRole() == Role.ADMIN);

            if (adminExists) {
                System.out.println(
                        "Администратор уже существует."
                );
                return;
            }

            // Проверяем, не занят ли номер телефона
            if (userRepository.existsByPhone(adminPhone)) {
                throw new IllegalStateException(
                        "Этот номер телефона уже зарегистрирован."
                );
            }

            // Создаём администратора
            User admin = new User();

            admin.setFullName(adminFullName);
            admin.setPhone(adminPhone);
            admin.setPassword(
                    passwordEncoder.encode(adminPassword)
            );
            admin.setRole(Role.ADMIN);

            userRepository.save(admin);

            System.out.println(
                    "Администратор JolGo успешно создан!"
            );
        };
    }
}
