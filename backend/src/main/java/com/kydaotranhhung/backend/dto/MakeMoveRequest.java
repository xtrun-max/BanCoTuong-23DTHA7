
package com.kydaotranhhung.backend.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record MakeMoveRequest(

    @NotNull
    @Min(0)
    @Max(9)
    Integer fromRow,

    @NotNull
    @Min(0)
    @Max(8)
    Integer fromCol,

    @NotNull
    @Min(0)
    @Max(9)
    Integer toRow,

    @NotNull
    @Min(0)
    @Max(8)
    Integer toCol

) {}
