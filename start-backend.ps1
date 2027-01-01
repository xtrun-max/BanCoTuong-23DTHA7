# Chạy nhanh Backend Kỳ Đạo Tranh Hùng
param(
    [string]$DbPassword = $env:DB_PASSWORD
)

if (-not $DbPassword) {
    $DbPassword = Read-Host "Nhập mật khẩu MySQL của user kdt_app"
}

$env:DB_PASSWORD = $DbPassword
if (-not $env:JWT_SECRET) {
    $env:JWT_SECRET = "S3lEYW9UcmFuaEh1bmdTdXBlclNlY3JldEtleTIwMjYh"
}

Push-Location "$PSScriptRoot\backend"
try {
    .\mvnw.cmd spring-boot:run
} finally {
    Pop-Location
}
