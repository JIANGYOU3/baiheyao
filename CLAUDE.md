# 白鹤谣：石鱼镇江

Q 版国风塔防游戏，PC 网页端 Demo。原生 HTML/CSS/JavaScript + Canvas 2D，无框架、无后端、无构建步骤。

## 技术栈

- HTML5 Canvas 2D（全部游戏渲染）
- Vanilla CSS（无预处理器）
- Vanilla JavaScript ES6+（无 transpiler）
- 零依赖，无包管理器

## 文件地图

| 文件 | 用途 |
|------|------|
| `index.html` | 页面结构、UI 壳 |
| `style.css` | Q 版国风视觉、横屏响应式布局 |
| `game.js` | 游戏核心：状态、分层渲染、波次、战斗逻辑 |
| `assets.js` | imageKey 清单、图片预加载、几何占位绘制 |
| `GAME_DESIGN_DOC.md` | 完整游戏设定文档，分阶段实现 |
| `ART_STYLE.md` | 画风规范：色彩、透视、尺寸 |
| `assets/` | PNG 素材，按类型分目录（见 `assets/CLAUDE.md`） |

## 运行方式

```
python -m http.server 8080
# 或直接双击 index.html 用浏览器打开
```

访问 `http://localhost:8080`，无需构建步骤。

## 关键约束

- 画布尺寸 1280×720，上帝俯视视角
- 素材缺失时必须回退到 Canvas 几何占位，游戏不能因缺图而崩溃
- 单位锚点：底部中心；地块锚点：中心
- 当前目标：可运行、可展示的 Demo，不是完整商业游戏
- 分阶段实现，不要一次性重构全部系统
- 不做手机端适配

## Git 工作流

- **每次任务性代码修改后**：新建 commit，中文 commit message 描述改动内容
- **项目可提交到远程时**：使用 `git pushboth`（同时推送到 github 和 cnb 两个 remote）
- 除非明确要求，否则不 amend commit

## 子目录指南

- `assets/CLAUDE.md` — 素材目录结构和尺寸规范，修改素材时读取
- `GAME_DESIGN_DOC.md` — 完整游戏设定，涉及新功能或机制变更时读取
- `ART_STYLE.md` — 色彩、透视、画风规范，做视觉改动时读取
