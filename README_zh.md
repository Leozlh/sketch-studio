<div align="center">

# 素描结构动画工坊 · Sketch Studio

**零依赖浏览器互动素描课：旋转 3D 体块、分步看起稿，再跟着笔触练习明暗**

[![在线体验](https://img.shields.io/badge/在线体验-打开浏览器即学-215f4c?style=for-the-badge)](https://leozlh.github.io/sketch-studio/)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![CI](https://github.com/Leozlh/sketch-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/Leozlh/sketch-studio/actions/workflows/ci.yml)
[![Zero-Dep Frontend](https://img.shields.io/badge/前端-原生零依赖%20JS-215f4c.svg)](index.html)

[🚀 在线体验](https://leozlh.github.io/sketch-studio/) · [English README](README.md) · [离线包下载](https://github.com/Leozlh/sketch-studio/releases) · [贡献指南](CONTRIBUTING.md)

<img src="https://leozlh.github.io/sketch-studio/docs/assets/demo-studio.webp" alt="素描结构动画工坊互动演示：3D 体块拆解、黑白石膏模式、实景画室排线与两点透视" width="900" />

</div>

---

六门中文互动素描课，无需账号、后端或安装依赖。直接访问[在线画室](https://leozlh.github.io/sketch-studio/)，或前往 [Releases](https://github.com/Leozlh/sketch-studio/releases) 下载单文件 **`Sketch-Studio-Standalone.html`**（或完整离线 ZIP）双击即可离线跟画。

## 课程一览

| 课程 | 试一试 | 直达链接 |
| --- | --- | --- |
| **青椒** | 在「加法 · 叠体块」和「减法 · 削外形」之间切换，对照截面与纸上留白 | [打开青椒课](https://leozlh.github.io/sketch-studio/#lesson=pepper&step=7) |
| **人脸** | 从颅球、下颌块到五官曲面，对照 12 步三维雕刻与二维起稿 | [打开人脸课](https://leozlh.github.io/sketch-studio/#lesson=face&step=12) |
| **几何静物** | 打开可旋转 3D 模型找切点，核对底座与圆柱共线前沿 | [打开几何静物课](https://leozlh.github.io/sketch-studio/#lesson=still-life&step=14) |
| **柱锥穿插** | 第 10 步把视距从 23 调到 12，观察椭圆长轴倾斜变化；第 18–23 步分六步练习明暗与投影 | [打开椭圆示例](https://leozlh.github.io/sketch-studio/#lesson=cone-cross&step=10&dist=12) |
| **方柱穿插** | 拖动画纸换视角，检查同组棱线如何收向左右灭点 VP1 / VP2 | [打开方柱穿插课](https://leozlh.github.io/sketch-studio/#lesson=geo-combo&step=5) |
| **割圆法** | 比较圆心投影与椭圆中心，再平视柱顶观察上圆压成一条线 | [打开割圆法课](https://leozlh.github.io/sketch-studio/#lesson=cut-circle&step=5) |

## 用青椒练位置和透视

1. 在青椒课里选「减法 · 削外形」。第一步先把果柄留在框外，比较果身的宽、高、深，再削竖棱、收底和切肩。蓝框在六步中保持不动。
2. 在第三步把截面从中间移到底部，比较左图的宽、深百分比。它们沿原框的两组边测量，不随观察角度改变。
3. 开启「共面四点」，在「正投影」和「透视」之间切换。A、B、C、D 等高，在纸上通常不等高。点「平视截面」观察四个点的投影排成一线，再移动截面看看发生了什么。
4. 点「二维画法」，比较肩部和果底的三角形留白。先画长切线，接着用短线细分，最后补上切线够不到的凹口。二维稿是独立练习，和三维模型按教学阶段对照。

加减法和二维、三维分别记进度。可在本地打开 [三维截面示例](index.html#lesson=pepper&method=subtract&step=6&projection=perspective&marks=1&slice=0.68) 或 [二维切角示例](index.html#lesson=pepper&method=subtract&mode=2d&step=3)。

## 跟当前画步学定位

在人脸和四门几何课点「定位分解」，或选中画纸按 **L**。它从当前步骤打开，点数字逐笔看，勾选「看整体」核对局部在整组里的位置。四门透视课可以在分解里单独调视角，退出后回到暂停的原稿。小屏用图下方的「调视角」或「调截面与视角」切换控制区。

| 从这里开始 | 先找什么 | 怎么检查 |
| --- | --- | --- |
| [几何静物第 2 步](index.html#lesson=still-life&step=2) | 延长底座前沿，过柱底圆心投影沿进深方向作线 | 交点 T 是这组摆放的前切点。再找纸上最低点 L，换角度看两点相差多远 |
| [方柱穿插第 3 步](index.html#lesson=geo-combo&step=3) | 先定入口，再沿横梁顶面的两条长棱穿过立柱 | 以出口底角的垂线复核被挡住的顶角 |
| [割圆法第 1 步](index.html#lesson=cut-circle&step=1) | 量连续三个角，从左右两边沿各自退线找第四角 | 用对角线交点找圆心投影，再比较近边切点与纸上边中点 |
| [柱锥穿插第 16 步](index.html#lesson=cone-cross&step=16) | 同一水平面切出锥截圆和横柱母线 | 移动截面。跟踪同端的 A、C 和另一端的 B、D，分别连成两圈 |
| [二维头像第 4 步](index.html#lesson=face&mode=2d&step=4) | 在眼窝内比出眼角，再从近眼内角吊垂线 | 用鼻底到下巴的高度复核嘴角。比例取自范画，画真人要重新量 |

点「自己试」会遮住底稿。点按或拖动，方向键微调，按回车核对。红点是落点，绿点是目标。偏离辅助线时，沿红色虚线先回到线上，再沿绿色实线找目标。点「修正」保留落点，点「清除」重新开始。前一点核对后，下一题会给出正确参照。偏差按核对时的分解图宽度计算。

### 旋转头像看等高点

打开[三维头像眼部截面](index.html#lesson=face&step=12&probe=eyes&projection=perspective&pitch=0.32)。左侧俯视图画出各体块的截线。模型上绿线表示可见部分，橙点取正中，蓝点在两侧对称取样，空心表示遮挡。切换眼部、鼻底和口部，把正投影与透视各试一次。上下拖动看纸面高差，点「平视截面」使三点落回一行。平视时切换截面会跟随高度，再点「恢复俯仰」即可返回。

## 先落点，再核对

点「绘画步骤」旁的「落点练习」，或在画纸上按 **P**。动画会暂停。点击或拖动落点，方向键微调，按住 Shift 加大步长。小屏可用四个箭头。按回车或点「核对位置」看红点与目标绿圈的差距。

- **对照定位**适用于六门课。青椒和人脸用二维成稿，几何课跟随当前相机。先看四边留白，再用前面落准的点检查高低和斜率。
- **截面还原**在三维青椒减法中出现。俯视图与当前模型用同一截面，两个蓝点标记原框同一角。核对时看橙色辅助线怎样穿过目标，白色虚线表示遮挡。可以回到主课调整切削进度、高度或视角再试。
- **透视推点**用独立的水平正方形练习补角、找中心、定内切圆切点、还原等高顶角。每轮四题，六种视角轮换。

可以切换练习、开关辅助格或重新落点。横向偏差按纸宽计，纵向按纸高计。小结按每题首次核对的直线距离占纸宽的百分比取平均。退出后清空练习记录，课程仍停在原处。

## 检查视点高度与圆心

四门透视课的「平视柱顶」把视点放到竖直圆柱顶面所在的水平面，再按一次恢复先前的高度。改变偏转角或视距时仍然平视。切换课程或重新打开链接后，恢复高度用该课默认值。

在[割圆法第 2 步](index.html#lesson=cut-circle&step=2&dist=7.2)，四边形对角线的交点 O 是空间圆心的投影。椭圆上下边界之间的中点高度对应椭圆中心 E。小图放大了竖向间距，拖动视距观察间距占椭圆高度的比例。第 5 步用同一倍率比较两个圆，读数是画面高度除以宽度。

## 视觉展示

<p align="center">
  <img src="https://leozlh.github.io/sketch-studio/docs/assets/comparison-3d-2d.png" alt="青椒与人脸三维体块拆解到二维画法对照" width="900" />
</p>

<p align="center">
  <img src="https://leozlh.github.io/sketch-studio/docs/assets/perspective-ellipse.png" alt="椭圆长轴剖面图与两点透视穿插结构" width="900" />
</p>

## 开始跟画

```sh
# 克隆仓库并本地启动（HTTP 模式会启用 Web Worker 后台计算光影）
git clone https://github.com/Leozlh/sketch-studio.git
cd sketch-studio
python3 -m http.server 8000 --bind 127.0.0.1
```

打开 [http://127.0.0.1:8000/](http://127.0.0.1:8000/) 即可使用。直接双击 `index.html` 离线打开时，会自动切回主线程计算，同样支持全部课程与导出功能。

- **跟画节奏**：点步骤看完成图，点「重看本步」单独循环，勾选「每步停笔」边看边画。柱锥课在 1× 速下提供 2 分 30 秒快速演示、10 分钟分步跟画和完整写生三档节奏。
- **辅助参考**。用「黑白石膏」观察明暗。按 `G` 切到「十字线」，点纸暂停并读出距左、距上各占整张纸宽高的百分比。选中画纸后用 Shift 加方向键微调，Home 回纸心。旋转模型时标记留在纸上，便于比较位置变化。退出十字线或切课会复位，导出不含网格。
- **手势与手机端**：双指捏合或 `Ctrl/⌘ + 滚轮` 围绕指尖或鼠标缩放。放大后单指平移，点「拖动平移」切换到旋转视角。点百分比或按 `0` 恢复全图。手机横屏时画纸和播放条左右并排。
- **快捷键**：`空格` 播放/暂停，`←` / `→` 切换步骤，`R` 重播，`F` 专注画纸，`G` 切换参考网格，`−` / `+` / `0` 缩放；选中画纸后可用方向键旋转视角或平移。
- **进度与分享**：进度保存在当前浏览器；分享按钮会生成带视角和步数的直达链接，不含本地记录。
- **高清导出**：二维课支持 2 倍尺寸 PNG 与矢量 SVG（内嵌程序纸纹）；三维体块课支持 1120 × 700 PNG 及内嵌位图 SVG。

## 验证与部署

使用支持内置测试运行器的 Node.js（Node 20+）在仓库根目录运行：

```sh
for f in *.js scripts/*.js; do node --check "$f"; done
node --test tests/*.js
node scripts/build-standalone.js
```

测试覆盖透视几何（1,464 组）、静物多视角（5,313 组）、柱锥测距与明暗、笔触时序、三维雕塑形体、学习进度、链接解析与静态资源引用完整性。

## 许可说明

本项目源代码（HTML、CSS、JavaScript 与 `pencil.svg`）采用 [MIT License](LICENSE) 开源。`assets/` 目录下的五张画室与手部参考图片仅用于本项目的画室演示视图，不随代码自动授予额外再分发许可；如需商业复用或再分发，请自行替换为明确授权的素材。
