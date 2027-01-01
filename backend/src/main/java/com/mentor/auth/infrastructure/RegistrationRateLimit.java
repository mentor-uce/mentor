package com.mentor.auth.infrastructure;

import com.mentor.auth.application.RegistrationFailure;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Component;

/** Atomic expiring buckets bound anonymous identity-provisioning requests. */
@Component
public class RegistrationRateLimit {
    private final StringRedisTemplate redis;
    private final int limit;
    private static final DefaultRedisScript<Long> COUNT=new DefaultRedisScript<>(
        "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],60) end; return n",Long.class);
    public RegistrationRateLimit(StringRedisTemplate redis,@Value("${mentor.registration.requests-per-minute:60}") int limit) {
        if(limit<1 || limit>1000) throw new IllegalArgumentException("Registration rate limit must be between 1 and 1000");
        this.redis=redis; this.limit=limit;
    }
    public void check(String remoteAddress) {
        enforce("mentor:signup:",remoteAddress,limit,"Too many registration requests; retry after one minute");
    }
    /** One verification email per address and minute, whether or not the account exists. */
    public void checkResend(String email) {
        enforce("mentor:resend:",email,1,"Too many verification email requests; retry after one minute");
    }
    private void enforce(String prefix,String value,int max,String message) {
        String key;
        try { key=prefix+HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8))); }
        catch(java.security.NoSuchAlgorithmException impossible) { throw new IllegalStateException(impossible); }
        Long count=redis.execute(COUNT,List.of(key));
        if(count==null) throw new RegistrationFailure(503,"Registration is temporarily unavailable");
        if(count>max) throw new RegistrationFailure(429,message);
    }
}
