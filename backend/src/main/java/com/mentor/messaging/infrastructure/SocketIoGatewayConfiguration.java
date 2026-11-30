package com.mentor.messaging.infrastructure;

import java.net.URI;
import java.util.Arrays;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.WebSocketMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;
import org.springframework.web.socket.handler.AbstractWebSocketHandler;
import org.springframework.web.socket.server.HandshakeInterceptor;
import org.springframework.web.util.UriComponentsBuilder;

/** Routes Engine.IO over the existing API listener; namespace JWT auth remains in SocketIoServer. */
@Configuration(proxyBeanMethods = false)
@EnableWebSocket
@ConditionalOnProperty(name = "mentor.socket.enabled", havingValue = "true")
public class SocketIoGatewayConfiguration implements WebSocketConfigurer {
    private final Environment environment;

    public SocketIoGatewayConfiguration(Environment environment) {
        this.environment = environment;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        var origins = Arrays.stream(environment.getRequiredProperty("mentor.cors.allowed-origins").split(","))
                .map(String::trim).filter(origin -> !origin.isEmpty()).toArray(String[]::new);
        int port = environment.getProperty("mentor.socket.port", Integer.class, 9092);
        registry.addHandler(new GatewayHandler(port), "/socket.io", "/socket.io/")
                .setAllowedOrigins(origins).addInterceptors(new HandshakeInterceptor() {
                    @Override public boolean beforeHandshake(ServerHttpRequest request, ServerHttpResponse response,
                            WebSocketHandler handler, Map<String, Object> attributes) {
                        var query = UriComponentsBuilder.fromUri(request.getURI()).build().getQueryParams();
                        boolean valid = "4".equals(query.getFirst("EIO")) && "websocket".equals(query.getFirst("transport"))
                                && !query.containsKey("token") && !query.containsKey("access_token");
                        if (!valid) response.setStatusCode(HttpStatus.BAD_REQUEST);
                        return valid;
                    }
                    @Override public void afterHandshake(ServerHttpRequest request, ServerHttpResponse response,
                            WebSocketHandler handler, Exception exception) { }
                });
    }

    private static class GatewayHandler extends AbstractWebSocketHandler {
        private final URI upstreamUri;
        private final StandardWebSocketClient client = new StandardWebSocketClient();
        private final Map<String, WebSocketSession> upstreams = new ConcurrentHashMap<>();

        GatewayHandler(int port) {
            upstreamUri = URI.create("ws://127.0.0.1:" + port + "/socket.io/?EIO=4&transport=websocket");
        }

        @Override public void afterConnectionEstablished(WebSocketSession downstream) throws Exception {
            downstream.setTextMessageSizeLimit(4096);
            downstream.setBinaryMessageSizeLimit(4096);
            var headers = new WebSocketHttpHeaders();
            String origin = downstream.getHandshakeHeaders().getOrigin();
            if (origin != null) headers.setOrigin(origin);
            var accepting = new java.util.concurrent.atomic.AtomicBoolean(true);
            var connection = client.execute(new AbstractWebSocketHandler() {
                @Override public void afterConnectionEstablished(WebSocketSession session) throws Exception {
                    if (!accepting.get() || !downstream.isOpen()) { session.close(); return; }
                    upstreams.put(downstream.getId(), session);
                    if (!accepting.get() || !downstream.isOpen()) {
                        upstreams.remove(downstream.getId(), session);
                        session.close();
                    }
                }
                @Override public void handleMessage(WebSocketSession session, WebSocketMessage<?> message) throws Exception {
                    synchronized (downstream) { if (downstream.isOpen()) downstream.sendMessage(message); }
                }
                @Override public void afterConnectionClosed(WebSocketSession session, CloseStatus status) throws Exception {
                    upstreams.remove(downstream.getId());
                    if (downstream.isOpen()) downstream.close(CloseStatus.NORMAL);
                }
                @Override public void handleTransportError(WebSocketSession session, Throwable error) throws Exception {
                    if (downstream.isOpen()) downstream.close(CloseStatus.SERVER_ERROR);
                }
            }, headers, upstreamUri);
            try { connection.get(5, TimeUnit.SECONDS); }
            catch (Exception error) {
                accepting.set(false);
                connection.whenComplete((session, failure) -> {
                    if (session != null) {
                        upstreams.remove(downstream.getId(), session);
                        try { session.close(); } catch (java.io.IOException ignored) { }
                    }
                });
                throw error;
            }
        }

        @Override public void handleMessage(WebSocketSession downstream, WebSocketMessage<?> message) throws Exception {
            var upstream = upstreams.get(downstream.getId());
            if (upstream == null || !upstream.isOpen()) { downstream.close(CloseStatus.SERVER_ERROR); return; }
            synchronized (upstream) { upstream.sendMessage(message); }
        }

        @Override public void afterConnectionClosed(WebSocketSession downstream, CloseStatus status) throws Exception {
            var upstream = upstreams.remove(downstream.getId());
            if (upstream != null && upstream.isOpen()) upstream.close(CloseStatus.NORMAL);
        }

        @Override public void handleTransportError(WebSocketSession downstream, Throwable error) throws Exception {
            afterConnectionClosed(downstream, CloseStatus.SERVER_ERROR);
            if (downstream.isOpen()) downstream.close(CloseStatus.SERVER_ERROR);
        }
    }
}
