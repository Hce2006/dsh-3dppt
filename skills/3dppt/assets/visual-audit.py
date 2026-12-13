# -*- coding: utf-8 -*-
"""visual-audit.py · 把截图转成文字诊断报告

不依赖任何视觉模型。用纯计算回答这些原本要「看一眼」才知道的问题：

  · 画面是不是空白（内容没渲染）
  · 文字和底色的对比度够不够（能不能看清）
  · 内容是不是贴边了（可能被裁切）
  · 这一页比别页空多少 / 挤多少
  · 深色主题的亮点是不是没出来

★ 核心设计：**先识别底色，再判断内容**。
  不能用「平均亮度」当指标 —— 白底极简 deck 的平均亮度是 253，
  内容只占 1%，所有基于全图统计的指标都会误报。

用法：
    python visual-audit.py shots/*.png
    python visual-audit.py shots/*.png --json out.json
    python visual-audit.py a.png --compare b.png
"""
import sys
import os
import json
import argparse
from collections import Counter

try:
    from PIL import Image
    import numpy as np
except ImportError:
    sys.exit('需要 Pillow 和 numpy：pip install pillow numpy')


# ============================================================ 基础度量
def rel_luminance(rgb):
    """WCAG 相对亮度。"""
    c = np.asarray(rgb, dtype=np.float64) / 255.0
    c = np.where(c <= 0.03928, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]


def contrast_ratio(l1, l2):
    """WCAG 对比度。"""
    lo, hi = min(l1, l2), max(l1, l2)
    return (hi + 0.05) / (lo + 0.05)


def detect_background(rgb):
    """识别页面底色：取四周边缘的众数。

    ★ 必须取边缘 —— 内容多的时候，全图众数会变成内容色。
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
    cnt = Counter(map(tuple, q))
    return np.array(cnt.most_common(1)[0][0], dtype=np.float64)


def content_mask(rgb, bg, thresh=22):
    """内容掩码：和底色差得够远的像素。"""
    diff = np.abs(rgb.astype(np.float64) - bg).sum(axis=2)
    return diff > thresh


def content_contrast(rgb, mask, bg):
    """内容对底色的对比度 —— 这才是「能不能看清」的真实指标。"""
    if mask.sum() < 20:
        return None
    bg_rl = float(rel_luminance(bg))
    c_rl = rel_luminance(rgb[mask])
    # 深色底 → 内容该是亮的（取高分位）；浅色底 → 内容该是暗的（取低分位）
    fg_rl = float(np.percentile(c_rl, 85 if bg_rl < 0.5 else 15))
    return contrast_ratio(bg_rl, fg_rl)


def grid_coverage(mask, rows=4, cols=4):
    """4×4 网格里每格的内容覆盖率（%）。"""
    h, w = mask.shape
    out = []
    for r in range(rows):
        line = []
        for c in range(cols):
            cell = mask[r * h // rows:(r + 1) * h // rows,
                        c * w // cols:(c + 1) * w // cols]
            line.append(round(float(cell.mean()) * 100, 1))
        out.append(line)
    return out


def content_bbox(mask):
    """内容包围盒，返回四边留白百分比。"""
    if not mask.any():
        return None
    ys, xs = np.where(mask)
    h, w = mask.shape
    return {
        'left': round(xs.min() / w * 100, 1),
        'right': round((w - 1 - xs.max()) / w * 100, 1),
        'top': round(ys.min() / h * 100, 1),
        'bottom': round((h - 1 - ys.max()) / h * 100, 1),
        'coverage': round(float(mask.mean()) * 100, 2)
    }


def dominant_colors(rgb, k=4):
    """主色调。"""
    small = rgb[::6, ::6].reshape(-1, 3)
    q = (small // 24 * 24).astype(int)
    cnt = Counter(map(tuple, q))
    return ['#%02x%02x%02x' % c for c, _ in cnt.most_common(k)]


def edge_density(rgb):
    """细节密度：相邻像素差超过阈值的比例。反映「有多少图形/文字」。"""
    g = rel_luminance(rgb) * 255
    dx = np.abs(np.diff(g, axis=1)) > 12
    dy = np.abs(np.diff(g, axis=0)) > 12
    return round(float((dx.mean() + dy.mean()) / 2 * 100), 2)


# ============================================================ 诊断
def audit(path, verbose=True):
    im = Image.open(path).convert('RGB')
    rgb = np.asarray(im)
    h, w = rgb.shape[:2]

    bg = detect_background(rgb)
    mask = content_mask(rgb, bg)
    coverage = float(mask.mean()) * 100
    cr = content_contrast(rgb, mask, bg)
    grid = grid_coverage(mask)
    bbox = content_bbox(mask)
    edges = edge_density(rgb)
    colors = dominant_colors(rgb)

    bg_hex = '#%02x%02x%02x' % tuple(int(v) for v in bg)
    bg_rl = float(rel_luminance(bg))
    dark_theme = bg_rl < 0.25

    issues, warnings = [], []

    # 1. 空白页：内容覆盖率过低
    if coverage < 0.15:
        issues.append(f'几乎空白（内容仅占 {coverage:.2f}%）'
                      f'—— 内容可能没渲染，或这是纯装饰页')
    elif coverage < 0.6:
        warnings.append(f'内容很少（占 {coverage:.2f}%）'
                        f'—— 若是内容页，说明太空')

    # 2. 对比度
    if cr is not None:
        if cr < 3.0:
            issues.append(f'文字对比度不足（{cr:.1f}:1，正文需 ≥ 4.5:1）'
                          f'—— 看不清')
        elif cr < 4.5:
            warnings.append(f'文字对比度偏低（{cr:.1f}:1，建议 ≥ 4.5:1）')

    # 3. 深色主题的亮点
    if dark_theme and coverage > 0.3:
        fg_max = float(rel_luminance(rgb[mask]).max()) if mask.any() else 0
        if fg_max < 0.08:
            issues.append('深色页面里没有任何亮点 —— 主体或文字可能没渲染出来')

    # 4. 内容贴边（只报「四个方向都贴」这种极端情况）
    # ★ 已知局限：无法可靠区分「进度条/分割线」和「被裁切的内容块」。
    #   两者都贴边、都可能有厚度。所以这里只报最极端的情况：
    #   内容在四个方向都顶到边 —— 那一定是布局出问题了。
    #   单个方向贴边不报，因为太容易误报（进度条、背景块、全幅图）。
    if bbox and coverage > 2:
        sides = []
        if bbox['left'] < 0.3: sides.append('左')
        if bbox['right'] < 0.3: sides.append('右')
        if bbox['top'] < 0.3: sides.append('上')
        if bbox['bottom'] < 0.3: sides.append('下')
        if len(sides) >= 3:
            issues.append(f'内容在{"、".join(sides)}边都顶到边缘 '
                          f'—— 布局可能失败或整页溢出')

    # 5. 内容全挤在一角
    if bbox and coverage > 1:
        h_span = 100 - bbox['left'] - bbox['right']
        v_span = 100 - bbox['top'] - bbox['bottom']
        if h_span < 25 and v_span < 25:
            issues.append(f'内容集中在一小块（宽 {h_span:.0f}% × 高 {v_span:.0f}%）'
                          f'—— 可能是元素堆叠或布局失败')
        elif h_span < 20:
            warnings.append(f'内容横向只占 {h_span:.0f}% —— 可能是单列窄布局')

    # 6. 纯色页
    if edges < 0.02 and coverage < 0.3:
        issues.append('几乎是纯色页 —— 内容可能没渲染')

    report = {
        'file': os.path.basename(path),
        'size': [w, h],
        'bg': bg_hex,
        'theme': 'dark' if dark_theme else 'light',
        'coverage': round(coverage, 2),
        'contrast': round(cr, 2) if cr else None,
        'edge_density': edges,
        'grid': grid,
        'bbox': bbox,
        'colors': colors,
        'issues': issues,
        'warnings': warnings
    }

    if verbose:
        print(f'── {report["file"]}  {w}×{h} ' + '─' * 28)
        print(f'  底色 {bg_hex}（{"深色" if dark_theme else "浅色"}主题）  '
              f'内容覆盖 {coverage:.2f}%')
        if cr:
            print(f'  文字对比度 {cr:.1f}:1   细节密度 {edges:.2f}%')
        else:
            print(f'  细节密度 {edges:.2f}%')
        print(f'  主色  {" ".join(colors)}')
        if bbox:
            print(f'  留白  上{bbox["top"]}% 下{bbox["bottom"]}% '
                  f'左{bbox["left"]}% 右{bbox["right"]}%')
        print('  分布（16 格，数字=内容覆盖%）')
        for row in grid:
            print('    ' + '  '.join(f'{v:5.1f}' for v in row))
        if issues:
            print('  ⚠ ' + '\n  ⚠ '.join(issues))
        if warnings:
            print('  · ' + '\n  · '.join(warnings))
        if not issues and not warnings:
            print('  ✓ 无异常')
        print()

    return report


# ============================================================ 对比
def compare(a, b):
    ra, rb = audit(a, verbose=False), audit(b, verbose=False)
    print(f'── 对比 {ra["file"]} vs {rb["file"]} ' + '─' * 24)
    print(f'  底色  {ra["bg"]} → {rb["bg"]}'
          + ('  ⚠ 主题不一致' if ra['theme'] != rb['theme'] else ''))
    dc = rb['coverage'] - ra['coverage']
    de = rb['edge_density'] - ra['edge_density']
    print(f'  内容覆盖  {ra["coverage"]:.1f}% → {rb["coverage"]:.1f}%  ({dc:+.1f})')
    print(f'  细节密度  {ra["edge_density"]:.2f}% → {rb["edge_density"]:.2f}%  ({de:+.2f})')
    if ra['contrast'] and rb['contrast']:
        print(f'  对比度  {ra["contrast"]:.1f}:1 → {rb["contrast"]:.1f}:1')
    if ra['theme'] != rb['theme']:
        print('  ⚠ 一页深色一页浅色，观感会割裂')
    if abs(de) > 3:
        print('  ⚠ 两页信息密度差异大，一页挤一页空')
    print()


# ============================================================ 入口
def main():
    ap = argparse.ArgumentParser(description='不依赖视觉模型的截图诊断')
    ap.add_argument('images', nargs='+', help='截图文件')
    ap.add_argument('--json', help='同时输出 JSON')
    ap.add_argument('--compare', nargs=2, metavar=('A', 'B'), help='对比两张图')
    args = ap.parse_args()

    if args.compare:
        compare(*args.compare)
        return

    reports = [audit(p) for p in args.images]

    all_issues = [(r['file'], i) for r in reports for i in r['issues']]
    all_warn = [(r['file'], i) for r in reports for i in r['warnings']]

    print('=' * 62)
    print(f'共 {len(reports)} 页：{len(all_issues)} 个问题，{len(all_warn)} 个提示')
    if all_issues:
        print('\n【问题】')
        for f, i in all_issues:
            print(f'  [{f}] {i}')
    if all_warn:
        print('\n【提示】')
        for f, i in all_warn:
            print(f'  [{f}] {i}')
    if not all_issues and not all_warn:
        print('  全部通过')

    # 跨页一致性
    if len(reports) > 1:
        themes = set(r['theme'] for r in reports)
        covs = [r['coverage'] for r in reports]
        edges = [r['edge_density'] for r in reports]
        print()
        if len(themes) > 1:
            print('⚠ 同时存在深色页和浅色页 —— 主题不统一')
        if max(covs) - min(covs) > 12:
            print(f'⚠ 各页内容量差异大（{min(covs):.1f}% ~ {max(covs):.1f}%）'
                  f'—— 有页面过空或过挤')
        if max(edges) - min(edges) > 4:
            print(f'⚠ 各页细节密度差异大（{min(edges):.2f}% ~ {max(edges):.2f}%）')

    if args.json:
        json.dump(reports, open(args.json, 'w', encoding='utf-8'),
                  ensure_ascii=False, indent=2)
        print(f'\nJSON 已写入 {args.json}')


if __name__ == '__main__':
    main()
