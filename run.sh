#!/bin/bash

echo "Starting both services in parallel..."

# 加载 nvm 环境
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"

# 使用 Node.js v24.15.0
nvm use v24.15.0

# 或者直接设置 PATH（更可靠的方式）
export PATH="/home/nano/.nvm/versions/node/v24.15.0/bin:$PATH"

# 前端服务
(
  cd /home/nano/Vue/UAV_Vue || exit 1
  echo "Starting frontend from $(pwd)..."
  npm run preview -- --host --port 80
) &

# 后端服务
(
  cd /home/nano/Vue/UAV_Vue/backend || exit 1
  echo "Starting backend from $(pwd)..."
  node server.js
) &

wait
echo "Both services have stopped."