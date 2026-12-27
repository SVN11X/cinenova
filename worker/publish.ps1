# Publishes the Worker that keeps the TMDB token out of the page, asks for the token and proves that it answers.
# Usage, from the repository folder: powershell -ExecutionPolicy Bypass -File worker\publish.ps1
$wrangler = "wrangler@4.177.0"
$api = "https://cinenova-tmdb.valde-transfer.workers.dev/api"
Push-Location $PSScriptRoot
try {
    npx --yes $wrangler deploy
    if ($LASTEXITCODE -ne 0) { throw "No se pudo publicar el Worker. Si pide iniciar sesion: npx $wrangler login" }
    Write-Host "Pega el 'API Read Access Token' de https://www.themoviedb.org/settings/api (no se vera al escribir)."
    do {
        $typed = Read-Host "Token" -AsSecureString
        $token = (New-Object System.Net.NetworkCredential("", $typed)).Password.Trim()
        $valid = $token -match '^eyJ[\w-]+\.[\w-]+\.[\w-]+$'
        if (-not $valid) { Write-Host "Ese no es el token largo: tiene $($token.Length) caracteres y debe empezar con eyJ. Copialo otra vez. Si Ctrl+V no pega, usa clic derecho." }
    } until ($valid)
    $token | npx --yes $wrangler secret put TMDB_READ_TOKEN
    if ($LASTEXITCODE -ne 0) { throw "No se guardo el token." }
    foreach ($try in 1..10) {
        Start-Sleep -Seconds 3
        try {
            $answer = Invoke-RestMethod "$api/trending/movie/week" -Headers @{ Origin = "https://svn11x.github.io" } -TimeoutSec 15
            if ($answer.results.Count -gt 0) {
                Write-Host "LISTO: el Worker entrega el catalogo. Ya se puede fusionar el pull request."
                exit 0
            }
        } catch { $last = $_.Exception.Message }
    }
    throw "El Worker no entrega el catalogo ($last). No fusiones el pull request. Revisa que el token sea el largo, no la clave corta."
} finally {
    Pop-Location
}
