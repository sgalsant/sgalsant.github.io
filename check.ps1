<#
.SYNOPSIS
    Comprueba automáticamente la rúbrica de la prueba práctica DNS (Servicios en Red, curso 2026/2027)
    en el servidor donde se ejecuta y muestra los elementos conseguidos y la nota.

.DESCRIPTION
    - server1 (DNS primario, 172.30.0.50): criterios 1 a 7 (máximo 5,5 puntos).
    - server2 (DNS secundario, 172.30.0.100): criterios 8 a 10 (máximo 4,5 puntos).
    En server2 incluye la prueba de continuidad: el script se detiene y pide que se pare el
    servicio DNS en SERVIDOR-1 (salvo que se use -SinContinuidad).

    Debe ejecutarse EN el servidor que se evalúa, como administrador (usa el módulo DnsServer,
    que se instala con el rol DNS). Es una ayuda para la corrección: no sustituye la
    revisión del PDF de evidencias.

.PARAMETER Servidor
    server1 o server2. Si no se indica, el script lo pregunta al empezar.

.PARAMETER SinContinuidad
    (Solo server2) Omite la prueba con el DNS primario detenido; esos elementos quedan sin puntuar.

.PARAMETER Alumno
    Nombre del alumno/a para el informe (opcional).

.PARAMETER Informe
    Ruta de un fichero de texto donde guardar el resultado (opcional).

.EXAMPLE
    .\Comprobar-RubricaDNS.ps1 -Servidor server1 -Alumno "Ana Pérez" -Informe C:\correccion_s1.txt
.EXAMPLE
    .\Comprobar-RubricaDNS.ps1 -Servidor server2
.EXAMPLE
    .\Comprobar-RubricaDNS.ps1
    (pregunta qué servidor se quiere comprobar)
#>
[CmdletBinding()]
param(
    [ValidateSet('server1', 'server2')]
    [string]$Servidor,
    [switch]$SinContinuidad,
    [string]$Alumno = '',
    [string]$Informe = ''
)

# Si no se ha indicado el servidor por parámetro, se pregunta
while (-not $Servidor) {
    $resp = (Read-Host '¿Qué servidor quieres comprobar? [1] server1 (primario)  [2] server2 (secundario)').Trim().ToLower()
    switch ($resp) {
        { $_ -in '1', 'server1', 's1' } { $Servidor = 'server1' }
        { $_ -in '2', 'server2', 's2' } { $Servidor = 'server2' }
        default { Write-Host 'Respuesta no válida. Escribe 1 o 2.' -ForegroundColor Yellow }
    }
}

# ===================== CONFIGURACIÓN DE LA PRUEBA =====================
$Dominio      = 'iesanaluisa.local'
$ZonaInversa  = '30.172.in-addr.arpa'       # red 172.30.0.0/16
$IpS1         = '172.30.0.50'
$IpS2         = '172.30.0.100'
$Reenviador1  = '8.8.8.8'
$NombreExterno = 'www.google.com'
$RegistrosA = [ordered]@{
    'dns1' = '172.30.0.50'
    'dns2' = '172.30.0.100'
    'www'  = '172.30.0.20'
    'mail' = '172.30.0.30'
    'ftp'  = '172.30.0.40'
}
$AliasCname = [ordered]@{ 'webmail' = 'mail'; 'intranet' = 'www' }
$MxDestino = 'mail'; $MxPrioridad = 10
# ======================================================================

$ErrorActionPreference = 'Stop'
$es = [Globalization.CultureInfo]::GetCultureInfo('es-ES')
$Resultados = New-Object System.Collections.Generic.List[object]
$Salida = New-Object System.Collections.Generic.List[string]

function Out-Linea([string]$Texto, [string]$Color = 'Gray') {
    Write-Host $Texto -ForegroundColor $Color
    $Salida.Add($Texto)
}
function Fmt([double]$n) { $n.ToString('0.00', $es) }
function Norm([string]$s) { if ($null -eq $s) { '' } else { $s.TrimEnd('.').ToLowerInvariant() } }
function Fqdn([string]$h) { "$h.$Dominio".ToLowerInvariant() }

function Add-Elemento {
    param([int]$Criterio, [string]$Elemento, [double]$Puntos, [bool]$Ok, [string]$Detalle = '', [switch]$Pendiente)
    $Resultados.Add([pscustomobject]@{
        Criterio = $Criterio; Elemento = $Elemento; Puntos = $Puntos
        Ok = $Ok; Detalle = $Detalle; Pendiente = [bool]$Pendiente
    })
}

# Ejecuta un bloque y no devuelve nada si falla (para que una comprobación no detenga el script)
function Try-Get([scriptblock]$Bloque) { try { & $Bloque } catch { } }

function Get-Zona([string]$Nombre) { Try-Get { Get-DnsServerZone -Name $Nombre -ErrorAction Stop } }
function Get-RR([string]$Zona, [string]$Tipo, [string]$Nombre = $null) {
    Try-Get {
        if ($Nombre) { @(Get-DnsServerResourceRecord -ZoneName $Zona -RRType $Tipo -Name $Nombre -ErrorAction Stop) }
        else { @(Get-DnsServerResourceRecord -ZoneName $Zona -RRType $Tipo -ErrorAction Stop) }
    }
}
function Resolver([string]$Nombre, [string]$Tipo, [string]$Server) {
    # Se vacía la caché del cliente DNS para que la respuesta venga siempre del servidor consultado
    Try-Get { Clear-DnsClientCache -ErrorAction Stop }
    Try-Get { @(Resolve-DnsName -Name $Nombre -Type $Tipo -Server $Server -DnsOnly -NoHostsFile -QuickTimeout -ErrorAction Stop) }
}
function Resuelve-A([string]$Nombre, [string]$Ip, [string]$Server) {
    $r = Resolver $Nombre 'A' $Server
    [bool]($r | Where-Object { $_.Type -eq 'A' -and $_.IPAddress -eq $Ip })
}
function Resuelve-PTR([string]$Ip, [string]$Destino, [string]$Server) {
    $r = Resolver $Ip 'PTR' $Server
    [bool]($r | Where-Object { $_.Type -eq 'PTR' -and (Norm $_.NameHost) -eq $Destino })
}
function Resuelve-Externo([string]$Server) {
    $r = Resolver $NombreExterno 'A' $Server
    [bool]($r | Where-Object { $_.Type -eq 'A' })
}
# Zona inversa realmente usada en las comprobaciones (cambia si el alumno la creó con otro nombre)
$ZonaInvReal = $ZonaInversa
# Nombre del PTR dentro de la zona inversa: 172.30.0.50 en 30.172.in-addr.arpa -> "50.0"
function PtrHost([string]$Ip) {
    $o = $Ip.Split('.')
    $completo = "$($o[3]).$($o[2]).$($o[1]).$($o[0]).in-addr.arpa"
    $sufijo = ".$ZonaInvReal"
    if ($completo.EndsWith($sufijo)) { $completo.Substring(0, $completo.Length - $sufijo.Length) } else { $completo }
}
# Si no existe la zona inversa prevista, busca otra zona inversa de la misma red (p. ej. creada como /24)
function Buscar-ZonaInversaAlternativa {
    Try-Get {
        Get-DnsServerZone -ErrorAction Stop |
            Where-Object { $_.IsReverseLookupZone -and $_.ZoneName -like "*.$ZonaInversa" } |
            Select-Object -First 1
    }
}

function Ptr-EnZona([string]$Ip, [string]$Destino) {
    $rr = Get-RR $ZonaInvReal 'Ptr' (PtrHost $Ip)
    [bool]($rr | Where-Object { (Norm $_.RecordData.PtrDomainName) -eq $Destino })
}

# ----------------------------- Comprobaciones previas -----------------------------
if (-not (Get-Module -ListAvailable -Name DnsServer)) {
    Write-Host 'No se encuentra el módulo DnsServer. Ejecuta el script en el servidor con el rol DNS instalado.' -ForegroundColor Red
    exit 1
}
Import-Module DnsServer
$esAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $esAdmin) {
    Write-Host 'Abre PowerShell como administrador y vuelve a ejecutar el script.' -ForegroundColor Red
    exit 1
}
try { Get-DnsServerZone -ErrorAction Stop | Out-Null }
catch {
    Write-Host "No se puede consultar el servicio DNS de este equipo: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host 'Comprueba que el servicio DNS está iniciado (Get-Service DNS) y vuelve a ejecutar el script.' -ForegroundColor Red
    exit 1
}
$IpEsperada = if ($Servidor -eq 'server1') { $IpS1 } else { $IpS2 }
$IpsLocales = Try-Get { (Get-NetIPAddress -AddressFamily IPv4 -ErrorAction Stop).IPAddress }
$IpLocalOk = $IpsLocales -contains $IpEsperada

Out-Linea ('=' * 78) 'Cyan'
Out-Linea "Corrección automática - Prueba práctica DNS 2026/2027 - $($Servidor.ToUpper())" 'Cyan'
if ($Alumno) { Out-Linea "Alumno/a: $Alumno" 'Cyan' }
Out-Linea "Equipo: $env:COMPUTERNAME   Fecha: $(Get-Date -Format 'dd/MM/yyyy HH:mm')" 'Cyan'
Out-Linea ('=' * 78) 'Cyan'
# Las consultas de comprobación se hacen al DNS de este equipo. Si no tiene la IP prevista,
# se avisa y se continúa consultando por la dirección local (127.0.0.1).
if ($IpLocalOk) { $IpLocal = $IpEsperada }
else {
    $IpLocal = '127.0.0.1'
    Out-Linea "AVISO: este equipo no tiene la IP $IpEsperada (tiene: $($IpsLocales -join ', '))." 'Yellow'
    Out-Linea "       Se continúa la verificación consultando al DNS local por $IpLocal." 'Yellow'
}

# =============================== SERVIDOR-1 ===============================
if ($Servidor -eq 'server1') {
    $zd = Get-Zona $Dominio
    $zi = Get-Zona $ZonaInversa
    $ziAlt = $null
    if (-not $zi) { $ziAlt = Buscar-ZonaInversaAlternativa; if ($ziAlt) { $ZonaInvReal = $ziAlt.ZoneName } }
    $ziUsada = if ($zi) { $zi } else { $ziAlt }

    # 1. Zona directa primaria y NS (0,75)
    Add-Elemento 1 "Zona $Dominio creada como primaria" 0.25 ([bool]($zd -and $zd.ZoneType -eq 'Primary')) ($(if ($zd) { "Tipo: $($zd.ZoneType)" } else { 'No existe' }))
    $ns = @(Get-RR $Dominio 'NS' '@' | ForEach-Object { Norm $_.RecordData.NameServer })
    Add-Elemento 1 'Registros NS de dns1 y dns2 en la zona' 0.25 (($ns -contains (Fqdn 'dns1')) -and ($ns -contains (Fqdn 'dns2'))) ("NS: " + ($ns -join ', '))
    $soa = Get-RR $Dominio 'SOA' '@' | Select-Object -First 1
    $soaPrim = if ($soa) { Norm $soa.RecordData.PrimaryServer } else { '' }
    Add-Elemento 1 'SOA con dns1 como servidor principal' 0.25 ($soaPrim -eq (Fqdn 'dns1')) "SOA: $soaPrim"

    # 2. Registros A (0,25 c/u)
    foreach ($h in $RegistrosA.Keys) {
        $ip = $RegistrosA[$h]
        $ipsZona = @(Get-RR $Dominio 'A' $h | ForEach-Object { $_.RecordData.IPv4Address.IPAddressToString })
        # Correcto solo si el nombre tiene esa IP y ninguna otra
        $enZona = ($ipsZona.Count -eq 1) -and ($ipsZona[0] -eq $ip)
        $resuelve = Resuelve-A (Fqdn $h) $ip $IpLocal
        Add-Elemento 2 "A $h -> $ip (en zona y resoluble)" 0.25 ($enZona -and $resuelve) "IP en la zona: $(if ($ipsZona) { $ipsZona -join ', ' } else { 'ninguna' }); nslookup: $resuelve"
    }

    # 3. Registro MX (0,5)
    $mx = @(Get-RR $Dominio 'MX')
    $mxOk = $mx | Where-Object { (Norm $_.RecordData.MailExchange) -eq (Fqdn $MxDestino) }
    $mxRes = Resolver $Dominio 'MX' $IpLocal | Where-Object { $_.Type -eq 'MX' -and (Norm $_.NameExchange) -eq (Fqdn $MxDestino) }
    Add-Elemento 3 "MX apunta a $(Fqdn $MxDestino)" 0.25 ([bool]$mxOk -and [bool]$mxRes) ("MX: " + (($mx | ForEach-Object { "$(Norm $_.RecordData.MailExchange) ($($_.RecordData.Preference))" }) -join ', '))
    Add-Elemento 3 "Prioridad $MxPrioridad" 0.25 ([bool]($mxOk | Where-Object { $_.RecordData.Preference -eq $MxPrioridad }))

    # 4. CNAME (0,25 c/u)
    foreach ($a in $AliasCname.Keys) {
        $dest = Fqdn $AliasCname[$a]
        $rr = Get-RR $Dominio 'CName' $a
        $enZona = [bool]($rr | Where-Object { (Norm $_.RecordData.HostNameAlias) -eq $dest })
        $res = [bool](Resolver (Fqdn $a) 'CNAME' $IpLocal | Where-Object { $_.Type -eq 'CNAME' -and (Norm $_.NameHost) -eq $dest })
        Add-Elemento 4 "CNAME $a -> $dest" 0.25 ($enZona -and $res) "zona: $enZona, nslookup: $res"
    }

    # 5. Zona inversa primaria y PTR (0,25 + 0,20 c/u)
    if (-not $zi -and $ziAlt) {
        Add-Elemento 5 "Zona inversa $ZonaInversa creada como primaria" 0.25 $false "No existe $ZonaInversa, pero sí $($ziAlt.ZoneName) ($($ziAlt.ZoneType)), que no es la red /16 pedida. Decide a mano; los PTR y las transferencias se comprueban en esa zona." -Pendiente
    } else {
        Add-Elemento 5 "Zona inversa $ZonaInversa creada como primaria" 0.25 ([bool]($zi -and $zi.ZoneType -eq 'Primary')) ($(if ($zi) { "Tipo: $($zi.ZoneType)" } else { 'No existe ninguna zona inversa de la red' }))
    }
    foreach ($h in $RegistrosA.Keys) {
        $ip = $RegistrosA[$h]
        $enZona = Ptr-EnZona $ip (Fqdn $h)
        $res = Resuelve-PTR $ip (Fqdn $h) $IpLocal
        Add-Elemento 5 "PTR $ip -> $(Fqdn $h)" 0.20 ($enZona -and $res) "zona: $enZona, nslookup: $res"
    }

    # 6. Reenviador externo (0,5)
    $fw = @(Try-Get { (Get-DnsServerForwarder -ErrorAction Stop).IPAddress } | ForEach-Object { "$_" })
    Add-Elemento 6 "Reenviador $Reenviador1 configurado" 0.25 ($fw -contains $Reenviador1) ("Reenviadores: " + ($fw -join ', '))
    Add-Elemento 6 "Resuelve un nombre externo ($NombreExterno)" 0.25 (Resuelve-Externo $IpLocal)

    # 7. Transferencias de zona autorizadas (0,75)
    function Transfer-Permitida($z) { [bool]($z -and $z.SecureSecondaries -ne 'NoTransfer') }
    function Transfer-Restringida($z, [string]$NombreZona) {
        if (-not $z) { return $false }
        switch ($z.SecureSecondaries) {
            'TransferToSecureServers' { return [bool](@($z.SecondaryServers | ForEach-Object { "$_" }) -contains $IpS2) }
            'TransferToZoneNameServer' {
                $nsZ = @(Get-RR $NombreZona 'NS' '@' | ForEach-Object { Norm $_.RecordData.NameServer })
                return ($nsZ -contains (Fqdn 'dns2'))
            }
            default { return $false }
        }
    }
    Add-Elemento 7 'Zona directa permite transferencias' 0.25 (Transfer-Permitida $zd) ($(if ($zd) { "$($zd.SecureSecondaries)" } else { 'No existe la zona' }))
    Add-Elemento 7 'Zona inversa permite transferencias' 0.25 (Transfer-Permitida $ziUsada) ($(if ($ziUsada) { "$($ziUsada.SecureSecondaries)" } else { 'No existe la zona' }))
    Add-Elemento 7 'En ambas, restringidas a dns2 / 172.30.0.100' 0.25 ((Transfer-Restringida $zd $Dominio) -and (Transfer-Restringida $ziUsada $ZonaInvReal)) "directa: $(if ($zd) { $zd.SecureSecondaries }); inversa: $(if ($ziUsada) { $ziUsada.SecureSecondaries })"

    $Nombres = @{ 1 = 'Zona directa primaria y NS'; 2 = 'Registros A'; 3 = 'Registro MX'; 4 = 'Alias CNAME'
                  5 = 'Zona inversa primaria y PTR'; 6 = 'Reenviador externo'; 7 = 'Transferencias de zona autorizadas' }
    $Maximo = 5.5
}

# =============================== SERVIDOR-2 ===============================
if ($Servidor -eq 'server2') {
    $zd = Get-Zona $Dominio
    $zi = Get-Zona $ZonaInversa
    $ziAlt = $null
    if (-not $zi) { $ziAlt = Buscar-ZonaInversaAlternativa; if ($ziAlt) { $ZonaInvReal = $ziAlt.ZoneName } }
    function Secundaria-Ok($z) {
        [bool]($z -and $z.ZoneType -eq 'Secondary' -and (@($z.MasterServers | ForEach-Object { "$_" }) -contains $IpS1))
    }
    function Desc-Zona($z) { if ($z) { "Tipo: $($z.ZoneType); maestro: " + (@($z.MasterServers | ForEach-Object { "$_" }) -join ', ') } else { 'No existe' } }

    # 8. Zona directa secundaria (2)
    Add-Elemento 8 "Zona $Dominio secundaria con maestro $IpS1" 0.5 (Secundaria-Ok $zd) (Desc-Zona $zd)
    $faltan = @()
    foreach ($h in $RegistrosA.Keys) {
        if (-not (Get-RR $Dominio 'A' $h | Where-Object { $_.RecordData.IPv4Address.IPAddressToString -eq $RegistrosA[$h] })) { $faltan += $h }
    }
    if (-not (Get-RR $Dominio 'MX')) { $faltan += 'MX' }
    foreach ($a in $AliasCname.Keys) { if (-not (Get-RR $Dominio 'CName' $a)) { $faltan += $a } }
    $serieLocal = (Get-RR $Dominio 'SOA' '@' | Select-Object -First 1).RecordData.SerialNumber
    $seriePrim  = (Resolver $Dominio 'SOA' $IpS1 | Where-Object { $_.Type -eq 'SOA' } | Select-Object -First 1).SerialNumber
    $serieOk = ($null -ne $serieLocal) -and ($null -ne $seriePrim) -and ([uint32]$serieLocal -eq [uint32]$seriePrim)
    Add-Elemento 8 'Transferencia completa: todos los registros y mismo nº de serie' 0.5 (($faltan.Count -eq 0) -and $serieOk) ("Faltan: " + $(if ($faltan) { $faltan -join ', ' } else { 'ninguno' }) + "; serie S2/S1: $serieLocal / $seriePrim")
    $r8 = (Resuelve-A (Fqdn 'www') $RegistrosA['www'] $IpLocal) -and
          [bool](Resolver (Fqdn 'intranet') 'CNAME' $IpLocal | Where-Object { $_.Type -eq 'CNAME' -and (Norm $_.NameHost) -eq (Fqdn 'www') }) -and
          [bool](Resolver $Dominio 'MX' $IpLocal | Where-Object { $_.Type -eq 'MX' -and (Norm $_.NameExchange) -eq (Fqdn $MxDestino) })
    Add-Elemento 8 "Resuelve www, intranet y MX consultando a $IpLocal" 0.5 $r8

    # 9. Zona inversa secundaria (2)
    if (-not $zi -and $ziAlt) {
        Add-Elemento 9 "Zona $ZonaInversa secundaria con maestro $IpS1" 0.5 $false "No existe $ZonaInversa, pero sí $($ziAlt.ZoneName) ($(Desc-Zona $ziAlt)), que no es la red /16 pedida. Decide a mano; los PTR se comprueban en esa zona." -Pendiente
    } else {
        Add-Elemento 9 "Zona $ZonaInversa secundaria con maestro $IpS1" 0.5 (Secundaria-Ok $zi) (Desc-Zona $zi)
    }
    $faltanPtr = @($RegistrosA.Keys | Where-Object { -not (Ptr-EnZona $RegistrosA[$_] (Fqdn $_)) } | ForEach-Object { $RegistrosA[$_] })
    Add-Elemento 9 'Transferencia completa: los 5 PTR presentes' 0.5 ($faltanPtr.Count -eq 0) ("Faltan: " + $(if ($faltanPtr) { $faltanPtr -join ', ' } else { 'ninguno' }))
    $r9 = (Resuelve-PTR $RegistrosA['mail'] (Fqdn 'mail') $IpLocal) -and (Resuelve-PTR $RegistrosA['ftp'] (Fqdn 'ftp') $IpLocal)
    Add-Elemento 9 "Resolución inversa (.30 y .40) consultando a $IpLocal" 0.5 $r9

    # 10. Reenviador hacia SERVIDOR-1 (0,5) - se comprueba antes de parar el primario
    $fw = @(Try-Get { (Get-DnsServerForwarder -ErrorAction Stop).IPAddress } | ForEach-Object { "$_" })
    Add-Elemento 10 "Reenviador $IpS1 configurado" 0.25 ($fw -contains $IpS1) ("Reenviadores: " + ($fw -join ', '))
    Add-Elemento 10 "Resuelve un nombre externo a través del SERVIDOR-1" 0.25 (Resuelve-Externo $IpLocal)

    # Continuidad con el primario detenido (8 y 9)
    if ($SinContinuidad) {
        Add-Elemento 8 'Sigue resolviendo www con el DNS del SERVIDOR-1 detenido' 0.5 $false 'No comprobado (-SinContinuidad)' -Pendiente
        Add-Elemento 9 'Sigue resolviendo una IP inversa con el DNS del SERVIDOR-1 detenido' 0.5 $false 'No comprobado (-SinContinuidad)' -Pendiente
    } else {
        # Antes de pedir la parada se comprueba que el primario respondía; si no, la prueba no demuestra nada
        $primarioRespondia = [bool](Resolver $Dominio 'SOA' $IpS1)
        Write-Host ''
        Write-Host 'PRUEBA DE CONTINUIDAD: detén ahora el servicio DNS en el SERVIDOR-1' -ForegroundColor Yellow
        Write-Host '   (en SERVIDOR-1: Stop-Service DNS)   y pulsa Intro. Escribe N para omitirla.' -ForegroundColor Yellow
        $resp = Read-Host
        if ($resp -match '^[nN]') {
            Add-Elemento 8 'Sigue resolviendo www con el DNS del SERVIDOR-1 detenido' 0.5 $false 'Omitida por el profesorado' -Pendiente
            Add-Elemento 9 'Sigue resolviendo una IP inversa con el DNS del SERVIDOR-1 detenido' 0.5 $false 'Omitida por el profesorado' -Pendiente
        } else {
            $primarioCaido = -not (Resolver $Dominio 'SOA' $IpS1)
            if (-not $primarioRespondia) {
                $msg = "El SERVIDOR-1 ($IpS1) ya no respondía antes de pedir la parada: no se puede saber si se detuvo. Compruébalo a mano."
                Add-Elemento 8 'Sigue resolviendo www con el DNS del SERVIDOR-1 detenido' 0.5 $false $msg -Pendiente
                Add-Elemento 9 'Sigue resolviendo una IP inversa con el DNS del SERVIDOR-1 detenido' 0.5 $false $msg -Pendiente
            } elseif (-not $primarioCaido) {
                Add-Elemento 8 'Sigue resolviendo www con el DNS del SERVIDOR-1 detenido' 0.5 $false 'El SERVIDOR-1 sigue respondiendo: no se ha detenido el DNS' -Pendiente
                Add-Elemento 9 'Sigue resolviendo una IP inversa con el DNS del SERVIDOR-1 detenido' 0.5 $false 'El SERVIDOR-1 sigue respondiendo: no se ha detenido el DNS' -Pendiente
            } else {
                Add-Elemento 8 'Sigue resolviendo www con el DNS del SERVIDOR-1 detenido' 0.5 (Resuelve-A (Fqdn 'www') $RegistrosA['www'] $IpLocal)
                Add-Elemento 9 'Sigue resolviendo una IP inversa con el DNS del SERVIDOR-1 detenido' 0.5 (Resuelve-PTR $RegistrosA['mail'] (Fqdn 'mail') $IpLocal)
            }
            Write-Host 'Recuerda iniciar de nuevo el DNS en el SERVIDOR-1 (Start-Service DNS).' -ForegroundColor Yellow
        }
    }

    $Nombres = @{ 8 = 'Zona directa secundaria y continuidad'; 9 = 'Zona inversa secundaria y continuidad'; 10 = 'Reenviador hacia el SERVIDOR-1' }
    $Maximo = 4.5
}

# ================================ INFORME ================================
$Total = 0.0
foreach ($c in ($Resultados | Select-Object -ExpandProperty Criterio -Unique | Sort-Object)) {
    $items = @($Resultados | Where-Object Criterio -eq $c)
    $max = ($items | Measure-Object Puntos -Sum).Sum
    $obt = (($items | Where-Object Ok) | Measure-Object Puntos -Sum).Sum
    if ($null -eq $obt) { $obt = 0 }
    $Total = [math]::Round($Total + $obt, 2)
    Out-Linea ''
    Out-Linea ("{0}. {1}   [{2} / {3}]" -f $c, $Nombres[$c], (Fmt $obt), (Fmt $max)) 'White'
    foreach ($i in $items) {
        if ($i.Ok)            { $marca = '[OK]'; $col = 'Green' }
        elseif ($i.Pendiente) { $marca = '[??]'; $col = 'Yellow' }
        else                  { $marca = '[NO]'; $col = 'Red' }
        $linea = "   {0} {1,-60} {2,5}" -f $marca, $i.Elemento, (Fmt $i.Puntos)
        Out-Linea $linea $col
        if ($i.Detalle -and -not $i.Ok) { Out-Linea "        $($i.Detalle)" 'DarkGray' }
    }
}
Out-Linea ''
Out-Linea ('=' * 78) 'Cyan'
Out-Linea ("NOTA {0}: {1} / {2}" -f $Servidor.ToUpper(), (Fmt $Total), (Fmt $Maximo)) 'Cyan'
if ($Resultados | Where-Object Pendiente) { Out-Linea '[??] = elemento no comprobado automáticamente; revísalo a mano.' 'Yellow' }
Out-Linea 'Nota final de la prueba = nota SERVER1 (máx. 5,5) + nota SERVER2 (máx. 4,5).' 'Cyan'
Out-Linea 'Recuerda: sin el PDF de evidencias concordante no se puede calificar el apartado.' 'Cyan'
Out-Linea ('=' * 78) 'Cyan'

if ($Informe) {
    try {
        $Salida | Out-File -FilePath $Informe -Encoding UTF8 -ErrorAction Stop
        Write-Host "Informe guardado en $Informe" -ForegroundColor Cyan
    } catch {
        Write-Host "No se ha podido guardar el informe en ${Informe}: $($_.Exception.Message)" -ForegroundColor Red
    }
}
