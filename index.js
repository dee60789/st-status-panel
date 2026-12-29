import {
    extension_settings,
    getContext,
    loadExtensionTemplateAsync,
} from '../../../extensions.js';
import {
    saveSettingsDebounced,
    eventSource,
    event_types,
    setExtensionPrompt,
    extension_prompt_types,
} from '../../../../script.js';

const EXTENSION_NAME = 'st-status-panel';
const EXTENSION_FOLDER = `third-party/${EXTENSION_NAME}`;
const PROMPT_KEY = 'st_status_panel_prompt';
const PANEL_ID = 'stsp-panel';

const DEFAULT_PROMPT = `請在每次回覆的最末尾，附上目前劇情的狀態欄（使用以下格式，隨劇情變化即時更新）：
<status>
時間：YYYY-MM-DD HH:MM
地點：目前所在場景
好感度：50/100
心情：角色目前情緒
服裝：目前穿著
物品：隨身攜帶或手持物品（用頓號分隔）
</status>`;

const DEFAULT_SETTINGS = {
    enabled: true,
    position: 'top', // 'top' | 'side'
    collapsed: false,
    hideRaw: true,
    injectPrompt: true,
    promptDepth: 0,
    promptText: DEFAULT_PROMPT,
};

const FIELD_ICONS = {
    time: '🕐',
    location: '📍',
    affection: '❤️',
    mood: '💬',
    outfit: '👗',
    items: '🎒',
    hp: '💚',
    default: '📌',
};

const STATUS_BLOCK_REGEX = /<(?:status|狀態欄|状态栏)>([\s\S]*?)<\/(?:status|狀態欄|状态栏)>/gi;

const INLINE_TAG_MAP = [
    { key: 'time', label: '時間', regex: /<(?:time|時間|时间)>([\s\S]*?)<\/(?:time|時間|时间)>/i },
    { key: 'location', label: '地點', regex: /<(?:location|地點|地点)>([\s\S]*?)<\/(?:location|地點|地点)>/i },
    { key: 'affection', label: '好感度', regex: /<(?:affection|favor|好感度|好感)>([\s\S]*?)<\/(?:affection|favor|好感度|好感)>/i },
    { key: 'mood', label: '心情', regex: /<(?:mood|心情|情緒|情绪)>([\s\S]*?)<\/(?:mood|心情|情緒|情绪)>/i },
    { key: 'outfit', label: '服裝', regex: /<(?:outfit|clothes|服裝|服装|穿著|穿着)>([\s\S]*?)<\/(?:outfit|clothes|服裝|服装|穿著|穿着)>/i },
    { key: 'items', label: '物品', regex: /<(?:items|inventory|物品|道具|背包)>([\s\S]*?)<\/(?:items|inventory|物品|道具|背包)>/i },
];

function getSettings() {
    if (!extension_settings[EXTENSION_NAME]) {
        extension_settings[EXTENSION_NAME] = { ...DEFAULT_SETTINGS };
    }
    const s = extension_settings[EXTENSION_NAME];
    for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
        if (s[k] === undefined) {
            s[k] = v;
        }
    }
    return s;
}

function classifyField(label) {
    const low = label.trim().toLowerCase();
    if (/時間|时间|日期|time|date/.test(low)) return 'time';
    if (/地點|地点|場景|场景|位置|location|place/.test(low)) return 'location';
    if (/好感|親密|亲密|關係|关系|affection|favor|trust/.test(low)) return 'affection';
    if (/心情|情緒|情绪|狀態|状态|mood|status/.test(low)) return 'mood';
    if (/服裝|服装|穿著|穿着|衣著|衣着|outfit|clothes/.test(low)) return 'outfit';
    if (/物品|道具|背包|攜帶|携带|items?|inventory/.test(low)) return 'items';
    if (/體力|体力|生命|血量|hp|stamina/.test(low)) return 'hp';
    return 'default';
}

function parseProgressValue(valueStr) {
    const ratioMatch = valueStr.match(/(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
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
    const pctMatch = valueStr.match(/(-?\d+(?:\.\d+)?)\s*%/);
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
    return valueStr
        .split(/[、,，;；\n]+/)
        .map(item => item.trim())
        .filter(Boolean);
}

function parseStatusFromText(rawText) {
    if (!rawText || typeof rawText !== 'string') {
        return null;
    }

    // 1. 優先解析最後一個 <status> / <狀態欄> / <状态栏> 區塊
    const matches = [...rawText.matchAll(STATUS_BLOCK_REGEX)];
    if (matches.length > 0) {
        const block = matches[matches.length - 1][1].trim();
        if (!block) return null;

        // 1a. 若內容是 JSON
        if (block.startsWith('{') && block.endsWith('}')) {
            try {
                const obj = JSON.parse(block);
                const fields = Object.entries(obj).map(([k, v]) => ({
                    key: classifyField(k),
                    label: k,
                    value: Array.isArray(v) ? v.join('、') : String(v ?? ''),
                }));
                return fields.length ? fields : null;
            } catch {
                // 解析失敗則退回逐行解析
            }
        }

        // 1b. 若區塊內使用獨立 XML 標籤
        const inlineInside = parseInlineTags(block);
        if (inlineInside && inlineInside.length > 0) {
            return inlineInside;
        }

        // 1c. 逐行解析 Key: Value / Key：Value
        const fields = [];
        for (const rawLine of block.split(/\r?\n/)) {
            const line = rawLine.trim().replace(/^[-*•]\s*/, '');
            if (!line) continue;
            const sepMatch = line.match(/^([^:：]+)[:：]\s*(.+)$/);
            if (sepMatch) {
                const label = sepMatch[1].trim();
                const value = sepMatch[2].trim();
                if (label && value) {
                    fields.push({
                        key: classifyField(label),
                        label,
                        value,
                    });
                }
            }
        }
        if (fields.length > 0) {
            return fields;
        }
    }

    // 2. 回退：解析散落在正文中的獨立標籤
    return parseInlineTags(rawText);
}

function parseInlineTags(text) {
    const fields = [];
    for (const def of INLINE_TAG_MAP) {
        const m = text.match(def.regex);
        if (m && m[1].trim()) {
            fields.push({
                key: def.key,
                label: def.label,
                value: m[1].trim(),
            });
        }
    }
    return fields.length > 0 ? fields : null;
}

function stripRawStatusFromDom() {
    const s = getSettings();
    if (!s.enabled || !s.hideRaw) return;

    const nodes = document.querySelectorAll('#chat .mes_text');
    for (const node of nodes) {
        if (node.dataset.stspRawHidden === '1') continue;
        const html = node.innerHTML;
        if (!/&lt;(?:status|狀態欄|状态栏)&gt;/i.test(html) && !/<(?:status|狀態欄|状态栏)>/i.test(html)) {
            continue;
        }
        const cleaned = html
            .replace(/&lt;(?:status|狀態欄|状态栏)&gt;[\s\S]*?&lt;\/(?:status|狀態欄|状态栏)&gt;/gi, '')
            .replace(/<(?:status|狀態欄|状态栏)>[\s\S]*?<\/(?:status|狀態欄|状态栏)>/gi, '');
        if (cleaned !== html) {
            node.innerHTML = cleaned.trim();
            node.dataset.stspRawHidden = '1';
        }
    }
}

function ensurePanelElement() {
    let panel = document.getElementById(PANEL_ID);
    const s = getSettings();

    if (!s.enabled) {
        if (panel) panel.remove();
        return null;
    }

    if (!panel) {
        panel = document.createElement('div');
        panel.id = PANEL_ID;

        const header = document.createElement('div');
        header.className = 'stsp-header';
        header.addEventListener('click', () => {
            const settings = getSettings();
            settings.collapsed = !settings.collapsed;
            panel.classList.toggle('stsp-collapsed', settings.collapsed);
            saveSettingsDebounced();
        });

        const title = document.createElement('div');
        title.className = 'stsp-title';
        title.textContent = '📊 狀態欄';

        const summary = document.createElement('div');
        summary.className = 'stsp-summary';
        summary.id = 'stsp-summary';

        const icon = document.createElement('i');
        icon.className = 'stsp-toggle-icon fa-solid fa-chevron-down';

        header.append(title, summary, icon);

        const body = document.createElement('div');
        body.className = 'stsp-body';
        body.id = 'stsp-body';

        panel.append(header, body);
    }

    panel.classList.toggle('stsp-top', s.position === 'top');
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
    } else {
        if (panel.parentElement !== document.body) {
            document.body.appendChild(panel);
        }
    }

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

    // 收合時在標題列顯示摘要（時間 / 地點 / 好感度）
    const summaryParts = [];
    for (const f of fields) {
        if (f.key === 'time' || f.key === 'location' || f.key === 'affection') {
            summaryParts.push(f.value);
        }
    }
    summary.textContent = summaryParts.slice(0, 3).join(' · ') || `${fields.length} 項狀態`;

    for (const field of fields) {
        const card = document.createElement('div');
        card.className = 'stsp-field';
        if (field.key === 'outfit' || field.key === 'items') {
            card.classList.add('stsp-wide');
        }

        const labelEl = document.createElement('div');
        labelEl.className = 'stsp-label';

        const labelMain = document.createElement('span');
        labelMain.className = 'stsp-label-main';
        const icon = FIELD_ICONS[field.key] || FIELD_ICONS.default;
        labelMain.textContent = `${icon} ${field.label}`;
        labelEl.appendChild(labelMain);

        const progress =
            field.key === 'affection' || field.key === 'hp'
                ? parseProgressValue(field.value)
                : null;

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
            bar.style.width = `${progress.percent}%`;
            barWrap.appendChild(bar);
            card.appendChild(barWrap);
        } else if (field.key === 'items') {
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

    const context = getContext();
    const chat = context?.chat || [];
    let latestFields = null;

    // 從最新訊息往回找，直到找到最近一次出現的有效狀態欄
    for (let i = chat.length - 1; i >= 0; i--) {
        const msg = chat[i];
        if (!msg || msg.is_user || msg.is_system) continue;
        const parsed = parseStatusFromText(msg.mes);
        if (parsed && parsed.length > 0) {
            latestFields = parsed;
            break;
        }
    }

    renderStatus(latestFields);
    stripRawStatusFromDom();
}

function syncExtensionPrompt() {
    const s = getSettings();
    if (s.enabled && s.injectPrompt && s.promptText.trim()) {
        setExtensionPrompt(
            PROMPT_KEY,
            s.promptText.trim(),
            extension_prompt_types.IN_CHAT,
            Number(s.promptDepth) || 0,
            false,
        );
    } else {
        setExtensionPrompt(PROMPT_KEY, '', extension_prompt_types.IN_CHAT, 0, false);
    }
}

function bindSettingsUI() {
    const s = getSettings();

    const $enabled = $('#stsp_enabled');
    const $position = $('#stsp_position');
    const $hideRaw = $('#stsp_hide_raw');
    const $injectPrompt = $('#stsp_inject_prompt');
    const $promptDepth = $('#stsp_prompt_depth');
    const $promptText = $('#stsp_prompt_text');

    $enabled.prop('checked', !!s.enabled).on('change', function () {
        s.enabled = !!this.checked;
        saveSettingsDebounced();
        syncExtensionPrompt();
        scanLatestStatus();
    });

    $position.val(s.position).on('change', function () {
        s.position = this.value === 'side' ? 'side' : 'top';
        saveSettingsDebounced();
        scanLatestStatus();
    });

    $hideRaw.prop('checked', !!s.hideRaw).on('change', function () {
        s.hideRaw = !!this.checked;
        saveSettingsDebounced();
        scanLatestStatus();
    });

    $injectPrompt.prop('checked', !!s.injectPrompt).on('change', function () {
        s.injectPrompt = !!this.checked;
        saveSettingsDebounced();
        syncExtensionPrompt();
    });

    $promptDepth.val(s.promptDepth).on('input', function () {
        const val = parseInt(this.value, 10);
        s.promptDepth = Number.isNaN(val) ? 0 : Math.max(0, Math.min(10, val));
        saveSettingsDebounced();
        syncExtensionPrompt();
    });

    $promptText.val(s.promptText).on('input', function () {
        s.promptText = this.value;
        saveSettingsDebounced();
        syncExtensionPrompt();
    });

    $('#stsp_reset_prompt').on('click', () => {
        s.promptText = DEFAULT_PROMPT;
        $promptText.val(DEFAULT_PROMPT);
        saveSettingsDebounced();
        syncExtensionPrompt();
    });

    $('#stsp_rescan_btn').on('click', () => {
        scanLatestStatus();
    });
}

jQuery(async () => {
    const settingsHtml = await loadExtensionTemplateAsync(EXTENSION_FOLDER, 'settings');
    $('#extensions_settings2').append(settingsHtml);

    bindSettingsUI();
    syncExtensionPrompt();
    scanLatestStatus();

    const onChatUpdate = () => setTimeout(scanLatestStatus, 100);

    eventSource.on(event_types.CHAT_CHANGED, onChatUpdate);
    eventSource.on(event_types.MESSAGE_RECEIVED, onChatUpdate);
    eventSource.on(event_types.MESSAGE_EDITED, onChatUpdate);
    eventSource.on(event_types.MESSAGE_DELETED, onChatUpdate);
    eventSource.on(event_types.MESSAGE_SWIPED, onChatUpdate);
    eventSource.on(event_types.CHARACTER_MESSAGE_RENDERED, onChatUpdate);
});
