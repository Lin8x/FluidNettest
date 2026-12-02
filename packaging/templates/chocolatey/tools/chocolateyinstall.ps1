$ErrorActionPreference = 'Stop'
Install-ChocolateyPackage -PackageName 'fluidnettest' -FileType 'msi' `
  -Url64bit 'https://github.com/Lin8x/FluidNettest/releases/download/v{{VERSION}}/FluidNettest-Windows-x64.msi' `
  -Checksum64 '{{SHA256:FluidNettest-Windows-x64.msi}}' -ChecksumType64 'sha256' `
  -SilentArgs '/quiet /norestart' -ValidExitCodes @(0, 3010)
