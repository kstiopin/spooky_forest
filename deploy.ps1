# Copies both packs into Minecraft's development pack folders (Windows, 1.21.120 or later).
$ErrorActionPreference = "Stop"
$mojang = Join-Path $env:APPDATA "Minecraft Bedrock\Users\Shared\games\com.mojang"
if (-not (Test-Path $mojang)) { throw "Minecraft folder not found: $mojang" }

$packs = @{ "behavior_pack" = "development_behavior_packs"; "resource_pack" = "development_resource_packs" }
foreach ($pack in $packs.Keys) {
    $target = Join-Path $mojang "$($packs[$pack])\SpookyForest"
    if (Test-Path $target) { Remove-Item $target -Recurse -Force }
    New-Item -ItemType Directory -Force -Path $target | Out-Null
    Copy-Item (Join-Path $PSScriptRoot "$pack\*") $target -Recurse
    Write-Host "Deployed $pack to $target"
}
