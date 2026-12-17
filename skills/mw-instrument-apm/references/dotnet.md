# .NET

Source: https://docs.middleware.io/get-started/apm/dotnet.md · .NET 6+ (or .NET Framework 4.6.2+ on IIS). App logs not auto-captured.

## Host mode — Linux (auto-instrumentation, no code changes)

No checksum is published for the install script. Download it, show the user its size, SHA-256 and what it downloads, and run it only after they approve:
```bash
curl -sSfL https://install.middleware.io/apm/dotnet/v1.0.0-rc.1/scripts/mw-dotnet-auto-install.sh -O
ls -l mw-dotnet-auto-install.sh; { sha256sum mw-dotnet-auto-install.sh 2>/dev/null || shasum -a 256 mw-dotnet-auto-install.sh; }
grep -nE 'https?://|sudo ' mw-dotnet-auto-install.sh | head -30
```
After approval (`MW_API_KEY` exported by the `mw-setup` loader, never typed into the command):
```bash
sh ./mw-dotnet-auto-install.sh
chmod +x $HOME/.mw-dotnet-auto/instrument.sh
. $HOME/.mw-dotnet-auto/instrument.sh && \
OTEL_SERVICE_NAME="{APM-SERVICE-NAME}" \
dotnet path/to/YourApplication.dll
```
Dockerfile: run the install script in the image, then
`CMD . $HOME/.mw-dotnet-auto/instrument.sh && dotnet App.dll`. For ASP.NET in containers also set `ASPNETCORE_URLS=http://0.0.0.0:5000`.

## Host mode — Windows / IIS

Elevated PowerShell:
```powershell
Invoke-WebRequest -Uri https://install.middleware.io/apm/dotnet/iis-full-instrumentation.ps1 -OutFile iis-full-instrumentation.ps1
Get-FileHash .\iis-full-instrumentation.ps1 -Algorithm SHA256
```
No checksum is published. Show the user the hash and the script (or a `-DetectOnly` run), and run it only after they approve, with `$env:MW_API_KEY` set in the session (never typed into the command by you):
```powershell
.\iis-full-instrumentation.ps1 -OtlpEndpoint 'http://localhost:9320' -ApiKey $env:MW_API_KEY
```
Optional flags: `-DetectOnly` (dry run), `-AppPools <names>`, `-OtelVersion <ver>`.

## Agentless mode (NuGet)

```bash
dotnet add package MW.APM
```
`Program.cs`:
```csharp
builder.Services.ConfigureMWInstrumentation(builder.Configuration);
var app = builder.Build();
Logger.Init(app.Services.GetRequiredService<ILoggerFactory>());
```
`appsettings.json`. Leave `ApiKey` out of the file: .NET configuration reads it from env `MW__ApiKey` (or user-secrets locally), so set that from `MW_API_KEY` in the deployment:
```json
{
  "MW": {
    "TargetURL": "https://<MW_UID>.middleware.io:443",
    "ServiceName": "<service-name>"
  }
}
```

## Custom logs (host mode)

Reference `Middleware.dll` from https://github.com/middleware-labs/dotnet-plugin/releases:
```csharp
using Middleware.Logger;
Logger.Info("msg"); Logger.Warning("msg"); Logger.Debug("msg"); Logger.Error("msg");
```
