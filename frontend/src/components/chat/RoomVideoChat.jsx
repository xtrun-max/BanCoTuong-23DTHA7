
import {
    useCallback,
    useEffect,
    useRef,
    useState
} from "react";

import { useAuth } from "../../contexts/AuthContext";
import { useRoomSignaling } from "../../hooks/useRoomSignaling";

import "./RoomVideoChat.css";

const ICE_SERVERS = {
    iceServers: [
        {
            urls: "stun:stun.l.google.com:19302"
        }
    ]
};

function createCallId() {
    if (typeof crypto !== "undefined" && crypto.randomUUID) {
        return crypto.randomUUID();
    }

    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function RoomVideoChat({ roomCode }) {
    const { user } = useAuth();

    const [callState, setCallState] = useState("idle");
    const [incomingOffer, setIncomingOffer] = useState(null);

    const [localStream, setLocalStream] = useState(null);
    const [remoteStream, setRemoteStream] = useState(null);

    const [microphoneEnabled, setMicrophoneEnabled] = useState(true);
    const [cameraEnabled, setCameraEnabled] = useState(true);

    const [callError, setCallError] = useState("");

    const localVideoRef = useRef(null);
    const remoteVideoRef = useRef(null);

    const peerConnectionRef = useRef(null);
    const localStreamRef = useRef(null);

    const incomingOfferRef = useRef(null);
    const callIdRef = useRef(null);

    const pendingCandidatesRef = useRef([]);

    const sendSignalRef = useRef(null);

    // =====================================================
    // 1. FLUSH ICE CANDIDATES ĐANG CHỜ
    // =====================================================

    const flushPendingCandidates = useCallback(async () => {
        const peer = peerConnectionRef.current;

        if (!peer || !peer.remoteDescription) {
            return;
        }

        const candidates = [...pendingCandidatesRef.current];

        pendingCandidatesRef.current = [];

        for (const candidate of candidates) {
            await peer.addIceCandidate(candidate);
        }
    }, []);

    // =====================================================
    // 2. KẾT THÚC CUỘC GỌI VÀ GIẢI PHÓNG TÀI NGUYÊN
    // =====================================================

    const cleanupCall = useCallback((notifyRemote = false) => {
        const callId = callIdRef.current;

        // Thông báo cho người bên kia kết thúc cuộc gọi.
        if (
            notifyRemote &&
            callId &&
            sendSignalRef.current
        ) {
            try {
                sendSignalRef.current("HANGUP", {
                    callId
                });
            } catch (error) {
                console.error(
                    "Không thể gửi tín hiệu kết thúc:",
                    error
                );
            }
        }

        // Đóng kết nối WebRTC.
        if (peerConnectionRef.current) {
            peerConnectionRef.current.onicecandidate = null;
            peerConnectionRef.current.ontrack = null;
            peerConnectionRef.current.onconnectionstatechange = null;

            peerConnectionRef.current.close();
            peerConnectionRef.current = null;
        }

        // Dừng camera và microphone.
        if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach(track => {
                track.stop();
            });

            localStreamRef.current = null;
        }

        callIdRef.current = null;
        incomingOfferRef.current = null;

        pendingCandidatesRef.current = [];

        setIncomingOffer(null);
        setLocalStream(null);
        setRemoteStream(null);

        setCallState("idle");

        setMicrophoneEnabled(true);
        setCameraEnabled(true);
    }, []);

    // =====================================================
    // 3. XỬ LÝ TÍN HIỆU ĐẾN TỪ NGƯỜI CHƠI KHÁC
    // =====================================================

    const handleSignal = useCallback(async signal => {
        try {
            // Bỏ qua tín hiệu do chính mình gửi.
            const isOwnSignal =
                String(signal.senderUserId) === String(user?.id) ||
                (
                    signal.senderUsername &&
                    signal.senderUsername === user?.username
                );

            if (isOwnSignal) {
                return;
            }

            const payload = signal.payload;

            if (!payload) {
                return;
            }

            // ---------------------------------------------
            // Nhận lời mời gọi video (OFFER)
            // ---------------------------------------------

            if (signal.type === "OFFER") {
                if (!payload.callId || !payload.description) {
                    return;
                }

                // Không nhận lời mời khác khi đang có cuộc gọi.
                if (
                    callIdRef.current &&
                    callIdRef.current !== payload.callId
                ) {
                    return;
                }

                callIdRef.current = payload.callId;

                incomingOfferRef.current = signal;

                setIncomingOffer(signal);
                setCallState("incoming");

                return;
            }

            // ---------------------------------------------
            // Nhận phản hồi cuộc gọi (ANSWER)
            // ---------------------------------------------

            if (signal.type === "ANSWER") {
                if (
                    payload.callId !== callIdRef.current ||
                    !peerConnectionRef.current
                ) {
                    return;
                }

                await peerConnectionRef.current.setRemoteDescription(
                    payload.description
                );

                await flushPendingCandidates();

                setCallState("connecting");

                return;
            }

            // ---------------------------------------------
            // Nhận ICE Candidate
            // ---------------------------------------------

            if (signal.type === "ICE_CANDIDATE") {
                if (!payload.callId || !payload.candidate) {
                    return;
                }

                // Candidate phải thuộc đúng cuộc gọi hiện tại.
                if (
                    callIdRef.current &&
                    payload.callId !== callIdRef.current
                ) {
                    return;
                }

                if (!callIdRef.current) {
                    callIdRef.current = payload.callId;
                }

                const candidate = new RTCIceCandidate(
                    payload.candidate
                );

                const peer = peerConnectionRef.current;

                if (peer?.remoteDescription) {
                    await peer.addIceCandidate(candidate);
                } else {
                    // Candidate đến trước OFFER/ANSWER.
                    // Lưu lại để thêm sau.
                    pendingCandidatesRef.current.push(candidate);
                }

                return;
            }

            // ---------------------------------------------
            // Nhận thông báo kết thúc cuộc gọi
            // ---------------------------------------------

            if (signal.type === "HANGUP") {
                if (payload.callId === callIdRef.current) {
                    setCallError(
                        "Người chơi bên kia đã kết thúc cuộc gọi."
                    );

                    cleanupCall(false);
                }
            }

        } catch (error) {
            console.error("Lỗi xử lý tín hiệu WebRTC:", error);

            setCallError(
                error.message ||
                "Không thể xử lý tín hiệu cuộc gọi."
            );
        }
    }, [
        user?.id,
        user?.username,
        flushPendingCandidates,
        cleanupCall
    ]);

    // =====================================================
    // 4. KẾT NỐI WEBSOCKET SIGNALING
    // =====================================================

    const {
        status: signalingStatus,
        isConnected,
        error: signalingError,
        sendSignal
    } = useRoomSignaling(roomCode, handleSignal);

    useEffect(() => {
        sendSignalRef.current = sendSignal;

        return () => {
            sendSignalRef.current = null;
        };
    }, [sendSignal]);

    // =====================================================
    // 5. GẮN VIDEO STREAM VÀO THẺ VIDEO
    // =====================================================

    useEffect(() => {
        if (localVideoRef.current && localStream) {
            localVideoRef.current.srcObject = localStream;

            void localVideoRef.current.play().catch(() => {});
        }
    }, [localStream]);

    useEffect(() => {
        if (remoteVideoRef.current && remoteStream) {
            remoteVideoRef.current.srcObject = remoteStream;

            void remoteVideoRef.current.play().catch(() => {});
        }
    }, [remoteStream]);

    // Dừng cuộc gọi khi rời khỏi component.
    useEffect(() => {
        return () => {
            const peer = peerConnectionRef.current;

            if (peer) {
                peer.close();
                peerConnectionRef.current = null;
            }

            if (localStreamRef.current) {
                localStreamRef.current.getTracks().forEach(track => {
                    track.stop();
                });

                localStreamRef.current = null;
            }
        };
    }, []);

    // =====================================================
    // 6. LẤY CAMERA VÀ MICROPHONE
    // =====================================================

    const getLocalMedia = async () => {
        if (
            localStreamRef.current &&
            localStreamRef.current.getTracks().some(
                track => track.readyState === "live"
            )
        ) {
            return localStreamRef.current;
        }

        if (!navigator.mediaDevices?.getUserMedia) {
            throw new Error(
                "Trình duyệt không hỗ trợ truy cập camera hoặc microphone."
            );
        }

        const stream =
            await navigator.mediaDevices.getUserMedia({
                audio: true,
                video: {
                    width: { ideal: 640 },
                    height: { ideal: 480 },
                    frameRate: { ideal: 24 }
                }
            });

        localStreamRef.current = stream;

        setLocalStream(stream);

        setMicrophoneEnabled(true);
        setCameraEnabled(true);

        return stream;
    };

    // =====================================================
    // 7. TẠO RTCPeerConnection
    // =====================================================

    const createPeerConnection = stream => {
        const peer = new RTCPeerConnection(ICE_SERVERS);

        // Thêm camera và microphone vào kết nối.
        stream.getTracks().forEach(track => {
            peer.addTrack(track, stream);
        });

        // Gửi ICE Candidate đến người chơi bên kia.
        peer.onicecandidate = event => {
            if (!event.candidate) {
                return;
            }

            const callId = callIdRef.current;

            try {
                sendSignalRef.current?.(
                    "ICE_CANDIDATE",
                    {
                        callId,
                        candidate: event.candidate.toJSON()
                    }
                );
            } catch (error) {
                console.error(
                    "Không thể gửi ICE Candidate:",
                    error
                );
            }
        };

        // Nhận video và âm thanh từ đối thủ.
        peer.ontrack = event => {
            const streamFromPeer = event.streams?.[0];

            if (streamFromPeer) {
                setRemoteStream(streamFromPeer);
            } else {
                // Trường hợp trình duyệt không cung cấp streams.
                setRemoteStream(previous => {
                    const stream =
                        previous || new MediaStream();

                    if (
                        !stream.getTracks().some(
                            track => track.id === event.track.id
                        )
                    ) {
                        stream.addTrack(event.track);
                    }

                    return stream;
                });
            }
        };

        // Theo dõi trạng thái kết nối.
        peer.onconnectionstatechange = () => {
            if (peer.connectionState === "connected") {
                setCallState("connected");
                setCallError("");
            }

            if (peer.connectionState === "failed") {
                setCallState("connecting");

                setCallError(
                    "Không thể thiết lập kết nối trực tiếp. Mạng có thể cần cấu hình TURN."
                );
            }
        };

        peerConnectionRef.current = peer;

        return peer;
    };

    // =====================================================
    // 8. NGƯỜI CHƠI A BẮT ĐẦU CUỘC GỌI
    // =====================================================

    const startCall = async () => {
        if (!isConnected) {
            setCallError(
                "Máy chủ báo hiệu chưa kết nối."
            );

            return;
        }

        if (callIdRef.current) {
            return;
        }

        setCallError("");

        const callId = createCallId();

        callIdRef.current = callId;

        setCallState("calling");

        try {
            const stream = await getLocalMedia();

            const peer = createPeerConnection(stream);

            const offer = await peer.createOffer();

            await peer.setLocalDescription(offer);

            sendSignalRef.current("OFFER", {
                callId,
                description: {
                    type: peer.localDescription.type,
                    sdp: peer.localDescription.sdp
                }
            });

        } catch (error) {
            console.error("Không thể bắt đầu cuộc gọi:", error);

            cleanupCall(false);

            setCallError(
                error.name === "NotAllowedError"
                    ? "Bạn chưa cấp quyền sử dụng camera hoặc microphone."
                    : error.name === "NotFoundError"
                        ? "Không tìm thấy camera hoặc microphone."
                        : error.name === "NotReadableError"
                            ? "Camera hoặc microphone đang được ứng dụng khác sử dụng."
                            : error.message ||
                                "Không thể bắt đầu cuộc gọi video."
            );
        }
    };

    // =====================================================
    // 9. NGƯỜI CHƠI B CHẤP NHẬN CUỘC GỌI
    // =====================================================

    const acceptCall = async () => {
        const offerSignal = incomingOfferRef.current;

        if (!offerSignal) {
            return;
        }

        const payload = offerSignal.payload;

        setCallError("");
        setCallState("connecting");

        try {
            const stream = await getLocalMedia();

            const peer = createPeerConnection(stream);

            // Thiết lập OFFER từ người gọi.
            await peer.setRemoteDescription(
                payload.description
            );

            // Xử lý các ICE Candidate đã nhận trước đó.
            await flushPendingCandidates();

            // Tạo ANSWER.
            const answer = await peer.createAnswer();

            await peer.setLocalDescription(answer);

            sendSignalRef.current("ANSWER", {
                callId: payload.callId,
                description: {
                    type: peer.localDescription.type,
                    sdp: peer.localDescription.sdp
                }
            });

            setIncomingOffer(null);
            incomingOfferRef.current = null;

        } catch (error) {
            console.error("Không thể chấp nhận cuộc gọi:", error);

            cleanupCall(true);

            setCallError(
                error.name === "NotAllowedError"
                    ? "Bạn chưa cấp quyền sử dụng camera hoặc microphone."
                    : error.message ||
                        "Không thể chấp nhận cuộc gọi."
            );
        }
    };

    // =====================================================
    // 10. TỪ CHỐI / KẾT THÚC CUỘC GỌI
    // =====================================================

    const declineCall = () => {
        cleanupCall(true);
    };

    const endCall = () => {
        cleanupCall(true);
        setCallError("");
    };

    // =====================================================
    // 11. BẬT / TẮT MICROPHONE
    // =====================================================

    const toggleMicrophone = () => {
        const nextValue = !microphoneEnabled;

        localStreamRef.current
            ?.getAudioTracks()
            .forEach(track => {
                track.enabled = nextValue;
            });

        setMicrophoneEnabled(nextValue);
    };

    // =====================================================
    // 12. BẬT / TẮT CAMERA
    // =====================================================

    const toggleCamera = () => {
        const nextValue = !cameraEnabled;

        localStreamRef.current
            ?.getVideoTracks()
            .forEach(track => {
                track.enabled = nextValue;
            });

        setCameraEnabled(nextValue);
    };

    // =====================================================
    // 13. GIAO DIỆN
    // =====================================================

    const statusLabels = {
        connecting: "Đang kết nối máy chủ...",
        connected: "Máy chủ gọi video đã sẵn sàng",
        disconnected: "Chưa kết nối máy chủ",
        error: "Kết nối máy chủ thất bại"
    };

    const callStatusLabels = {
        idle: "Chưa có cuộc gọi",
        incoming: "Có cuộc gọi đến",
        calling: "Đang gọi đối thủ...",
        connecting: "Đang thiết lập video...",
        connected: "Cuộc gọi đang diễn ra"
    };

    const displayError = callError || signalingError;

    return (
        <section className="room-video-chat">

            <header className="room-video-chat__header">
                <div className="room-video-chat__icon">
                    <span>◉</span>
                </div>

                <div className="room-video-chat__heading">
                    <h3>Video Chat</h3>

                    <p>
                        Gọi video với người chơi cùng phòng
                    </p>
                </div>

                <span
                    className={`room-video-chat__connection ${
                        isConnected ? "is-connected" : ""
                    }`}
                >
                    <span />
                    {statusLabels[signalingStatus] || "Đang kết nối..."}
                </span>
            </header>

            <div className="room-video-chat__videos">

                <div className="room-video-chat__video-card">
                    <div className="room-video-chat__video-label">
                        ĐỐI THỦ
                    </div>

                    <video
                        ref={remoteVideoRef}
                        autoPlay
                        playsInline
                        className={
                            remoteStream
                                ? "room-video-chat__video"
                                : "room-video-chat__video hidden"
                        }
                    />

                    {!remoteStream && (
                        <div className="room-video-chat__placeholder">
                            <span>♟</span>

                            <strong>
                                Chưa có hình ảnh
                            </strong>

                            <p>
                                Video đối thủ sẽ xuất hiện tại đây
                            </p>
                        </div>
                    )}
                </div>

                <div className="room-video-chat__video-card">
                    <div className="room-video-chat__video-label">
                        BẠN
                    </div>

                    <video
                        ref={localVideoRef}
                        autoPlay
                        playsInline
                        muted
                        className={
                            localStream
                                ? "room-video-chat__video room-video-chat__local-video"
                                : "room-video-chat__video hidden"
                        }
                    />

                    {!localStream && (
                        <div className="room-video-chat__placeholder">
                            <span>♙</span>

                            <strong>
                                Camera chưa bật
                            </strong>

                            <p>
                                Bật cuộc gọi để sử dụng camera
                            </p>
                        </div>
                    )}
                </div>

            </div>

            <div className="room-video-chat__call-status">
                <span
                    className={`room-video-chat__dot ${
                        callState === "connected"
                            ? "is-connected"
                            : callState === "idle"
                                ? ""
                                : "is-active"
                    }`}
                />

                {callStatusLabels[callState]}
            </div>

            {displayError && (
                <div
                    className="room-video-chat__error"
                    role="alert"
                >
                    {displayError}
                </div>
            )}

            {callState === "incoming" && (
                <div className="room-video-chat__incoming">
                    <div>
                        <strong>
                            Có người đang gọi video cho bạn
                        </strong>

                        <p>
                            {incomingOffer?.senderDisplayName ||
                                incomingOffer?.senderUsername ||
                                "Người chơi trong phòng"}
                        </p>
                    </div>

                    <div className="room-video-chat__actions">
                        <button
                            type="button"
                            className="room-video-chat__button accept"
                            onClick={acceptCall}
                        >
                            <span>✓</span>
                            Chấp nhận
                        </button>

                        <button
                            type="button"
                            className="room-video-chat__button danger"
                            onClick={declineCall}
                        >
                            Từ chối
                        </button>
                    </div>
                </div>
            )}

            {callState === "idle" && (
                <div className="room-video-chat__controls">
                    <button
                        type="button"
                        className="room-video-chat__button call"
                        onClick={startCall}
                        disabled={!isConnected}
                    >
                        <span>◉</span>
                        Gọi video
                    </button>
                </div>
            )}

            {callState === "calling" && (
                <div className="room-video-chat__controls">
                    <button
                        type="button"
                        className="room-video-chat__button danger"
                        onClick={endCall}
                    >
                        Hủy cuộc gọi
                    </button>
                </div>
            )}

            {(callState === "connecting" ||
                callState === "connected") && (
                <div className="room-video-chat__controls">

                    <button
                        type="button"
                        className={`room-video-chat__button ${
                            microphoneEnabled ? "" : "muted"
                        }`}
                        onClick={toggleMicrophone}
                        disabled={!localStream}
                    >
                        {microphoneEnabled
                            ? "🎙 Tắt micro"
                            : "🔇 Bật micro"}
                    </button>

                    <button
                        type="button"
                        className={`room-video-chat__button ${
                            cameraEnabled ? "" : "muted"
                        }`}
                        onClick={toggleCamera}
                        disabled={!localStream}
                    >
                        {cameraEnabled
                            ? "📷 Tắt camera"
                            : "Bật camera"}
                    </button>

                    <button
                        type="button"
                        className="room-video-chat__button danger"
                        onClick={endCall}
                    >
                        ✕ Kết thúc
                    </button>

                </div>
            )}

            <footer className="room-video-chat__footer">
                Phòng: {roomCode}
            </footer>

        </section>
    );
}

export default RoomVideoChat;
