# 매일 IT 뉴스 보고서를 만드는 스크립트 (윈도우 작업 스케줄러에서 실행)
$ErrorActionPreference = 'Continue'
$reportDir = Join-Path $env:USERPROFILE 'Desktop\IT뉴스보고서'
New-Item -ItemType Directory -Force -Path $reportDir | Out-Null
$logDir = Join-Path $reportDir 'logs'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$log = Join-Path $logDir ("run_{0}.log" -f (Get-Date -Format 'yyyy-MM-dd'))

Set-Location $reportDir
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$prompt = 'it-news-report 스킬을 사용해서 오늘의 IT 뉴스 보고서를 만들고 저장해줘.'
& "$env:USERPROFILE\.local\bin\claude.exe" -p $prompt `
    --allowedTools 'Skill,WebSearch,WebFetch,Read,Write,Edit,Glob,Agent,Bash(mkdir:*)' *>&1 |
    Out-File -FilePath $log -Encoding utf8
