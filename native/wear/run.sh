#!/bin/bash
set -eu
cd "$HOME/.local/share/countrygate/wear5"
case "$1" in tee|jacket) ;; *) exit 2;; esac
case "$2" in 512|640) ;; *) exit 2;; esac
export LD_LIBRARY_PATH="$PWD/nvidia/cuda_runtime/lib:$PWD/nvidia/cublas/lib:$PWD/nvidia/cudnn/lib:$PWD/nvidia/cuda_nvrtc/lib:/usr/lib/wsl/lib"
exec flock -E 73 -w 8 .wearlock ./cg-live "$2" "presets/$1.safetensors" live
