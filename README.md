# 内在罗盘 · 九型人格 × ACGN 档案

在线体验：**[https://hurricane0698.github.io/self-compass/](https://hurricane0698.github.io/self-compass/)**

一份中文九型人格自我探索与同好娱乐网站。主测 54 题，可选附加题 18 道本能偏好 + 3 道二次元番外情境彩蛋。零构建、纯静态原生 ES Module，答题与计分全部在浏览器内完成，直接支持 GitHub Pages 部署。

## 特性

- **完整九型体系**：计算主型（1–9）、侧翼（如 `5w4`）、三型组合（Tritype，如 `531`）与 27 种本能亚型（`sp / so / sx`），保留同分与 2 分以内对照提示。
- **美术馆展签 × 盖洛普矩阵视觉**：三中心功能色编码（心中心绯红 / 脑中心绀蓝 / 腹中心森绿）、双粗细人格展签、7 章深度长报告、正向高光动漫角色对照。
- **彩蛋与分享玩法**：
  - 附加题解锁本能「表里世界线」与隐藏称号/道具掉落；
  - 连点右上角编号 3 次或点击按钮触发「压力黑化态（退化箭头）」黑色幽默反色彩蛋；
  - 纯前端 Canvas 导出高清 `900×1200`（3:4）展签式 PNG 档案卡，支持原生矢量 A4 排版一键「保存 PDF 报告」，以及 `#r=` URL Hash 好友双人羁绊对照。

## 本地预览

在此目录运行：

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

在浏览器打开 `http://127.0.0.1:8000/`（首页支持一键「预览 5 号示例报告」）。

## 发布到 GitHub Pages

1. 将本目录文件推送到仓库 `main` 分支根目录，保留 `assets/` 和 `.nojekyll`。
2. 在仓库 **Settings → Pages** 选择 **Deploy from a branch** → `main` / `/(root)`，保存即可。

## 许可与素材说明

- 本项目**源代码与原创文案**采用 **MIT License** 开源。
- `assets/characters/` 目录下的 54 位动漫角色图（通过公开 AniList / Bangumi 资料接口整理）版权归各自原动画制作委员会及版权方所有，仅用于非商用同好娱乐与性格特质对照，**不适用 MIT 再授权**；如用于商业项目，请先替换为自有授权素材。
- 原创画册墨稿展板仍保留在 `assets/plates/` 中作为纯 MIT 可选备用素材。

## 理论与设计参考

- 理论框架与 ACGN 角色案例启发自[砺以锋《九型人格与 ACGN 理论指南》](https://mp.weixin.qq.com/s/rLeJXisI3vLS79pYv0suJQ)。
- 数据矩阵与阅读节奏参考 [Gallup CliftonStrengths](https://www.gallup.com/cliftonstrengths/en/252137/home.aspx) 与 16Personalities 分章结构；展签排布与单点色彩克制参考日系美术馆画展网页设计。
