param(
  [string]$BaseUrl = "http://localhost:3000",
  [string]$Email = "admin@taskdun.com.br",
  [string]$Password,
  [string]$MetaAccessToken,
  [string]$MetaAdAccountId,
  [string]$ClientId,
  [string]$Objective = "OUTCOME_TRAFFIC",
  [int]$LookbackDays = 7,
  [double]$MinSpend = 20,
  [int]$MinImpressions = 1000
)

$ErrorActionPreference = "Stop"

function Require-Value {
  param(
    [string]$Name,
    [string]$Value
  )
  if ([string]::IsNullOrWhiteSpace($Value)) {
    throw "Parâmetro obrigatório ausente: $Name"
  }
}

function Get-ExceptionDetails {
  param([System.Management.Automation.ErrorRecord]$ErrorRecord)
  try {
    if ($ErrorRecord.Exception -and $ErrorRecord.Exception.Response) {
      $response = $ErrorRecord.Exception.Response
      $statusCode = [int]$response.StatusCode
      $stream = $response.GetResponseStream()
      if ($stream) {
        $reader = New-Object System.IO.StreamReader($stream)
        $body = $reader.ReadToEnd()
        if (-not [string]::IsNullOrWhiteSpace($body)) {
          return "HTTP $statusCode $body"
        }
      }
      return "HTTP $statusCode"
    }
  } catch {
    # fallback abaixo
  }
  $fallback = "$($ErrorRecord.Exception.Message)"
  if ([string]::IsNullOrWhiteSpace($fallback)) {
    return "erro desconhecido"
  }
  return $fallback
}

function Invoke-JsonRequest {
  param(
    [string]$Method,
    [string]$Uri,
    [hashtable]$Headers = @{},
    [string]$Body = $null,
    [int]$TimeoutSec = 30,
    [int]$Retries = 2
  )

  $attempts = $Retries + 1
  for ($attempt = 1; $attempt -le $attempts; $attempt++) {
    try {
      if ([string]::IsNullOrWhiteSpace($Body)) {
        return Invoke-RestMethod -Method $Method -Uri $Uri -Headers $Headers -TimeoutSec $TimeoutSec
      }
      return Invoke-RestMethod -Method $Method -Uri $Uri -Headers $Headers -ContentType "application/json" -Body $Body -TimeoutSec $TimeoutSec
    } catch {
      $details = Get-ExceptionDetails -ErrorRecord $_
      if ($attempt -ge $attempts) {
        throw "Falha em $Method $Uri após $attempts tentativa(s): $details"
      }
      Write-Host "   Tentativa $attempt/$attempts falhou: $details. Repetindo..." -ForegroundColor DarkYellow
      Start-Sleep -Seconds ([Math]::Min(2 * $attempt, 6))
    }
  }
}

function Normalize-AdAccountId {
  param([string]$Raw)
  $trimmed = "$Raw".Trim()
  if ($trimmed -match "^act_\d+$") { return $trimmed }
  if ($trimmed -match "^\d+$") { return "act_$trimmed" }
  throw "MetaAdAccountId inválido: use somente números ou act_<numero>."
}

function To-JsonBody {
  param([object]$Value)
  return ($Value | ConvertTo-Json -Depth 20)
}

Write-Host "== Taskdun Meta Analyst Smoke Test ==" -ForegroundColor Cyan

Require-Value -Name "Password" -Value $Password
Require-Value -Name "MetaAccessToken" -Value $MetaAccessToken
Require-Value -Name "MetaAdAccountId" -Value $MetaAdAccountId

$base = $BaseUrl.TrimEnd("/")
$targetAct = Normalize-AdAccountId -Raw $MetaAdAccountId

Write-Host "0) Healthcheck backend..." -ForegroundColor Yellow
$null = Invoke-JsonRequest -Method "GET" -Uri "$base/api/health/integrations" -TimeoutSec 20 -Retries 2

Write-Host "1) Login local Taskdun..." -ForegroundColor Yellow
$loginBody = To-JsonBody @{
  email = $Email
  password = $Password
}
$login = Invoke-JsonRequest -Method "POST" -Uri "$base/api/auth/login" -Body $loginBody -TimeoutSec 25 -Retries 2

if (-not $login.success -or [string]::IsNullOrWhiteSpace($login.token)) {
  throw "Falha no login local. Verifique email/senha."
}

$jwt = "$($login.token)".Trim()
if (($jwt -split '\.').Count -ne 3) {
  throw "Token de login não parece JWT válido."
}

$backendHeaders = @{
  Authorization = "Bearer $jwt"
  "Content-Type" = "application/json"
}

Write-Host "2) Validando token Meta e acesso à conta de anúncios..." -ForegroundColor Yellow
$metaTokenEscaped = [uri]::EscapeDataString($MetaAccessToken)
$metaMe = Invoke-JsonRequest -Method "GET" -Uri "https://graph.facebook.com/v24.0/me?fields=id,name&access_token=$metaTokenEscaped" -TimeoutSec 25 -Retries 1
$metaAdAccounts = Invoke-JsonRequest -Method "GET" -Uri "https://graph.facebook.com/v24.0/me/adaccounts?fields=id,name,account_status&limit=200&access_token=$metaTokenEscaped" -TimeoutSec 25 -Retries 1

$allowedAccounts = @($metaAdAccounts.data)
$targetAccount = $allowedAccounts | Where-Object { $_.id -eq $targetAct } | Select-Object -First 1

if (-not $targetAccount) {
  $visible = @($allowedAccounts | Select-Object -ExpandProperty id)
  throw "Token Meta não possui acesso à conta $targetAct. Contas visíveis: $($visible -join ', ')"
}

Write-Host "   Meta user: $($metaMe.name) ($($metaMe.id))" -ForegroundColor DarkGray
Write-Host "   Conta autorizada: $($targetAccount.id) - $($targetAccount.name)" -ForegroundColor DarkGray

Write-Host "3) Descobrindo cliente..." -ForegroundColor Yellow
$clientsResp = Invoke-JsonRequest -Method "GET" -Uri "$base/api/storage/clients" -Headers @{ Authorization = "Bearer $jwt" } -TimeoutSec 25 -Retries 2
$clients = @($clientsResp.clients)

if ($clients.Count -eq 0) {
  throw "Nenhum cliente encontrado em /api/storage/clients."
}

if ([string]::IsNullOrWhiteSpace($ClientId)) {
  $selectedClient = $clients | Where-Object { -not $_.archived_at } | Select-Object -First 1
  if (-not $selectedClient) {
    throw "Nenhum cliente ativo encontrado (todos arquivados)."
  }
} else {
  $selectedClient = $clients | Where-Object { $_.id -eq $ClientId } | Select-Object -First 1
  if (-not $selectedClient) {
    throw "ClientId informado não foi encontrado entre os clientes acessíveis."
  }
}

$clientIdFinal = $selectedClient.id
Write-Host "   Client selecionado: $clientIdFinal - $($selectedClient.name)" -ForegroundColor DarkGray

Write-Host "4) Conectando Meta ao cliente..." -ForegroundColor Yellow
$connectBody = To-JsonBody @{
  accessToken = $MetaAccessToken
  adAccountId = $targetAct
}
$connectResp = Invoke-JsonRequest -Method "POST" -Uri "$base/api/meta/clients/$clientIdFinal/connect" -Headers $backendHeaders -Body $connectBody -TimeoutSec 35 -Retries 1
if (-not $connectResp.success) {
  throw "Falha ao conectar Meta."
}

Write-Host "5) Criando campanha de teste..." -ForegroundColor Yellow
$campaignBody = To-JsonBody @{
  name = "Teste Taskdun API $(Get-Date -Format 'yyyyMMdd-HHmmss')"
  objective = $Objective
  status = "PAUSED"
  buyingType = "AUCTION"
  specialAdCategories = @("NONE")
  isAdsetBudgetSharingEnabled = $false
}
$campaignResp = Invoke-JsonRequest -Method "POST" -Uri "$base/api/meta/clients/$clientIdFinal/campaigns" -Headers $backendHeaders -Body $campaignBody -TimeoutSec 35 -Retries 1
$campaignId = $campaignResp.campaign.id
if ([string]::IsNullOrWhiteSpace($campaignId)) {
  throw "Campanha não retornou ID."
}
Write-Host "   Campanha criada: $campaignId" -ForegroundColor Green

Write-Host "6) Sincronizando insights..." -ForegroundColor Yellow
$syncBody = To-JsonBody @{
  adAccountId = $targetAct
  level = "campaign"
  datePreset = "last_7d"
  fetchAll = $true
  limit = 500
  maxPages = 30
}
$syncResp = Invoke-JsonRequest -Method "POST" -Uri "$base/api/meta/clients/$clientIdFinal/insights/sync" -Headers $backendHeaders -Body $syncBody -TimeoutSec 45 -Retries 1
Write-Host "   Sync rows: $($syncResp.total_rows) (inserted=$($syncResp.inserted), updated=$($syncResp.updated))" -ForegroundColor Green

Write-Host "7) Gerando relatório do analista..." -ForegroundColor Yellow
$reportUrl = "$base/api/meta/clients/$clientIdFinal/analyst/report?lookbackDays=$LookbackDays&minSpend=$MinSpend&minImpressions=$MinImpressions"
$report = Invoke-JsonRequest -Method "GET" -Uri $reportUrl -Headers @{ Authorization = "Bearer $jwt" } -TimeoutSec 35 -Retries 1

$summary = [PSCustomObject]@{
  client_id = $clientIdFinal
  campaign_id = $campaignId
  diagnostics_count = @($report.diagnostics).Count
  recommendations_count = @($report.recommendations).Count
  report_generated_at = $report.report_generated_at
}

Write-Host ""
Write-Host "== Resultado ==" -ForegroundColor Cyan
$summary | ConvertTo-Json -Depth 8
