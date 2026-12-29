# 素描结构动画工坊交接

本轮从 `58e1ded` 开始，工作在本地 `main`。画纸和布局见 `efca1ab`，青椒减法和画室切换见 `ec50314`。未推送或发布。

## 最快验收

直接打开 [index.html](index.html)，或运行 `node scripts/build-standalone.js` 后双击 `dist/Sketch-Studio-Standalone.html`。离线包和本地检查截图由 Git 忽略。

1. 选「青椒 → 减法 · 削外形」。第三步把水平截面从中部移向底部，观察左图按原框方向测得的宽、深变化。转动模型，截面随方位转动，百分比应保持不变。
2. [第六步透视示例](index.html#lesson=pepper&method=subtract&step=6&projection=perspective&marks=1&slice=0.68)打开「共面四点」。在正投影和透视之间切换，比较蓝框同组棱线。点「平视截面」，看引线脚下的四个点落到同一直线上。此操作只对齐一次，再移动截面会离开当前视点高度。
3. [二维减法第三步](index.html#lesson=pepper&method=subtract&mode=2d&step=3)比较红色上角与绿色下角。关掉「削去的空白」看切线，再到第五步找切线无法描述的凹口。最后一步左右小图对照圆和折线。
4. 用 Ctrl 或 ⌘ 加滚轮指向局部放大，拖动平移，点「拖动平移」切换旋转。切换专注或改变窗口尺寸，视野中心和参考网格应保持一致。手机放大后可松开一指继续平移。

## 实现与边界

- `study-desk.js` 用未缩放画纸的宽高归一化偏移。画纸和 SVG 网格共用变换。缩放到边缘时优先约束边界，避免露底。`app.js` 管理多点捕获、操作模式和相机更新。`study-desk.css` 在宽 560–980、高不超过 540 CSS 像素时采用左右布局。
- `lessons-geo.js` 以真实灭点决定射线斜率，只画纸内段。文字避让按实际字宽、形体包围盒和已放置文字求解。画室的媒体查询会核对当前模式，避免重复取消渲染。
- `sphere-studies.js` 的 fruitPoint 给加法和减法提供同一成品果身。减法保留果萼、果柄作参照。两种演示的显示倍率不同，减法按包围框外接球和透视相机距离留出旋转余量。
- `pepper-carving.js` 在成品离散顶点上取支撑平面，沿固定射线逐步收紧。最后一步单独收进凹沟。网格是离散近似，平面交棱在采样点之间会略圆。截面由同一三角网格和平面相交得到。A–D 取水平半轴和截面的最外侧交点。实虚线按面朝向和深度缓冲判定，轮廓交界处可能受像素采样影响。
- 正投影平视时俯仰角为零。透视相机绕原点旋转，距离为 D，截面高度为 h，平视时俯仰角为 asin(h/D)。青椒透视允许竖棱收敛。几何课仍用保持竖棱竖直的两点透视。共面不意味着纸面等高，也不能仅凭投影共线证明空间共面。
- 二维练习按原稿曲线采样生成支撑线和外侧留白，与三维按教学阶段配对，不能逐像素叠合。`study-session.js` 分开保存四种进度。旧青椒链接默认加法，减法链接使用 `method=subtract`，可带 `mode=2d`、`projection=perspective`、`slice`、`marks=1`。分享不包含临时缩放和图层显隐。

## 验证

本机全部 JavaScript 语法检查、17 项 Node 测试、Chrome HTTP 和 file 协议端到端检查均通过。覆盖射线方向、切削嵌套、截面闭合、共面投影、进度、分享、双指接续、缩放锚点、布局和导出。浏览器测试使用 Playwright Core 与本机 Chrome。复测时需确保 Node 可找到 playwright-core 或 playwright。

```sh
for f in *.js scripts/*.js tests/*.js; do node --check "$f" || exit 1; done
node --test tests/*.js
node scripts/build-standalone.js
node scripts/e2e.js
```

没有用实体手机、Apple Pencil 或 Safari 测试。下一轮优先在真机检查纵向滚动与双指捏合的切换，以及横屏工具栏在浏览器地址栏展开时的可达性。默认没有增加运行依赖。
