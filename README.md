# SettingsLayer

**0.2.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Combine editor settings and check which layer supplied each value.

[**Download SettingsLayer.html**](https://github.com/xytlx/SettingsLayer/releases/latest/download/SettingsLayer.html) · [All downloads](https://github.com/xytlx/SettingsLayer/releases/latest) · [Chinese guide](README.zh-CN.md)

![The SettingsLayer workspace using demonstration data](docs/preview.png)

## Getting started

Save **SettingsLayer.html** and open it in a recent desktop version of Edge or Chrome. The source ZIP is for developers. The interface starts in English. Switch to Simplified Chinese in the app. If local preference storage is unavailable, the switch works for the current session.

1. Expand **editor.tabSize** in the sample to compare team and project values. The lower source takes priority unless you keep a specific value or exclude a key.
2. Choose **Use my files** to start with a settings object. Add sources and reorder them. Objects merge by key and arrays are replaced. Review conflicts, then preview the JSON.
3. Back up your original and choose **Export settings.json**. The app never writes to your editor. Inspect the output manually, including paths and commands. Automatic detection can miss private data.
4. **Save plan** is for private backup only. Plans contain original source text, disabled layers, comments and excluded entries. Keep them off public repositories. Reopen a plan and replace a source file to update the merged result.

The result is a proposed file. VS Code can apply additional scopes, extension settings and policies. Use trusted configurations only.

## Verification and support

The latest release provides the downloadable files and SHA256SUMS.txt. Keep the old version and export important data before upgrading. Check the new copy before retiring the previous one. For bug reports, include a small synthetic example and the app version. Never post private files or credentials.

[Build and test](docs/verification.md) · [Release notes](CHANGELOG.md) · [Rights and credits](RIGHTS.md) · [MIT license](LICENSE)
