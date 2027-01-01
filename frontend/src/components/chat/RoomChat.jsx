
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useRoomRealtime } from "../../hooks/useRoomRealtime";
import {
    getRoomMessages,
    sendRoomMessage
} from "../../services/chatService";

import "./RoomChat.css";

function formatMessageTime(value) {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit"
    });
}

function RoomChat({ roomCode }) {
    const { user } = useAuth();

    const [messages, setMessages] = useState([]);
    const [messageText, setMessageText] = useState("");
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");

    const lastMessageId = useRef(0);
    const requestRunning = useRef(false);
    const initialized = useRef(false);
    const bottomRef = useRef(null);

    // Tải lịch sử và cập nhật tin nhắn mới.
    const loadMessages = useCallback(async () => {
        if (requestRunning.current || !roomCode) return;

        requestRunning.current = true;

        try {
            const afterId = initialized.current
                ? lastMessageId.current
                : 0;

            const result = await getRoomMessages(roomCode, afterId);
            const incoming = Array.isArray(result) ? result : [];

            if (!initialized.current) {
                setMessages(incoming);
                initialized.current = true;
            } else if (incoming.length > 0) {
                setMessages(previous => {
                    const existingIds = new Set(
                        previous.map(message => message.id)
                    );

                    return [
                        ...previous,
                        ...incoming.filter(
                            message => !existingIds.has(message.id)
                        )
                    ];
                });
            }

            if (incoming.length > 0) {
                const newestId = Math.max(
                    ...incoming.map(message => Number(message.id) || 0)
                );

                lastMessageId.current = Math.max(
                    lastMessageId.current,
                    newestId
                );
            }

            setError("");
        } catch (err) {
            setError(err.message || "Không thể tải tin nhắn.");
        } finally {
            requestRunning.current = false;
            setLoading(false);
        }
    }, [roomCode]);

    // Nhận tin nhắn mới tức thời qua WebSocket
    const handleRealtimeChat = useCallback(incoming => {
        if (!incoming || !incoming.id) return;
        setMessages(previous => {
            if (previous.some(item => item.id === incoming.id)) {
                return previous;
            }
            return [...previous, incoming];
        });
        lastMessageId.current = Math.max(
            lastMessageId.current,
            Number(incoming.id) || 0
        );
    }, []);

    useRoomRealtime(
        roomCode ? `/topic/rooms/${roomCode.toUpperCase()}/chat` : null,
        handleRealtimeChat,
        Boolean(roomCode)
    );

    // Reset dữ liệu khi chuyển sang phòng khác.
    useEffect(() => {
        setMessages([]);
        setMessageText("");
        setLoading(true);
        setError("");

        lastMessageId.current = 0;
        initialized.current = false;

        loadMessages();

        // Fallback đồng bộ chậm 10s phòng trường hợp rớt WebSocket
        const timer = setInterval(loadMessages, 10000);

        return () => clearInterval(timer);
    }, [loadMessages]);

    // Tự động cuộn đến tin nhắn mới nhất.
    useEffect(() => {
        bottomRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "end"
        });
    }, [messages]);

    // Gửi tin nhắn.
    const handleSendMessage = async event => {
        event.preventDefault();

        const content = messageText.trim();

        if (!content || sending) return;

        try {
            setSending(true);
            setError("");

            const result = await sendRoomMessage(roomCode, content);

            setMessages(previous => {
                if (previous.some(item => item.id === result.id)) {
                    return previous;
                }

                return [...previous, result];
            });

            lastMessageId.current = Math.max(
                lastMessageId.current,
                Number(result.id) || 0
            );

            setMessageText("");
        } catch (err) {
            setError(err.message || "Không thể gửi tin nhắn.");
        } finally {
            setSending(false);
        }
    };

    const handleKeyDown = event => {
        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            handleSendMessage(event);
        }
    };

    return (
        <section className="room-chat">
            <header className="room-chat__header">
                <div>
                    <span className="room-chat__eyebrow">
                        KỲ ĐẠO TRANH HÙNG
                    </span>
                    <h2>Trò chuyện</h2>
                    <p>Trao đổi với người chơi trong phòng</p>
                </div>

                <span className="room-chat__online">
                    <span />
                    Trực tuyến
                </span>
            </header>

            <div className="room-chat__messages">
                {loading ? (
                    <div className="room-chat__empty">
                        Đang tải tin nhắn...
                    </div>
                ) : messages.length === 0 ? (
                    <div className="room-chat__empty">
                        <span>✉</span>
                        <strong>Chưa có tin nhắn</strong>
                        <p>Hãy gửi lời chào đầu tiên!</p>
                    </div>
                ) : (
                    messages.map(message => {
                        const isMine =
                            String(message.senderUserId) === String(user?.id);

                        const displayName =
                            message.senderDisplayName ||
                            message.senderUsername ||
                            "Người chơi";

                        return (
                            <article
                                key={message.id}
                                className={`room-chat__message ${
                                    isMine ? "is-mine" : "is-other"
                                }`}
                            >
                                {!isMine && (
                                    <div className="room-chat__sender">
                                        {displayName}
                                    </div>
                                )}

                                <div className="room-chat__bubble">
                                    {message.messageText}
                                </div>

                                <time className="room-chat__time">
                                    {formatMessageTime(message.sentAt)}
                                </time>
                            </article>
                        );
                    })
                )}

                <div ref={bottomRef} />
            </div>

            {error && (
                <div className="room-chat__error" role="alert">
                    {error}
                </div>
            )}

            <form
                className="room-chat__form"
                onSubmit={handleSendMessage}
            >
                <textarea
                    value={messageText}
                    onChange={event => setMessageText(event.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Nhập tin nhắn..."
                    maxLength={2000}
                    rows={2}
                    disabled={sending}
                />

                <button
                    type="submit"
                    disabled={sending || !messageText.trim()}
                    aria-label="Gửi tin nhắn"
                >
                    {sending ? "..." : "Gửi"}
                </button>
            </form>

            <footer className="room-chat__footer">
                Enter để gửi · Shift + Enter để xuống dòng
            </footer>
        </section>
    );
}

export default RoomChat;
