param(
  [string]$BaseUrl = "http://127.0.0.1:3001/api"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

function Get-Json([string]$url) {
  return (Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 12).Content | ConvertFrom-Json
}

function Get-Raw([string]$url) {
  return (Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 12).Content
}

$health = Get-Raw "$BaseUrl/health"
$destinations = Get-Json "$BaseUrl/destinations"
if (-not $destinations.data -or $destinations.data.Count -lt 1) {
  throw "No destinations returned from $BaseUrl/destinations"
}
$destId = $destinations.data[0].id

$facilities = Get-Json "$BaseUrl/facilities?destinationId=$destId"
$roads = Get-Json "$BaseUrl/roads?destinationId=$destId"
$foods = Get-Json "$BaseUrl/foods"
$diaries = Get-Json "$BaseUrl/diaries"
$tourRoutes = Get-Json "$BaseUrl/tour-routes"

$aiVideoStatus = "unknown"
try {
  Invoke-WebRequest -Uri "$BaseUrl/ai/videos/nonexistent-job-id" -UseBasicParsing -TimeoutSec 12 | Out-Null
  $aiVideoStatus = "200_unexpected"
} catch {
  if ($_.Exception.Response) {
    $aiVideoStatus = [int]$_.Exception.Response.StatusCode
  } else {
    $aiVideoStatus = "error:$($_.Exception.Message)"
  }
}

Write-Output "health=$health"
Write-Output "destinations_total=$($destinations.pagination.total)"
Write-Output "picked_destination_id=$destId"
Write-Output "facilities_total=$($facilities.pagination.total)"
$roadsPaginationProp = $roads.PSObject.Properties['pagination']
if ($roadsPaginationProp) {
  Write-Output "roads_total=$($roads.pagination.total)"
} else {
  Write-Output "roads_count=$($roads.data.Count)"
}
Write-Output "foods_total=$($foods.pagination.total)"
Write-Output "diaries_total=$($diaries.pagination.total)"
Write-Output "tour_routes_total=$($tourRoutes.pagination.total)"
Write-Output "ai_video_nonexistent_status=$aiVideoStatus"
