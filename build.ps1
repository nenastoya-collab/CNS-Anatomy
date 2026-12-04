[CmdletBinding()]
param(
    [string]$DemoPath,
    [string]$DemoId
)

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$utf8 = [System.Text.UTF8Encoding]::new($false)
$catalogPattern = [regex]'(?s)<script type="application/json" id="catalog">.*?</script>'
$catalogTag = '<script type="application/json" id="catalog">'

function Read-Text([string]$Path) {
    return [IO.File]::ReadAllText($Path, $utf8)
}

function With-Catalog([string]$Html, [string[]]$Entries) {
    $payload = '[' + ($Entries -join ',') + ']'
    $safePayload = $payload.Replace('<', '\u003c')
    return $catalogPattern.Replace($Html, { param($match) $catalogTag + $safePayload + '</script>' }, 1)
}

function New-Entry($Item, [string]$Image, [string]$RawData) {
    $metadata = [ordered]@{
        id = [string]$Item.id
        number = [string]$Item.number
        title = [string]$Item.title
        image = $Image
    } | ConvertTo-Json -Compress
    return $metadata.Substring(0, $metadata.Length - 1) + ',"data":' + $RawData.Trim() + '}'
}

$indexPath = Join-Path $root 'index.html'
$html = Read-Text $indexPath
if ($catalogPattern.Matches($html).Count -ne 1) {
    throw 'index.html must contain one catalog script element.'
}

$manifest = (Read-Text (Join-Path $root 'manifest.json')) | ConvertFrom-Json
if ($manifest.formatVersion -ne 1) { throw 'Unsupported manifest formatVersion.' }
$entries = [System.Collections.Generic.List[string]]::new()
$ids = @{}
$demoEntry = $null
foreach ($item in $manifest.illustrations) {
    if ($item.page) { continue }
    if (!$item.id -or !$item.title -or $ids.ContainsKey($item.id)) {
        throw 'Each manifest entry must have a unique id and a title.'
    }
    $ids[$item.id] = $true
    if ([string]$item.data -notmatch '^illustrations/(?:[A-Za-z0-9_-]+/)+[A-Za-z0-9_-]+\.json$') {
        throw "Invalid module path: $($item.data)"
    }

    $dataPath = Join-Path $root $item.data
    $rawData = Read-Text $dataPath
    $data = $rawData | ConvertFrom-Json
    if (($null -ne $data.formatVersion -and $data.formatVersion -ne 1) -or $data.id -cne $item.id) {
        throw "Unsupported formatVersion or mismatched module id: $($item.data)"
    }
    if ($data.image.width -le 0 -or $data.image.height -le 0 -or !$data.concepts -or !$data.areas) {
        throw "Incomplete anatomical data: $($item.data)"
    }
    $imageName = [string]$data.image.file
    if ($imageName -notmatch '^[A-Za-z0-9_-]+\.webp$') {
        throw "Invalid WebP file name: $imageName"
    }
    $imagePath = Join-Path (Split-Path -Parent $dataPath) $imageName
    if (!(Test-Path -LiteralPath $imagePath -PathType Leaf)) {
        throw "Missing WebP: $imagePath"
    }
    $imageUrl = $item.data.Substring(0, $item.data.LastIndexOf('/') + 1) + $imageName
    $entries.Add((New-Entry $item $imageUrl $rawData))
    if ($DemoPath -and !$demoEntry -and (!$DemoId -or $DemoId -ceq $item.id)) {
        $base64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes($imagePath))
        $demoEntry = New-Entry $item ('data:image/webp;base64,' + $base64) $rawData
    }
}

if ($DemoPath) {
    if (!$demoEntry) { throw 'The demo module was not found in manifest.json.' }
    $target = [IO.Path]::GetFullPath($DemoPath)
    if ($target -eq $indexPath) { throw 'Use a demo path other than index.html.' }
    $style = Read-Text (Join-Path $root 'styles.css')
    $engine = Read-Text (Join-Path $root 'engine.js')
    $demo = (With-Catalog $html @($demoEntry)).Replace(
        '<link rel="stylesheet" href="styles.css">', "<style>`n$style</style>"
    ).Replace('<script src="engine.js"></script>', "<script>`n$engine</script>")
    [IO.File]::WriteAllText($target, $demo, $utf8)
}
[IO.File]::WriteAllText($indexPath, (With-Catalog $html $entries.ToArray()), $utf8)
Write-Output ("Modules in index.html: " + $entries.Count)
