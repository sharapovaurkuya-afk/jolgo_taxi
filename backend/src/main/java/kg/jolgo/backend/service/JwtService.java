package kg.jolgo.backend.service;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

@Service
public class JwtService {

    private static final String SECRET =
            "JolGoTaxiSecretKeyForJwtTokens2026VerySecureKey";

    private static final long ACCESS_EXPIRATION = 15 * 60 * 1000;
    private static final long REFRESH_EXPIRATION = 7 * 24 * 60 * 60 * 1000;

    private final SecretKey secretKey = Keys.hmacShaKeyFor(
            SECRET.getBytes(StandardCharsets.UTF_8)
    );

    public String generateAccessToken(String phone, String role) {
        return generateToken(phone, role, "ACCESS", ACCESS_EXPIRATION);
    }

    public String generateRefreshToken(String phone, String role) {
        return generateToken(phone, role, "REFRESH", REFRESH_EXPIRATION);
    }

    private String generateToken(
            String phone,
            String role,
            String type,
            long expiration
    ) {
        Date now = new Date();

        return Jwts.builder()
                .subject(phone)
                .claim("role", role)
                .claim("type", type)
                .issuedAt(now)
                .expiration(new Date(now.getTime() + expiration))
                .signWith(secretKey)
                .compact();
    }

    public Claims extractClaims(String token) {
        return Jwts.parser()
                .verifyWith(secretKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public boolean isRefreshToken(String token) {
        try {
            return "REFRESH".equals(
                    extractClaims(token).get("type", String.class)
            );
        } catch (Exception e) {
            return false;
        }
    }

    public boolean isTokenValid(String token, String phone) {
        try {
            Claims claims = extractClaims(token);

            return claims.getSubject().equals(phone)
                    && claims.getExpiration().after(new Date())
                    && "ACCESS".equals(claims.get("type", String.class));

        } catch (Exception e) {
            return false;
        }
    }
}