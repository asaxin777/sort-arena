import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

async function setRange(locator: Locator, value: number) {
  await locator.evaluate((element, next) => {
    const input = element as HTMLInputElement;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    setter.call(input, String(next));
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
  await expect(locator).toHaveValue(String(value));
}

async function loadCustom(page: Page, text = '3, 2, 1') {
  await page.getByRole('button', { name: '自訂陣列' }).click();
  await page.locator('#custom-array').fill(text);
  await page.getByRole('button', { name: '載入陣列' }).click();
  await expect(page.locator('#custom-array')).toHaveCount(0);
}

async function barHeights(page: Page, index: number) {
  return page.locator('.bar-chart').nth(index).locator('rect').evaluateAll(
    elements => elements.map(element => element.getAttribute('height')),
  );
}

async function expectHeaderLabelsToFit(page: Page) {
  const header = page.locator('.header-display-controls');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(header).toBeInViewport({ ratio: 1 });
  const labels = await header.locator('select').evaluateAll(selects => selects.map(select => {
    const style = getComputedStyle(select);
    const label = (select as HTMLSelectElement).selectedOptions[0].text;
    const probe = document.createElement('span');
    probe.style.cssText = 'position: absolute; inset-inline-start: 0; visibility: hidden; white-space: nowrap';
    probe.style.font = style.font;
    probe.textContent = label;
    document.body.append(probe);
    const textWidth = probe.getBoundingClientRect().width;
    probe.remove();
    return { label, textWidth, availableWidth: select.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) };
  }));
  expect(labels).toHaveLength(3);
  for (const { label, textWidth, availableWidth } of labels) {
    expect(availableWidth + 1, label).toBeGreaterThanOrEqual(textWidth);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
}

interface ExportedResult {
  initialArray: number[];
  seed: string;
  algorithms: { algorithm: string; comparisons: number; swaps: number; writes: number; steps: number; sortedArray: number[] }[];
}

async function exportedResult(page: Page): Promise<ExportedResult> {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: '匯出結果 JSON' }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toMatch(/^sort-arena-.+\.json$/);
  const path = await download.path();
  expect(path).not.toBeNull();
  return JSON.parse(await readFile(path!, 'utf8')) as ExportedResult;
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('初始雙側資料一致，音效預設關閉，單步需要先暫停', async ({ page }) => {
  await expect(page.getByRole('heading', { name: '讓演算法，跑給你看。' })).toBeVisible();
  expect(await barHeights(page, 0)).toEqual(await barHeights(page, 1));
  expect(await barHeights(page, 0)).toHaveLength(30);
  await expect(page.getByTestId('quick-steps')).toHaveText('0');
  await expect(page.getByTestId('bubble-steps')).toHaveText('0');
  await expect(page.getByRole('button', { name: '單步', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: '排序音效' })).toHaveAttribute('aria-pressed', 'false');
});

test('可選擇不同排序法，並回放與匯出 Merge Sort 寫入統計', async ({ page }) => {
  await loadCustom(page, '4, 1, 3');
  await page.getByLabel('左側演算法').selectOption('merge');
  await page.getByLabel('右側演算法').selectOption('shell');
  await expect(page.getByRole('heading', { name: /Merge Sort/ })).toBeVisible();
  await setRange(page.getByLabel('播放速度'), 60);
  await page.getByRole('button', { name: '開始競賽' }).click();
  await expect(page.getByRole('region', { name: '競賽結果' })).toBeVisible();
  await expect(page.getByTestId('merge-writes')).toHaveText('5');
  await expect(page.getByTestId('merge-swaps')).toHaveText('0');
  await expect(page.locator('.bar-chart > title').nth(0)).toHaveText('Merge Sort：1, 3, 4');
  await expect(page.locator('.bar-chart > title').nth(1)).toHaveText('Shell Sort：1, 3, 4');

  const exported = await exportedResult(page);
  expect(exported.algorithms.map(algorithm => algorithm.algorithm)).toEqual(['Merge Sort', 'Shell Sort']);
  await setRange(page.getByLabel('排序回放進度'), 0);
  await expect(page.getByTestId('merge-writes')).toHaveText('0');
  await setRange(page.getByLabel('排序回放進度'), Number(await page.getByLabel('排序回放進度').getAttribute('max')));
  await expect(page.getByTestId('merge-writes')).toHaveText('5');
});

test('自訂資料驗證、暫停凍結、單步、完成、匯出與靜音回放', async ({ page }) => {
  await page.getByRole('button', { name: '自訂陣列' }).click();
  await page.locator('#custom-array').fill('1,,3');
  await page.getByRole('button', { name: '載入陣列' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.locator('#custom-array')).toHaveAttribute('aria-invalid', 'true');
  await page.locator('#custom-array').fill('3, 2, 1');
  await page.getByRole('button', { name: '載入陣列' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(await barHeights(page, 0)).toEqual(await barHeights(page, 1));

  await setRange(page.getByLabel('播放速度'), 1);
  await page.getByRole('button', { name: '開始競賽' }).click();
  await expect(page.getByRole('button', { name: '套用資料' })).toBeDisabled();
  await expect(page.getByRole('button', { name: '自訂陣列' })).toBeDisabled();
  await page.getByRole('button', { name: '暫停競賽' }).click();
  const beforeQuick = Number(await page.getByTestId('quick-steps').textContent());
  const beforeBubble = Number(await page.getByTestId('bubble-steps').textContent());
  const pausedHeights = await barHeights(page, 1);
  await page.waitForTimeout(1_100); // Longer than one 1 Hz playback interval.
  await expect(page.getByTestId('quick-steps')).toHaveText(String(beforeQuick));
  await expect(page.getByTestId('bubble-steps')).toHaveText(String(beforeBubble));
  expect(await barHeights(page, 1)).toEqual(pausedHeights);
  await page.getByRole('button', { name: '單步', exact: true }).click();
  await expect(page.getByTestId('quick-steps')).toHaveText(String(beforeQuick + 1));
  await expect(page.getByTestId('bubble-steps')).toHaveText(String(beforeBubble + 1));
  // The clicked button keeps focus: ArrowRight must still step both lanes.
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('quick-steps')).toHaveText(String(beforeQuick + 2));
  await expect(page.getByTestId('bubble-steps')).toHaveText(String(beforeBubble + 2));
  // A range input owns its arrow keys and must not step the race.
  await page.getByLabel('播放速度').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('quick-steps')).toHaveText(String(beforeQuick + 2));
  await expect(page.getByTestId('bubble-steps')).toHaveText(String(beforeBubble + 2));

  await setRange(page.getByLabel('播放速度'), 60);
  await page.getByRole('button', { name: '繼續競賽' }).click();
  const resultPanel = page.getByRole('region', { name: '競賽結果' });
  await expect(resultPanel).toBeVisible();
  await expect(page.getByTestId('bubble-comparisons')).toHaveText('3');
  await expect(page.getByTestId('bubble-swaps')).toHaveText('3');
  await expect(page.getByTestId('bubble-steps')).toHaveText('6');
  await expect(page.locator('.bar-chart > title').nth(0)).toHaveText('Quick Sort：1, 2, 3');
  await expect(page.locator('.bar-chart > title').nth(1)).toHaveText('Bubble Sort：1, 2, 3');

  const original = await exportedResult(page);
  expect(original.initialArray).toEqual([3, 2, 1]);
  expect(original.algorithms[1]).toMatchObject({ comparisons: 3, swaps: 3, steps: 6, sortedArray: [1, 2, 3] });
  const replay = page.getByLabel('排序回放進度');
  const max = Number(await replay.getAttribute('max'));
  await setRange(replay, 0);
  await expect(page.getByTestId('bubble-steps')).toHaveText('0');
  await expect(page.locator('.bar-chart > title').nth(1)).toHaveText('Bubble Sort：3, 2, 1');
  expect(await exportedResult(page)).toEqual(original);
  await setRange(replay, max);
  await expect(page.getByTestId('bubble-steps')).toHaveText('6');
  await expect(page.locator('.bar-chart > title').nth(1)).toHaveText('Bubble Sort：1, 2, 3');
  await page.getByRole('button', { name: '重設同一份資料' }).click();
  await expect(resultPanel).toHaveCount(0);
  await expect(page.getByTestId('quick-steps')).toHaveText('0');
  await expect(page.getByTestId('bubble-steps')).toHaveText('0');
  await expect(page.locator('.bar-chart > title').nth(1)).toHaveText('Bubble Sort：3, 2, 1');
});

test('相同 seed 可重現資料，隨機換題會產生新 seed', async ({ page }) => {
  const seed = page.getByLabel('隨機種子 Seed');
  await seed.fill('reproducible-experiment');
  await page.getByRole('button', { name: '套用資料' }).click();
  const first = await barHeights(page, 0);
  await page.getByRole('button', { name: '隨機換一組資料' }).click();
  await expect(seed).not.toHaveValue('reproducible-experiment');
  await seed.fill('reproducible-experiment');
  await page.getByRole('button', { name: '套用資料' }).click();
  expect(await barHeights(page, 0)).toEqual(first);
  expect(await barHeights(page, 1)).toEqual(first);
});

test('已排序資料讓 Bubble Sort 以 n−1 次比較、零交換提早完成', async ({ page }) => {
  await page.getByLabel('資料分布').selectOption('sorted');
  await setRange(page.getByLabel('元素數量', { exact: true }), 10);
  await page.getByRole('button', { name: '套用資料' }).click();
  await page.getByRole('button', { name: 'Bubble Sort', exact: true }).click();
  await page.getByLabel('預測理由').fill('資料已經排序，第一輪不會交換。');
  await setRange(page.getByLabel('播放速度'), 60);
  await page.getByRole('button', { name: '開始競賽' }).click();
  await expect(page.getByRole('region', { name: '競賽結果' })).toBeVisible();
  await expect(page.getByTestId('bubble-comparisons')).toHaveText('9');
  await expect(page.getByTestId('bubble-swaps')).toHaveText('0');
  await expect(page.getByRole('heading', { name: /Bubble Sort 勝出/ })).toBeVisible();
  await expect(page.getByText(/預測命中！/)).toBeVisible();
  await expect(page.getByText('你的預測理由：資料已經排序，第一輪不會交換。')).toBeVisible();

  // A replay changes the displayed operations, never the recorded finish times.
  const finishTimes = await page.locator('.lane .time').allTextContents();
  expect(finishTimes.every(time => parseFloat(time) > 0)).toBe(true);
  const replay = page.getByLabel('排序回放進度');
  const max = Number(await replay.getAttribute('max'));
  await setRange(replay, 0);
  await expect(page.locator('.lane .time')).toHaveText(finishTimes);
  await setRange(replay, max);
  await expect(page.locator('.lane .time')).toHaveText(finishTimes);
});

test('暫停保留未滿一秒的進度，繼續時延用同一個播放節拍', async ({ page }) => {
  // Freeze browser time so this regression cannot depend on worker/CI latency.
  await page.clock.install({ time: new Date('2026-10-30T00:00:00Z') });
  await page.clock.pauseAt(new Date('2026-10-30T00:00:01Z'));
  await page.reload();
  await loadCustom(page);
  await setRange(page.getByLabel('播放速度'), 1);
  await page.getByRole('button', { name: '開始競賽' }).click();
  await page.clock.runFor(600);
  await expect(page.getByTestId('quick-steps')).toHaveText('0');
  await expect(page.getByTestId('bubble-steps')).toHaveText('0');
  await page.getByRole('button', { name: '暫停競賽' }).click();
  const pausedTimes = await page.locator('.lane .time').allTextContents();
  expect(pausedTimes.every(time => parseFloat(time) >= 0.5)).toBe(true);
  await page.clock.runFor(1_000);
  await expect(page.locator('.lane .time')).toHaveText(pausedTimes);
  await expect(page.getByTestId('quick-steps')).toHaveText('0');
  await expect(page.getByTestId('bubble-steps')).toHaveText('0');
  await page.getByRole('button', { name: '繼續競賽' }).click();
  await page.clock.runFor(700);
  await expect(page.getByTestId('quick-steps')).toHaveText('1');
  await expect(page.getByTestId('bubble-steps')).toHaveText('1');
  const resumedTimes = await page.locator('.lane .time').allTextContents();
  expect(resumedTimes.every(time => parseFloat(time) >= 1)).toBe(true);
});

test('快捷鍵對話框限制 Tab 焦點，Escape 關閉後回到開啟按鈕', async ({ page }) => {
  const trigger = page.getByRole('button', { name: '鍵盤快捷鍵說明' });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: '鍵盤快捷鍵' });
  await expect(dialog).toBeVisible();
  const close = page.getByRole('button', { name: '關閉快捷鍵說明' });
  await expect(close).toBeFocused();
  for (const key of ['Tab', 'Tab', 'Shift+Tab']) {
    await page.keyboard.press(key);
    expect(await dialog.evaluate(element => element.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
});

test('使用者可以開啟音效、調整音量和來源，再靜音而不中斷操作', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.evaluate(() => {
    const nativeStart = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args: Parameters<typeof nativeStart>) {
      const count = Number(sessionStorage.getItem('sort-audio-starts') ?? '0') + 1;
      sessionStorage.setItem('sort-audio-starts', String(count));
      return nativeStart.apply(this, args);
    };
  });
  await loadCustom(page);
  const volume = page.getByLabel('音量', { exact: true });
  await expect(volume).toHaveValue('55');
  await expect(volume).toHaveAttribute('max', '150');
  await setRange(volume, 150);
  await page.getByLabel('音效風格').selectOption('laser');
  await page.getByLabel('聲音來源', { exact: true }).selectOption('quick');
  const sound = page.getByRole('button', { name: '排序音效' });
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '測試音效' }).click();
  await page.waitForFunction(() => Number(sessionStorage.getItem('sort-audio-starts')) >= 2);
  await page.getByRole('button', { name: '開始競賽' }).click();
  await expect(page.getByRole('region', { name: '競賽結果' })).toBeVisible();
  await page.getByLabel('聲音來源', { exact: true }).selectOption('both');
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: '重設同一份資料' }).click();
  await expect(page.getByRole('button', { name: '開始競賽' })).toBeEnabled();
  expect(errors).toEqual([]);
});

test('節慶主題會套用動態背景與對應排序動畫，並記住選擇', async ({ page }) => {
  await page.getByLabel('視覺主題').selectOption('hanami');
  await expect(page.locator('.app-shell')).toHaveAttribute('data-theme', 'hanami');
  await expect.poll(() => page.locator('.theme-backdrop svg').first().evaluate(
    element => getComputedStyle(element).animationName,
  )).toBe('blossom-drift');

  await loadCustom(page, '3, 2, 1');
  await setRange(page.getByLabel('播放速度'), 1);
  await page.getByRole('button', { name: '開始競賽' }).click();
  await expect.poll(() => page.getByTestId('quick-steps').textContent()).not.toBe('0');
  await expect.poll(() => page.locator('.lane.quick .bar-group.active .bar-fill').first().evaluate(
    element => getComputedStyle(element).animationName,
  )).toBe('petal-pop');

  await page.reload();
  await expect(page.getByLabel('視覺主題')).toHaveValue('hanami');
});

test('390px 手機版沒有橫向溢出且核心控制可操作', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('heading', { name: '雙演算法競技場' })).toBeVisible();
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
  }));
  expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport);
  await loadCustom(page);
  await setRange(page.getByLabel('播放速度'), 60);
  await page.getByRole('button', { name: '開始競賽' }).click();
  await expect(page.getByRole('region', { name: '競賽結果' })).toBeVisible();
  await page.getByRole('button', { name: '學習筆記', exact: true }).click();
  await expect(page.getByRole('heading', { name: '從一步操作，理解排序策略。' })).toBeVisible();
  const learningDimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
  }));
  expect(learningDimensions.document).toBeLessThanOrEqual(learningDimensions.viewport);
});

test('學習筆記可逐一卡片展開與收合虛擬碼', async ({ page }) => {
  await page.getByRole('button', { name: '學習筆記', exact: true }).click();
  const quickCard = page.locator('.learning-card').filter({ hasText: 'Quick Sort' });
  const expand = quickCard.getByRole('button', { name: '展開虛擬碼' });
  await expect(expand).toHaveAttribute('aria-expanded', 'false');
  await expand.click();
  await expect(quickCard.getByRole('button', { name: '收起虛擬碼' })).toHaveAttribute('aria-expanded', 'true');
  await expect(quickCard.locator('.learn-pseudocode li')).toHaveCount(9);
  await quickCard.getByRole('button', { name: '收起虛擬碼' }).click();
  await expect(quickCard.locator('.learn-pseudocode')).toHaveCount(0);
});

test('手機版頁首可跨頁切換節慶主題，並保留主題與音效風格', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 820 });
  const theme = page.getByRole('banner').getByLabel('視覺主題');
  await page.getByRole('button', { name: '學習筆記', exact: true }).click();
  for (const id of ['new-year', 'christmas', 'halloween', 'aurora']) {
    await theme.selectOption(id);
    await expect(page.locator('.app-shell')).toHaveAttribute('data-theme', id);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole('button', { name: '實驗場', exact: true }).click();

  const preset = page.getByLabel('音效風格');
  await expect(preset.locator('option')).toHaveCount(14);
  await preset.selectOption('arcade');
  await page.reload();
  await expect(theme).toHaveValue('aurora');
  await expect(preset).toHaveValue('arcade');
  await page.evaluate(() => {
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args: Parameters<typeof start>) {
      sessionStorage.setItem('preview-wave-' + this.type, 'played');
      return start.apply(this, args);
    };
  });
  await page.getByRole('button', { name: '排序音效' }).click();
  await page.getByRole('button', { name: '測試音效' }).click();
  expect(await page.evaluate(() => sessionStorage.getItem('preview-wave-square'))).toBe('played');
  expect(await page.evaluate(() => sessionStorage.getItem('preview-wave-sawtooth'))).toBe('played');
});

test('無法使用本機儲存時仍可切換主題與音效', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('Storage blocked', 'SecurityError'); },
    });
  });
  await page.reload();
  await page.getByRole('banner').getByLabel('視覺主題').selectOption('new-year');
  await expect(page.locator('.app-shell')).toHaveAttribute('data-theme', 'new-year');
  const preset = page.getByLabel('音效風格');
  await preset.selectOption('bell');
  await expect(preset).toHaveValue('bell');
});

test('手機首屏可切換主題、選兩種排序並開始 PK', async ({ page }) => {
  for (const viewport of [{ width: 320, height: 480 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.reload();
    const theme = page.getByLabel('視覺主題');
    const left = page.getByLabel('左側演算法');
    const right = page.getByLabel('右側演算法');
    const start = page.getByRole('button', { name: '開始競賽' });
    const video = page.getByRole('button', { name: '影片生成', exact: true });
    for (const control of [theme, left, right, start, video]) {
      await expect(control).toBeInViewport({ ratio: 1 });
    }
    const [startBox, videoBox] = await Promise.all([start.boundingBox(), video.boundingBox()]);
    expect(Math.abs(startBox!.y + startBox!.height / 2 - videoBox!.y - videoBox!.height / 2)).toBeLessThan(2);
    expect(videoBox!.x).toBeGreaterThan(startBox!.x + startBox!.width);
    expect(videoBox!.x + videoBox!.width).toBeLessThanOrEqual(viewport.width);
    await theme.selectOption('new-year');
    await left.selectOption('merge');
    await right.selectOption('heap');
    await start.click();
    await expect(page.getByRole('button', { name: '暫停競賽' })).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  }
});

test('節慶主題會更新背景動畫、競賽長條、按鈕與面板', async ({ page }) => {
  const theme = page.getByLabel('視覺主題');
  const ornament = page.locator('.theme-backdrop svg').first();
  const start = page.getByRole('button', { name: '開始競賽' });
  const lane = page.locator('.lane').first();
  const buttonColor = () => start.evaluate(element => getComputedStyle(element).backgroundColor);
  const panelBackground = () => lane.evaluate(element => getComputedStyle(element).backgroundImage);
  const initialColor = await buttonColor();
  const initialPanel = await panelBackground();

  for (const [id, animation] of [
    ['new-year', 'fireworks-burst'],
    ['halloween', 'ornament-drift'],
  ]) {
    await theme.selectOption(id);
    await expect.poll(() => ornament.evaluate(element => getComputedStyle(element).animationName)).toBe(animation);
    await expect(lane.locator('.festival-bar').first()).toBeVisible();
    await expect.poll(buttonColor).not.toBe(initialColor);
    await expect.poll(panelBackground).not.toBe(initialPanel);
  }

  await theme.selectOption('christmas');
  const cane = lane.locator('path.bar-fill').first();
  await expect(cane).toBeVisible();
  await expect(cane).toHaveAttribute('d', /A/);
  await expect(lane.locator('path.bar-pattern').first()).toHaveAttribute('fill', /^url\(#/);
  await expect.poll(() => start.evaluate(element => getComputedStyle(element).backgroundImage)).toContain('repeating-linear-gradient');

  const silhouettes = new Set<string>();
  for (const id of ['lunar-new-year', 'hanami', 'diwali', 'mid-autumn', 'new-year', 'halloween']) {
    await theme.selectOption(id);
    const outline = lane.locator('.festival-bar .bar-fill').first();
    await expect(outline).toBeVisible();
    silhouettes.add((await outline.getAttribute('d')) ?? '');
  }
  expect(silhouettes.size).toBe(6);

  await theme.selectOption('holi');
  const colors = await lane.locator('.bar-group .bar-fill').evaluateAll(bars =>
    bars.slice(0, 6).map(bar => getComputedStyle(bar).fill),
  );
  expect(new Set(colors.slice(0, 3)).size).toBe(3);
  expect(colors.slice(0, 3)).toEqual(colors.slice(3));

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await theme.selectOption('new-year');
  await expect.poll(() => ornament.evaluate(element => getComputedStyle(element).animationName)).toBe('none');
});

test('1 對 1 圖例會跟隨長條主題與圖表配色', async ({ page }) => {
  const theme = page.getByLabel('視覺主題');
  const legend = page.locator('.arena-legend');
  const markers = legend.locator('.legend-marker');
  const normal = legend.locator('.legend-normal');
  const chart = page.locator('.lane .bar-chart').first();
  await expect(markers).toHaveCount(4);
  await expect(normal.locator('.bar-fill')).toHaveCSS('fill', 'rgb(124, 232, 191)');

  await theme.selectOption('coral');
  await expect(normal.locator('.bar-fill')).toHaveCSS('fill', 'rgb(255, 154, 130)');
  await expect(markers.locator('.bar-pattern')).toHaveCount(4);

  await theme.selectOption('halloween');
  const outline = await chart.locator('.festival-bar .bar-fill').first().getAttribute('d');
  await expect(markers.locator('.festival-bar .bar-fill')).toHaveCount(4);
  for (const bar of await markers.locator('.festival-bar .bar-fill').all()) {
    await expect(bar).toHaveAttribute('d', outline!);
  }
  await expect(legend.locator('.legend-pivot .pivot-marker')).toBeVisible();
  await expect(legend.locator('.legend-sorted .sorted-marker')).toHaveCSS('stroke', 'rgb(189, 248, 224)');

  await theme.selectOption('christmas');
  await expect(normal.locator('path.bar-fill')).toHaveAttribute('d', /A/);
  await expect(normal.locator('path.bar-pattern')).toBeVisible();

  await page.getByLabel('圖表配色').selectOption('custom');
  await page.getByLabel('操作高亮').fill('#24d9ef');
  await expect(legend.locator('.legend-active rect')).toHaveCSS('fill', 'rgb(36, 217, 239)');
  await expect(markers.locator('.bar-pattern')).toHaveCount(0);

  await page.getByLabel('圖表配色').selectOption('theme');
  await expect(normal.locator('path.bar-pattern')).toBeVisible();
  await theme.selectOption('classic');
  await expect(normal.locator('.bar-fill')).toHaveCSS('fill', 'rgb(124, 232, 191)');
});

test('主題圖示、按鈕裝飾與面板積雪在手機首屏同時顯示', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 555 });
  const theme = page.getByLabel('視覺主題');
  const brand = page.getByRole('link', { name: 'Sort Arena 首頁' });
  const start = page.getByRole('button', { name: '開始競賽' });
  const panel = page.getByRole('region', { name: '排序法設定' });

  await theme.selectOption('halloween');
  await expect(brand.locator('.brand-emblem svg')).toBeVisible();
  await expect(brand.locator('.brand-emblem')).toHaveAttribute('data-emblem', 'halloween');
  const decorations = await Promise.all([
    start,
    page.getByRole('button', { name: '重設同一份資料' }),
  ].map(button => button.evaluate(element => getComputedStyle(element, '::after').maskImage)));
  expect(decorations[0]).toContain('data:image/svg+xml');
  expect(decorations[1]).toBe(decorations[0]);
  const artwork = page.locator('.festival-bar').first();
  await expect(artwork.locator('.bar-inlay')).toBeVisible();
  await expect.poll(() => artwork.locator('.bar-fill').evaluate(element => getComputedStyle(element).fill))
    .toMatch(/^url\(/);

  await theme.selectOption('christmas');
  await expect(brand.locator('.brand-emblem')).toHaveAttribute('data-emblem', 'christmas');
  const snow = await panel.evaluate(element => {
    const topEdge = getComputedStyle(element, '::before');
    return { image: topEdge.backgroundImage, pointerEvents: topEdge.pointerEvents };
  });
  expect(snow.image).toContain('data:image/svg+xml');
  expect(snow.pointerEvents).toBe('none');
  for (const control of [theme, page.getByLabel('左側演算法'), page.getByLabel('右側演算法'), start]) {
    await expect(control).toBeInViewport({ ratio: 1 });
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const [brandBox, themeBox] = await Promise.all([brand.boundingBox(), theme.boundingBox()]);
  expect(brandBox!.y + brandBox!.height).toBeLessThanOrEqual(themeBox!.y);
  await start.click();
  await expect(page.getByRole('button', { name: '暫停競賽' })).toBeVisible();

  await theme.selectOption('classic');
  await expect(brand.locator('.brand-emblem')).toHaveCount(0);
});

test('數值視覺可切換，手機保留首屏控制，自訂配色會記住', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 555 });
  const picker = page.getByRole('group', { name: '視覺模式' });
  const preset = page.getByLabel('圖表配色');
  const start = page.getByRole('button', { name: '開始競賽' });
  await expect(start).toBeInViewport({ ratio: 1 });
  await loadCustom(page, '25, 6, 12, 3');
  for (const [name, mode] of [['圓形', 'wheel'], ['螺旋', 'spiral'], ['散點', 'scatter']]) {
    const button = picker.getByRole('button', { name, exact: true });
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    const canvas = page.locator(`canvas[data-view="${mode}"]`);
    await expect(canvas).toHaveCount(2);
    await expect(canvas.first()).toHaveAttribute('data-values', '25,6,12,3');
  }
  await picker.getByRole('button', { name: '長條', exact: true }).click();
  await preset.selectOption('custom');
  await page.getByLabel('高值', { exact: true }).fill('#ff2299');
  const bar = page.locator('canvas[data-view="bars"]').first();
  await expect(bar).toBeVisible();
  const pixel = () => bar.evaluate(element => [...(element as HTMLCanvasElement).getContext('2d')!.getImageData(0, 0, 1, 1).data]);
  const before = await pixel();
  await page.getByLabel('圖表背景', { exact: true }).fill('#123456');
  await expect.poll(pixel).not.toEqual(before);
  await page.reload();
  await expect(preset).toHaveValue('custom');
  await expect(page.getByLabel('高值', { exact: true })).toHaveValue('#ff2299');
  await expect(page.getByLabel('圖表背景', { exact: true })).toHaveValue('#123456');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('圖片拼片使用唯一編號，支援本機上傳，兩側能拼回原圖', async ({ page }) => {
  await loadCustom(page, '3, 1, 2');
  const prediction = page.getByRole('region', { name: '賽前預測' }).getByRole('button', { name: 'Quick Sort' });
  await prediction.click();
  await page.getByRole('button', { name: '圖片排序', exact: true }).click();
  await expect(prediction).not.toHaveClass(/chosen/);
  await page.getByLabel('拼片數').selectOption('4');
  const sprites = page.locator('canvas[data-view="photo"]');
  const sorted = Array.from({ length: 16 }, (_, index) => index + 1);
  const initial = (await sprites.first().getAttribute('data-values'))!.split(',').map(Number);
  expect(initial).not.toEqual(sorted);
  expect([...initial].sort((a, b) => a - b)).toEqual(sorted);
  await expect(sprites.last()).toHaveAttribute('data-values', initial.join(','));
  await page.getByLabel('上傳排序圖片').setInputFiles('public/photo-demo.jpg');
  await expect(page.getByText('photo-demo.jpg', { exact: true })).toBeVisible();

  await setRange(page.getByLabel('播放速度'), 60);
  await page.getByRole('button', { name: '開始競賽' }).click();
  await expect(page.getByRole('region', { name: '競賽結果' })).toBeVisible({ timeout: 10000 });
  await expect(sprites.first()).toHaveAttribute('data-values', sorted.join(','));
  await expect(sprites.last()).toHaveAttribute('data-values', sorted.join(','));
  await page.getByRole('button', { name: '散點', exact: true }).click();
  await expect(page.locator('canvas[data-view="scatter"]').first()).toHaveAttribute('data-values', '3,1,2');
});

test('影片工作室可生成含音效的直式影片並下載', async ({ page }) => {
  await page.evaluate(() => {
    const NativeRecorder = MediaRecorder;
    class ObservedRecorder extends NativeRecorder {
      constructor(stream: MediaStream, options?: MediaRecorderOptions) {
        super(stream, options);
        sessionStorage.setItem('recorded-audio-tracks', String(stream.getAudioTracks().length));
      }
    }
    window.MediaRecorder = ObservedRecorder;
  });
  await loadCustom(page, '3, 2, 1');
  await page.getByRole('button', { name: '圓形', exact: true }).click();
  const initial = await page.locator('canvas[data-view="wheel"]').first().getAttribute('data-values');
  await page.getByRole('button', { name: '影片生成', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '影片工作室' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('影片長度').selectOption('5');
  await dialog.getByLabel('加入排序音效').check();
  await dialog.getByRole('button', { name: '生成影片', exact: true }).click();
  const download = dialog.getByRole('link', { name: '下載影片' });
  await expect(download).toBeVisible({ timeout: 15000 });
  expect(await page.evaluate(() => sessionStorage.getItem('recorded-audio-tracks'))).toBe('1');
  const video = dialog.locator('video');
  await expect.poll(() => video.evaluate(element => [(element as HTMLVideoElement).videoWidth, (element as HTMLVideoElement).videoHeight])).toEqual([720, 1280]);
  const pending = page.waitForEvent('download');
  await download.click();
  expect((await pending).suggestedFilename()).toMatch(/sort-arena-0\.6\.(webm|mp4)$/);
  await dialog.getByRole('button', { name: '關閉影片工作室' }).click();
  await expect(page.locator('canvas[data-view="wheel"]').first()).toHaveAttribute('data-values', initial!);
  await expect(page.getByRole('button', { name: '開始競賽' })).toBeVisible();
});

test('節慶高畫素影片在 CPU 降速時仍能完成編碼並保留尾幀', async ({ page }) => {
  await page.getByLabel('視覺主題').selectOption('christmas');
  await loadCustom(page, Array.from({ length: 100 }, (_, index) => 100 - index).join(', '));
  await page.evaluate(() => {
    const nativeStop = MediaRecorder.prototype.stop;
    MediaRecorder.prototype.stop = function () {
      window.addEventListener('release-test-recording', () => nativeStop.call(this), { once: true });
    };
  });
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });

  await page.getByRole('button', { name: '影片生成', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '影片工作室' });
  await dialog.getByLabel('影片長度').selectOption('3');
  await dialog.getByRole('button', { name: '生成影片', exact: true }).click();
  const ornament = page.locator('.theme-backdrop svg').first();
  await expect(ornament).toHaveCSS('animation-play-state', 'paused');
  await expect(dialog.getByText('編碼收尾中…')).toBeVisible({ timeout: 12000 });
  await page.evaluate(() => window.dispatchEvent(new Event('release-test-recording')));
  await expect(dialog.getByRole('link', { name: '下載影片' })).toBeVisible({ timeout: 12000 });
  await expect(ornament).toHaveCSS('animation-play-state', 'running');
  await session.send('Emulation.setCPUThrottlingRate', { rate: 1 });

  const finalFrame = await dialog.locator('video').evaluate(async element => {
    const video = element as HTMLVideoElement;
    video.muted = true;
    const ended = new Promise<void>(resolve => video.addEventListener('ended', () => resolve(), { once: true }));
    await video.play();
    await ended;
    const sample = document.createElement('canvas');
    sample.width = video.videoWidth;
    sample.height = video.videoHeight;
    const context = sample.getContext('2d')!;
    context.drawImage(video, 0, 0);
    // This point on the progress strip only fills when the race is almost complete.
    const [, green] = context.getImageData(660, 1224, 1, 1).data;
    return { width: video.videoWidth, duration: video.currentTime, green };
  });
  expect(finalFrame.width).toBe(720);
  expect(finalFrame.duration).toBeGreaterThan(2.5);
  expect(finalFrame.green).toBeGreaterThan(150);
});

test('分布矩陣一次比較八種演算法與四種資料分布', async ({ page }) => {
  await page.getByRole('button', { name: '分布矩陣' }).click();
  const matrix = page.getByRole('region', { name: '演算法資料分布比較矩陣' });
  const table = matrix.getByRole('table');
  await expect(matrix.getByRole('heading', { name: '演算法 × 資料分布' })).toBeVisible();
  await expect(table.locator('tbody tr')).toHaveCount(8);
  await expect(table.locator('tbody td')).toHaveCount(32);
  for (const distribution of ['random', 'nearly', 'reversed', 'duplicates']) {
    await expect(matrix.locator(`.heat-cell[data-distribution="${distribution}"][data-best="true"]`)).not.toHaveCount(0);
    await expect(matrix.locator(`.heat-cell[data-distribution="${distribution}"][data-best="true"] .heat-best-label`)).not.toHaveCount(0);
  }
  await expect(matrix.locator('.heat-best-label').first()).toHaveCSS('font-size', '15px');

  await matrix.getByLabel('熱力圖指標').selectOption('steps');
  await expect(matrix.getByLabel('熱力圖指標')).toHaveValue('steps');
  const previousSeed = await matrix.locator('.matrix-seed code').textContent();
  await matrix.getByRole('button', { name: '換一組 Seed' }).click();
  await expect(matrix.locator('.matrix-seed code')).not.toHaveText(previousSeed!);

  await page.setViewportSize({ width: 320, height: 720 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await expect(matrix.locator('.distribution-heatmap-scroll')).toHaveCSS('overflow-x', 'auto');
});

test('已儲存的自訂排序可加入分布矩陣四種資料比較', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('sort-arena-custom-sort', JSON.stringify({
      name: 'Matrix Insertion',
      code: 'function sort() { for (var i = 1; i < size(); i++) { var j = i; while (j > 0 && compare(j - 1, j) > 0) { swap(j - 1, j); j--; } } }',
    }));
  });
  await page.reload();
  await page.getByRole('button', { name: '分布矩陣' }).click();
  const matrix = page.getByRole('region', { name: '演算法資料分布比較矩陣' });
  const includeCustom = matrix.getByRole('checkbox', { name: '加入自訂排序：Matrix Insertion' });
  await expect(includeCustom).toBeEnabled();
  await includeCustom.check();
  await expect(matrix.getByRole('table').locator('tbody tr')).toHaveCount(9, { timeout: 9000 });
  await expect(matrix.locator('.heat-cell[data-algorithm="custom"]')).toHaveCount(4);
  await expect(matrix.getByText('Matrix Insertion', { exact: true })).toBeVisible();
});

test('手機同屏可執行八種演算法與四組資料的 32 格比較', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await page.addInitScript(() => {
    const getProperty = CSSStyleDeclaration.prototype.getPropertyValue;
    CSSStyleDeclaration.prototype.getPropertyValue = function (name) {
      return ['--orange', '--green', '--theme-bg'].includes(name) ? '' : getProperty.call(this, name);
    };
  });
  await page.reload();
  await page.getByRole('button', { name: '多人比較', exact: true }).click();
  const arena = page.getByRole('region', { name: '多人比較競技場' });
  await arena.getByText('比較設定', { exact: true }).click();
  await arena.getByRole('button', { name: '全選四組資料' }).click();
  await arena.getByLabel('元素數量').selectOption('16');
  const cards = arena.locator('.matrix-card');
  await expect(cards).toHaveCount(8);
  const tiles = arena.locator('.matrix-tile');
  await expect(tiles).toHaveCount(32);
  const random = await tiles.filter({ hasText: '隨機' }).locator('canvas').evaluateAll(nodes =>
    nodes.map(node => node.getAttribute('data-values')),
  );
  expect(new Set(random).size).toBe(1);
  const reversed = await tiles.filter({ hasText: '反向' }).locator('canvas').first().getAttribute('data-values');
  expect(reversed).not.toBe(random[0]);

  await arena.getByRole('button', { name: '開始比較' }).click();
  await expect(arena.getByRole('button', { name: '暫停比較' })).toBeInViewport({ ratio: 1 });
  await expect(arena.locator('.matrix-grid')).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await expect(tiles.filter({ has: page.locator('[aria-label="已完成"]') })).toHaveCount(32, { timeout: 12000 });
  for (const values of await tiles.locator('canvas').evaluateAll(nodes => nodes.map(node => node.getAttribute('data-values')!))) {
    const numbers = values.split(',').map(Number);
    expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
  }
  await expect(arena.locator('[data-winner="true"]')).not.toHaveCount(0);
  await page.getByRole('button', { name: '1 對 1', exact: true }).click();
  await expect(page.getByRole('region', { name: '排序法設定' }).getByRole('button', { name: '影片生成' })).toBeVisible();
});

test('多人影片可錄下八種演算法及全部四組資料', async ({ page }) => {
  await page.evaluate(() => {
    const nativeFill = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (...args: Parameters<typeof nativeFill>) {
      if ((this.canvas.width === 1280 || this.canvas.width === 720) && / Sort$/.test(args[0])) {
        sessionStorage.setItem('video-matrix-' + args[0], '1');
      }
      if (/8 sorts.*4 input sets/.test(args[0])) {
        sessionStorage.setItem('video-matrix-groups', '4');
      }
      return nativeFill.apply(this, args);
    };
  });
  await page.getByRole('button', { name: '多人比較', exact: true }).click();
  const arena = page.getByRole('region', { name: '多人比較競技場' });
  await arena.getByText('比較設定', { exact: true }).click();
  await arena.getByRole('button', { name: '全選四組資料' }).click();
  await arena.getByRole('button', { name: '影片生成' }).click();
  const dialog = page.getByRole('dialog', { name: '影片工作室' });
  await expect(dialog.getByText(/32 場排序/)).toBeVisible();
  await dialog.getByLabel('影片長度').selectOption('5');
  await dialog.getByLabel('影片版型').selectOption('landscape');
  await dialog.getByRole('button', { name: '生成影片', exact: true }).click();
  const download = dialog.getByRole('link', { name: '下載影片' });
  await expect(download).toBeVisible({ timeout: 20000 });
  await expect.poll(() => dialog.locator('video').evaluate(element => {
    const video = element as HTMLVideoElement;
    return [video.videoWidth, video.videoHeight];
  })).toEqual([1280, 720]);
  expect(await page.evaluate(() => Object.keys(sessionStorage)
    .filter(key => key.startsWith('video-matrix-') && key.endsWith(' Sort')).length)).toBe(8);
  expect(await page.evaluate(() => sessionStorage.getItem('video-matrix-groups'))).toBe('4');
  const pending = page.waitForEvent('download');
  await download.click();
  expect((await pending).suggestedFilename()).toMatch(/\.(webm|mp4)$/);
});

test('Playground 的六個 Markdown 範例都能試跑並保留重複值', async ({ page }) => {
  await page.getByRole('button', { name: 'Playground', exact: true }).click();
  await expect(page.getByRole('link', { name: '下載 Markdown 範例' })).toHaveAttribute('download', /\.md$/);
  const examples = page.getByLabel('載入範例');
  await expect(examples.locator('option')).toHaveCount(7);
  await page.getByLabel('試跑資料').fill('100, 7, 1, 7, 12, 3');
  for (let index = 0; index < 6; index++) {
    await examples.selectOption(String(index));
    await page.getByRole('button', { name: '試跑程式' }).click();
    await expect(page.getByRole('region', { name: '試跑預覽' }).locator('output')).toHaveText('1, 3, 7, 7, 12, 100');
  }
});

test('Playground 驗證程式錯誤、保留資料與執行上限', async ({ page }) => {
  await page.getByRole('button', { name: 'Playground', exact: true }).click();
  const editor = page.getByLabel('演算法程式碼');
  const run = page.getByRole('button', { name: '試跑程式' });
  await editor.fill('function sort() { fetch("/"); }');
  await run.click();
  await expect(page.getByRole('alert')).toContainText('fetch');
  await editor.fill('function sort() { write(0, 1); }');
  await run.click();
  await expect(page.getByRole('alert')).toContainText('保留原資料');
  await editor.fill('function sort() { while (true) {} }');
  await run.click();
  await expect(page.getByRole('alert')).toHaveText(/執行上限|執行逾時/, { timeout: 9000 });
  await expect(run).toBeEnabled();
});

test('自訂演算法可加入 1 對 1、回放、重跑和多人比較', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await loadCustom(page, '9, 1, 3, 1');
  await page.getByRole('button', { name: 'Playground', exact: true }).click();
  await page.getByLabel('演算法名稱').fill('My Gnome');
  await page.getByRole('button', { name: '加入競賽' }).click();
  await expect(page.getByText('「My Gnome」已加入競賽。')).toBeVisible({ timeout: 9000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole('button', { name: '前往競賽' }).click();
  await expect(page.getByLabel('左側演算法')).toHaveValue('custom', { timeout: 9000 });
  await setRange(page.getByLabel('播放速度'), 60);
  await page.getByRole('button', { name: '開始競賽' }).click();
  const result = page.getByRole('region', { name: '競賽結果' });
  await expect(result).toBeVisible();
  const report = await exportedResult(page);
  expect(report.algorithms[0].algorithm).toBe('My Gnome');
  expect(report.algorithms[0].sortedArray).toEqual([1, 1, 3, 9]);
  const lane = page.getByRole('region', { name: 'My Gnome 競賽面板' });
  await lane.getByRole('button', { name: '展開程式碼' }).click();
  await expect(lane.getByText('function sort() {', { exact: true })).toBeVisible();
  await setRange(page.getByLabel('排序回放進度'), 0);
  await expect(lane.getByTestId('custom-steps')).toHaveText('0');
  await expect(lane.getByText('function sort() {', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '再比一次' }).click();
  await expect(result).toBeVisible();

  await page.getByRole('button', { name: '多人比較', exact: true }).click();
  await page.getByText('比較設定', { exact: true }).click();
  await page.getByRole('checkbox', { name: 'Bubble Sort', exact: true }).uncheck();
  await page.getByRole('checkbox', { name: 'My Gnome', exact: true }).check();
  const custom = page.getByRole('article', { name: 'My Gnome' });
  await expect(custom).toBeVisible({ timeout: 9000 });
  await page.getByRole('button', { name: '開始比較' }).click();
  await expect(custom.locator('.matrix-tile')).toHaveAttribute('data-done', 'true', { timeout: 12000 });

  await page.getByRole('button', { name: '分布矩陣', exact: true }).click();
  const distributionMatrix = page.getByRole('region', { name: '演算法資料分布比較矩陣' });
  await distributionMatrix.locator('summary').click();
  const includeCustom = distributionMatrix.getByRole('checkbox', { name: '加入自訂排序：My Gnome' });
  await expect(includeCustom).toBeEnabled();
  await includeCustom.check();
  await expect(distributionMatrix.getByRole('table').locator('tbody tr')).toHaveCount(9, { timeout: 9000 });
  await expect(distributionMatrix.locator('.heat-cell[data-algorithm="custom"]')).toHaveCount(4);
  await expect(distributionMatrix.getByText('My Gnome', { exact: true })).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'Playground', exact: true }).click();
  await expect(page.getByLabel('演算法名稱')).toHaveValue('My Gnome');
});

test('首屏有版本更新，各版本逐條顯示功能並可關閉', async ({ page }) => {
  const button = page.getByRole('button', { name: '版本更新', exact: true });
  await expect(button).toBeInViewport({ ratio: 1 });
  await button.click();
  const dialog = page.getByRole('dialog', { name: '版本更新' });
  await expect(dialog).toBeVisible();
  const rows = dialog.locator('.version-entry');
  await expect(rows).toHaveCount(6);
  for (const [index, row] of (await rows.all()).entries()) {
    await expect(row.locator('.version-label')).toHaveText('0.' + (6 - index));
    await expect(row.locator('.version-changes > li')).toHaveCount([14, 6, 9, 6, 6, 6][index]);
  }
  await expect(dialog.getByRole('link', { name: '開啟版本 0.5' })).toHaveAttribute('href', /\/0\.5\/$/);
  await expect(dialog.getByRole('link', { name: '開啟版本 0.4' })).toHaveAttribute('href', /\/0\.4\/$/);
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(button).toBeFocused();
});

test('320px 手機打開即可看到比賽標題、兩側圖表與開始和影片按鈕', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  const charts = page.locator('.duel-race-grid svg.bar-chart');
  const title = page.getByRole('heading', { name: '雙演算法競技場' });
  const start = page.getByRole('button', { name: '開始競賽' });
  const video = page.getByRole('button', { name: '影片生成', exact: true });
  await expect(charts).toHaveCount(2);
  for (const locator of [title, start, video, ...(await charts.all())]) {
    await expect(locator).toBeInViewport({ ratio: 1 });
  }
  const [left, right] = await Promise.all([charts.first().boundingBox(), charts.last().boundingBox()]);
  expect(right!.x).toBeGreaterThan(left!.x + left!.width);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await start.click();
  await expect(page.getByRole('button', { name: '暫停競賽' })).toBeInViewport({ ratio: 1 });
  for (const chart of await charts.all()) await expect(chart).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('五級評價顏色不同，最大字級的矩陣也能在 320px 手機完整顯示', async ({ page }) => {
  const size = page.getByLabel('字體大小');
  await page.getByRole('button', { name: '分布矩陣' }).click();
  const matrix = page.getByRole('region', { name: '演算法資料分布比較矩陣' });
  const grades = matrix.locator('.grade-legend span');
  await expect(grades).toHaveText(['佳', '優', '中', '差', '弱']);
  expect(new Set(await grades.evaluateAll(nodes => nodes.map(node => getComputedStyle(node).backgroundColor))).size).toBe(5);
  const badge = matrix.locator('.heat-best-label').first();
  await expect(badge).toHaveCSS('font-size', '15px');
  await size.selectOption('medium');
  await expect(badge).toHaveCSS('font-size', '18px');
  await size.selectOption('large');
  await expect(badge).toHaveCSS('font-size', '21px');
  await page.setViewportSize({ width: 320, height: 480 });
  await expect(badge).toHaveCSS('font-size', '15px');
  await expect(matrix.getByRole('table')).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.reload();
  await expect(size).toHaveValue('large');
});

test('主題旁可切換語言且能保留偏好', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await page.getByLabel('語言').selectOption('ja');
  await expect(page.getByRole('heading', { name: 'アルゴリズム対戦' })).toBeVisible();
  await page.getByLabel('言語', { exact: true }).selectOption('hi');
  await expect(page.getByRole('button', { name: 'वीडियो बनाएँ' })).toBeVisible();
  await page.getByLabel('भाषा').selectOption('en');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Start race' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test.describe('手機裝置的頁首選單', () => {
  test.use({ isMobile: true, hasTouch: true, deviceScaleFactor: 3 });

  test('窄螢幕顯示完整的語言、字體和主題', async ({ page }) => {
    const language = page.locator('.language-control select');
    const size = page.locator('.font-control select');
    const theme = page.locator('.theme-control select');
    for (const width of [320, 390, 441]) {
      await page.setViewportSize({ width, height: 740 });
      for (const locale of ['zh-TW', 'en', 'ja', 'hi']) {
        await language.selectOption(locale);
        await size.selectOption('medium');
        await theme.selectOption(locale === 'zh-TW' ? 'diwali' : 'halloween');
        await expectHeaderLabelsToFit(page);
      }
    }
  });
});

test('桌面大字體可顯示完整的節慶主題名稱', async ({ page }) => {
  const language = page.locator('.language-control select');
  const theme = page.locator('.theme-control select');
  await page.locator('.font-control select').selectOption('large');
  for (const width of [901, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    for (const locale of ['zh-TW', 'en', 'ja', 'hi']) {
      await language.selectOption(locale);
      await theme.selectOption(locale === 'zh-TW' ? 'diwali' : 'halloween');
      await expectHeaderLabelsToFit(page);
    }
  }
});

test('影片可指定音色、格式及畫素，自訂秒數限 1 至 30', async ({ page }) => {
  await page.getByRole('button', { name: '影片生成' }).click();
  const dialog = page.getByRole('dialog', { name: '影片工作室' });
  const generate = dialog.getByRole('button', { name: '生成影片', exact: true });
  await dialog.getByLabel('影片長度').selectOption('custom');
  const seconds = dialog.getByLabel('自訂影片秒數');
  for (const invalid of ['-1', '0', '31', '1.5', '']) {
    await seconds.fill(invalid);
    await expect(generate).toBeDisabled();
  }
  await seconds.fill('30');
  await expect(generate).toBeEnabled();
  await seconds.fill('2');
  await dialog.getByLabel('加入排序音效').check();
  await dialog.getByLabel('影片音效風格').selectOption('laser');
  await expect(dialog.getByLabel('影片音效風格')).toHaveValue('laser');
  await dialog.getByLabel('畫素', { exact:true }).selectOption('small');
  await dialog.getByLabel('影片格式').selectOption('webm');
  await generate.click();
  const download = dialog.getByRole('link', { name: '下載影片' });
  await expect(download).toBeVisible({ timeout: 12000 });
  await expect(download).toHaveAttribute('download', /\.webm$/);
  await expect.poll(() => dialog.locator('video').evaluate(element => {
    const video = element as HTMLVideoElement;
    return [video.videoWidth, video.videoHeight];
  })).toEqual([360, 640]);
});

test('桌面字級會放大按鈕與欄位，四種語言的競技場控制保持同一列', async ({ page }) => {
  const sizes = page.locator('.font-control select');
  const language = page.locator('.language-control select');
  const controls = page.locator('.algorithm-controls');
  const fontTargets = [controls.locator('.play-button'), controls.locator('select').first(),
    page.locator('.versions-trigger'), page.locator('.reason-input')];
  const fontSizes = () => Promise.all(fontTargets.map(target => target.evaluate(
    element => parseFloat(getComputedStyle(element).fontSize),
  )));
  await page.setViewportSize({ width: 1280, height: 900 });
  const small = await fontSizes();
  await sizes.selectOption('medium');
  const medium = await fontSizes();
  await sizes.selectOption('large');
  const large = await fontSizes();
  for (const [index, size] of small.entries()) {
    expect(medium[index]).toBeGreaterThan(size * 1.2);
    expect(large[index]).toBeGreaterThan(size * 1.4);
  }

  for (const width of [901, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const locale of ['zh-TW', 'en', 'ja', 'hi']) {
      await language.selectOption(locale);
      const positions = await controls.locator('h2, select, .transport button').evaluateAll(elements =>
        elements.map(element => {
          const { top, height } = element.getBoundingClientRect();
          return top + height / 2;
        }),
      );
      expect(positions).toHaveLength(7);
      expect(Math.max(...positions) - Math.min(...positions)).toBeLessThan(2);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
  }
});

test('切換語言會翻譯版本列表、設定、圖表提示和影片選項', async ({ page }) => {
  const language = page.locator('.language-control select');
  const cases = [
    ['en', 'Load array', 'Wheel', 'Index advances clockwise. Radius represents value.',
      'Crystal bell', 'Close video studio', 'Added the distribution matrix for eight algorithms across four datasets.'],
    ['ja', '配列を読み込む', '円形', '時計回りがインデックス、半径が値を示します。',
      'クリスタルベル', '動画スタジオを閉じる', '8種類のソートと4種類のデータ分布を一括比較する分布マトリクスを追加。'],
    ['hi', 'ऐरे लोड करें', 'वृत्त', 'इंडेक्स घड़ी की दिशा में बढ़ता है। त्रिज्या मान दिखाती है।',
      'क्रिस्टल घंटी', 'वीडियो स्टूडियो बंद करें', 'आठ विधियों और चार डेटा वितरणों की तुलना के लिए मैट्रिक्स जोड़ा।'],
  ];
  await page.locator('.data-panel .text-button').click();
  for (const [locale, loadArray, mode, caption, preset, closeVideo, releaseItem] of cases) {
    await language.selectOption(locale);
    await expect(page.getByRole('button', { name: loadArray })).toBeVisible();
    await page.getByRole('button', { name: mode, exact: true }).click();
    await expect(page.locator('.visual-chart-key').first()).toHaveText(caption);

    await page.locator('.algorithm-controls .battle-video-button').click();
    const studio = page.locator('.video-studio');
    await studio.getByRole('checkbox').check();
    await expect(studio.locator('option[value="bell"]')).toHaveText(preset);
    await studio.getByRole('button', { name: closeVideo, exact: true }).click();

    await page.locator('.versions-trigger').click();
    await expect(page.locator('.version-changes > li').first()).toHaveText(releaseItem);
    await page.keyboard.press('Escape');
  }
});
