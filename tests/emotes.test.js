import assert from 'node:assert/strict';
import { splitEmoteSegments, emoteFile, FANQIE_EMOTES, EMOTE_SET } from '../shared/emotes.js';

function run(name, fn) {
  try {
    fn();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    console.error(error);
    process.exitCode = 1;
  }
}

run('白名单：单个表情被切出', () => {
  assert.deepEqual(splitEmoteSegments('[奸笑]'), [{ type: 'emote', value: '奸笑' }]);
});

run('白名单：表情夹在文字中', () => {
  assert.deepEqual(splitEmoteSegments('[奸笑]太搞笑了'), [
    { type: 'emote', value: '奸笑' },
    { type: 'text', value: '太搞笑了' }
  ]);
});

run('白名单：连续多个表情', () => {
  assert.deepEqual(splitEmoteSegments('[奸笑][奸笑][奸笑]好看'), [
    { type: 'emote', value: '奸笑' },
    { type: 'emote', value: '奸笑' },
    { type: 'emote', value: '奸笑' },
    { type: 'text', value: '好看' }
  ]);
});

run('非白名单方括号保持原文', () => {
  // 正文里的自造方括号：[心素] [✔] [人] [银河九天]
  assert.deepEqual(splitEmoteSegments('[心素]出现了'), [{ type: 'text', value: '[心素]出现了' }]);
  assert.deepEqual(splitEmoteSegments('[✔]'), [{ type: 'text', value: '[✔]' }]);
});

run('混排：白名单与自造方括号共存', () => {
  assert.deepEqual(splitEmoteSegments('他说[心素][赞]'), [
    { type: 'text', value: '他说[心素]' },
    { type: 'emote', value: '赞' }
  ]);
});

run('保留换行与空白', () => {
  assert.deepEqual(splitEmoteSegments('[偷笑]\n第二行'), [
    { type: 'emote', value: '偷笑' },
    { type: 'text', value: '\n第二行' }
  ]);
});

run('英文名表情（OK）命中', () => {
  assert.deepEqual(splitEmoteSegments('[OK]'), [{ type: 'emote', value: 'OK' }]);
});

run('超长方括号不当作表情', () => {
  const long = '[这是一个很长的自造括号内容]';
  assert.deepEqual(splitEmoteSegments(long), [{ type: 'text', value: long }]);
});

run('空文本/非字符串安全', () => {
  assert.deepEqual(splitEmoteSegments(''), []);
  assert.deepEqual(splitEmoteSegments(null), []);
  assert.deepEqual(splitEmoteSegments(undefined), []);
});

run('素材路径按名字生成', () => {
  assert.equal(emoteFile('奸笑'), 'emotes/奸笑.svg');
});

run('白名单无重复且全部可被解析', () => {
  assert.equal(new Set(FANQIE_EMOTES).size, FANQIE_EMOTES.length);
  for (const name of FANQIE_EMOTES) {
    assert.ok(EMOTE_SET.has(name));
    const segs = splitEmoteSegments(`[${name}]`);
    assert.deepEqual(segs, [{ type: 'emote', value: name }], `${name} 未被解析`);
  }
});
