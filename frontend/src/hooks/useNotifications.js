
import {
    useCallback,
    useEffect,
    useRef,
    useState
} from "react";

import { Client } from "@stomp/stompjs";

import { useAuth } from "../contexts/AuthContext";

import {
    getNotifications,
    getUnreadNotificationCount,
    markNotificationAsRead,
    markAllNotificationsAsRead
} from "../services/notificationService";

const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || "http://localhost:8081";

// Chuyển URL HTTP thành URL WebSocket.
function getWebSocketUrl() {
    const url = new URL("/ws", API_BASE_URL);

    url.protocol =
        url.protocol === "https:" ? "wss:" : "ws:";

    return url.toString();
}

export function useNotifications() {
    const { accessToken, isLoggedIn } = useAuth();

    const clientRef = useRef(null);
    const knownIdsRef = useRef(new Set());

    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [connectionStatus, setConnectionStatus] =
        useState("disconnected");

    // ========================================================
    // 1. TẢI THÔNG BÁO TỪ BACKEND
    // ========================================================

    const refreshNotifications = useCallback(async () => {
        if (!accessToken) {
            setNotifications([]);
            setUnreadCount(0);
            return;
        }

        try {
            const [items, count] = await Promise.all([
                getNotifications(accessToken),
                getUnreadNotificationCount(accessToken)
            ]);

            const list = Array.isArray(items)
                ? items
                : items?.content ?? items?.data ?? [];

            knownIdsRef.current = new Set(
                list.map(item => item.id)
            );

            setNotifications(list);
            setUnreadCount(count);
            setError("");
        } catch (err) {
            setError(
                err.message || "Không thể tải thông báo."
            );
        } finally {
            setLoading(false);
        }
    }, [accessToken]);

    // ========================================================
    // 2. KẾT NỐI WEBSOCKET KHI ĐĂNG NHẬP
    // ========================================================

    useEffect(() => {
        if (!isLoggedIn || !accessToken) {
            setNotifications([]);
            setUnreadCount(0);
            setLoading(false);
            setError("");
            setConnectionStatus("disconnected");

            knownIdsRef.current.clear();

            return undefined;
        }

        let active = true;

        setLoading(true);
        setError("");
        setConnectionStatus("connecting");

        // Tải dữ liệu cũ khi đăng nhập.
        void refreshNotifications();

        let client;

        try {
            client = new Client({
                brokerURL: getWebSocketUrl(),

                connectHeaders: {
                    Authorization: `Bearer ${accessToken}`
                },

                reconnectDelay: 5000,

                heartbeatIncoming: 10000,
                heartbeatOutgoing: 10000,

                connectionTimeout: 10000,

                debug: () => {},

                // Đăng ký lại sau mỗi lần kết nối hoặc reconnect.
                onConnect: () => {
                    if (!active) return;

                    setConnectionStatus("connected");

                    setError("");

                    client.subscribe(
                        "/user/queue/notifications",
                        message => {
                            if (!active) return;

                            try {
                                const notification =
                                    JSON.parse(message.body);

                                if (!notification?.id) {
                                    return;
                                }

                                // Tránh thêm trùng khi kết nối lại.
                                if (
                                    knownIdsRef.current.has(
                                        notification.id
                                    )
                                ) {
                                    return;
                                }

                                knownIdsRef.current.add(
                                    notification.id
                                );

                                setNotifications(previous => [
                                    notification,
                                    ...previous
                                ].slice(0, 30));

                                if (!notification.read) {
                                    setUnreadCount(previous =>
                                        previous + 1
                                    );
                                }
                            } catch {
                                setError(
                                    "Không thể đọc thông báo từ máy chủ."
                                );
                            }
                        }
                    );
                },

                onDisconnect: () => {
                    if (active) {
                        setConnectionStatus("disconnected");
                    }
                },

                onWebSocketClose: () => {
                    if (active) {
                        setConnectionStatus("disconnected");
                    }
                },

                onWebSocketError: () => {
                    if (!active) return;

                    setConnectionStatus("error");
                    setError(
                        "Không thể kết nối máy chủ thông báo."
                    );
                },

                onStompError: frame => {
                    if (!active) return;

                    setConnectionStatus("error");

                    setError(
                        frame.headers?.message ||
                        "Máy chủ từ chối kết nối thông báo."
                    );
                }
            });

            clientRef.current = client;

            client.activate();

        } catch (err) {
            setConnectionStatus("error");

            setError(
                err.message ||
                "Không thể khởi tạo kết nối thông báo."
            );
        }

        // Ngắt kết nối khi đăng xuất hoặc component bị hủy.
        return () => {
            active = false;

            if (clientRef.current === client) {
                clientRef.current = null;
            }

            if (client) {
                void client.deactivate();
            }
        };
    }, [
        accessToken,
        isLoggedIn,
        refreshNotifications
    ]);

    // ========================================================
    // 3. ĐÁNH DẤU MỘT THÔNG BÁO ĐÃ ĐỌC
    // ========================================================

    const markAsRead = useCallback(async notificationId => {
        if (!accessToken || !notificationId) {
            return;
        }

        const currentNotification =
            notifications.find(
                item => item.id === notificationId
            );

        if (!currentNotification ||
                currentNotification.read) {
            return;
        }

        await markNotificationAsRead(
            notificationId,
            accessToken
        );

        setNotifications(previous =>
            previous.map(item =>
                item.id === notificationId
                    ? {
                        ...item,
                        read: true,
                        readAt: new Date().toISOString()
                    }
                    : item
            )
        );

        setUnreadCount(previous =>
            Math.max(0, previous - 1)
        );
    }, [accessToken, notifications]);

    // ========================================================
    // 4. ĐÁNH DẤU TẤT CẢ ĐÃ ĐỌC
    // ========================================================

    const markAllAsRead = useCallback(async () => {
        if (!accessToken || unreadCount === 0) {
            return;
        }

        await markAllNotificationsAsRead(accessToken);

        const readAt = new Date().toISOString();

        setNotifications(previous =>
            previous.map(item => ({
                ...item,
                read: true,
                readAt: item.readAt || readAt
            }))
        );

        setUnreadCount(0);
    }, [accessToken, unreadCount]);

    return {
        notifications,
        unreadCount,
        loading,
        error,
        connectionStatus,
        refreshNotifications,
        markAsRead,
        markAllAsRead
    };
}
