param(
    [string]$ArtifactDir = ""
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$BrandDir = Join-Path $ProjectRoot "assets\brand"
$GalleryDir = Join-Path $ProjectRoot "assets\gallery"
$BuildDir = Join-Path $ProjectRoot "build"
$PublicDir = Join-Path $ProjectRoot "src\renderer\public"
$AndroidRes = Join-Path $ProjectRoot "android\app\src\main\res"

New-Item -ItemType Directory -Force -Path $BrandDir, $GalleryDir, $BuildDir, $PublicDir | Out-Null

function Save-ResizedImage {
    param(
        [string]$SrcPath,
        [string]$DstPath,
        [int]$Width,
        [int]$Height,
        [string]$Mask = "none",   # none | squircle | circle
        [double]$Zoom = 1.0,
        [string]$Format = "png"
    )

    $parent = Split-Path -Parent $DstPath
    if (-not (Test-Path $parent)) { New-Item -ItemType Directory -Force -Path $parent | Out-Null }

    $srcImg = [System.Drawing.Image]::FromFile($SrcPath)
    try {
        $bmp = New-Object System.Drawing.Bitmap($Width, $Height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
        $g = [System.Drawing.Graphics]::FromImage($bmp)
        try {
            $g.Clear([System.Drawing.Color]::Transparent)
            $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
            $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
            $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality

            $path = New-Object System.Drawing.Drawing2D.GraphicsPath
            if ($Mask -eq "squircle") {
                $pad = [Math]::Max(1, [int][Math]::Round($Width * 0.02))
                $w = $Width - 2 * $pad
                $h = $Height - 2 * $pad
                $r = [int][Math]::Round($w * 0.22)
                $d = $r * 2
                $path.AddArc($pad, $pad, $d, $d, 180, 90)
                $path.AddArc($pad + $w - $d, $pad, $d, $d, 270, 90)
                $path.AddArc($pad + $w - $d, $pad + $h - $d, $d, $d, 0, 90)
                $path.AddArc($pad, $pad + $h - $d, $d, $d, 90, 90)
                $path.CloseFigure()
                $g.SetClip($path)
            } elseif ($Mask -eq "circle") {
                $pad = [Math]::Max(1, [int][Math]::Round($Width * 0.02))
                $path.AddEllipse($pad, $pad, $Width - 2 * $pad, $Height - 2 * $pad)
                $g.SetClip($path)
            }

            # Center-crop source to match target aspect ratio * Zoom
            $targetAspect = [double]$Width / [double]$Height
            $srcAspect = [double]$srcImg.Width / [double]$srcImg.Height

            if ($srcAspect -gt $targetAspect) {
                $cropH = [double]$srcImg.Height / $Zoom
                $cropW = $cropH * $targetAspect
            } else {
                $cropW = [double]$srcImg.Width / $Zoom
                $cropH = $cropW / $targetAspect
            }
            $cropX = ($srcImg.Width - $cropW) / 2.0
            $cropY = ($srcImg.Height - $cropH) / 2.0

            $srcRect = New-Object System.Drawing.RectangleF([float]$cropX, [float]$cropY, [float]$cropW, [float]$cropH)
            $dstRect = New-Object System.Drawing.RectangleF(0, 0, [float]$Width, [float]$Height)
            $g.DrawImage($srcImg, $dstRect, $srcRect, [System.Drawing.GraphicsUnit]::Pixel)

            if ($Mask -eq "squircle" -or $Mask -eq "circle") {
                $g.ResetClip()
                $penWidth = [Math]::Max(1.0, $Width * 0.015)
                $penColor = [System.Drawing.Color]::FromArgb(95, 126, 218, 158) # subtle M3 #7EDA9E rim
                $pen = New-Object System.Drawing.Pen($penColor, [float]$penWidth)
                $g.DrawPath($pen, $path)
                $pen.Dispose()
            }
            $path.Dispose()
        } finally {
            $g.Dispose()
        }

        if ($Format -eq "jpg") {
            $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq "image/jpeg" }
            $encParams = New-Object System.Drawing.Imaging.EncoderParameters(1)
            $encParams.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, 92L)
            $bmp.Save($DstPath, $codec, $encParams)
        } else {
            $bmp.Save($DstPath, [System.Drawing.Imaging.ImageFormat]::Png)
        }
        $bmp.Dispose()
    } finally {
        $srcImg.Dispose()
    }
}

# Step 1: Import generated master images if ArtifactDir provided
if ($ArtifactDir -and (Test-Path $ArtifactDir)) {
    $map = @{
        "verdant_gg_app_icon_fullbleed_*.jpg"       = (Join-Path $BrandDir "icon-1024.png")
        "verdant_gg_banner_*.jpg"                   = (Join-Path $BrandDir "logo-wordmark.png")
        "verdant_gg_hero_banner_*.jpg"              = (Join-Path $GalleryDir "hero-banner.png")
        "verdant_gg_social_preview_*.jpg"           = (Join-Path $GalleryDir "social-preview.png")
        "verdant_draft_rune_showcase_v2_*.jpg"      = (Join-Path $GalleryDir "feature-draft-runes.png")
        "verdant_build_solver_showcase_*.jpg"       = (Join-Path $GalleryDir "feature-live-solver.png")
        "verdant_lan_companion_overlay_banner_*.jpg"= (Join-Path $GalleryDir "feature-mobile-overlay.png")
    }

    foreach ($pattern in $map.Keys) {
        $match = Get-ChildItem -Path $ArtifactDir -Filter $pattern | Sort-Object LastWriteTime -Descending | Select-Object -First 1
        if (-not $match) { throw "Missing generated image matching $pattern in $ArtifactDir" }
        $dst = $map[$pattern]
        $img = [System.Drawing.Image]::FromFile($match.FullName)
        $w = $img.Width
        $h = $img.Height
        $img.Dispose()

        if ($dst -like "*icon-1024.png") {
            Save-ResizedImage -SrcPath $match.FullName -DstPath $dst -Width 1024 -Height 1024 -Mask "none"
        } elseif ($dst -like "*social-preview.png") {
            # GitHub social preview optimal aspect is 2:1 (1280x640) — keep crisp 1280x720 or 1280x640
            Save-ResizedImage -SrcPath $match.FullName -DstPath $dst -Width 1280 -Height 720 -Mask "none"
            Save-ResizedImage -SrcPath $match.FullName -DstPath (Join-Path $GalleryDir "github-social-1280x640.png") -Width 1280 -Height 640 -Mask "none"
        } else {
            # Standard crisp 1280x720 PNG for fast GitHub rendering + crisp visuals
            Save-ResizedImage -SrcPath $match.FullName -DstPath $dst -Width 1280 -Height 720 -Mask "none"
        }
        Write-Host "Imported $($match.Name) (${w}x${h}) -> $dst"
    }

    # Generate 1024x500 Android Feature Graphic from Hero Banner
    Save-ResizedImage -SrcPath (Join-Path $GalleryDir "hero-banner.png") -DstPath (Join-Path $GalleryDir "android-feature-graphic.png") -Width 1024 -Height 500 -Mask "none"
}

$MasterIcon = Join-Path $BrandDir "icon-1024.png"
if (-not (Test-Path $MasterIcon)) {
    throw "Master icon not found at $MasterIcon"
}

# Step 2: Generate rounded-squircle brand icon + Windows EXE / Electron icons
Save-ResizedImage -SrcPath $MasterIcon -DstPath (Join-Path $BrandDir "icon-rounded-512.png") -Width 512 -Height 512 -Mask "squircle"
Save-ResizedImage -SrcPath $MasterIcon -DstPath (Join-Path $BuildDir "icon.png") -Width 512 -Height 512 -Mask "squircle"

# Step 3: Generate PWA / Web / Electron Renderer Public icons & optimized banners
Save-ResizedImage -SrcPath $MasterIcon -DstPath (Join-Path $PublicDir "icon-512.png") -Width 512 -Height 512 -Mask "squircle"
Save-ResizedImage -SrcPath $MasterIcon -DstPath (Join-Path $PublicDir "icon-192.png") -Width 192 -Height 192 -Mask "squircle"
Save-ResizedImage -SrcPath $MasterIcon -DstPath (Join-Path $PublicDir "apple-touch-icon.png") -Width 180 -Height 180 -Mask "none"
Save-ResizedImage -SrcPath (Join-Path $GalleryDir "hero-banner.png") -DstPath (Join-Path $PublicDir "hero-banner.jpg") -Width 1280 -Height 720 -Mask "none" -Format "jpg"
Save-ResizedImage -SrcPath (Join-Path $BrandDir "logo-wordmark.png") -DstPath (Join-Path $PublicDir "logo-wordmark.jpg") -Width 960 -Height 540 -Mask "none" -Format "jpg"

# Step 4: Generate Android APK mipmaps across ALL densities (legacy squircle + round + adaptive foreground)
$densities = @{
    "mipmap-mdpi"    = @{ legacy = 48;  adaptive = 108 }
    "mipmap-hdpi"    = @{ legacy = 72;  adaptive = 162 }
    "mipmap-xhdpi"   = @{ legacy = 96;  adaptive = 216 }
    "mipmap-xxhdpi"  = @{ legacy = 144; adaptive = 324 }
    "mipmap-xxxhdpi" = @{ legacy = 192; adaptive = 432 }
}

foreach ($bucket in $densities.Keys) {
    $sz = $densities[$bucket].legacy
    $asz = $densities[$bucket].adaptive
    $dir = Join-Path $AndroidRes $bucket
    Save-ResizedImage -SrcPath $MasterIcon -DstPath (Join-Path $dir "ic_launcher.png") -Width $sz -Height $sz -Mask "squircle"
    Save-ResizedImage -SrcPath $MasterIcon -DstPath (Join-Path $dir "ic_launcher_round.png") -Width $sz -Height $sz -Mask "circle"
    # Adaptive icon foreground (108dp canvas with icon nicely scaled inside 72dp safe zone)
    Save-ResizedImage -SrcPath $MasterIcon -DstPath (Join-Path $dir "ic_launcher_foreground.png") -Width $asz -Height $asz -Mask "none" -Zoom 0.85
}

# Android in-app brand drawables (setup card banner + compact logo)
$DrawableDir = Join-Path $AndroidRes "drawable-nodpi"
Save-ResizedImage -SrcPath $MasterIcon -DstPath (Join-Path $DrawableDir "verdant_logo.png") -Width 192 -Height 192 -Mask "squircle"
Save-ResizedImage -SrcPath (Join-Path $GalleryDir "hero-banner.png") -DstPath (Join-Path $DrawableDir "verdant_banner.jpg") -Width 960 -Height 540 -Mask "none" -Format "jpg"

# Step 5: Generate multi-resolution Windows .ico (16, 24, 32, 48, 64, 128, 256)
$icoSizes = @(256, 128, 64, 48, 32, 24, 16)
$tempIcoDir = Join-Path $BuildDir "_ico_tmp"
New-Item -ItemType Directory -Force -Path $tempIcoDir | Out-Null

$pngEntries = @()
foreach ($s in $icoSizes) {
    $p = Join-Path $tempIcoDir "icon_$s.png"
    Save-ResizedImage -SrcPath $MasterIcon -DstPath $p -Width $s -Height $s -Mask "squircle"
    $pngEntries += @{ Size = $s; Bytes = [System.IO.File]::ReadAllBytes($p) }
}

function Write-IcoFile {
    param([string]$OutPath, [array]$Entries)
    $ms = New-Object System.IO.MemoryStream
    $bw = New-Object System.IO.BinaryWriter($ms)
    # ICONDIR header
    $bw.Write([UInt16]0)
    $bw.Write([UInt16]1)
    $bw.Write([UInt16]$Entries.Count)

    $offset = 6 + ($Entries.Count * 16)
    foreach ($e in $Entries) {
        $dim = if ($e.Size -ge 256) { [byte]0 } else { [byte]$e.Size }
        $bw.Write($dim)          # width
        $bw.Write($dim)          # height
        $bw.Write([byte]0)       # color palette
        $bw.Write([byte]0)       # reserved
        $bw.Write([UInt16]1)     # color planes
        $bw.Write([UInt16]32)    # bpp
        $bw.Write([UInt32]$e.Bytes.Length)
        $bw.Write([UInt32]$offset)
        $offset += $e.Bytes.Length
    }
    foreach ($e in $Entries) {
        $bw.Write($e.Bytes)
    }
    $bw.Flush()
    [System.IO.File]::WriteAllBytes($OutPath, $ms.ToArray())
    $bw.Dispose()
    $ms.Dispose()
}

Write-IcoFile -OutPath (Join-Path $BuildDir "icon.ico") -Entries $pngEntries
Write-IcoFile -OutPath (Join-Path $PublicDir "favicon.ico") -Entries ($pngEntries | Where-Object { $_.Size -le 64 })
Remove-Item -Recurse -Force $tempIcoDir

Write-Host "SUCCESS: Generated all Verdant.gg brand icons, Windows ICO, PWA icons, and Android mipmaps/drawables."
