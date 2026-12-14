# 小说阅读器扩展

Chrome Manifest V3 扩展，面向本地 TXT 导入与连续阅读。

## 产品约束

- 保持本地阅读定位。引入在线抓取、新权限或远程依赖前确认需求。
- 阅读页固定护眼绿底（`#D8E2C8`）和黑字，书架与设置页沿用绿色系。保留单一主题。
- 维护左侧目录、右侧滚动阅读、进度恢复、语音朗读、繁简转换与自定义样式。
- 普通 TXT 与番茄导出格式均需兼容。保留段评、表情回退、书籍信息和简介展示。

## 技术约定

- 页面与后台使用原生 ES Modules。复用 `shared/`，避免在上传页面复制解析逻辑。
- `shared/parser.js` 负责章节识别与误匹配过滤，`shared/fanqie.js` 处理番茄格式。
- 书籍、设置、段评和进度经 `shared/storage.js` 向 `background/service-worker.js` 发送消息。
- 改存储时保护已有数据、旧版迁移与分层读取。改长书渲染时保留窗口化和滚动节流。
- 快捷键沿用 `pages/reader/shortcuts.js` 的 `SHORTCUTS` 和 `shouldIgnoreShortcut` 守卫。
  输入框、组合键、输入法组字、长按及模态窗口不应误触阅读快捷键。

## Codex 接续

- 变更前核对工作树与暂存区。阅读器按 [模块图](docs/reader.md) 定位，阶段状态见 [STATUS](STATUS.md)。

## 按需查阅

- 安装和使用见 [README](README.md)。默认设置以 `shared/constants.js` 为准。
- 接续历史工作时，如本地存在 `memory/my-novel-reader-refactor-status.md`，先查对应段落。
- 还原原脚本功能时，优先参考本地 `.temp/My-Novel-Reader-8.0.5-功能文档.md` 中的对照表，
  必要时定位 `.temp/My Novel Reader-8.0.5.user.js` 的相关实现。保留扩展已经确认的产品取舍。
- 本地参考资料可缺省。仅在产品边界、重要决策或验证方法变化时更新相应记录。

## 验证

- 纯逻辑改动运行相关测试。完整测试入口为 `npm test`。
- 界面变动在重载扩展后检查受影响的页面、键盘操作和焦点恢复。
- 存储变动用隔离样本检查旧数据迁移、重新打开后的进度与目录定位。
