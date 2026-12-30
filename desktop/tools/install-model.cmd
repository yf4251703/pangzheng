@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0" || exit /b 1
set "M=models\Qwen3.5-4B-Q4_K_M.gguf"
set "SHA=00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4"
set "ADDRESS=https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/resolve/e87f176479d0855a907a41277aca2f8ee7a09523/Qwen3.5-4B-Q4_K_M.gguf"
echo 旁证  /  本机模型安装
echo.
echo 本工具只从 Hugging Face 下载 Qwen3.5-4B 的 Q4_K_M 权重，约 2.74 GB。
echo 请先阅读 models\LICENSE-Qwen.txt。不会上传你的资料。请先关闭旁证。
echo.
if not exist "models\" goto failed
if exist "%M%" (
  echo 正在校验已有模型...
  call :check "%M%"
  if not errorlevel 1 goto done
  echo 现有同名文件与预期不符。请先备份并移开该文件。
  goto failed
)
if /I "%~1"=="--verify-only" goto failed
choice /C YN /N /M "下载并安装模型？ [Y/N] "
if errorlevel 2 goto cancelled
if errorlevel 1 goto download
goto cancelled
:download
if exist "%M%.part" (
  call :check "%M%.part"
  if not errorlevel 1 goto ready
  powershell.exe -NoProfile -NonInteractive -Command "if ((Get-Item -LiteralPath ($env:M + '.part')).Length -ge 2740937888) {exit 1}"
  if errorlevel 1 goto mismatch
)
curl.exe --disable --proto "=https" --proto-redir "=https" --fail --location --retry 4 --connect-timeout 25 --speed-limit 1024 --speed-time 75 --continue-at - --output "%M%.part" "%ADDRESS%"
if errorlevel 1 goto failed
echo 正在核对 SHA-256...
call :check "%M%.part"
if errorlevel 1 goto mismatch
:ready
if exist "%M%" goto failed
ren "%M%.part" "Qwen3.5-4B-Q4_K_M.gguf"
if errorlevel 1 goto failed
:done
echo 校验通过。重新打开旁证即可使用本机 AI。
if /I not "%~1"=="--verify-only" pause
popd
exit /b 0
:mismatch
echo 下载文件不完整或校验失败。请移开 models 目录中的对应 .part 文件后重试。
:failed
echo 未完成安装。请检查网络与可用空间，也可按「使用说明.txt」手动安装。
if /I not "%~1"=="--verify-only" pause
popd
exit /b 1
:cancelled
echo 已取消。引导模式和表格复算仍可离线使用。
popd
exit /b 0
:check
set "TARGET=%~1"
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; if ((Get-Item -LiteralPath $env:TARGET).Length -ne 2740937888) {exit 1}; $s=[IO.File]::OpenRead($env:TARGET); $h=[Security.Cryptography.SHA256]::Create(); try {$v=[BitConverter]::ToString($h.ComputeHash($s)).Replace('-',''); if ($v -ne $env:SHA) {exit 1}} finally {$s.Dispose(); $h.Dispose()}"
exit /b %errorlevel%
