# ---------------------------------------------------------------------------
# Root Cause Engine - encryption for database backups (used by backup.ps1 and
# restore-backup.ps1). A backup holds every email, password hash and payment,
# so it is never left on disk unencrypted.
#
# File format (.rcebak): "RCEB1" | salt (16) | IV (16) | AES-256-CBC data | HMAC-SHA256 (32)
# The keys come from BACKUP_SECRET (in secrets.local.ps1) via PBKDF2-SHA256.
# Without BACKUP_SECRET a backup can't be opened: keep a copy of it somewhere
# safe (a password manager), separate from the backups.
# ---------------------------------------------------------------------------

$script:Magic = [System.Text.Encoding]::ASCII.GetBytes("RCEB1")

function Get-BackupKeys([string]$secret, [byte[]]$salt) {
    if (-not $secret -or $secret.Length -lt 20) {
        throw "BACKUP_SECRET is missing or shorter than 20 characters (set it in secrets.local.ps1)."
    }
    $kdf = New-Object System.Security.Cryptography.Rfc2898DeriveBytes($secret, $salt, 200000,
        [System.Security.Cryptography.HashAlgorithmName]::SHA256)
    $bytes = $kdf.GetBytes(64)
    return @{ Enc = $bytes[0..31]; Mac = $bytes[32..63] }
}

function Protect-BackupFile([string]$plainPath, [string]$encPath, [string]$secret) {
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $salt = New-Object byte[] 16; $rng.GetBytes($salt)
    $iv = New-Object byte[] 16; $rng.GetBytes($iv)
    $keys = Get-BackupKeys $secret $salt
    $aes = [System.Security.Cryptography.Aes]::Create()
    $aes.Key = [byte[]]$keys.Enc; $aes.IV = $iv
    $aes.Mode = [System.Security.Cryptography.CipherMode]::CBC
    $aes.Padding = [System.Security.Cryptography.PaddingMode]::PKCS7
    $plain = [System.IO.File]::ReadAllBytes($plainPath)
    $cipher = $aes.CreateEncryptor().TransformFinalBlock($plain, 0, $plain.Length)
    $body = New-Object System.IO.MemoryStream
    $body.Write($script:Magic, 0, 5); $body.Write($salt, 0, 16); $body.Write($iv, 0, 16); $body.Write($cipher, 0, $cipher.Length)
    $hmac = New-Object System.Security.Cryptography.HMACSHA256(,[byte[]]$keys.Mac)
    $tag = $hmac.ComputeHash($body.ToArray())
    $body.Write($tag, 0, 32)
    [System.IO.File]::WriteAllBytes($encPath, $body.ToArray())
}

function Unprotect-BackupFile([string]$encPath, [string]$plainPath, [string]$secret) {
    $all = [System.IO.File]::ReadAllBytes($encPath)
    if ($all.Length -lt 5 + 16 + 16 + 16 + 32 -or [System.Text.Encoding]::ASCII.GetString($all, 0, 5) -ne "RCEB1") {
        throw "This is not a Root Cause Engine backup file."
    }
    $salt = $all[5..20]; $iv = $all[21..36]
    $keys = Get-BackupKeys $secret ([byte[]]$salt)
    $signed = $all[0..($all.Length - 33)]
    $tag = $all[($all.Length - 32)..($all.Length - 1)]
    $hmac = New-Object System.Security.Cryptography.HMACSHA256(,[byte[]]$keys.Mac)
    $expected = $hmac.ComputeHash([byte[]]$signed)
    $diff = 0; for ($i = 0; $i -lt 32; $i++) { $diff = $diff -bor ($expected[$i] -bxor $tag[$i]) }
    if ($diff -ne 0) { throw "The backup is damaged or BACKUP_SECRET is wrong." }
    $cipher = [byte[]]$all[37..($all.Length - 33)]
    $aes = [System.Security.Cryptography.Aes]::Create()
    $aes.Key = [byte[]]$keys.Enc; $aes.IV = [byte[]]$iv
    $aes.Mode = [System.Security.Cryptography.CipherMode]::CBC
    $aes.Padding = [System.Security.Cryptography.PaddingMode]::PKCS7
    $plain = $aes.CreateDecryptor().TransformFinalBlock($cipher, 0, $cipher.Length)
    [System.IO.File]::WriteAllBytes($plainPath, $plain)
}
