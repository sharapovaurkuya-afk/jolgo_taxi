package kg.jolgo.backend.dto;

public class AuthResponse {

    private String message;
    private String accessToken;
    private String refreshToken;
    private String tokenType;
    private Long userId;
    private String fullName;
    private String phone;
    private String role;

    public AuthResponse() {
    }

    public AuthResponse(
            String message,
            String accessToken,
            String refreshToken,
            Long userId,
            String fullName,
            String phone,
            String role
    ) {
        this.message = message;
        this.accessToken = accessToken;
        this.refreshToken = refreshToken;
        this.tokenType = "Bearer";
        this.userId = userId;
        this.fullName = fullName;
        this.phone = phone;
        this.role = role;
    }

    public String getMessage() {
        return message;
    }

    public String getAccessToken() {
        return accessToken;
    }

    public String getRefreshToken() {
        return refreshToken;
    }

    public String getTokenType() {
        return tokenType;
    }

    public Long getUserId() {
        return userId;
    }

    public String getFullName() {
        return fullName;
    }

    public String getPhone() {
        return phone;
    }

    public String getRole() {
        return role;
    }
}