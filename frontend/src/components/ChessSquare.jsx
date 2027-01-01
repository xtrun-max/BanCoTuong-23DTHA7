import ChessPiece from "./ChessPiece";

function ChessSquare({
    piece,
    row,
    col,
    viewerColor = "red",
    isSelected,
    isLastMove,
    isPossibleMove = false,
    onClick
}) {

    const classNames = [
        "board-point",

        isSelected ? "is-selected" : "",

        isLastMove ? "is-last-move" : "",

        isPossibleMove ? "is-possible-move" : ""

    ]
        .filter(Boolean)
        .join(" ");


    return (

        <button
            type="button"
            className={classNames}
            onClick={onClick}
            aria-label={`Hàng ${row + 1}, cột ${col + 1}`}
        >

            {piece && (
                <ChessPiece
                    piece={piece}
                    viewerColor={viewerColor}
                />
            )}


            {/* Dấu chấm tại vị trí trống có thể đi */}

            {isPossibleMove && !piece && (
                <span className="possible-move-dot" />
            )}


            {/* Vòng sáng tại quân đối phương có thể ăn */}

            {isPossibleMove && piece && (

                <span className="possible-capture-ring" />

            )}

        </button>

    );

}

export default ChessSquare;
