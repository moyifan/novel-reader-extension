import assert from 'node:assert/strict';
import { chapterWindow } from '../pages/reader/renderer.js';
import { readPercent } from '../pages/reader/progress.js';

for (const [chapter, total, start, end] of [
  [0, 1, 0, 0], [0, 801, 0, 2], [700, 801, 698, 702], [800, 801, 798, 800]
]) {
  assert.deepEqual(chapterWindow(chapter, total), { start, end });
  console.log('PASS 章节窗口', chapter, total);
}
for (const [scrollHeight, scrollTop, percent] of [[600, 0, 0], [1400, 200, 25], [1400, 800, 100]]) {
  assert.equal(readPercent({ scrollHeight, clientHeight: 600, scrollTop }), percent);
  console.log('PASS 阅读百分比', percent);
}
