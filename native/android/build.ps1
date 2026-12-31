# Requires JDK 17, Android platform 36 and SDK build-tools 36.0.0.
param(
  [Parameter(Mandatory)][string]$Keystore,
  [Parameter(Mandatory)][string]$Output,
  [string]$KeyAlias="mathhero",
  [string]$BuildTools="$env:ANDROID_HOME/build-tools/36.0.0",
  [string]$Platform="$env:ANDROID_HOME/platforms/android-36"
)
$ErrorActionPreference="Stop"
function Invoke-BuildTool($Tool, [string[]]$Arguments) {
  & $Tool @Arguments
  if($LASTEXITCODE -ne 0){throw "Build failed for $Tool ($LASTEXITCODE)"}
}
if(!$env:MH_KEY_PASS){throw "Supply the keystore password via MH_KEY_PASS."}
$Keystore=(Resolve-Path $Keystore).Path
$root=(Resolve-Path "$PSScriptRoot/../..").Path
$Output=(New-Item -ItemType Directory -Force $Output).FullName
$dir=(New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ("mh-apk-"+[guid]::NewGuid()))).FullName
$jar=(Resolve-Path "$Platform/android.jar").Path
$java="$env:JAVA_HOME/bin/java.exe"
$bt=(Resolve-Path $BuildTools).Path
foreach($name in @("assets","classes","dex","res/drawable-nodpi")){
  New-Item -ItemType Directory "$dir/$name" -Force|Out-Null
}
Invoke-BuildTool node @("$root/scripts/offline.cjs")
Copy-Item "$root/Play Math Hero.html" "$dir/assets/index.html"
Copy-Item "$root/LICENSE" "$dir/assets/LICENSE"
Copy-Item "$PSScriptRoot/icon.png" "$dir/res/drawable-nodpi/icon.png"
Invoke-BuildTool "$bt/aapt2.exe" @("compile","--dir","$dir/res","-o","$dir/resources.zip")
Invoke-BuildTool "$bt/aapt2.exe" @("link","-I",$jar,"--manifest","$PSScriptRoot/AndroidManifest.xml","-A","$dir/assets","-o","$dir/game.apk","$dir/resources.zip")
Invoke-BuildTool "$env:JAVA_HOME/bin/javac.exe" @("-encoding","UTF-8","-source","8","-target","8","-bootclasspath","$jar;$bt/core-lambda-stubs.jar","-d","$dir/classes","$PSScriptRoot/GameActivity.java")
Invoke-BuildTool "$env:JAVA_HOME/bin/jar.exe" @("cf","$dir/classes.jar","-C","$dir/classes",".")
Invoke-BuildTool $java @("-cp","$bt/lib/d8.jar","com.android.tools.r8.D8","--release","--min-api","26","--lib",$jar,"--output","$dir/dex","$dir/classes.jar")
Add-Type -AssemblyName System.IO.Compression.FileSystem
$apk=[IO.Compression.ZipFile]::Open("$dir/game.apk","Update")
try{[IO.Compression.ZipFileExtensions]::CreateEntryFromFile($apk,"$dir/dex/classes.dex","classes.dex")|Out-Null}finally{$apk.Dispose()}
Invoke-BuildTool "$bt/zipalign.exe" @("-f","4","$dir/game.apk","$dir/aligned.apk")
$target="$Output/Math-Hero-Quest-1.0.0.apk"
Invoke-BuildTool $java @("-jar","$bt/lib/apksigner.jar","sign","--ks",$Keystore,"--ks-key-alias",$KeyAlias,"--ks-pass","env:MH_KEY_PASS","--v4-signing-enabled","false","--out",$target,"$dir/aligned.apk")
Invoke-BuildTool $java @("-jar","$bt/lib/apksigner.jar","verify","--verbose","--print-certs",$target)
Invoke-BuildTool "$bt/zipalign.exe" @("-c","4",$target)
