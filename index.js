const EXTENSION_NAME = 'st-status-panel';
const PROMPT_KEY = 'st_status_panel_prompt';
const PANEL_ID = 'stsp-panel';

function getSTContext() {
    return globalThis.SillyTavern?.getContext?.() || null;
}

function getExtensionFolder() {
    try {
        const url = new URL(import.meta.url);
        const match = url.pathname.match(/\/extensions\/(.+?)\/index\.js$/i);
        if (match && match[1]) {
            return decodeURIComponent(match[1]);
        }
    } catch {
        // ignore
    }
    return `third-party/${EXTENSION_NAME}`;
}

function createBuiltInProfiles() {
    return [
        {
            id: 'modern_daily',
            name: '現代日常',
            fields: [
                { id: 'f_time', enabled: true, icon: '🕐', label: '時間', type: 'text', hint: 'YYYY-MM-DD HH:MM' },
                { id: 'f_loc', enabled: true, icon: '📍', label: '地點', type: 'text', hint: '目前所在場景' },
                { id: 'f_aff', enabled: true, icon: '❤️', label: '好感度', type: 'progress', hint: '50/100' },
                { id: 'f_mood', enabled: true, icon: '💬', label: '心情', type: 'text', hint: '角色目前情緒' },
                { id: 'f_outfit', enabled: true, icon: '👗', label: '服裝', type: 'wide', hint: '目前穿著' },
                { id: 'f_items', enabled: true, icon: '🎒', label: '物品', type: 'tags', hint: '隨身物品（頓號分隔）' },
            ],
        },
        {
            id: 'fantasy_rpg',
            name: '奇幻冒險 / RPG',
            fields: [
                { id: 'f_time', enabled: true, icon: '🕐', label: '時間', type: 'text', hint: '紀年/時段' },
                { id: 'f_loc', enabled: true, icon: '📍', label: '地點', type: 'text', hint: '所在王國/區域' },
                { id: 'f_hp', enabled: true, icon: '💚', label: '生命值', type: 'progress', hint: '100/100' },
                { id: 'f_mp', enabled: true, icon: '💧', label: '魔力', type: 'progress', hint: '50/50' },
                { id: 'f_lv', enabled: true, icon: '⭐', label: '等級', type: 'text', hint: 'Lv.1' },
                { id: 'f_gold', enabled: true, icon: '💰', label: '金幣', type: 'text', hint: '目前持有數量' },
                { id: 'f_equip', enabled: true, icon: '⚔️', label: '裝備', type: 'wide', hint: '武器與防具' },
                { id: 'f_bag', enabled: true, icon: '🎒', label: '背包', type: 'tags', hint: '道具（頓號分隔）' },
                { id: 'f_quest', enabled: true, icon: '📜', label: '任務', type: 'wide', hint: '目前目標' },
            ],
        },
        {
            id: 'scifi_cyber',
            name: '科幻 / 賽博龐克',
            fields: [
                { id: 'f_date', enabled: true, icon: '📅', label: '日期', type: 'text', hint: '星曆或年月日' },
                { id: 'f_zone', enabled: true, icon: '🛰️', label: '區域', type: 'text', hint: '目前區域/艦艙' },
                { id: 'f_stamina', enabled: true, icon: '⚡', label: '體力', type: 'progress', hint: '80/100' },
                { id: 'f_shield', enabled: true, icon: '🛡️', label: '護盾', type: 'progress', hint: '100/100' },
                { id: 'f_credit', enabled: true, icon: '💳', label: '信用點', type: 'text', hint: '目前餘額' },
                { id: 'f_gear', enabled: true, icon: '🔧', label: '裝備', type: 'tags', hint: '隨身裝置（頓號分隔）' },
                { id: 'f_goal', enabled: true, icon: '🎯', label: '當前目標', type: 'wide', hint: '下一步任務' },
            ],
        },
        {
            id: 'xianxia',
            name: '古風 / 修仙',
            fields: [
                { id: 'f_hour', enabled: true, icon: '🕯️', label: '時辰', type: 'text', hint: '例：申時三刻' },
                { id: 'f_loc', enabled: true, icon: '⛰️', label: '地點', type: 'text', hint: '宗門/城池/秘境' },
                { id: 'f_realm', enabled: true, icon: '✨', label: '修為', type: 'text', hint: '境界層數' },
                { id: 'f_aff', enabled: true, icon: '❤️', label: '好感度', type: 'progress', hint: '50/100' },
                { id: 'f_spirit', enabled: true, icon: '💎', label: '靈石', type: 'text', hint: '數量與品階' },
                { id: 'f_outfit', enabled: true, icon: '👘', label: '衣著', type: 'wide', hint: '服飾細節' },
                { id: 'f_items', enabled: true, icon: '🗡️', label: '法寶', type: 'tags', hint: '隨身法寶/丹藥（頓號分隔）' },
                { id: 'f_state', enabled: true, icon: '☯️', label: '狀態', type: 'text', hint: '傷勢/靈氣/情緒' },
            ],
        },
    ];
}

function generateId(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

const DEFAULT_SETTINGS = {
    enabled: true,
    position: 'top', // 'top' | 'side'
    collapsed: false,
    hideRaw: true,
    showExtra: true,
    bindCharacter: true,
    injectPrompt: true,
    autoPrompt: true,
    promptDepth: 0,
    promptText: '',
    activeProfileId: 'modern_daily',
    profiles: createBuiltInProfiles(),
    characterProfiles: {}, // { [charKey]: profileId }
};

const FIELD_ICONS_FALLBACK = {
    time: '🕐',
    location: '📍',
    affection: '❤️',
    mood: '💬',
    outfit: '👗',
    items: '🎒',
    hp: '💚',
    default: '📌',
};

const STATUS_TAG_NAME = '(?:status|狀態欄|状态栏)';
const STATUS_BLOCK_REGEX = new RegExp(`<${STATUS_TAG_NAME}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${STATUS_TAG_NAME}\\s*>`, 'gi');
const STATUS_OPEN_TEXT_REGEX = new RegExp(`<${STATUS_TAG_NAME}(?:\\s[^>]*)?>`, 'i');
const STATUS_CLOSE_TEXT_REGEX = new RegExp(`<\\/${STATUS_TAG_NAME}\\s*>`, 'i');
const STATUS_PRE_FULL_REGEX = new RegExp(`^<${STATUS_TAG_NAME}(?:\\s[^>]*)?>[\\s\\S]*?<\\/${STATUS_TAG_NAME}\\s*>$`, 'i');
const STATUS_PRE_OPEN_REGEX = new RegExp(`^<${STATUS_TAG_NAME}(?:\\s[^>]*)?>`, 'i');
const STATUS_HTML_BLOCK_REGEX = new RegExp(
    `(?:&lt;|<)${STATUS_TAG_NAME}(?:\\s[^&<>]*?)?(?:&gt;|>)[\\s\\S]*?(?:&lt;|<)\\/${STATUS_TAG_NAME}\\s*(?:&gt;|>)`,
    'gi',
);
const STATUS_HTML_UNCLOSED_REGEX = new RegExp(
    `(?:&lt;|<)${STATUS_TAG_NAME}(?:\\s[^&<>]*?)?(?:&gt;|>)[\\s\\S]*$`,
    'gi',
);
const STATUS_INLINE_TAG_NAMES = '(?:time|時間|时间|location|地點|地点|affection|favor|好感度|好感|mood|心情|情緒|情绪|outfit|clothes|服裝|服装|穿著|穿着|items|inventory|物品|道具|背包)';
const STATUS_INLINE_HTML_REGEX = new RegExp(
    `(?:&lt;|<)${STATUS_INLINE_TAG_NAMES}(?:\\s[^&<>]*?)?(?:&gt;|>)[\\s\\S]*?(?:&lt;|<)\\/${STATUS_INLINE_TAG_NAMES}\\s*(?:&gt;|>)`,
    'gi',
);

let _chatObserver = null;
let _hideRawScheduled = false;
let _isMutatingDom = false;

const INLINE_TAG_MAP = [
    { key: 'time', label: '時間', regex: /<(?:time|時間|时间)>([\s\S]*?)<\/(?:time|時間|时间)>/i },
    { key: 'location', label: '地點', regex: /<(?:location|地點|地点)>([\s\S]*?)<\/(?:location|地點|地点)>/i },
    { key: 'affection', label: '好感度', regex: /<(?:affection|favor|好感度|好感)>([\s\S]*?)<\/(?:affection|favor|好感度|好感)>/i },
    { key: 'mood', label: '心情', regex: /<(?:mood|心情|情緒|情绪)>([\s\S]*?)<\/(?:mood|心情|情緒|情绪)>/i },
    { key: 'outfit', label: '服裝', regex: /<(?:outfit|clothes|服裝|服装|穿著|穿着)>([\s\S]*?)<\/(?:outfit|clothes|服裝|服装|穿著|穿着)>/i },
    { key: 'items', label: '物品', regex: /<(?:items|inventory|物品|道具|背包)>([\s\S]*?)<\/(?:items|inventory|物品|道具|背包)>/i },
];

function getSettings() {
    const ctx = getSTContext();
    const store = ctx?.extensionSettings || {};
    if (!store[EXTENSION_NAME]) {
        store[EXTENSION_NAME] = {
            ...DEFAULT_SETTINGS,
            profiles: createBuiltInProfiles(),
            characterProfiles: {},
        };
    }
    const s = store[EXTENSION_NAME];
    for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
        if (s[k] === undefined) {
            if (k === 'profiles') {
                s[k] = createBuiltInProfiles();
            } else if (k === 'characterProfiles') {
                s[k] = {};
            } else {
                s[k] = v;
            }
        }
    }
    if (!Array.isArray(s.profiles) || s.profiles.length === 0) {
        s.profiles = createBuiltInProfiles();
    }
    if (!s.profiles.some(p => p.id === s.activeProfileId)) {
        s.activeProfileId = s.profiles[0].id;
    }
    if (!s.characterProfiles || typeof s.characterProfiles !== 'object') {
        s.characterProfiles = {};
    }
    return s;
}

function saveSettings() {
    getSTContext()?.saveSettingsDebounced?.();
}

function getActiveProfile() {
    const s = getSettings();
    return s.profiles.find(p => p.id === s.activeProfileId) || s.profiles[0];
}

function getCurrentCharacterKey() {
    const ctx = getSTContext();
    if (!ctx) return null;
    if (ctx.groupId) return `group:${ctx.groupId}`;
    if (ctx.characterId !== undefined && ctx.characters?.[ctx.characterId]) {
        const ch = ctx.characters[ctx.characterId];
        return `char:${ch.avatar || ch.name}`;
    }
    if (ctx.name2) return `char:${ctx.name2}`;
    return null;
}

function buildAutoPrompt(profile) {
    const enabledFields = (profile?.fields || []).filter(f => f.enabled && f.label.trim());
    if (enabledFields.length === 0) return '';
    const lines = enabledFields.map(f => {
        const hint = (f.hint || '').trim() || (
            f.type === 'progress' ? '50/100' :
            f.type === 'tags' ? '項目1、項目2' :
            '目前狀態'
        );
        return `${f.label.trim()}：${hint}`;
    });
    return `請在每次回覆的最末尾，附上目前劇情的狀態欄（使用以下格式，隨劇情變化即時更新）：\n<status>\n${lines.join('\n')}\n</status>`;
}

function syncExtensionPrompt() {
    const ctx = getSTContext();
    const setPrompt = ctx?.setExtensionPrompt;
    const promptTypes = ctx?.extension_prompt_types;
    const s = getSettings();

    if (s.autoPrompt) {
        s.promptText = buildAutoPrompt(getActiveProfile());
        const $promptText = $('#stsp_prompt_text');
        if ($promptText.length) {
            $promptText.val(s.promptText);
        }
    }

    if (typeof setPrompt !== 'function') return;
    const inChatType = promptTypes?.IN_CHAT ?? 1;
    if (s.enabled && s.injectPrompt && s.promptText.trim()) {
        setPrompt(
            PROMPT_KEY,
            s.promptText.trim(),
            inChatType,
            Number(s.promptDepth) || 0,
            false,
        );
    } else {
        setPrompt(PROMPT_KEY, '', inChatType, 0, false);
    }
}

function normalizeLabel(label) {
    return String(label || '').trim().toLowerCase().replace(/\s+/g, '');
}

function classifyFieldFallback(label) {
    const low = normalizeLabel(label);
    if (/時間|时间|日期|時辰|时辰|time|date/.test(low)) return 'time';
    if (/地點|地点|場景|场景|位置|區域|区域|location|place|zone/.test(low)) return 'location';
    if (/好感|親密|亲密|關係|关系|affection|favor|trust/.test(low)) return 'affection';
    if (/心情|情緒|情绪|狀態|状态|mood|status/.test(low)) return 'mood';
    if (/服裝|服装|穿著|穿着|衣著|衣着|outfit|clothes/.test(low)) return 'outfit';
    if (/物品|道具|背包|攜帶|携带|法寶|法宝|裝備|装备|items?|inventory|gear/.test(low)) return 'items';
    if (/體力|体力|生命|血量|魔力|護盾|护盾|hp|mp|stamina|shield/.test(low)) return 'hp';
    return 'default';
}

function parseProgressValue(valueStr) {
    const ratioMatch = String(valueStr).match(/(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
    if (ratioMatch) {
        const cur = parseFloat(ratioMatch[1]);
        const max = parseFloat(ratioMatch[2]);
        if (max > 0) {
            return {
                percent: Math.max(0, Math.min(100, (cur / max) * 100)),
                text: `${cur}/${max}`,
            };
        }
    }
    const pctMatch = String(valueStr).match(/(-?\d+(?:\.\d+)?)\s*%/);
    if (pctMatch) {
        const val = parseFloat(pctMatch[1]);
        return {
            percent: Math.max(0, Math.min(100, val)),
            text: `${val}%`,
        };
    }
    return null;
}

function splitItems(valueStr) {
    return String(valueStr)
        .split(/[、,，;；\n]+/)
        .map(item => item.trim())
        .filter(Boolean);
}

function parseRawStatusEntries(rawText) {
    if (!rawText || typeof rawText !== 'string') return null;

    // 1. 優先解析最後一個 <status> / <狀態欄> / <状态栏> 區塊
    const matches = [...rawText.matchAll(STATUS_BLOCK_REGEX)];
    if (matches.length > 0) {
        const block = matches[matches.length - 1][1].trim();
        if (!block) return null;

        // 1a. JSON
        if (block.startsWith('{') && block.endsWith('}')) {
            try {
                const obj = JSON.parse(block);
                const entries = Object.entries(obj).map(([k, v]) => ({
                    label: k.trim(),
                    value: Array.isArray(v) ? v.join('、') : String(v ?? '').trim(),
                })).filter(e => e.label && e.value);
                return entries.length ? entries : null;
            } catch {
                // fallback
            }
        }

        // 1b. 區塊內 XML 標籤
        const inlineInside = parseInlineTags(block);
        if (inlineInside && inlineInside.length > 0) {
            return inlineInside;
        }

        // 1c. 逐行 Key: Value / Key：Value
        const entries = [];
        for (const rawLine of block.split(/\r?\n/)) {
            const line = rawLine.trim().replace(/^[-*•]\s*/, '');
            if (!line) continue;
            const sepMatch = line.match(/^([^:：]+)[:：]\s*(.+)$/);
            if (sepMatch) {
                const label = sepMatch[1].trim();
                const value = sepMatch[2].trim();
                if (label && value) {
                    entries.push({ label, value });
                }
            }
        }
        if (entries.length > 0) return entries;
    }

    // 2. 回退：散落在正文中的獨立標籤
    return parseInlineTags(rawText);
}

function parseInlineTags(text) {
    const entries = [];
    for (const def of INLINE_TAG_MAP) {
        const m = text.match(def.regex);
        if (m && m[1].trim()) {
            entries.push({ label: def.label, value: m[1].trim() });
        }
    }
    return entries.length > 0 ? entries : null;
}

function mapEntriesToProfileFields(rawEntries) {
    if (!rawEntries || rawEntries.length === 0) return null;

    const s = getSettings();
    const profile = getActiveProfile();
    const configFields = profile?.fields || [];

    const configByNorm = new Map();
    for (const cf of configFields) {
        configByNorm.set(normalizeLabel(cf.label), cf);
    }

    const usedNorms = new Set();
    const orderedResult = [];

    // 先依目前預設的欄位順序排列已啟用項目
    for (const cf of configFields) {
        if (!cf.enabled) continue;
        const norm = normalizeLabel(cf.label);
        const match = rawEntries.find(e => normalizeLabel(e.label) === norm);
        if (match) {
            usedNorms.add(norm);
            orderedResult.push({
                label: cf.label,
                value: match.value,
                icon: cf.icon || FIELD_ICONS_FALLBACK[classifyFieldFallback(cf.label)] || '📌',
                type: cf.type || 'text',
                fallbackKey: classifyFieldFallback(cf.label),
            });
        }
    }

    // 再處理不在目前預設內的額外項目（若使用者有開啟 showExtra）
    if (s.showExtra) {
        for (const e of rawEntries) {
            const norm = normalizeLabel(e.label);
            if (usedNorms.has(norm)) continue;
            // 若該欄位在預設中明確存在但被關閉（enabled=false），就不要顯示它
            if (configByNorm.has(norm) && !configByNorm.get(norm).enabled) {
                continue;
            }
            const fk = classifyFieldFallback(e.label);
            orderedResult.push({
                label: e.label,
                value: e.value,
                icon: FIELD_ICONS_FALLBACK[fk] || '📌',
                type: fk === 'affection' || fk === 'hp' ? 'progress' :
                      fk === 'items' ? 'tags' :
                      fk === 'outfit' ? 'wide' : 'text',
                fallbackKey: fk,
            });
        }
    }

    return orderedResult.length > 0 ? orderedResult : null;
}

function syncHideRawBodyClass() {
    const s = getSettings();
    document.body.classList.toggle('stsp-hide-raw', !!(s.enabled && s.hideRaw));
}

function unhideRawStatusInDom() {
    const hiddenEls = document.querySelectorAll('#chat .mes_text .stsp-raw-hidden');
    for (const el of hiddenEls) {
        if (el.tagName === 'SPAN' && el.dataset.stspWrapped === '1') {
            el.replaceWith(...el.childNodes);
        } else {
            el.classList.remove('stsp-raw-hidden');
        }
    }
}

function hideElement(el) {
    if (el && !el.classList.contains('stsp-raw-hidden')) {
        el.classList.add('stsp-raw-hidden');
    }
}

function stripRawStatusInMesNode(node) {
    if (!node) return;

    // 1. 程式碼區塊 <pre>（常見於 Gemini 用 ```xml 包裹 <status>...</status>，含 hljs <span> 著色）
    const pres = node.querySelectorAll('pre');
    for (const pre of pres) {
        if (pre.classList.contains('stsp-raw-hidden')) continue;
        const text = (pre.textContent || '').trim();
        if (STATUS_PRE_FULL_REGEX.test(text) || STATUS_PRE_OPEN_REGEX.test(text)) {
            hideElement(pre);
        }
    }

    // 2. 直接被瀏覽器當成自訂 DOM 標籤的 <status> / <狀態欄> / <状态栏>
    const customTags = node.querySelectorAll('status, 狀態欄, 状态栏');
    for (const tag of customTags) {
        hideElement(tag);
    }

    // 3. 跨段落 <p> 的轉義標籤（例：<p>&lt;status&gt;</p><p>時間：...</p><p>&lt;/status&gt;</p>）
    const children = Array.from(node.children);
    let inStatusBlock = false;
    for (const child of children) {
        if (child.tagName === 'PRE' || child.classList.contains('stsp-raw-hidden')) continue;
        const txt = (child.textContent || '').trim();
        if (!inStatusBlock) {
            const hasOpen = STATUS_OPEN_TEXT_REGEX.test(txt);
            const hasClose = STATUS_CLOSE_TEXT_REGEX.test(txt);
            if (hasOpen && !hasClose) {
                // 若該段落開頭就是狀態標籤，整段隱藏並繼續往後隱藏直到遇到結束標籤
                if (STATUS_PRE_OPEN_REGEX.test(txt)) {
                    hideElement(child);
                } else {
                    // 該段落前半段還有正文，只隱藏後半段
                    const rawHtml = child.innerHTML;
                    const updated = rawHtml.replace(
                        STATUS_HTML_UNCLOSED_REGEX,
                        '<span class="stsp-raw-hidden" data-stsp-wrapped="1">$&</span>',
                    );
                    if (updated !== rawHtml) {
                        child.innerHTML = updated;
                    }
                }
                inStatusBlock = true;
            }
        } else {
            const hasClose = STATUS_CLOSE_TEXT_REGEX.test(txt);
            hideElement(child);
            if (hasClose) {
                inStatusBlock = false;
            }
        }
    }

    // 4. 單一段落或內嵌的 <status>...</status>（含 &lt;status&gt; 轉義、跨 <br>、獨立標籤）
    const targets = children.length > 0 ? children : [node];
    for (const el of targets) {
        if (el.tagName === 'PRE' || el.classList.contains('stsp-raw-hidden')) continue;
        const textCheck = el.textContent || '';
        const hasStatusToken =
            STATUS_OPEN_TEXT_REGEX.test(textCheck) ||
            STATUS_CLOSE_TEXT_REGEX.test(textCheck) ||
            /<(?:time|時間|时间|location|地點|地点|affection|favor|好感度|好感|mood|心情|情緒|情绪|outfit|clothes|服裝|服装|穿著|穿着|items|inventory|物品|道具|背包)(?:\s[^>]*)?>/i.test(textCheck);
        if (!hasStatusToken) continue;

        const origHtml = el.innerHTML;
        let nextHtml = origHtml;

        // 避免重複包裹
        if (origHtml.includes('data-stsp-wrapped="1"')) {
            continue;
        }

        // 先處理完整閉合的 <status>...</status>
        nextHtml = nextHtml.replace(
            STATUS_HTML_BLOCK_REGEX,
            '<span class="stsp-raw-hidden" data-stsp-wrapped="1">$&</span>',
        );

        // 若串流中尚未輸出完結束標籤，也先隱藏尾端避免閃爍
        if (nextHtml === origHtml && STATUS_OPEN_TEXT_REGEX.test(textCheck) && !STATUS_CLOSE_TEXT_REGEX.test(textCheck)) {
            nextHtml = nextHtml.replace(
                STATUS_HTML_UNCLOSED_REGEX,
                '<span class="stsp-raw-hidden" data-stsp-wrapped="1">$&</span>',
            );
        }

        // 最後處理獨立 inline 標籤（<time>...</time> 等）
        if (nextHtml === origHtml) {
            nextHtml = nextHtml.replace(
                STATUS_INLINE_HTML_REGEX,
                '<span class="stsp-raw-hidden" data-stsp-wrapped="1">$&</span>',
            );
        }

        if (nextHtml !== origHtml) {
            el.innerHTML = nextHtml;
            // 若隱藏後整個段落沒有剩餘可見文字，連空段落一起隱藏以免留白
            const clone = el.cloneNode(true);
            clone.querySelectorAll('.stsp-raw-hidden').forEach(x => x.remove());
            if (!(clone.textContent || '').trim() && !clone.querySelector('img,video,audio')) {
                hideElement(el);
            }
        }
    }
}

function stripRawStatusFromDom() {
    syncHideRawBodyClass();
    const s = getSettings();
    if (_isMutatingDom) return;

    _isMutatingDom = true;
    try {
        if (!s.enabled || !s.hideRaw) {
            unhideRawStatusInDom();
            return;
        }
        const nodes = document.querySelectorAll('#chat .mes_text');
        for (const node of nodes) {
            stripRawStatusInMesNode(node);
        }
    } finally {
        _isMutatingDom = false;
    }
}

function scheduleStripRawStatus() {
    if (_hideRawScheduled) return;
    _hideRawScheduled = true;
    const run = () => {
        _hideRawScheduled = false;
        stripRawStatusFromDom();
    };
    if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(run);
    } else {
        setTimeout(run, 16);
    }
}

function attachChatObserver() {
    const chat = document.getElementById('chat');
    if (!chat) return;
    if (_chatObserver && _chatObserver._target === chat) return;
    if (_chatObserver) {
        _chatObserver.disconnect();
    }
    const observer = new MutationObserver((mutations) => {
        if (_isMutatingDom) return;
        const s = getSettings();
        if (!s.enabled || !s.hideRaw) return;
        const relevant = mutations.some(m => m.addedNodes.length > 0 || m.type === 'characterData');
        if (relevant) {
            scheduleStripRawStatus();
        }
    });
    observer.observe(chat, { childList: true, subtree: true, characterData: true });
    observer._target = chat;
    _chatObserver = observer;
}

function updateFixedTopSpacer() {
    const chat = document.getElementById('chat');
    if (!chat) return;
    const s = getSettings();
    const panel = document.getElementById(PANEL_ID);
    if (s.enabled && s.position === 'fixed-top' && panel) {
        const rect = panel.getBoundingClientRect();
        const extraTop = Math.ceil(rect.height + 10);
        chat.style.setProperty('padding-top', `${extraTop}px`);
    } else if (chat.dataset.stspPadded === '1') {
        chat.style.removeProperty('padding-top');
        delete chat.dataset.stspPadded;
    }
    if (s.enabled && s.position === 'fixed-top' && panel) {
        chat.dataset.stspPadded = '1';
    }
}

function switchProfile(profileId, { bindToChar = true } = {}) {
    const s = getSettings();
    if (!s.profiles.some(p => p.id === profileId)) return;
    s.activeProfileId = profileId;

    if (bindToChar && s.bindCharacter) {
        const charKey = getCurrentCharacterKey();
        if (charKey) {
            s.characterProfiles[charKey] = profileId;
        }
    }

    saveSettings();
    syncProfileUI();
    syncExtensionPrompt();
    scanLatestStatus();
}

function ensurePanelElement() {
    let panel = document.getElementById(PANEL_ID);
    const s = getSettings();

    if (!s.enabled) {
        if (panel) panel.remove();
        syncHideRawBodyClass();
        updateFixedTopSpacer();
        return null;
    }

    if (!panel) {
        panel = document.createElement('div');
        panel.id = PANEL_ID;

        const header = document.createElement('div');
        header.className = 'stsp-header';
        header.addEventListener('click', (ev) => {
            if (ev.target.closest('.stsp-header-select')) return;
            const settings = getSettings();
            settings.collapsed = !settings.collapsed;
            panel.classList.toggle('stsp-collapsed', settings.collapsed);
            saveSettings();
            setTimeout(updateFixedTopSpacer, 30);
        });

        const title = document.createElement('div');
        title.className = 'stsp-title';
        title.textContent = '📊';

        const select = document.createElement('select');
        select.className = 'stsp-header-select';
        select.id = 'stsp-header-profile';
        select.title = '快速切換場景預設組';
        select.addEventListener('click', (ev) => ev.stopPropagation());
        select.addEventListener('change', (ev) => {
            switchProfile(ev.target.value, { bindToChar: true });
        });

        const summary = document.createElement('div');
        summary.className = 'stsp-summary';
        summary.id = 'stsp-summary';

        const icon = document.createElement('i');
        icon.className = 'stsp-toggle-icon fa-solid fa-chevron-down';

        header.append(title, select, summary, icon);

        const body = document.createElement('div');
        body.className = 'stsp-body';
        body.id = 'stsp-body';

        panel.append(header, body);
    }

    // 同步標題列下拉選單選項
    const headerSelect = panel.querySelector('#stsp-header-profile');
    if (headerSelect) {
        headerSelect.innerHTML = '';
        for (const p of s.profiles) {
            const opt = document.createElement('option');
            opt.value = p.id;
            opt.textContent = p.name;
            if (p.id === s.activeProfileId) opt.selected = true;
            headerSelect.appendChild(opt);
        }
    }

    panel.classList.toggle('stsp-top', s.position === 'top');
    panel.classList.toggle('stsp-fixed-top', s.position === 'fixed-top');
    panel.classList.toggle('stsp-side', s.position === 'side');
    panel.classList.toggle('stsp-collapsed', !!s.collapsed);

    if (s.position === 'top') {
        const sheld = document.getElementById('sheld');
        const chat = document.getElementById('chat');
        if (sheld && chat) {
            if (panel.parentElement !== sheld || panel.nextElementSibling !== chat) {
                sheld.insertBefore(panel, chat);
            }
        } else if (panel.parentElement !== document.body) {
            document.body.appendChild(panel);
        }
    } else if (panel.parentElement !== document.body) {
        document.body.appendChild(panel);
    }

    setTimeout(updateFixedTopSpacer, 30);
    return panel;
}

function renderStatus(fields) {
    const panel = ensurePanelElement();
    if (!panel) return;

    const body = panel.querySelector('#stsp-body');
    const summary = panel.querySelector('#stsp-summary');
    if (!body || !summary) return;

    body.innerHTML = '';

    if (!fields || fields.length === 0) {
        summary.textContent = '尚未偵測到狀態標籤';
        const empty = document.createElement('div');
        empty.className = 'stsp-empty';
        empty.textContent = '等待角色回覆中的 <status>...</status> 標籤...';
        body.appendChild(empty);
        return;
    }

    const summaryParts = [];
    for (const f of fields) {
        if (f.fallbackKey === 'time' || f.fallbackKey === 'location' || f.fallbackKey === 'affection') {
            summaryParts.push(f.value);
        }
    }
    summary.textContent = summaryParts.slice(0, 3).join(' · ') || `${fields.length} 項狀態`;

    for (const field of fields) {
        const card = document.createElement('div');
        card.className = 'stsp-field';
        if (field.type === 'wide' || field.type === 'tags') {
            card.classList.add('stsp-wide');
        }

        const labelEl = document.createElement('div');
        labelEl.className = 'stsp-label';

        const labelMain = document.createElement('span');
        labelMain.className = 'stsp-label-main';
        labelMain.textContent = `${field.icon} ${field.label}`;
        labelEl.appendChild(labelMain);

        const progress = field.type === 'progress' ? parseProgressValue(field.value) : null;
        if (progress) {
            const pctText = document.createElement('span');
            pctText.textContent = progress.text;
            labelEl.appendChild(pctText);
        }

        card.appendChild(labelEl);

        if (progress) {
            const barWrap = document.createElement('div');
            barWrap.className = 'stsp-progress-wrap';
            const bar = document.createElement('div');
            bar.className = 'stsp-progress-bar';
            if (/魔力|護盾|护盾|體力|体力|mp|shield|stamina/i.test(field.label)) {
                bar.classList.add('stsp-bar-alt');
            }
            bar.style.width = `${progress.percent}%`;
            barWrap.appendChild(bar);
            card.appendChild(barWrap);
        } else if (field.type === 'tags') {
            const tagsWrap = document.createElement('div');
            tagsWrap.className = 'stsp-tags';
            const items = splitItems(field.value);
            if (items.length > 0) {
                for (const item of items) {
                    const tag = document.createElement('span');
                    tag.className = 'stsp-tag';
                    tag.textContent = item;
                    tagsWrap.appendChild(tag);
                }
                card.appendChild(tagsWrap);
            } else {
                const valueEl = document.createElement('div');
                valueEl.className = 'stsp-value';
                valueEl.textContent = field.value;
                card.appendChild(valueEl);
            }
        } else {
            const valueEl = document.createElement('div');
            valueEl.className = 'stsp-value';
            valueEl.textContent = field.value;
            card.appendChild(valueEl);
        }

        body.appendChild(card);
    }
}

function scanLatestStatus() {
    const s = getSettings();
    if (!s.enabled) {
        ensurePanelElement();
        return;
    }

    const context = getSTContext();
    const chat = context?.chat || [];
    let latestFields = null;

    for (let i = chat.length - 1; i >= 0; i--) {
        const msg = chat[i];
        if (!msg || msg.is_user || msg.is_system) continue;
        const rawEntries = parseRawStatusEntries(msg.mes);
        if (rawEntries && rawEntries.length > 0) {
            latestFields = mapEntriesToProfileFields(rawEntries);
            break;
        }
    }

    renderStatus(latestFields);
    stripRawStatusFromDom();
}

function maybeApplyCharacterProfile() {
    const s = getSettings();
    if (!s.bindCharacter) return;
    const charKey = getCurrentCharacterKey();
    if (!charKey) return;
    const boundId = s.characterProfiles[charKey];
    if (boundId && boundId !== s.activeProfileId && s.profiles.some(p => p.id === boundId)) {
        s.activeProfileId = boundId;
        saveSettings();
        syncProfileUI();
        syncExtensionPrompt();
    }
}

function renderFieldsEditor() {
    const container = document.getElementById('stsp_fields_list');
    if (!container) return;
    container.innerHTML = '';

    const profile = getActiveProfile();
    if (!profile) return;

    const fields = profile.fields || [];
    fields.forEach((field, idx) => {
        const row = document.createElement('div');
        row.className = 'stsp-field-editor';
        if (!field.enabled) row.classList.add('stsp-disabled');

        // 第一列：啟用勾選 + 圖示 + 欄位名稱
        const top = document.createElement('div');
        top.className = 'stsp-fe-top';

        const chk = document.createElement('input');
        chk.type = 'checkbox';
        chk.checked = !!field.enabled;
        chk.title = '啟用或停用此欄位';
        chk.addEventListener('change', () => {
            field.enabled = chk.checked;
            row.classList.toggle('stsp-disabled', !field.enabled);
            saveSettings();
            syncExtensionPrompt();
            scanLatestStatus();
        });

        const iconInput = document.createElement('input');
        iconInput.type = 'text';
        iconInput.className = 'text_pole stsp-fe-icon';
        iconInput.value = field.icon || '📌';
        iconInput.title = '欄位圖示 (Emoji)';
        iconInput.addEventListener('input', () => {
            field.icon = iconInput.value || '📌';
            saveSettings();
            scanLatestStatus();
        });

        const labelInput = document.createElement('input');
        labelInput.type = 'text';
        labelInput.className = 'text_pole stsp-fe-label';
        labelInput.value = field.label || '';
        labelInput.placeholder = '欄位名稱';
        labelInput.addEventListener('input', () => {
            field.label = labelInput.value;
            saveSettings();
            syncExtensionPrompt();
            scanLatestStatus();
        });

        top.append(chk, iconInput, labelInput);

        // 第二列：顯示類型 + 提示格式 + 排序/刪除按鈕
        const bottom = document.createElement('div');
        bottom.className = 'stsp-fe-bottom';

        const typeSelect = document.createElement('select');
        typeSelect.className = 'text_pole stsp-fe-type';
        const types = [
            ['text', '一般文字'],
            ['progress', '進度條'],
            ['tags', '標籤 (Tags)'],
            ['wide', '整列寬卡片'],
        ];
        for (const [val, txt] of types) {
            const opt = document.createElement('option');
            opt.value = val;
            opt.textContent = txt;
            if (field.type === val) opt.selected = true;
            typeSelect.appendChild(opt);
        }
        typeSelect.addEventListener('change', () => {
            field.type = typeSelect.value;
            saveSettings();
            syncExtensionPrompt();
            scanLatestStatus();
        });

        const hintInput = document.createElement('input');
        hintInput.type = 'text';
        hintInput.className = 'text_pole stsp-fe-hint';
        hintInput.value = field.hint || '';
        hintInput.placeholder = '提示詞範例（如 50/100）';
        hintInput.addEventListener('input', () => {
            field.hint = hintInput.value;
            saveSettings();
            syncExtensionPrompt();
        });

        const ops = document.createElement('div');
        ops.className = 'stsp-fe-ops';

        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'menu_button';
        upBtn.textContent = '↑';
        upBtn.title = '上移';
        upBtn.disabled = idx === 0;
        upBtn.addEventListener('click', () => {
            if (idx <= 0) return;
            [fields[idx - 1], fields[idx]] = [fields[idx], fields[idx - 1]];
            saveSettings();
            renderFieldsEditor();
            syncExtensionPrompt();
            scanLatestStatus();
        });

        const downBtn = document.createElement('button');
        downBtn.type = 'button';
        downBtn.className = 'menu_button';
        downBtn.textContent = '↓';
        downBtn.title = '下移';
        downBtn.disabled = idx === fields.length - 1;
        downBtn.addEventListener('click', () => {
            if (idx >= fields.length - 1) return;
            [fields[idx], fields[idx + 1]] = [fields[idx + 1], fields[idx]];
            saveSettings();
            renderFieldsEditor();
            syncExtensionPrompt();
            scanLatestStatus();
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'menu_button';
        delBtn.textContent = '✕';
        delBtn.title = '刪除此欄位';
        delBtn.addEventListener('click', () => {
            fields.splice(idx, 1);
            saveSettings();
            renderFieldsEditor();
            syncExtensionPrompt();
            scanLatestStatus();
        });

        ops.append(upBtn, downBtn, delBtn);
        bottom.append(typeSelect, hintInput, ops);
        row.append(top, bottom);
        container.appendChild(row);
    });
}

function syncProfileUI() {
    const s = getSettings();
    const $select = $('#stsp_profile_select');
    if ($select.length) {
        $select.empty();
        for (const p of s.profiles) {
            const opt = $('<option>').val(p.id).text(p.name);
            if (p.id === s.activeProfileId) opt.prop('selected', true);
            $select.append(opt);
        }
    }
    const $headerSelect = $('#stsp-header-profile');
    if ($headerSelect.length) {
        $headerSelect.val(s.activeProfileId);
    }
    renderFieldsEditor();
}

function bindSettingsUI() {
    const s = getSettings();

    $('#stsp_enabled').prop('checked', !!s.enabled).on('change', function () {
        s.enabled = !!this.checked;
        saveSettings();
        syncExtensionPrompt();
        scanLatestStatus();
    });

    $('#stsp_position').val(s.position).on('change', function () {
        const allowed = ['top', 'fixed-top', 'side'];
        s.position = allowed.includes(this.value) ? this.value : 'top';
        saveSettings();
        scanLatestStatus();
    });

    $('#stsp_hide_raw').prop('checked', !!s.hideRaw).on('change', function () {
        s.hideRaw = !!this.checked;
        saveSettings();
        scanLatestStatus();
    });

    $('#stsp_show_extra').prop('checked', !!s.showExtra).on('change', function () {
        s.showExtra = !!this.checked;
        saveSettings();
        scanLatestStatus();
    });

    $('#stsp_bind_character').prop('checked', !!s.bindCharacter).on('change', function () {
        s.bindCharacter = !!this.checked;
        saveSettings();
    });

    $('#stsp_profile_select').on('change', function () {
        switchProfile(this.value, { bindToChar: true });
    });

    $('#stsp_profile_new').on('click', () => {
        const name = prompt('請輸入新場景預設組名稱：', '自訂預設');
        if (!name || !name.trim()) return;
        const newProfile = {
            id: generateId('prof'),
            name: name.trim(),
            fields: [
                { id: generateId('f'), enabled: true, icon: '🕐', label: '時間', type: 'text', hint: '目前時間' },
                { id: generateId('f'), enabled: true, icon: '📍', label: '地點', type: 'text', hint: '目前場景' },
                { id: generateId('f'), enabled: true, icon: '❤️', label: '好感度', type: 'progress', hint: '50/100' },
            ],
        };
        s.profiles.push(newProfile);
        switchProfile(newProfile.id, { bindToChar: true });
    });

    $('#stsp_profile_dup').on('click', () => {
        const current = getActiveProfile();
        if (!current) return;
        const name = prompt('請輸入複製後的名稱：', `${current.name} (副本)`);
        if (!name || !name.trim()) return;
        const cloned = {
            id: generateId('prof'),
            name: name.trim(),
            fields: (current.fields || []).map(f => ({ ...f, id: generateId('f') })),
        };
        s.profiles.push(cloned);
        switchProfile(cloned.id, { bindToChar: true });
    });

    $('#stsp_profile_rename').on('click', () => {
        const current = getActiveProfile();
        if (!current) return;
        const name = prompt('請輸入新名稱：', current.name);
        if (!name || !name.trim()) return;
        current.name = name.trim();
        saveSettings();
        syncProfileUI();
        ensurePanelElement();
    });

    $('#stsp_profile_delete').on('click', () => {
        if (s.profiles.length <= 1) {
            alert('至少需要保留一組預設！');
            return;
        }
        const current = getActiveProfile();
        if (!current) return;
        if (!confirm(`確定要刪除「${current.name}」嗎？`)) return;
        s.profiles = s.profiles.filter(p => p.id !== current.id);
        s.activeProfileId = s.profiles[0].id;
        saveSettings();
        syncProfileUI();
        syncExtensionPrompt();
        scanLatestStatus();
    });

    $('#stsp_profile_export').on('click', () => {
        const payload = JSON.stringify(
            { version: 1, profiles: s.profiles },
            null,
            2,
        );
        const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'st-status-panel-profiles.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    });

    $('#stsp_profile_import').on('click', () => {
        $('#stsp_profile_import_file').trigger('click');
    });

    $('#stsp_profile_import_file').on('change', async function () {
        const file = this.files?.[0];
        this.value = '';
        if (!file) return;
        try {
            const text = await file.text();
            const parsed = JSON.parse(text);
            const list = Array.isArray(parsed) ? parsed : parsed?.profiles;
            if (!Array.isArray(list) || list.length === 0) {
                alert('匯入失敗：找不到有效的預設組列表。');
                return;
            }
            let count = 0;
            for (const p of list) {
                if (!p || !p.name || !Array.isArray(p.fields)) continue;
                s.profiles.push({
                    id: generateId('prof'),
                    name: String(p.name).trim(),
                    fields: p.fields.map(f => ({
                        id: generateId('f'),
                        enabled: f.enabled !== false,
                        icon: String(f.icon || '📌'),
                        label: String(f.label || '').trim(),
                        type: ['text', 'progress', 'tags', 'wide'].includes(f.type) ? f.type : 'text',
                        hint: String(f.hint || ''),
                    })),
                });
                count++;
            }
            if (count > 0) {
                s.activeProfileId = s.profiles[s.profiles.length - 1].id;
                saveSettings();
                syncProfileUI();
                syncExtensionPrompt();
                scanLatestStatus();
                alert(`已成功匯入 ${count} 組場景預設！`);
            } else {
                alert('匯入失敗：檔案內容格式不符。');
            }
        } catch (err) {
            alert(`匯入失敗：${err.message}`);
        }
    });

    $('#stsp_add_field').on('click', () => {
        const current = getActiveProfile();
        if (!current) return;
        current.fields.push({
            id: generateId('f'),
            enabled: true,
            icon: '📌',
            label: '新欄位',
            type: 'text',
            hint: '請填寫狀態',
        });
        saveSettings();
        renderFieldsEditor();
        syncExtensionPrompt();
    });

    $('#stsp_inject_prompt').prop('checked', !!s.injectPrompt).on('change', function () {
        s.injectPrompt = !!this.checked;
        saveSettings();
        syncExtensionPrompt();
    });

    $('#stsp_auto_prompt').prop('checked', !!s.autoPrompt).on('change', function () {
        s.autoPrompt = !!this.checked;
        $('#stsp_prompt_text').prop('readonly', s.autoPrompt);
        saveSettings();
        syncExtensionPrompt();
    });

    $('#stsp_prompt_depth').val(s.promptDepth).on('input', function () {
        const val = parseInt(this.value, 10);
        s.promptDepth = Number.isNaN(val) ? 0 : Math.max(0, Math.min(10, val));
        saveSettings();
        syncExtensionPrompt();
    });

    $('#stsp_prompt_text')
        .prop('readonly', !!s.autoPrompt)
        .val(s.autoPrompt ? buildAutoPrompt(getActiveProfile()) : s.promptText)
        .on('input', function () {
            if (s.autoPrompt) return;
            s.promptText = this.value;
            saveSettings();
            syncExtensionPrompt();
        });

    $('#stsp_rescan_btn').on('click', () => {
        scanLatestStatus();
    });

    $('#stsp_reset_all_profiles').on('click', () => {
        if (!confirm('確定要還原 4 組內建預設（現代日常 / 奇幻冒險 / 科幻 / 古風）嗎？')) return;
        s.profiles = createBuiltInProfiles();
        s.activeProfileId = s.profiles[0].id;
        saveSettings();
        syncProfileUI();
        syncExtensionPrompt();
        scanLatestStatus();
    });

    syncProfileUI();
}

async function loadSettingsHtml() {
    const ctx = getSTContext();
    const folder = getExtensionFolder();
    if (typeof ctx?.renderExtensionTemplateAsync === 'function') {
        try {
            return await ctx.renderExtensionTemplateAsync(folder, 'settings');
        } catch (err) {
            console.warn('[st-status-panel] renderExtensionTemplateAsync failed, falling back to fetch:', err);
        }
    }
    const resp = await fetch(new URL('./settings.html', import.meta.url));
    if (!resp.ok) {
        throw new Error(`Failed to fetch settings.html: ${resp.status}`);
    }
    return await resp.text();
}

jQuery(async () => {
    try {
        const settingsHtml = await loadSettingsHtml();
        const $target = $('#extensions_settings2').length
            ? $('#extensions_settings2')
            : $('#extensions_settings');
        $target.append(settingsHtml);
        bindSettingsUI();
    } catch (err) {
        console.error('[st-status-panel] Failed to load settings UI:', err);
    }

    maybeApplyCharacterProfile();
    syncExtensionPrompt();
    scanLatestStatus();
    attachChatObserver();

    // 雙摺疊螢幕摺疊 / 展開、旋轉螢幕時自動重新調整面板位置與間距
    let resizeTimer = null;
    const onViewportResize = () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            ensurePanelElement();
            updateFixedTopSpacer();
            attachChatObserver();
        }, 120);
    };
    window.addEventListener('resize', onViewportResize);
    window.addEventListener('orientationchange', onViewportResize);
    window.visualViewport?.addEventListener('resize', onViewportResize);

    const ctx = getSTContext();
    const eventSource = ctx?.eventSource;
    const event_types = ctx?.eventTypes || ctx?.event_types;
    if (eventSource && event_types) {
        const onChatChanged = () => {
            setTimeout(() => {
                maybeApplyCharacterProfile();
                scanLatestStatus();
                attachChatObserver();
            }, 120);
        };
        const onChatUpdate = () => setTimeout(scanLatestStatus, 100);

        if (event_types.APP_READY) eventSource.on(event_types.APP_READY, onChatChanged);
        if (event_types.CHAT_CHANGED) eventSource.on(event_types.CHAT_CHANGED, onChatChanged);

        const updateEvents = [
            event_types.MESSAGE_RECEIVED,
            event_types.MESSAGE_EDITED,
            event_types.MESSAGE_DELETED,
            event_types.MESSAGE_SWIPED,
            event_types.MESSAGE_UPDATED,
            event_types.CHARACTER_MESSAGE_RENDERED,
        ].filter(Boolean);
        for (const ev of updateEvents) {
            eventSource.on(ev, onChatUpdate);
        }
    }
});
