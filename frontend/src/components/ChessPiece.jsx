import { getPieceRotation } from "../game/boardOrientation";

function ChessPiece({ piece, viewerColor = "red" }) {
    const labelTransform = getPieceRotation(piece.color, viewerColor);

    return (
        <span
            className={
                `xiangqi-piece-token ${
                    piece.color === "red"
                        ? "piece-token-red"
                        : "piece-token-black"
                }`
            }
            aria-label={`Quân ${piece.label}`}
        >
            <span
                className="xiangqi-piece-label"
                style={{
                    display: "inline-block",
                    transform: labelTransform,
                    lineHeight: 1
                }}
            >
                {piece.label}
            </span>
        </span>
    );
}

export default ChessPiece;
