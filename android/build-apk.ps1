param(
    [switch]$Offline,
    [string]$DestinationPath,
    [string]$AccountOrigin
)

$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $PSScriptRoot
$web = Join-Path $project 'web'
$overwrite = -not $DestinationPath
if ($DestinationPath) {
    $destination = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($DestinationPath)
    if ([IO.Path]::GetExtension($destination) -ne '.apk') {
        throw 'O arquivo de destino precisa ter a extensão .apk.'
    }
    if (Test-Path -LiteralPath $destination) {
        throw "O destino já existe: $destination"
    }
} else {
    $destination = Join-Path $project 'entregas\Caderno-Local-Android.apk'
}
foreach ($name in @('index.html', 'styles.css', 'app.js')) {
    if (-not (Test-Path -LiteralPath (Join-Path $web $name) -PathType Leaf)) {
        throw "Arquivo da interface ausente: $name"
    }
}

$previousJava = $env:JAVA_HOME
$previousSdk = $env:ANDROID_HOME
$previousAccountOrigin = $env:CADERNO_ANDROID_ACCOUNT_ORIGIN
if (-not $env:JAVA_HOME) {
    $env:JAVA_HOME = Join-Path $env:ProgramFiles 'Android\Android Studio\jbr'
}
if (-not $env:ANDROID_HOME) {
    $env:ANDROID_HOME = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
}

function Assert-Success($operation) {
    if ($LASTEXITCODE -ne 0) {
        throw "$operation falhou (código $LASTEXITCODE)."
    }
}

Push-Location -LiteralPath $PSScriptRoot
try {
    if ($PSBoundParameters.ContainsKey('AccountOrigin')) { $env:CADERNO_ANDROID_ACCOUNT_ORIGIN = $AccountOrigin }
    $gradle = Join-Path $PSScriptRoot 'gradlew.bat'
    if (-not (Test-Path -LiteralPath $gradle -PathType Leaf)) {
        $gradle = Get-ChildItem -Path "$env:USERPROFILE\.gradle\wrapper\dists\gradle-9.3.1-bin\*\gradle-9.3.1\bin\gradle.bat" |
            Select-Object -First 1 -ExpandProperty FullName
    }
    if (-not $gradle) { throw 'Gradle 9.3.1 indisponível.' }

    $gradleArgs = @('--console=plain', ':app:assembleRelease', ':app:lintRelease')
    if ($Offline) { $gradleArgs += '--offline' }
    & $gradle @gradleArgs
    Assert-Success 'Build Android'

    $buildTools = Join-Path $env:ANDROID_HOME 'build-tools\36.0.0'
    $keyTool = Join-Path $env:JAVA_HOME 'bin\keytool.exe'
    $zipAlign = Join-Path $buildTools 'zipalign.exe'
    $signer = Join-Path $buildTools 'apksigner.bat'
    $aapt = Join-Path $buildTools 'aapt.exe'
    $release = Join-Path $PSScriptRoot 'app\build\outputs\apk\release'

    $signing = Join-Path $env:LOCALAPPDATA 'CadernoLocal\Signing'
    New-Item -Path $signing -ItemType Directory -Force | Out-Null
    $keystore = Join-Path $signing 'android-release.p12'
    $secretFile = Join-Path $signing 'android-release-password.txt'
    $keyExists = Test-Path -LiteralPath $keystore -PathType Leaf
    $secretExists = Test-Path -LiteralPath $secretFile -PathType Leaf
    if ($keyExists -ne $secretExists) {
        throw 'A instalação local da chave de assinatura está incompleta.'
    }
    if (-not $keyExists) {
        $random = [Security.Cryptography.RandomNumberGenerator]::Create()
        try {
            $bytes = New-Object byte[] 24
            $random.GetBytes($bytes)
            [IO.File]::WriteAllText($secretFile, [Convert]::ToBase64String($bytes))
            $keyArgs = @(
                '-genkeypair', '-alias', 'caderno-local', '-keyalg', 'RSA', '-keysize', '3072',
                '-validity', '10000', '-storetype', 'PKCS12', '-dname', 'CN=Caderno Local, O=Caderno Local',
                '-keystore', $keystore, '-storepass:file', $secretFile, '-keypass:file', $secretFile, '-noprompt'
            )
            & $keyTool @keyArgs
            Assert-Success 'Geração da chave de assinatura'
        } catch {
            Remove-Item -LiteralPath $secretFile, $keystore -ErrorAction SilentlyContinue
            throw
        } finally {
            $random.Dispose()
        }
    }

    $unsigned = Join-Path $release 'app-release-unsigned.apk'
    $aligned = Join-Path $release 'app-release-aligned.apk'
    $signed = Join-Path $release 'app-release-signed.apk'
    & $zipAlign -P 16 -f 4 $unsigned $aligned
    Assert-Success 'Alinhamento do APK'
    $signArgs = @(
        'sign', '--ks', $keystore, '--ks-key-alias', 'caderno-local', '--ks-pass', "file:$secretFile",
        '--v1-signing-enabled', 'false', '--v4-signing-enabled', 'false', '--out', $signed, $aligned
    )
    & $signer @signArgs
    Assert-Success 'Assinatura do APK'
    & $signer verify --verbose --print-certs $signed
    Assert-Success 'Verificação da assinatura'
    & $zipAlign -P 16 -c 4 $signed
    Assert-Success 'Verificação do alinhamento'
    $permissions = & $aapt dump permissions $signed
    Assert-Success 'Leitura das permissões'
    foreach ($permission in @('INTERNET', 'ACCESS_NETWORK_STATE')) {
        if ($permissions -notcontains "uses-permission: name='android.permission.$permission'") {
            throw "O APK não declara a permissão $permission para atualizar as notícias."
        }
    }

    New-Item -Path (Split-Path -Parent $destination) -ItemType Directory -Force | Out-Null
    [IO.File]::Copy($signed, $destination, $overwrite)
    Get-FileHash -LiteralPath $destination -Algorithm SHA256
} finally {
    Pop-Location
    $env:JAVA_HOME = $previousJava
    $env:ANDROID_HOME = $previousSdk
    $env:CADERNO_ANDROID_ACCOUNT_ORIGIN = $previousAccountOrigin
}
