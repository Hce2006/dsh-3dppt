# 通用踩坑库

> 全部来自真实项目。每一条都对应一次「以为对了但没对」的经历。

## 一、单位与数值

### 1.1 EMU 当英寸用（最致命）

python-pptx 的 `Inches(5.28)` 返回 **4828032 EMU**，不是 5.28。

```python
# 错：传进来的 w 已经是 EMU，又 Inches 一次
def draw(x, y, w):
    tb = add_textbox(Inches(x), Inches(y), Inches(w))  # w 变 48 万英寸

# 对：内部统一用英寸，只在调用时转换
def draw(x, y, w_in):
    tb = add_textbox(Inches(x), Inches(y), Inches(w_in))
```

**症状**：文字跑到画布外，或整页文字挤成一点。
**教训**：**函数边界处必须明确单位**。变量名带 `_in` / `_emu` 后缀。

### 1.2 字号估算换行数不准

按字符数算行数，中文和英文混排必然错。

```python
# 错：所有字符按 1em 算
lines = ceil(len(text) / (width / font_size))

# 对：区分字符宽度
def char_em(ch):
    if ord(ch) > 0x2E80: return 1.0        # CJK
    if ch in ' il.,': return 0.32          # 窄字符
    if ch.isupper(): return 0.62
    return 0.55

# 还要给英文单词留余量（不能断词换行）
per_line = width * 0.88 * 72 / font_size
```

**症状**：表格行高不够，文字压住下一行。

### 1.3 行高写死

```python
# 错：固定 0.36 英寸行高
y += 0.36

# 对：按实际折行数算
h = n_lines(value, width, font_size) * font_size * 1.32 / 72
y += h + 0.13
```

---

## 二、CSS 与布局

### 2.1 类名撞车

```css
/* 横幅条的高度类 */
.band.b1 { flex-grow: 32 }

/* 底部按钮的类 */
.go .b1 { background: var(--accent) }
```

结果：前两条横幅的背景被按钮样式覆盖。

**教训**：新增类名前 `grep` 一遍全文件。

### 2.2 旧规则没删，ID 优先级压过新规则

```css
/* 旧的（忘了删） */
#intro { background: var(--accent); padding: 0 6vw; }

/* 新的 */
.cover { background: var(--paper); }
```

`#intro` 是 ID 选择器，优先级高于 `.cover` 类 → 蓝底和内边距都还在，横幅只占中间，两边露蓝。

**症状**：看着像布局 bug，其实是旧背景透出来。
**教训**：**改一套 UI，先把被替换掉的整段选择器删干净。**

### 2.3 `aspect-ratio` 撑破容器

```css
/* 错 */
.img-wrap { aspect-ratio: 16/9; }
```

图片网格里用 `aspect-ratio`，父容器高度不确定时会撑破。

```css
/* 对：固定高度 */
.img-wrap { height: 26vh; }
.img-wrap img { width: 100%; height: 100%; object-fit: cover; }
```

### 2.4 `align-self: end` 让图片滑到底

```css
/* 错 */
.grid { display: grid; }
.img { align-self: end; }   /* 图片贴底，压住分页组件 */
```

**对**：用 `align-items: start`，图片自然贴顶。

### 2.5 字号只用 vw，16:9 屏溢出

```css
/* 错 */
.title { font-size: 7vw; }

/* 对：双约束 */
.title { font-size: min(7vw, 12vh); }
```

16:9 屏高度只有宽度的 56%，只用 vw 在大屏上会超高。

### 2.6 中文大标题不 `nowrap`

```css
/* 诗句会断成「君问归期未 / 有期，」 */
.poem-line { font-size: 5.6vw; }

/* 对 */
.poem-line { font-size: 5.6vw; white-space: nowrap; }
```

---

## 三、Three.js

### 3.1 用 ES module 导致 file:// 打不开

```html
<!-- 错：file:// 下被 CORS 拦 -->
<script type="module">
  import * as THREE from './three.module.js';
</script>

<!-- 对：UMD 全局 -->
<script src="assets/three.min.js"></script>
<script> /* 直接用 THREE */ </script>
```

**教训**：任何要「双击打开」的页面，**不能用 ES module**。

### 3.2 版本 API 改名

r128 是 `BufferGeometryUtils.mergeBufferGeometries`，
后续版本改成 `mergeGeometries`。

**教训**：锁定版本，并在代码注释里写明版本。

### 3.3 初始化失败导致全页失效

```js
// 错：WebGL 拿不到就抛异常，后面的事件绑定全部跳过
function init() {
  buildScene();              // ← 这里抛了
  addEventListener(...);     // ← 全都不执行
  btn.onclick = ...;         // ← 全都不执行
}

// 对：3D 失败降级，核心交互不受影响
function init() {
  try {
    buildScene();
    HAS3D = true;
  } catch (e) {
    HAS3D = false;
    showFallbackBanner(e.message);
  }
  addEventListener(...);     // ← 照常执行
  btn.onclick = ...;
}
```

**症状**：页面看着正常，但点什么都没反应。
**教训**：**任何第三方库初始化都要 try/catch，核心交互和重资源解耦。**

### 3.4 金属材质发黑

`MeshStandardMaterial` 的 `metalness` 高时，必须有 `scene.environment`，
否则金属反射不到东西，渲染成死灰。

```js
// 用发光面搭简易摄影棚
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(envScene).texture;
```

### 3.5 物件被不透明材质盖住

窗内人影放在窗纸后面，窗纸 `opacity: 0.86` → 人影看不见。

**修法**：影子移到窗纸前面（z 更大），并 `depthTest: false`。

### 3.6 相机距离算法对扁平物体失效

按包围球半径算距离，对扁平模块（如 22×1.6×1.6 的电源轨）会严重高估 → 模块只占画面 6%。

**对**：按包围盒 8 个角在相机右/上轴的**真实投影宽高** + 可见区视场角反推。

---

## 四、内容与逻辑

### 4.1 交叉引用全错

「见 4.5 节」但根本没有 4.5 节。
「见表 4-1」但表 4-1 不存在。

**症状**：读者翻不到，立刻失去信任。
**教训**：**写完必须全文搜一遍「X.Y 节」「图 X-Y」「表 X-Y」，逐个确认存在。**

### 4.2 图号缺号

正文引用了图 3-2，但只插了图 3-1 和图 3-3。

**排查方法**：按文档顺序列出所有图注，看编号是否连续。

### 4.3 数字前后不一致

第 3 页写「六路全部在线」，第 8 页写「5 路正常」。

**教训**：所有数字集中维护在一处，改一次全改。

### 4.4 编造数据

最严重的错误。没有的数据必须写「暂无」或「未验证」。

---

## 五、交付

### 5.1 多文件结构，用户只发一个文件

```
project/
  index.html          ← 用户只发了这个
  assets/three.js     ← 对方收不到
```

结果：白屏。

**教训**：**凡是带 `assets/` 的交付，必须额外出一个单文件版。**

### 5.2 内联时 `</script` 提前结束

库代码里如果有 `</script>` 字符串，内联到 `<script>` 标签里会让 HTML 解析器提前结束。

```python
code = code.replace('</script', '<\\/script')
```

### 5.3 只测 happy path

「我这台机器上好的」≠「对方那里好的」。

**教训**：涉及别人环境的 bug，必须**模拟对方的失败条件**去测：
- 拿不到 WebGL → 造一个会抛异常的桩
- 字体缺失 → 用最小字体栈
- 网络断开 → 断网跑

---

## 六、验证方法

### 6.1 只读代码不截图

代码里坐标算对了，画出来可能：
- 单位错，跑到画布外
- 折行，压住下一行
- 遮挡，装饰压住标题
- 连线穿过方框

**教训**：**每一页填完，截图看一眼。** 肉眼一次能发现的问题，读代码要查半小时。

### 6.2 几何检查只查一维

```python
# 错：只比较垂直区间，把「左右并排」误报成重叠
if abs(a_top - b_top) < threshold: overlap()

# 对：二维判断
ox = min(a_right, b_right) - max(a_left, b_left)
oy = min(a_bottom, b_bottom) - max(a_top, b_top)
if ox > 0.03 and oy > 0.03: overlap()
```

### 6.3 断言凭感觉写

我写错过两次：
- `typeof BufferGeometryUtils === 'object'`（实际 class → function）
- 合并顶点数 `=== 24`（实际两个 Box 是 48）

**教训**：**写断言前先查文档或先打印实际值**，不要凭印象。

### 6.4 索引偏移

进度条 index 2 对应第 2 步，但如果第 0 步是「开场」，那 index 2 是第 3 个模块。

**教训**：写断言前先确认索引从几开始。

---

## 七、流程图与 SVG

### 7.1 连线穿过方框

代码里坐标是对的，但线从 A 到 B 的直线穿过了中间的 C 框。

**修法**：改成折线，走框之间的空隙。

### 7.2 箭头方向别扭

回环线从左边绕过去，箭头却指回上方，看起来像「倒回去」。

**教训**：**连线的视觉方向要和阅读方向一致。** 从左到右、从上到下。

### 7.3 「AI 味」配色

蓝/黄/红三色语义填充 + 渐变 + 粗边框 + 圆角过大 = 一眼 AI。

**修法**：
- 单色（`#2f2f2f`）
- 细线（1.8px）
- 小圆角（rx=10）
- 白底无填充
- 大量留白

---

## 一句话

> **能跑通 ≠ 对了。看一眼再说。**
