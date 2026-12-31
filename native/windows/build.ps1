param(
  [Parameter(Mandatory)][string]$WebViewSDK,
  [Parameter(Mandatory)][string]$Wix,
  [Parameter(Mandatory)][string]$Output
)
$ErrorActionPreference="Stop"
function Invoke-BuildTool($Tool, [string[]]$Arguments) {
  & $Tool @Arguments
  if($LASTEXITCODE -ne 0){throw "Build failed for $Tool ($LASTEXITCODE)"}
}
$root=(Resolve-Path "$PSScriptRoot\../..").Path
$Output=(New-Item -ItemType Directory -Force $Output).FullName
$dir=(New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ("mh-msi-"+[guid]::NewGuid()))).FullName
New-Item -ItemType Directory "$dir\game"|Out-Null
Invoke-BuildTool node @("$root/scripts/offline.cjs")
Copy-Item "$root/Play Math Hero.html" "$dir\game/index.html"
Copy-Item "$root/LICENSE" "$dir\LICENSE.txt"
Copy-Item "$WebViewSDK/LICENSE.txt" "$dir\WebView2-License.txt"
Copy-Item "$WebViewSDK/NOTICE.txt" "$dir\WebView2-Notice.txt"
Copy-Item "$WebViewSDK/runtimes/win-x64/native/WebView2Loader.dll" $dir
foreach($module in @("Core","WinForms")){
  Copy-Item "$WebViewSDK/lib/net462/Microsoft.Web.WebView2.$module.dll" $dir
}
$license=(Get-Content -LiteralPath "$root/LICENSE" -Raw).Replace("\","\\").Replace("{","\{").Replace("}","\}") -replace "\r?\n","\par "
("{\rtf1\ansi\deff0{\fonttbl{\f0 Segoe UI;}}\fs19 Math Hero Quest 1.0.0\par Requires Microsoft Edge WebView2 Runtime.\par\par "+$license+"}") | Set-Content "$dir\license.rtf" -Encoding ascii
Invoke-BuildTool "$env:WINDIR/Microsoft.NET/Framework64/v4.0.30319/csc.exe" @(
  "/nologo","/target:winexe","/platform:x64","/optimize+","/out:$dir\MathHero.exe",
  "/win32icon:$PSScriptRoot\hero.ico","/win32manifest:$PSScriptRoot\launcher.manifest",
  "/reference:System.Windows.Forms.dll","/reference:System.Drawing.dll",
  "/reference:$dir\Microsoft.Web.WebView2.Core.dll","/reference:$dir\Microsoft.Web.WebView2.WinForms.dll",
  "$PSScriptRoot\MathHero.cs")
Invoke-BuildTool "$Wix/candle.exe" @("-nologo","-arch","x64","-dSource=$PSScriptRoot","-dPayload=$dir","-out","$dir\game.wixobj","$PSScriptRoot\installer.wxs")
Invoke-BuildTool "$Wix/light.exe" @("-nologo","-ext","WixUIExtension","-cultures:en-us","-spdb","-out","$Output\Math-Hero-Quest-1.0.0-Windows-x64.msi","$dir\game.wixobj")
Write-Output "Windows build complete."

