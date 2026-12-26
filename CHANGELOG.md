# Release history

## 0.2.0 · 2026-12-26

- A new desktop layout for SettingsLayer with clear actions, keyboard focus and support for both English and Simplified Chinese.
- English on first launch, with a local preference where available.
- Updated packaging, verification instructions and demonstration screenshots.

## Earlier releases

### v0.1.1 · 2026-12-21

补充[权利与来源说明](RIGHTS.md)，复核发布附件中的许可声明。

# 版本记录

## 0.1.0

首个本地发行版。提供无需安装的离线 HTML 与完整源码包。

- 支持从文件或粘贴内容读取 JSONC，按行、列显示语法和重复键错误。
- 可切换、排序、替换来源，展开设置查看各层原值，按来源保留、排除或恢复优先级，支持撤销和重做。
- 支持明文私人方案（格式 SettingsLayer/1）和独立的 settings.json 导出。默认从结果中排除疑似隐私项。
- 已知限制、适用环境和核验办法见 [README](README.md) 与 [测试记录](TESTING.md)。

升级时保留当前 HTML 与私人方案副本，在新版中尝试打开副本。需要回退时重新打开旧 HTML 和旧方案。若已手动改动 VS Code 设置，使用自己的原件备份还原。
