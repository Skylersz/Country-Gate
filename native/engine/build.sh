#!/usr/bin/env bash
# LocAvatar modifications are subject to ../wear/LocAvatar-BUSL-1.1.txt
set -euo pipefail
cd "$(dirname "$0")"
: "${CUDA_HOME:?Set CUDA_HOME}" "${CUDNN_ROOT:?Set CUDNN_ROOT}"
export PATH="$CUDA_HOME/bin:$PATH"
rev=1f337ec5953494670fff26b1bcb35efd1fc969ae
if [ ! -d locavatar ]; then
  git clone --filter=blob:none --no-checkout https://github.com/locraftapp/locavatar.git locavatar
  git -C locavatar checkout --detach "$rev"
fi
test "$(git -C locavatar rev-parse HEAD)" = "$rev"
mkdir -p fast
cmake -S locavatar/engines/nvidia/wearact/native -B build -G Ninja \
  -DCMAKE_BUILD_TYPE=Release -DCMAKE_CUDA_ARCHITECTURES=89 \
  -DCUDAToolkit_ROOT="$CUDA_HOME" -DLOCAVATAR_CUDNN_ROOT="$CUDNN_ROOT" \
  -DCMAKE_CXX_FLAGS="-ffile-prefix-map=$PWD=." -DCMAKE_CUDA_FLAGS="-Xcompiler=-ffile-prefix-map=$PWD=."
cmake --build build --target wearact_native_lib -j 3
python3 live.py
python3 optimize.py
g++ -std=c++20 -O3 -DNDEBUG -ffile-prefix-map="$PWD"=. \
  -I locavatar/engines/nvidia/wearact/native/src -I "$CUDA_HOME/include" -I "$CUDNN_ROOT/include" \
  fast/live.cpp fast/vae.cpp build/libwearact_native_lib.a -o fast/cg-live \
  -L"$CUDA_HOME/lib64" -L"$CUDA_HOME/lib" -L"$CUDNN_ROOT/lib" -L"$CUDNN_ROOT/lib64" \
  -lcudart -lcublas -lcublasLt -l:libcudnn.so.9 -lpthread -ldl
