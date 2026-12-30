"""Create a Windows archive from a clean build, excluding the optional GGUF weight."""
from __future__ import annotations

import hashlib
import re
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PRODUCT = ROOT / ".build" / "portable"
TARGET = ROOT / ".build" / "pangzheng-windows-x64.zip"
ENGINE = re.compile(r"^(?:llama-server\.exe|runner\.exe|LICENSE-llama\.cpp\.txt|LICENSE-LLVM-OpenMP|(?:ggml(?:-base|-cpu-[a-z0-9_-]+)?|llama|llama-common|llama-server-impl|libomp|mtmd)\.dll)$", re.I)


def digest(item: Path) -> str:
    result = hashlib.sha256()
    with item.open("rb") as f:
        while block := f.read(2**20):
            result.update(block)
    return result.hexdigest()


def main() -> None:
    checks = {
        "model_quantized.onnx": "15b717c382bcb518ba457b93ea6850ede7f4f1cd8937454aa06972366cd19bcc",
        "vocab.txt": "45bbac6b341c319adc98a532532882e91a9cefc0329aa57bac9ae761c27b291c",
    }
    for name, sha in checks.items():
        if digest(PRODUCT / "models" / name) != sha:
            raise ValueError(f"Incorrect file: {name}")
    for name in ("LICENSE", "NOTICE"):
        if (PRODUCT / name).read_bytes() != (ROOT.parent / name).read_bytes():
            raise ValueError(f"Outdated {name}. Please rebuild.")
    # Collect only software, notices, bundled test fixtures and validated model files.
    members = {
        "旁证.exe", "安装本机模型.cmd", "使用说明.txt", "先试试看.html", "LICENSE", "NOTICE",
        "engine/runner.exe", "engine/llama-server.exe", "engine/llama-server-impl.dll",
        "engine/LICENSE-llama.cpp.txt", "engine/LICENSE-LLVM-OpenMP", "engine/ggml-cpu-x64.dll",
        "models/LICENSE-Qwen.txt", "models/LICENSE-BGE.txt", "models/model_quantized.onnx", "models/vocab.txt",
        "runtime/旁证.exe", "runtime/LICENSE", "runtime/LICENSES.chromium.html", "runtime/resources/app.asar",
    }
    for name in ("ONNXRuntime-LICENSE.txt", "ONNXRuntime-ThirdPartyNotices.txt", "说明.md", "桌面组件及字体.txt"):
        members.add("docs/第三方许可/" + name)
    for item in (ROOT / "fixtures" / "reading").glob("*.md"):
        rel = "示例阅读/" + item.name
        if item.read_bytes() != (PRODUCT / rel).read_bytes():
            raise ValueError(f"Fixture mismatch: {rel}")
        members.add(rel)
    for item in (PRODUCT / "engine").iterdir():
        if ENGINE.fullmatch(item.name):
            members.add("engine/" + item.name)
    for item in (PRODUCT / "runtime").rglob("*"):
        if not item.is_file():
            continue
        rel = item.relative_to(PRODUCT).as_posix()
        if item.parent == PRODUCT / "runtime" and (item.name in {
            "version", "icudtl.dat", "snapshot_blob.bin", "v8_context_snapshot.bin", "vk_swiftshader_icd.json",
        } or item.suffix in {".dll", ".pak"}):
            members.add(rel)
        elif rel.startswith("runtime/locales/") and item.suffix == ".pak":
            members.add(rel)
        elif rel.startswith("runtime/resources/node_modules/onnxruntime-") and item.suffix in {".node", ".js", ".json", ".dll"}:
            members.add(rel)
    part = TARGET.with_suffix(".zip.part")
    with zipfile.ZipFile(part, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as out:
        for name in sorted(members):
            f = PRODUCT / name
            if f.is_symlink() or not f.is_file() or not f.resolve().is_relative_to(PRODUCT.resolve()):
                raise ValueError(name)
            out.write(f, "pangzheng/" + name)
    with zipfile.ZipFile(part) as archive:
        if archive.testzip() is not None:
            raise ValueError("ZIP integrity check failed")
    part.replace(TARGET)
    print(f"{digest(TARGET)}  {TARGET.name}")


if __name__ == "__main__":
    main()
