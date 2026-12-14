[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
Push-Location $repoRoot
try {
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
        throw 'Không tìm thấy Docker CLI. Cài Docker Desktop và mở Docker Engine trước.'
    }
    docker compose version | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Docker Compose chưa sẵn sàng.' }
    Write-Host 'Khởi tạo 4 database, schema và dữ liệu seed theo docker-compose.yml...'
    docker compose up -d
    if ($LASTEXITCODE -ne 0) { throw 'docker compose up thất bại.' }
    Write-Host 'Đã gửi yêu cầu khởi tạo. Theo dõi trạng thái bằng: docker compose ps'
    Write-Host 'Chờ các database healthy và các container *-init hoàn tất trước khi chạy run_queries.ps1.'
}
finally { Pop-Location }
