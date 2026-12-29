<#
.SYNOPSIS
  Optional post-export GLB Draco / Meshopt / WebP / KTX2 compression script using gltf-transform CLI.
.EXAMPLE
  pwsh -File optimize_glb.ps1 -InDir ..\..\public\models\chars -TextureFormat webp
#>
param(
  [string]$InDir = "..\..\public\models\chars",
  [ValidateSet("webp", "ktx2")]
  [string]$TextureFormat = "webp",
  [switch]$Draco
)
$ErrorActionPreference = "Stop"
$gltfTransform = Get-Command gltf-transform -ErrorAction SilentlyContinue
if (-not $gltfTransform) {
  Write-Host "gltf-transform CLI not found. Install once with: npm i -g @gltf-transform/cli" -ForegroundColor Yellow
  exit 0
}
Get-ChildItem -Path $InDir -Filter "*.glb" | ForEach-Object {
  $src = $_.FullName
  $tmp = "$src.opt.glb"
  Write-Host "Optimizing $($_.Name) ($TextureFormat, draco=$($Draco.IsPresent))..."
  if ($TextureFormat -eq "ktx2") {
    & gltf-transform etc1s $src $tmp --quality 192
  } else {
    & gltf-transform webp $src $tmp --quality 82
  }
  if ($Draco) {
    $tmp2 = "$src.draco.glb"
    & gltf-transform draco $tmp $tmp2 --method edgebreaker --quantize-position 14 --quantize-normal 10 --quantize-texcoord 12
    Move-Item -Force $tmp2 $src
    Remove-Item -Force $tmp -ErrorAction SilentlyContinue
  } else {
    Move-Item -Force $tmp $src
  }
}
Write-Host "All character GLBs optimized cleanly!" -ForegroundColor Green
