[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
Push-Location $repoRoot
try {
    $services = @('mongodb', 'redis', 'cassandra', 'neo4j')
    foreach ($service in $services) {
        $container = "clinic-$service"
        $state = docker inspect --format '{{.State.Health.Status}}' $container 2>$null
        if ($LASTEXITCODE -ne 0 -or $state -ne 'healthy') {
            throw "$container chưa ở trạng thái healthy. Khởi tạo bằng .\scripts\setup_databases.ps1 rồi kiểm tra docker compose ps."
        }
    }
    $jobs = @(
        @{ Name='MongoDB'; Container='clinic-mongodb'; Source='scripts/mongodb/queries_by_feature.js'; Target='/tmp/clinic-mongodb-queries.js'; Command=@('mongosh','clinic_db','--file','/tmp/clinic-mongodb-queries.js') },
        @{ Name='Redis'; Container='clinic-redis'; Source='scripts/redis/queries_by_feature.redis'; Target='/tmp/clinic-redis-queries.redis'; Command=@('sh','-c',"grep -v '^[[:space:]]*#' /tmp/clinic-redis-queries.redis | grep -v '^[[:space:]]*`$' | redis-cli") },
        @{ Name='Cassandra'; Container='clinic-cassandra'; Source='scripts/cassandra/queries_by_feature.cql'; Target='/tmp/clinic-cassandra-queries.cql'; Command=@('cqlsh','-f','/tmp/clinic-cassandra-queries.cql') },
        @{ Name='Neo4j'; Container='clinic-neo4j'; Source='scripts/neo4j/queries_by_feature.cypher'; Target='/tmp/clinic-neo4j-queries.cypher'; Command=@('cypher-shell','-u','neo4j','-p','clinic12345','-f','/tmp/clinic-neo4j-queries.cypher') }
    )
    foreach ($job in $jobs) {
        Write-Host "`n===== $($job.Name) ====="
        docker cp $job.Source "$($job.Container):$($job.Target)"
        if ($LASTEXITCODE -ne 0) { throw "Không sao chép được script $($job.Name)." }
        docker exec $job.Container @($job.Command)
        if ($LASTEXITCODE -ne 0) { throw "Truy vấn $($job.Name) thất bại; dừng để giữ nguyên lỗi đầu tiên." }
    }
    Write-Host "`nĐã chạy xong truy vấn trên cả 4 database."
}
finally { Pop-Location }

