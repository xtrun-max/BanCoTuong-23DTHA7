
import { Client } from "@stomp/stompjs";

const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || "http://localhost:8081";

const SIGNAL_TYPES = [
    "OFFER",
    "ANSWER",
    "ICE_CANDIDATE",
    "HANGUP"
];

// Chuyển URL HTTP thành URL WebSocket.
function getWebSocketUrl() {
    const url = new URL("/ws", API_BASE_URL);

    url.protocol =
        url.protocol === "https:" ? "wss:" : "ws:";

    return url.toString();
}

// Tạo kết nối STOMP cho một phòng.
export function createRoomSignalingClient({
    roomCode,
    accessToken,
    onSignal,
    onConnect,
    onDisconnect,
    onError
}) {
    if (!roomCode) {
        throw new Error("Mã phòng không hợp lệ.");
    }

    if (!accessToken) {
        throw new Error("Không tìm thấy Access Token.");
    }

    const encodedRoomCode = encodeURIComponent(roomCode);

    const subscribeDestination =
        `/topic/rooms/${encodedRoomCode}/webrtc`;

    const sendDestination =
        `/app/rooms/${encodedRoomCode}/webrtc`;

    const client = new Client({
        brokerURL: getWebSocketUrl(),

        // Gửi JWT trong frame STOMP CONNECT.
        connectHeaders: {
            Authorization: `Bearer ${accessToken}`
        },

        // Tự kết nối lại sau khi mất kết nối.
        reconnectDelay: 5000,

        heartbeatIncoming: 10000,
        heartbeatOutgoing: 10000,

        connectionTimeout: 10000,

        debug: () => {},

        // Đăng ký lại topic mỗi khi kết nối thành công
        // hoặc tự động kết nối lại.
        onConnect: () => {
            client.subscribe(
                subscribeDestination,
                message => {
                    try {
                        const signal = JSON.parse(message.body);

                        onSignal?.(signal);
                    } catch {
                        onError?.(
                            "Không thể đọc dữ liệu tín hiệu WebRTC."
                        );
                    }
                }
            );

            onConnect?.();
        },

        onDisconnect: () => {
            onDisconnect?.();
        },

        onWebSocketClose: () => {
            onDisconnect?.();
        },

        onWebSocketError: () => {
            onError?.(
                "Không thể kết nối WebSocket đến máy chủ."
            );
        },

        onStompError: frame => {
            const message =
                frame.headers?.message ||
                frame.body ||
                "Máy chủ từ chối kết nối STOMP.";

            onError?.(message);
        }
    });

    // Bắt đầu kết nối.
    client.activate();

    return {
        get connected() {
            return client.connected;
        },

        // Gửi tín hiệu WebRTC.
        sendSignal(type, payload) {
            if (!SIGNAL_TYPES.includes(type)) {
                throw new Error(
                    "Loại tín hiệu WebRTC không hợp lệ."
                );
            }

            if (
                !payload ||
                typeof payload !== "object" ||
                Array.isArray(payload)
            ) {
                throw new Error(
                    "Payload WebRTC phải là một JSON Object."
                );
            }

            if (!client.connected) {
                throw new Error(
                    "WebSocket chưa kết nối. Vui lòng thử lại."
                );
            }

            client.publish({
                destination: sendDestination,
                body: JSON.stringify({
                    type,
                    payload
                })
            });
        },

        // Ngắt kết nối và dừng tự động kết nối lại.
        disconnect() {
            return client.deactivate();
        }
    };
}
