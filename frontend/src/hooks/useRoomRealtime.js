import { useEffect, useRef, useState } from "react";
import { Client } from "@stomp/stompjs";
import { useAuth } from "../contexts/AuthContext";

const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || "http://localhost:8081";

function getWebSocketUrl() {
    const url = new URL("/ws", API_BASE_URL);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    return url.toString();
}

/**
 * Kết nối STOMP WebSocket và đăng ký lắng nghe một destination cụ thể.
 * Ví dụ:
 *   /topic/rooms/ABCD1234/match
 *   /topic/rooms/ABCD1234/lobby
 *   /topic/rooms/ABCD1234/chat
 *   /user/queue/matchmaking
 */
export function useRoomRealtime(destination, onMessage, enabled = true) {
    const { accessToken } = useAuth();
    const onMessageRef = useRef(onMessage);
    const [connected, setConnected] = useState(false);

    useEffect(() => {
        onMessageRef.current = onMessage;
    }, [onMessage]);

    useEffect(() => {
        if (!enabled || !destination || !accessToken) {
            setConnected(false);
            return undefined;
        }

        const client = new Client({
            brokerURL: getWebSocketUrl(),
            connectHeaders: {
                Authorization: `Bearer ${accessToken}`
            },
            reconnectDelay: 3000,
            heartbeatIncoming: 10000,
            heartbeatOutgoing: 10000,
            debug: () => {}
        });

        client.onConnect = () => {
            setConnected(true);
            client.subscribe(destination, frame => {
                try {
                    const data = frame.body ? JSON.parse(frame.body) : null;
                    onMessageRef.current?.(data);
                } catch {
                    onMessageRef.current?.(frame.body);
                }
            });
        };

        client.onDisconnect = () => {
            setConnected(false);
        };

        client.onWebSocketClose = () => {
            setConnected(false);
        };

        client.activate();

        return () => {
            setConnected(false);
            void client.deactivate();
        };
    }, [destination, accessToken, enabled]);

    return { connected };
}
