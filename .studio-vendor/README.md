# `.studio-vendor/` — 工作区隔离第三方资源目录

本目录存放按 [CHARTER.md](../studio/CHARTER.md) 硬指令 #10 与 #13 引入的开源 Skill、工具、着色器参考与人物资产。

- **严格工作区隔离**：严禁向 `~/.gemini`、`~/.codex`、`npm -g` 或全局 Python 环境安装任何内容。
- **版本锁与许可合规**：克隆内容不直接提交至 git 历史；来源 URL、Commit SHA 与原始 `LICENSE` 统一登记于 [VENDOR-REGISTRY.md](../studio/VENDOR-REGISTRY.md) 与 `vendor.lock.json`。
