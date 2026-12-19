# 花间衣铺 · V1.4

[💾 在线试玩（保留老存档）](https://huajian-studio-v11-orca.pig-ong.workers.dev/)　·　[👑 高配旗舰体验版（Lv.8 · 3 层满配）](https://huajian-studio-v11-orca.pig-ong.workers.dev/?showcase=1#f1a90000000000000000000000000003)　·　[🌱 初步开店体验版（Lv.1 从零开始）](https://huajian-studio-v11-orca.pig-ong.workers.dev/?starter=1#57a00000000000000000000000000001)　·　[V1.4 更新记录](docs/15-V1.4.md)

## V1.4 核心升级

1. **真实可走上的 3D 自动扶梯 & 可步入的 3D 玻璃观光电梯（告别按钮切换）**：
   - 大厅入口左侧落成 **3D 动态自动扶梯**，右侧落成 **3D 全景玻璃观光电梯**。
   - **自动扶梯**：人物走上地面金光踏板，扶梯梯级自动托载玩家第一人称丝滑上升/下降至目标楼层（1F ↔ 2F ↔ 3F）。
   - **玻璃观光电梯**：玩家走近电梯门自动滑开，步入玻璃轿厢后门自动关闭并平稳升降，抵达目标楼层开门走出，全程无需按钮点击。
2. **修复高配旗舰店顾客进店队列 + 全楼层热闹客流**：
   - 修复高配预设 `arrivals` 序列不足导致顾客未进店的问题，并在无损迁移中自动补足进店客流；2F/3F 上层亦同步增设逛店顾客实体。
3. **热闹繁华的春日商业街（真实邻店 + 10 位街边行人 + 缓行街车）**：
   - 走出店门可漫步整条商业街：紧邻左侧新增 **🏪 24H 晴空便利店**（货架饮料橱窗 + 户外自动贩卖机），紧邻右侧新增 **🥐 麦香法式面包房**（法式条纹雨棚 + 面包甜点窗景 + 户外阳伞茶座），街对面 5 间特色商铺（繁花花艺屋、街角手冲咖啡、仲夏冰激凌、慢时光书店、蜜糖甜品工坊）。
   - 街道新增斑马线、复古路灯、长椅、2 辆缓行马卡龙小车与 **10 位往来漫步的 3D 行人**。
4. **全面具象化视觉面板（排查并升级所有剩余文字弹窗）**：
   - 电梯蓝图升级为黄铜圆形呼叫键面板；打烊弹窗升级为卷帘门结算卡；店长手册升级为 6 格交互图鉴卡；结算日报增加图标与盈利印章；经营总览的队首顾客升级为带商品图与表情的卡片。

![V1.4 热闹旗舰大厅、3D扶梯电梯与顾客](showcase.png)

![V1.4 繁华春日商业街：24H便利店、麦香面包房与街边行人](street.png)

## 本地运行与测试

双击 `start.cmd` 或运行 `python server.py`，访问 [本机店铺](http://127.0.0.1:8774/)（持久化存档 `boutique-save.sqlite`）。
- `python -B -m unittest -v`（31 项回归）与 `node online/verify-game.mjs`
- `python verify_ui.py` / `python verify_fitting.py` / `python verify_private.py`

## 人靠衣装 M1
[当前开发与验收计划](docs/M1-plan.md) · [工程经验与回归案例](https://github.com/mlt519666/engineering-playbook/blob/main/cases/preview-reward-boundary.md)。旧版说明仅供历史参考。

### 商品图标验收
使用 Playwright 与 Edge 运行 python verify_catalog_icons.py，检查 280 个商品在统一主色下的 32 像素渲染冲突与重点品类。相似度仍需按款名分组目检，见[验收案例](https://github.com/mlt519666/engineering-playbook/blob/main/cases/preview-reward-boundary.md)。
