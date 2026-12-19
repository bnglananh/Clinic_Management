[CmdletBinding()]
param(
    [string]$DemoDate = (Get-Date -Format 'yyyy-MM-dd'),
    [switch]$SkipVerify
)

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
Push-Location $repoRoot

function Test-HealthyContainers {
    $services = @('mongodb', 'redis', 'cassandra', 'neo4j')
    foreach ($service in $services) {
        $container = "clinic-$service"
        $state = docker inspect --format '{{.State.Health.Status}}' $container 2>$null
        if ($LASTEXITCODE -ne 0 -or $state -ne 'healthy') {
            throw "$container chưa ở trạng thái healthy. Chạy .\scripts\setup_databases.ps1 rồi kiểm tra docker compose ps."
        }
    }
}

function Invoke-ShiftToFile {
    param([string]$SourceFile, [string]$TempFile)
    $env:PYTHONIOENCODING = 'utf-8'
    $output = & $script:PythonExe 'scripts/tools/shift_demo_dates.py' $SourceFile $DemoDate
    if ($LASTEXITCODE -ne 0) {
        throw "Không dịch được ngày cho file $SourceFile"
    }
    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($TempFile, (($output -join "`n") + "`n"), $utf8NoBom)
}

try {
    # Validate DemoDate format
    [void][datetime]::ParseExact($DemoDate, 'yyyy-MM-dd', $null)
    $month = $DemoDate.Substring(0, 7)

    # Locate Python 3
    $script:PythonExe = $null
    foreach ($cand in @('python', 'python3')) {
        $cmd = Get-Command $cand -ErrorAction SilentlyContinue
        if ($cmd) {
            $ok = & $cmd.Source -c "import sys; print(1 if sys.version_info >= (3,7) else 0)" 2>$null
            if ($LASTEXITCODE -eq 0 -and "$ok".Trim() -eq '1') {
                $script:PythonExe = $cmd.Source
                break
            }
        }
    }
    if (-not $script:PythonExe) {
        throw "Không tìm thấy Python 3 trong PATH."
    }

    Write-Host "==> Kiểm tra 4 container CSDL NoSQL..."
    Test-HealthyContainers
    Write-Host "==> Ngày demo (hôm nay của dữ liệu mẫu): $DemoDate"

    $tempDir = Join-Path ([System.IO.Path]::GetTempPath()) 'smart_clinic_reset'
    New-Item -ItemType Directory -Force -Path $tempDir | Out-Null

    # 1. MongoDB
    Write-Host "`n==> 1. Reset MongoDB (clinic_db)"
    $seedFiles = Get-ChildItem -Path 'scripts/mongodb/seed/*.json' | Sort-Object Name
    foreach ($file in $seedFiles) {
        $col = [System.IO.Path]::GetFileNameWithoutExtension($file.Name)
        $tmpLocal = Join-Path $tempDir "$col.json"
        $tmpRemote = "/tmp/reset_$col.json"
        Invoke-ShiftToFile -SourceFile $file.FullName -TempFile $tmpLocal

        docker exec clinic-mongodb mongosh clinic_db --quiet --eval "db.getCollection('$col').deleteMany({})" | Out-Null
        docker cp $tmpLocal "clinic-mongodb:$tmpRemote"
        docker exec clinic-mongodb mongoimport --quiet --uri mongodb://localhost:27017/clinic_db --collection $col --jsonArray --file $tmpRemote
        if ($LASTEXITCODE -ne 0) { throw "mongoimport thất bại cho collection $col" }
        docker exec clinic-mongodb rm -f $tmpRemote | Out-Null
        $cnt = (docker exec clinic-mongodb mongosh clinic_db --quiet --eval "db.getCollection('$col').countDocuments()").Trim()
        Write-Host ("    {0,-22}: {1} docs" -f $col, $cnt)
    }
    foreach ($infra in @('cassandra_outbox', 'counters')) {
        docker exec clinic-mongodb mongosh clinic_db --quiet --eval "db.getCollection('$infra').deleteMany({})" | Out-Null
        $cnt = (docker exec clinic-mongodb mongosh clinic_db --quiet --eval "db.getCollection('$infra').countDocuments()").Trim()
        Write-Host ("    {0,-22}: {1} docs (đã dọn)" -f $infra, $cnt)
    }

    # 2. Cassandra
    Write-Host "`n==> 2. Reset Cassandra (clinic_keyspace)"
    $cTables = @('patient_vital_signs', 'audit_logs_by_entity', 'audit_logs_by_actor', 'audit_logs_by_action')
    foreach ($t in $cTables) {
        docker exec clinic-cassandra cqlsh -e "TRUNCATE clinic_keyspace.$t;"
        if ($LASTEXITCODE -ne 0) { throw "TRUNCATE thất bại cho bảng $t" }
    }
    $tmpCql = Join-Path $tempDir 'seed-data.cql'
    Invoke-ShiftToFile -SourceFile 'scripts/cassandra/seed-data.cql' -TempFile $tmpCql
    docker cp $tmpCql 'clinic-cassandra:/tmp/reset_seed-data.cql'
    docker exec clinic-cassandra cqlsh -f /tmp/reset_seed-data.cql
    if ($LASTEXITCODE -ne 0) { throw "Nạp dữ liệu Cassandra thất bại" }
    docker exec clinic-cassandra rm -f /tmp/reset_seed-data.cql | Out-Null
    foreach ($t in $cTables) {
        $out = docker exec clinic-cassandra cqlsh -e "SELECT COUNT(*) FROM clinic_keyspace.$t;"
        $cnt = ($out | Where-Object { $_ -match '^\s*\d+\s*$' } | Select-Object -First 1)
        Write-Host ("    {0,-24}: {1} rows" -f $t, ("$cnt").Trim())
    }

    # 3. Redis
    Write-Host "`n==> 3. Reset Redis"
    $patterns = @('leaderboard:*', 'counter:ticket:*', 'slot:lock:*', 'auth:login-fail:*', 'auth:blacklist:*', 'auth:refresh:*', 'auth:sessions:*', 'otp:*')
    $delCount = 0
    foreach ($pat in $patterns) {
        $keys = docker exec clinic-redis redis-cli --scan --pattern $pat | Where-Object { $_.Trim() -ne '' }
        foreach ($k in $keys) {
            docker exec clinic-redis redis-cli DEL $k.Trim() | Out-Null
            $delCount++
        }
    }
    $tmpRedis = Join-Path $tempDir 'init-redis.redis'
    Invoke-ShiftToFile -SourceFile 'scripts/redis/init-redis.redis' -TempFile $tmpRedis
    docker cp $tmpRedis 'clinic-redis:/tmp/reset_init-redis.redis'
    docker exec clinic-redis sh -c "cat /tmp/reset_init-redis.redis | redis-cli" | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Nạp dữ liệu Redis thất bại" }
    docker exec clinic-redis rm -f /tmp/reset_init-redis.redis | Out-Null
    $lbCount = (docker exec clinic-redis redis-cli ZCARD "leaderboard:doctors:$month").Trim()
    Write-Host "    Đã xóa $delCount key cũ | leaderboard:doctors:$month -> $lbCount bác sĩ"

    # 4. Neo4j
    Write-Host "`n==> 4. Reset Neo4j"
    docker cp 'scripts/neo4j/init-graph.cypher' 'clinic-neo4j:/tmp/reset_init-graph.cypher'
    docker exec clinic-neo4j cypher-shell -u neo4j -p clinic12345 -f /tmp/reset_init-graph.cypher | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Đồng bộ đồ thị Neo4j thất bại" }
    docker exec clinic-neo4j rm -f /tmp/reset_init-graph.cypher | Out-Null
    Write-Host "    Neo4j DDI graph synced (MERGE OK)"

    # 5. Built-in verification that all 4 databases are queryable
    if (-not $SkipVerify) {
        Write-Host "`n==> 5. Kiểm tra khả năng truy vấn trên cả 4 CSDL"

        # MongoDB quick query
        $mCheck = (docker exec clinic-mongodb mongosh clinic_db --quiet --eval "JSON.stringify({patients: db.patients.countDocuments(), appointmentsToday: db.appointments.countDocuments({appointmentDate:'$DemoDate'}), lockedEmr: db.medical_records.countDocuments({isLocked:true}), unpaidBills: db.bills.countDocuments({paymentStatus:'UNPAID'})})").Trim()
        if ($LASTEXITCODE -ne 0) { throw "Truy vấn kiểm tra MongoDB thất bại" }
        Write-Host "    [OK] MongoDB  : $mCheck"

        # Redis quick query
        $rPing = (docker exec clinic-redis redis-cli PING).Trim()
        $rLb = (docker exec clinic-redis redis-cli ZREVRANGE "leaderboard:doctors:$month" 0 0 WITHSCORES) -join ' '
        if ($LASTEXITCODE -ne 0 -or $rPing -ne 'PONG') { throw "Truy vấn kiểm tra Redis thất bại" }
        Write-Host "    [OK] Redis    : PING=$rPing | top1 leaderboard ($month)=$rLb"

        # Cassandra quick query
        $cOut = docker exec clinic-cassandra cqlsh -e "SELECT COUNT(*) FROM clinic_keyspace.patient_vital_signs;"
        $cRows = ($cOut | Where-Object { $_ -match '^\s*\d+\s*$' } | Select-Object -First 1)
        if ($LASTEXITCODE -ne 0) { throw "Truy vấn kiểm tra Cassandra thất bại" }
        Write-Host ("    [OK] Cassandra: patient_vital_signs=" + ("$cRows").Trim() + " rows")

        # Neo4j quick query
        $nOut = docker exec clinic-neo4j cypher-shell -u neo4j -p clinic12345 --format plain "MATCH ()-[r:INTERACTS_WITH]-() RETURN count(DISTINCT r) AS ddiPairs;"
        $nCnt = ($nOut | Select-Object -Last 1).Trim()
        if ($LASTEXITCODE -ne 0) { throw "Truy vấn kiểm tra Neo4j thất bại" }
        Write-Host "    [OK] Neo4j    : INTERACTS_WITH=$nCnt cặp DDI"
    }

    Remove-Item -Recurse -Force $tempDir -ErrorAction SilentlyContinue
    Write-Host "`n==> HOÀN TẤT! Cả 4 CSDL đã reset về ngày $DemoDate và truy vấn sẵn sàng."
    Write-Host "    (Nếu Backend đang chạy, khởi động lại để làm mới cache. Chạy .\scripts\run_queries.ps1 để test toàn bộ script truy vấn.)"
}
finally {
    Pop-Location
}
