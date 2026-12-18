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
        String key;
        try { key="mentor:signup:"+HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(remoteAddress.getBytes(StandardCharsets.UTF_8))); }
        catch(java.security.NoSuchAlgorithmException impossible) { throw new IllegalStateException(impossible); }
        Long count=redis.execute(COUNT,List.of(key));
        if(count==null) throw new RegistrationFailure(503,"Registration is temporarily unavailable");
        if(count>limit) throw new RegistrationFailure(429,"Too many registration requests; retry after one minute");
    }
}
