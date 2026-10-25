// 段评表情渲染
//
// 番茄导出 txt 里，段评正文中的表情是字面量，例如 `[奸笑][奸笑]从这个表情就能看出有多好看`。
// 真实阅读器里这些方括号会被替换成表情图。这里做同样的事：
//   - 只认白名单里的名字（正文里大量 `[心素]`、`[银河九天]`、`[✔]` 是读者自造的方括号文本，不能误伤）
//   - 命中则插入 <img>，未命中保持原文
//   - 素材缺失（图片 404）时自动回退为原文，不会出现破图
//
// 素材约定：`emotes/<名字>.svg`，例如 `emotes/奸笑.svg`（Twemoji SVG，矢量、任意字号清晰）
// 换素材只需替换 emotes/ 目录里的文件，无需改代码。

// 表情名白名单（按本机番茄导出语料统计，覆盖全部真实表情）
export const FANQIE_EMOTES = [
  '奸笑', '捂脸', '偷笑', '思考', '笑哭', '微笑', '什么', '笑', '吃瓜', '尬笑',
  '大笑', '害羞', '爱慕', '哭', '赞', '酷', '你细品', '震惊', '怒', '撇嘴',
  '舔屏', '盯', '飞吻', '快哭了', '学会了', '探究', '吐', '注意', '懂了', '送心',
  '重拳出击', '翻白眼', '委屈', '恐惧', '石化', '做鬼脸', 'OK', '惊呆', '饱了', '顶帖',
  '码住', '抓狂', '敬礼', '爱心', '雀食神作', '赶稿中', '求爆更', '伤心', '求关注', '已种草',
  '马上有福', '我也强推', '没看够', '狗头', '原著党', '嘿哈', '抠鼻', '滑稽'
];

export const EMOTE_SET = new Set(FANQIE_EMOTES);

// 方括号表情：名字 1–8 个字符，排除换行与嵌套方括号
export const EMOTE_RE = /\[([^\[\]\r\n]{1,8})\]/g;

export const EMOTE_DIR = 'emotes/';

/**
 * 表情名 → 素材相对路径
 * @param {string} name
 * @returns {string}
 */
export function emoteFile(name) {
  return `${EMOTE_DIR}${name}.svg`;
}

/**
 * 表情名 → 可直接给 <img src> 用的地址（扩展页里是 chrome-extension://…）
 * @param {string} name
 * @returns {string}
 */
export function emoteUrl(name) {
  const path = emoteFile(name);
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL) {
    return chrome.runtime.getURL(path);
  }
  return `../${path}`;
}

/**
 * 把一段文本切成 [文本片段, 表情片段] 序列（纯函数，便于测试）
 * @param {string} text
 * @returns {Array<{type: 'text'|'emote', value: string}>}
 */
export function splitEmoteSegments(text) {
  const source = typeof text === 'string' ? text : '';
  const segments = [];
  if (!source) return segments;

  let last = 0;
  EMOTE_RE.lastIndex = 0;
  let match;
  while ((match = EMOTE_RE.exec(source)) !== null) {
    const name = match[1];
    if (!EMOTE_SET.has(name)) continue; // 非白名单：保持原文，继续向后扫
    if (match.index > last) {
      segments.push({ type: 'text', value: source.slice(last, match.index) });
    }
    segments.push({ type: 'emote', value: name });
    last = match.index + match[0].length;
  }
  if (last < source.length) {
    segments.push({ type: 'text', value: source.slice(last) });
  }
  return segments;
}

/**
 * 把带方括号表情的文本渲染进容器：表情变 <img>，其余原样（保留换行/空白）
 * @param {HTMLElement} container
 * @param {string} text
 */
export function renderEmoteText(container, text) {
  container.textContent = '';
  for (const segment of splitEmoteSegments(text)) {
    if (segment.type === 'text') {
      container.appendChild(document.createTextNode(segment.value));
      continue;
    }

    const img = document.createElement('img');
    img.className = 'emote';
    img.dataset.emote = segment.value;
    img.alt = `[${segment.value}]`;
    img.title = `[${segment.value}]`;
    img.draggable = false;
    img.decoding = 'async';
    img.loading = 'lazy';
    // 素材不存在时不显示破图，退回原始方括号文本
    img.addEventListener('error', () => {
      const fallback = document.createTextNode(`[${segment.value}]`);
      if (img.parentNode === container) container.replaceChild(fallback, img);
    });
    img.src = emoteUrl(segment.value);
    container.appendChild(img);
  }
}
