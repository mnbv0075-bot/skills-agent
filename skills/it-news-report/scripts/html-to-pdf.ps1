# HTML 보고서를 Edge(헤드리스)로 PDF로 바꾼다.
# 사용법: powershell -NoProfile -ExecutionPolicy Bypass -File html-to-pdf.ps1 -Html <입력.html> -Pdf <출력.pdf>
param(
    [Parameter(Mandatory = $true)][string]$Html,
    [Parameter(Mandatory = $true)][string]$Pdf
)
$ErrorActionPreference = 'Stop'

$edge = @(
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw 'Microsoft Edge를 찾지 못했습니다.' }

$htmlFull = (Resolve-Path $Html).Path
$pdfFull = [IO.Path]::GetFullPath($Pdf)
$uri = ([Uri]$htmlFull).AbsoluteUri
# 이미 켜져 있는 Edge와 섞이지 않도록 임시 프로필을 쓴다.
$profileDir = Join-Path $env:TEMP ("edge-pdf-" + [guid]::NewGuid())

if (Test-Path $pdfFull) { Remove-Item $pdfFull -Force }
$p = Start-Process -FilePath $edge -Wait -PassThru -WindowStyle Hidden -ArgumentList @(
    '--headless', '--disable-gpu', '--no-pdf-header-footer',
    "--user-data-dir=`"$profileDir`"",
    "--print-to-pdf=`"$pdfFull`"", "`"$uri`""
)
Remove-Item $profileDir -Recurse -Force -ErrorAction SilentlyContinue

if (-not (Test-Path $pdfFull) -or (Get-Item $pdfFull).Length -eq 0) {
    throw "PDF 생성 실패 (Edge 종료 코드: $($p.ExitCode))"
}
Write-Output "PDF 저장 완료: $pdfFull"
