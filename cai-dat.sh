#!/usr/bin/env bash
# Cài mọi thứ một lần (macOS, Linux). Chạy lại thoải mái: cái gì đã có thì bỏ qua.
#   ./cai-dat.sh             cài đủ, kể cả ComfyUI và model vẽ (~10 GB, chỉ dạng "đi phố" cần)
#   ./cai-dat.sh --khong-ve  bỏ qua ComfyUI: đủ cho dạng "môn đăng hộ đối" (chibi 3D)
set -euo pipefail
cd "$(dirname "$0")"
ROOT="$(pwd)"
VE=1
for a in "$@"; do [ "$a" = "--khong-ve" ] && VE=0; done

say() { printf '\n== %s\n' "$1"; }
need() { command -v "$1" >/dev/null || { echo "Thiếu $1. $2"; exit 1; }; }

say "Kiểm tra công cụ"
need git "Cài Xcode Command Line Tools (xcode-select --install) hoặc git."
need node "Cài Node.js 20 trở lên: https://nodejs.org (hoặc brew install node)."
need npm "Đi kèm Node.js."
need ffmpeg "brew install ffmpeg (Linux: apt install ffmpeg)."
need uv "Cài uv: curl -LsSf https://astral.sh/uv/install.sh | sh"
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 20 ] || { echo "Cần Node.js 20 trở lên."; exit 1; }
if [ ! -x "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" ] && ! command -v google-chrome >/dev/null && [ -z "${CHROME_PATH:-}" ]; then
  echo "Chú ý: chưa thấy Google Chrome. Dạng chibi 3D cần Chrome để vẽ 3D (https://www.google.com/chrome), hoặc đặt CHROME_PATH."
fi

say "VoiceStudio (giọng đọc trên máy, submodule)"
[ -f VoiceStudio/pyproject.toml ] || git submodule update --init --depth 1 VoiceStudio

say "Thư viện Node: studio và engine-3d"
[ -d studio/node_modules/remotion ] || (cd studio && npm ci --no-audit --no-fund)
[ -d engine-3d/node_modules/remotion ] || (cd engine-3d && npm ci --no-audit --no-fund)

say "Python của studio (.venv)"
[ -x .venv/bin/python ] || uv venv --python 3.12 .venv
.venv/bin/python -c 'import numpy, PIL, cv2' 2>/dev/null || uv pip install --python .venv/bin/python -r studio/requirements.txt

say "Python của giọng đọc (VoiceStudio/.venv-test, có torch: khoảng 2 GB)"
VPY=VoiceStudio/.venv-test/bin/python
[ -x "$VPY" ] || uv venv --python 3.12 VoiceStudio/.venv-test
"$VPY" -c 'import torch, faster_whisper, soundfile' 2>/dev/null || uv pip install --python "$VPY" -r studio/requirements-voice.txt

say "Model giọng (OmniVoice) và nhận chữ (faster-whisper small, medium): tải một lần"
HF_HUB_OFFLINE=0 "$VPY" - <<'EOF'
from huggingface_hub import snapshot_download
for repo in ('k2-fsa/OmniVoice', 'eustlb/higgs-audio-v2-tokenizer', 'Systran/faster-whisper-small', 'Systran/faster-whisper-medium'):
    print('  ', repo); snapshot_download(repo)
EOF

if [ "$VE" = 1 ]; then
  say "ComfyUI và model vẽ (animagine-xl-4.0, controlnet union): khoảng 10 GB"
  C="$ROOT/tools/ComfyUI"
  mkdir -p tools
  [ -d "$C" ] || git clone --depth 1 https://github.com/Comfy-Org/ComfyUI.git "$C"
  [ -x "$C/.venv/bin/python" ] || { uv venv --python 3.12 "$C/.venv"; uv pip install --python "$C/.venv/bin/python" -r "$C/requirements.txt"; }
  fetch() { # đích, url, sha256
    [ -f "$1" ] && { echo "  đã có $(basename "$1")"; return; }
    echo "  tải $(basename "$1")"
    mkdir -p "$(dirname "$1")"
    curl -L --fail -C - -o "$1.part" "$2"
    echo "$3  $1.part" | shasum -a 256 -c -
    mv "$1.part" "$1"
  }
  fetch "$C/models/checkpoints/animagine-xl-4.0-opt.safetensors" https://huggingface.co/cagliostrolab/animagine-xl-4.0/resolve/main/animagine-xl-4.0-opt.safetensors 6327eca98bfb6538dd7a4edce22484a1bbc57a8cff6b11d075d40da1afb847ac
  fetch "$C/models/controlnet/controlnet-union-sdxl-promax.safetensors" https://huggingface.co/xinsir/controlnet-union-sdxl-1.0/resolve/main/diffusion_pytorch_model_promax.safetensors 9fae2e50cb431bfcbe05822b59ec2228df545ef27f711dea8949e9f4ed9f7cdc
else
  echo "Bỏ qua ComfyUI (--khong-ve)."
fi

[ -f .env ] || cp .env.example .env

say "Kiểm tra lại toàn bộ"
cd studio && npm run doctor || true
echo
echo "Xong. Hướng dẫn: README.md (dạng đi phố: docs/dang-doi-thuong.md, dạng chibi 3D: docs/dang-chibi-3d.md)."
