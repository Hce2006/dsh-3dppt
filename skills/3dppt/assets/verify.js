#!/usr/bin/env node
/* ============================================================================
 * verify.js · deck 自动验证
 * ----------------------------------------------------------------------------
 * 用法：
 *   node verify.js <url> [--shots] [--out dir]
 *
 * 检查项：
 *   1. 页数与结构（data-id / data-note 是否齐全）
 *   2. 几何：越界、二维重叠、字号下限、页码连续
 *   3. 截图（--shots）：逐页截图，等动画走完
 *
 * 依赖：playwright（可选，没有就只做静态检查）
 * ==========================================================================*/

const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const url = args.find(a => !a.startsWith('--'));
const wantShots = args.includes('--shots');
const outIdx = args.indexOf('--out');
const outDir = outIdx >= 0 ? args[outIdx + 1] : './shots';

if (!url) {
  console.error('用法: node verify.js <url> [--shots] [--out dir]');
  process.exit(1);
}

/* ---------------------------------------------------------------------------
 * 检查逻辑（在页面上下文里跑）
 * -------------------------------------------------------------------------*/
async function runChecks(page) {
  return await page.evaluate(() => {
    const problems = [];
    const info = {};

    /* --- 结构 --- */
    const slides = [...document.querySelectorAll('.slide')];
    info.total = slides.length;
    if (!slides.length) {
      problems.push('没有找到 .slide 元素');
      return { problems, info };
    }

    slides.forEach((s, i) => {
      if (!s.getAttribute('data-id')) {
        problems.push(`第 ${i + 1} 页缺 data-id`);
      }
      if (!s.getAttribute('data-note')) {
        problems.push(`第 ${i + 1} 页缺 data-note（讲稿）`);
      }
    });

    /* --- 页码连续 --- */
    const pgs = slides.map(s => {
      const p = s.querySelector('.pg');
      return p ? p.textContent.trim() : null;
    });
    info.pages = pgs.filter(Boolean).length;
    if (info.pages && info.pages !== slides.length) {
      problems.push(`页码元素 ${info.pages} 个，但页面 ${slides.length} 个`);
    }

    /* --- 逐页几何检查 --- */
    const W = window.innerWidth, H = window.innerHeight;
    info.viewport = [W, H];

    slides.forEach((s, i) => {
      /* 临时显示这一页来量 */
      const wasOn = s.classList.contains('on');
      s.classList.add('on');
      s.style.opacity = '1';

      const els = [...s.querySelectorAll('*')].filter(el => {
        const r = el.getBoundingClientRect();
        return r.width > 2 && r.height > 2 &&
               getComputedStyle(el).display !== 'none' &&
               getComputedStyle(el).visibility !== 'hidden';
      });

      const boxes = els.map(el => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return {
          el,
          l: r.left, t: r.top, r: r.right, b: r.bottom,
          fs: parseFloat(cs.fontSize),
          txt: (el.textContent || '').trim().slice(0, 18),
          isText: el.children.length === 0 && (el.textContent || '').trim().length > 0
        };
      });

      /* 越界 */
      boxes.forEach(b => {
        if (b.l < -2 || b.t < -2 || b.r > W + 2 || b.b > H + 2) {
          problems.push(
            `第 ${i + 1} 页越界: "${b.txt}" ` +
            `(${Math.round(b.l)},${Math.round(b.t)})-(${Math.round(b.r)},${Math.round(b.b)})`
          );
        }
      });

      /* 字号下限 */
      boxes.forEach(b => {
        if (b.isText && b.fs > 0 && b.fs < 12) {
          problems.push(`第 ${i + 1} 页字号过小: ${b.fs}px "${b.txt}"`);
        }
      });

      /* 二维重叠（只看文字块） */
      const texts = boxes.filter(b => b.isText);
      for (let a = 0; a < texts.length; a++) {
        for (let c = a + 1; c < texts.length; c++) {
          const A = texts[a], B = texts[c];
          const ox = Math.min(A.r, B.r) - Math.max(A.l, B.l);
          const oy = Math.min(A.b, B.b) - Math.max(A.t, B.t);
          if (ox > 3 && oy > 3) {
            problems.push(
              `第 ${i + 1} 页文字重叠: "${A.txt}" × "${B.txt}" ` +
              `(${Math.round(ox)}×${Math.round(oy)}px)`
            );
          }
        }
      }

      /* 恢复 */
      if (!wasOn) s.classList.remove('on');
      s.style.opacity = '';
    });

    return { problems, info };
  });
}

/* ---------------------------------------------------------------------------
 * 主流程
 * -------------------------------------------------------------------------*/
(async () => {
  let playwright;
  try {
    playwright = require('playwright');
  } catch (e) {
    console.error('未安装 playwright，只做静态检查。');
    console.error('安装：npm i playwright && npx playwright install chromium');
    process.exit(2);
  }

  const browser = await playwright.chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

  console.log('打开:', url);
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);   // 等初始化

  /* 静态检查 */
  const { problems, info } = await runChecks(page);

  console.log('\n=== 结构 ===');
  console.log(`页面数: ${info.total}`);
  console.log(`页码元素: ${info.pages}`);
  console.log(`视口: ${info.viewport.join(' × ')}`);

  console.log('\n=== 问题 ===');
  if (problems.length === 0) {
    console.log('无');
  } else {
    problems.forEach(p => console.log('  • ' + p));
    console.log(`\n共 ${problems.length} 个问题`);
  }

  /* 截图 */
  if (wantShots) {
    if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
    console.log('\n=== 截图 ===');

    const total = info.total;
    for (let i = 0; i < total; i++) {
      await page.evaluate(n => {
        if (window.Deck) window.Deck.show(n);
        else {
          const ss = document.querySelectorAll('.slide');
          ss.forEach((s, k) => s.classList.toggle('on', k === n));
        }
      }, i);
      await page.waitForTimeout(2600);   // ★ 等动画走完
      const f = path.join(outDir, `p${String(i).padStart(2, '0')}.png`);
      await page.screenshot({ path: f });
      console.log(`  ${f}`);
    }
    console.log(`\n截图存到: ${path.resolve(outDir)}`);
  }

  await browser.close();
  process.exit(problems.length > 0 ? 1 : 0);
})();
