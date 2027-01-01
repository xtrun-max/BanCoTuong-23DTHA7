
import {
    useCallback,
    useEffect,
    useRef,
    useState
} from "react";

import { useAuth } from "../contexts/AuthContext";

import {
    createRoomSignalingClient
} from "../services/webrtcSignalingService";

export function useRoomSignaling(roomCode, onSignal) {
    const { accessToken } = useAuth();

    const clientRef = useRef(null);
    const onSignalRef = useRef(onSignal);

    const [status, setStatus] = useState("disconnected");
    const [error, setError] = useState("");

    // Luôn sử dụng callback mới nhất từ component.
    useEffect(() => {
        onSignalRef.current = onSignal;
    }, [onSignal]);

    // Kết nối khi có roomCode và Access Token.
    useEffect(() => {
        if (!roomCode || !accessToken) {
            setStatus("disconnected");
            return undefined;
        }

        let active = true;
        let signalingClient = null;

        setStatus("connecting");
        setError("");

        try {
            signalingClient = createRoomSignalingClient({
                roomCode,
                accessToken,

                onSignal: signal => {
                    if (active) {
                        onSignalRef.current?.(signal);
                    }
                },

                onConnect: () => {
                    if (!active) return;

                    setStatus("connected");
                    setError("");
                },

                onDisconnect: () => {
                    if (active) {
                        setStatus("disconnected");
                    }
                },

                onError: message => {
                    if (!active) return;

                    setStatus("error");
                    setError(message);
                }
            });

            clientRef.current = signalingClient;

        } catch (err) {
            setStatus("error");
            setError(
                err.message ||
                "Không thể khởi tạo kết nối WebSocket."
            );
        }

        // Dọn kết nối khi đổi phòng hoặc rời trang.
        return () => {
            active = false;

            if (clientRef.current === signalingClient) {
                clientRef.current = null;
            }

            if (signalingClient) {
                void signalingClient.disconnect();
            }
        };
    }, [roomCode, accessToken]);

    // Hàm gửi tín hiệu cho WebRTC.
    const sendSignal = useCallback((type, payload) => {
        if (!clientRef.current) {
            throw new Error(
                "Chưa khởi tạo kết nối WebSocket."
            );
        }

        clientRef.current.sendSignal(type, payload);
    }, []);

    return {
        status,
        isConnected: status === "connected",
        error,
        sendSignal
    };
}
