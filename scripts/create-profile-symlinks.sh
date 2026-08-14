#!/bin/bash

# 为 DSH profiles 创建所有必要的符号链接
# 这个脚本解决了沙盒环境中无法创建符号链接的问题

set -e

DSH_HOME="/Users/libi/.dsh-desktop"
PROJECT_DIR="/Users/libi/Desktop/t1/dsh-desktop"
PROFILES_NODE_MODULES="$DSH_HOME/profiles/node_modules"

echo "🔗 创建 DSH profiles 符号链接..."

# 确保目标目录存在
mkdir -p "$PROFILES_NODE_MODULES/@deepseek-ai"

# 1. 链接所有 @deepseek-ai 包
echo "  链接 @deepseek-ai 包..."
cd "$PROJECT_DIR/node_modules/@deepseek-ai"
for pkg in */; do
    pkgname="${pkg%/}"
    # 跳过符号链接，只处理真实目录
    if [ -d "$PROJECT_DIR/node_modules/@deepseek-ai/$pkgname" ] && [ ! -L "$PROJECT_DIR/node_modules/@deepseek-ai/$pkgname" ]; then
        ln -sf "$PROJECT_DIR/node_modules/@deepseek-ai/$pkgname" "$PROFILES_NODE_MODULES/@deepseek-ai/$pkgname"
    fi
done

# 2. 链接所有其他顶级包
echo "  链接其他依赖包..."
cd "$PROJECT_DIR/node_modules"
for pkg in */; do
    # 跳过 @scoped 包（已经处理过了）和 .bin
    if [[ "$pkg" != @* ]] && [[ "$pkg" != .bin ]]; then
        pkgname="${pkg%/}"
        ln -sf "$PROJECT_DIR/node_modules/$pkgname" "$PROFILES_NODE_MODULES/$pkgname"
    fi
done

# 3. 链接 @scoped 包（除了 @deepseek-ai）
echo "  链接其他 @scoped 包..."
for scope in @*/; do
    scopename="${scope%/}"
    if [[ "$scopename" != "@deepseek-ai" ]]; then
        mkdir -p "$PROFILES_NODE_MODULES/$scopename"
        cd "$PROJECT_DIR/node_modules/$scopename"
        for pkg in */; do
            pkgname="${pkg%/}"
            ln -sf "$PROJECT_DIR/node_modules/$scopename/$pkgname" "$PROFILES_NODE_MODULES/$scopename/$pkgname"
        done
        cd "$PROJECT_DIR/node_modules"
    fi
done

echo "✅ 所有符号链接已创建！"
echo "   总数: $(find "$PROFILES_NODE_MODULES" -type l | wc -l) 个符号链接"
