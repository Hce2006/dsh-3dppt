# 看不见图时怎么验证

> 问题：能读图的模型很少。大多数时候 AI 只能读代码，读不了截图。
> 但「代码里算对了不代表画出来对」——这是 deck 制作最真实的失败模式。

这份文档给三套替代方案，按可靠性排序。

---

## 为什么不能只靠代码

我踩过的，全是「代码看着对、画出来错」：

| 现象 | 代码里 | 实际 |
|---|---|---|
| 文字跑到画布外 | 宽度 5.28 英寸 | 单位混用，文本框 48 万英寸 |
| 表格文字压行 | 每行 0.36 英寸 | 中文折两行 |
| 连线穿过方框 | 坐标正确 | 直线穿过了中间的框 |
| 两边露蓝 | 新规则 `.cover` 白底 | 旧 `#intro` ID 选择器还在，优先级更高 |
| 图片堆到底部 | `align-self: end` | 压住了分页组件 |

**这些靠读代码查不出来。**

---

## 方案一 · 把视觉问题转成可测量的数字（首选）

写一个脚本，把截图当数据算，输出文字诊断。

### 核心思路

**先识别底色，再判断内容。**

不能用「平均亮度」当指标 —— 白底极简 deck 平均亮度 253，内容只占 1%，所有基于全图统计的指标都会误报。

```python
def detect_background(rgb):
    """取四周边缘的众数当底色。

    ★ 必须取边缘 —— 内容多的时候全图众数会变成内容色。
    """
    h, w = rgb.shape[:2]
    band = max(2, int(min(h, w) * 0.03))
    edges = np.concatenate([
        rgb[:band, :, :].reshape(-1, 3),
        rgb[-band:, :, :].reshape(-1, 3),
        rgb[:, :band, :].reshape(-1, 3),
        rgb[:, -band:, :].reshape(-1, 3),
    ])
    q = (edges // 8 * 8).astype(int)
    return np.array(Counter(map(tuple, q)).most_common(1)[0][0])
```

### 能可靠查出的五件事

| 检查项 | 算法 | 判据 |
|---|---|---|
| **空白页 / 没渲染** | 内容覆盖率（和底色差异大的像素占比） | < 0.15% 报警 |
| **文字看不清** | 内容对底色的 WCAG 对比度 | < 3:1 报警，< 4.5:1 提示 |
| **深色页没亮点** | 深色底时内容的最高相对亮度 | < 0.08 报警（主体没渲染） |
| **内容挤成一团** | 内容包围盒的宽高跨度 | 宽高都 < 25% 报警 |
| **各页不一致** | 跨页比底色 / 覆盖率 / 细节密度 | 主题不同 / 覆盖差 > 12% 报警 |

### 对比度要这样算

```python
def content_contrast(rgb, mask, bg):
    """内容对底色的对比度 —— 这才是「能不能看清」的真实指标。"""
    bg_rl = float(rel_luminance(bg))
    c_rl = rel_luminance(rgb[mask])
    # 深色底 → 内容该是亮的（取高分位）
    # 浅色底 → 内容该是暗的（取低分位）
    fg_rl = float(np.percentile(c_rl, 85 if bg_rl < 0.5 else 15))
    return contrast_ratio(bg_rl, fg_rl)
```

**不要用「全图最亮 vs 最暗」** —— 白底页面 95% 分位也是白的，会算出 1.0:1 这种荒谬结果。

### 实测效果

用 `3dppt` 的最小示例（4 页白底极简 deck）：

```
共 4 页：0 个问题，0 个提示
  全部通过
```

用人为构造的故障图：

```
[blank.png] 几乎空白（内容仅占 0.00%）—— 内容可能没渲染
[blank.png] 几乎是纯色页 —— 内容可能没渲染
[dark.png]  文字对比度不足（1.3:1，正文需 ≥ 4.5:1）—— 看不清
[dark.png]  深色页面里没有任何亮点 —— 主体或文字可能没渲染出来
⚠ 同时存在深色页和浅色页 —— 主题不统一
```

**零误报 + 故障全中。**

### 这个方案的已知局限

**不要试图检测「元素被裁切」。** 我试了三种判断依据（覆盖比例、占用行列数、边带厚度），全部失败：

- 进度条 1px 厚但横跨 100% 宽 → 误判为「内容贴边」
- 背景色块本来就该铺满 → 误判为「溢出」
- 全幅图贴边是设计意图

**这类问题只能靠 DOM 量测**（见方案二），不能靠像素。

工具：`assets/visual-audit.py`

```bash
python visual-audit.py shots/*.png
python visual-audit.py a.png --compare b.png
python visual-audit.py shots/*.png --json report.json
```

---

## 方案二 · DOM 量测（网页 deck 首选）

截图之前，先在浏览器里量。这比像素分析精确得多。

### 能查的

```js
// 1. 越界
const out = [...document.querySelectorAll('.slide.on *')]
  .filter(el => {
    const r = el.getBoundingClientRect();
    return r.width > 2 && r.height > 2 &&
           (r.left < -2 || r.top < -2 ||
            r.right > innerWidth + 2 || r.bottom > innerHeight + 2);
  });

// 2. 二维重叠（必须两个方向都判断）
//    只比垂直区间会把「左右并排」误报成重叠
const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
if (ox > 3 && oy > 3) → 真重叠

// 3. 字号下限
if (parseFloat(getComputedStyle(el).fontSize) < 16) → 太小

// 4. 页码连续、data-id / data-note 齐全
```

### 优势

- **精确到像素**，没有误报
- 能拿到元素的 class 和文字内容，直接指出「哪个元素」
- 不依赖视觉模型

### 局限

- **只能查几何，查不了观感**（丑不丑、平衡不平衡）
- 需要能跑浏览器

工具：`assets/verify.js`

```bash
node verify.js http://localhost:8080/index.html
node verify.js http://localhost:8080/index.html --shots
```

---

## 方案三 · 把图交给能看图的人（最后手段）

如果前面都做了，还需要「看一眼整体观感」：

1. **让用户看** —— 最直接。把截图路径给用户，说清楚「我需要你确认什么」
2. **多模型交叉** —— 用一个能看图的模型只做视觉判断（不看代码）
3. **打印成 PDF/图片清单** —— 有时并排看缩略图就能发现节奏问题

**关键：说清楚要对方看什么。**

```
❌「你看下这个 deck 怎么样」
✅「第 3 页和第 5 页，帮我确认：标题有没有压住木屋？
    两个人影看起来像人还是像两块黑方块？」
```

---

## 推荐流程

```
① 写代码
    ↓
② DOM 量测（verify.js）—— 抓越界、重叠、字号
    ↓
③ 截图
    ↓
④ 像素诊断（visual-audit.py）—— 抓空白页、对比度、深色页没亮点
    ↓
⑤ 交给用户看观感 —— 说清楚要确认什么
```

**②③④ 全自动，⑤ 才需要人。**

大部分问题在 ② 就拦住了。

---

## 诚实原则

做不完美的事，要说出来。

交付时这样写：

```
✅「DOM 量测通过：0 越界、0 重叠、字号全部 ≥ 16px。
   像素诊断通过：4 页全部通过。
   视觉观感未验证 —— 我读不了图，需要你看一眼第 3 页和第 5 页。」

❌「已完成，所有检查通过。」
```

**「什么没检查」和「检查了什么」一样重要。**
