(() => {
  'use strict';

  const MODULE_ID = 'condition-pins';
  const DECORATION_ID = 'condition-pins';
  const ROOT_NAME = 'condition-pins-root';
  const NATIVE_SCAN_INTERVAL_MS = 350;
  const MAX_NATIVE_SCAN_NODES = 1800;
  const MAX_NATIVE_SCAN_DEPTH = 7;
  const MAX_NATIVE_ANCESTOR_LEVELS = 5;
  const NATIVE_STATE_BY_ROOT = new WeakMap();
  const DOM_STATUS_CACHE_TTL_MS = 120;
  const DOM_STATUS_SELECTOR = 'img,svg,span,div';
  const DOM_STATUS_TAGS = new Set(['IMG', 'SVG', 'SPAN', 'DIV']);
  const CONDITION_BADGE_MIN_SIZE = 7;
  const CONDITION_BADGE_MAX_RADIUS = 7;
  const CONDITION_BADGE_MAX_SIZE = CONDITION_BADGE_MAX_RADIUS * 2;
  const CONDITION_BADGE_REFERENCE_SIZE = 14;
  const TOKEN_REFERENCE_SIZE = 100;
  const CONDITION_BADGE_GAP_RATIO = 2 / CONDITION_BADGE_REFERENCE_SIZE;
  const CONDITION_BADGE_BORDER_WIDTH = 0.5;
  const CONDITION_ICON_SCALE = 10 / 14;
  const CONDITION_BADGE_BORDER_ALPHA = 0.5;
  const CONDITION_BADGE_FILL_ALPHA = 0.75;
  let DOM_STATUS_CACHE = { at: 0, entries: [], ancestors: new Set() };
  const ACTIVE_NATIVE_STATES = new Set();
  let DOM_STATUS_OBSERVER = null;
  let DOM_STATUS_SYNC_PENDING = false;
  let DOM_STATUS_SYNC_HANDLE = null;
  let DOM_STATUS_SYNC_USES_TIMEOUT = false;

  const DEFAULT_COLOR = 0x94a3b8;
  const SYSTEM_STATUS_ASSET_BASE = '/assets/status/';
  const SYSTEM_STATUS_ASSET_KEYS = new Set([
    'blinded',
    'charmed',
    'exhaustion',
    'frightened',
    'grappled',
    'paralyzed',
    'petrified',
    'poisoned',
    'prone',
    'restrained',
    'stunned',
    'unconscious',
  ]);
  const TABLER_SVGS = Object.freeze({
    "droplet": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\"><path fill=\"none\" stroke=\"#ffffff\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"2\" d=\"M7.502 19.423c2.602 2.105 6.395 2.105 8.996 0s3.262-5.708 1.566-8.546l-4.89-7.26c-.42-.625-1.287-.803-1.936-.397a1.4 1.4 0 0 0-.41.397l-4.893 7.26C4.24 13.715 4.9 17.318 7.502 19.423\"/></svg>",
    "heart": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\"><path fill=\"none\" stroke=\"#ffffff\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"2\" d=\"M19.5 12.572L12 20l-7.5-7.428A5 5 0 1 1 12 6.006a5 5 0 1 1 7.5 6.572\"/></svg>",
    "diamond": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\"><g fill=\"none\" stroke=\"#ffffff\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"2\"><path d=\"M6 5h12l3 5l-8.5 9.5a.7.7 0 0 1-1 0L3 10z\"/><path d=\"M10 12L8 9.8l.6-1\"/></g></svg>",
    "mood-sad": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\"><g fill=\"none\" stroke=\"#ffffff\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"2\"><path d=\"M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0m6-2h.01M15 10h.01\"/><path d=\"M9.5 15.25a3.5 3.5 0 0 1 5 0\"/></g></svg>",
    "eye-off": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\"><g fill=\"none\" stroke=\"#ffffff\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"2\"><path d=\"M10.585 10.587a2 2 0 0 0 2.829 2.828\"/><path d=\"M16.681 16.673A8.7 8.7 0 0 1 12 18q-5.4 0-9-6q1.908-3.18 4.32-4.674m2.86-1.146A9 9 0 0 1 12 6q5.4 0 9 6q-1 1.665-2.138 2.87M3 3l18 18\"/></g></svg>",
    "battery-off": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\"><path fill=\"none\" stroke=\"#ffffff\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"2\" d=\"m3 3l18 18M11 7h6a2 2 0 0 1 2 2v.5a.5.5 0 0 0 .5.5a.5.5 0 0 1 .5.5v3a.5.5 0 0 1-.5.5a.5.5 0 0 0-.5.5v.5m-2 2H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1\"/></svg>",
    "hand-stop": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\"><g fill=\"none\" stroke=\"#ffffff\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"2\"><path d=\"M8 13V5.5a1.5 1.5 0 0 1 3 0V12m0-6.5v-2a1.5 1.5 0 1 1 3 0V12m0-6.5a1.5 1.5 0 0 1 3 0V12\"/><path d=\"M17 7.5a1.5 1.5 0 0 1 3 0V16a6 6 0 0 1-6 6h-2h.208a6 6 0 0 1-5.012-2.7L7 19q-.468-.718-3.286-5.728a1.5 1.5 0 0 1 .536-2.022a1.87 1.87 0 0 1 2.28.28L8 13\"/></g></svg>",
    "download": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\"><path fill=\"none\" stroke=\"#ffffff\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"2\" d=\"M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2M7 11l5 5l5-5m-5-7v12\"/></svg>",
    "mood-surprised": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\"><g fill=\"none\" stroke=\"#ffffff\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"2\"><path d=\"M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0m6-3h.01M15 9h.01\"/><path d=\"M10 15a2 2 0 1 0 4 0a2 2 0 1 0-4 0\"/></g></svg>",
    "link": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\"><path fill=\"none\" stroke=\"#ffffff\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"2\" d=\"m9 15l6-6m-4-3l.463-.536a5 5 0 0 1 7.071 7.072L18 13m-5 5l-.397.534a5.07 5.07 0 0 1-7.127 0a4.97 4.97 0 0 1 0-7.071L6 11\"/></svg>",
    "eye-closed": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\"><path fill=\"none\" stroke=\"#ffffff\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"2\" d=\"M21 9q-3.6 4-9 4T3 9m0 6l2.5-3.8M21 14.976L18.508 11.2M9 17l.5-4m5.5 4l-.5-4\"/></svg>",
    "user-minus": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\"><path fill=\"none\" stroke=\"#ffffff\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"2\" d=\"M8 7a4 4 0 1 0 8 0a4 4 0 0 0-8 0M6 21v-2a4 4 0 0 1 4-4h4q.523.002 1.009.128M16 19h6\"/></svg>",
    "ear-off": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\"><g fill=\"none\" stroke=\"#ffffff\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"2\"><path d=\"M6 10c0-1.146.277-2.245.78-3.219m1.792-2.208A7 7 0 0 1 19 13.6a10 10 0 0 1-.633.762m-2.045 1.96A8 8 0 0 0 15 18.6A4.5 4.5 0 0 1 8.2 20\"/><path d=\"M11.42 7.414a3 3 0 0 1 4.131 4.13M3 3l18 18\"/></g></svg>",
    "zzz": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\"><path fill=\"none\" stroke=\"#ffffff\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"2\" d=\"M4 12h6l-6 8h6m4-16h6l-6 8h6\"/></svg>",
    "bolt": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\"><path fill=\"none\" stroke=\"#ffffff\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"2\" d=\"M13 3v7h6l-8 11v-7H5z\"/></svg>",
    "ban": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\"><path fill=\"none\" stroke=\"#ffffff\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"2\" d=\"M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0m2.7-6.3l12.6 12.6\"/></svg>",
    "spy": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\"><path fill=\"none\" stroke=\"#ffffff\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"2\" d=\"M3 11h18M5 11V7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4M4 17a3 3 0 1 0 6 0a3 3 0 1 0-6 0m10 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0m-4 0h4\"/></svg>",
    "skull": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\"><g fill=\"none\" stroke=\"#ffffff\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"2\"><path d=\"M12 4c4.418 0 8 3.358 8 7.5c0 1.901-.755 3.637-2 4.96V19a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-2.54c-1.245-1.322-2-3.058-2-4.96C4 7.358 7.582 4 12 4m-2 13v3m4-3v3\"/><path d=\"M8 11a1 1 0 1 0 2 0a1 1 0 1 0-2 0m6 0a1 1 0 1 0 2 0a1 1 0 1 0-2 0\"/></g></svg>",
  });
  const FALLBACK_CONDITION_DEFINITIONS = Object.freeze([
    { key: 'blinded', label: 'Ослеплённый', icon: 'tabler:eye-off' },
    { key: 'bloodied', label: 'Окровавленный', icon: 'tabler:droplet' },
    { key: 'charmed', label: 'Очарованный', icon: 'tabler:heart' },
    { key: 'deafened', label: 'Оглохший', icon: 'tabler:ear-off' },
    { key: 'exhaustion', label: 'Истощённый', icon: 'tabler:battery-off' },
    { key: 'frightened', label: 'Испуганный', icon: 'tabler:mood-sad' },
    { key: 'grappled', label: 'Схваченный', icon: 'tabler:hand-stop' },
    { key: 'hidden', label: 'В засаде', icon: 'tabler:spy' },
    { key: 'incapacitated', label: 'Недееспособный', icon: 'tabler:ban' },
    { key: 'invisible', label: 'Невидимый', icon: 'tabler:eye-closed' },
    { key: 'paralyzed', label: 'Парализованный', icon: 'tabler:user-minus' },
    { key: 'petrified', label: 'Окаменевший', icon: 'tabler:diamond' },
    { key: 'poisoned', label: 'Отравленный', icon: 'tabler:droplet' },
    { key: 'prone', label: 'Лежащий ничком', icon: 'tabler:download' },
    { key: 'restrained', label: 'Опутанный', icon: 'tabler:link' },
    { key: 'stunned', label: 'Ошеломлённый', icon: 'tabler:bolt' },
    { key: 'surprised', label: 'Застигнутый врасплох', icon: 'tabler:mood-surprised' },
    { key: 'unconscious', label: 'Бессознательный', icon: 'tabler:zzz' },
    { key: 'dead', label: 'Мёртв', icon: 'tabler:skull' },
  ]);

  const TEXTURE_CACHE = new Map();
  const COLOR_BY_KEY = Object.freeze({
    blinded: 0x94a3b8,
    bloodied: 0xef4444,
    charmed: 0xec4899,
    deafened: 0x94a3b8,
    exhaustion: 0xf59e0b,
    frightened: 0xa78bfa,
    grappled: 0x38bdf8,
    hidden: 0x64748b,
    incapacitated: 0xf97316,
    invisible: 0x60a5fa,
    paralyzed: 0xf97316,
    petrified: 0xa8a29e,
    poisoned: 0x22c55e,
    prone: 0x38bdf8,
    restrained: 0x38bdf8,
    stunned: 0xf97316,
    surprised: 0xfbbf24,
    unconscious: 0xef4444,
    dead: 0xef4444,
  });

  function isDormantEffect(effect) {
    return !effect || effect.disabled === true || effect.activation?.mode === 'use';
  }

  function resolveConditionKey(effect, definitionsByKey, definitions) {
    if (typeof effect?.conditionKey === 'string' && definitionsByKey.has(effect.conditionKey)) {
      return effect.conditionKey;
    }
    if (typeof effect?.id === 'string' && definitionsByKey.has(effect.id)) {
      return effect.id;
    }

    const name = typeof effect?.name === 'string' ? effect.name.trim() : '';
    if (!name) return null;

    const byLabel = definitions.find((definition) => definition.label === name);
    if (byLabel) return byLabel.key;

    const normalizedName = name.toLowerCase();
    if (definitionsByKey.has(normalizedName)) return normalizedName;

    return null;
  }

  function getActiveConditions(entity, api) {
    let definitions = [];
    try {
      definitions = api.system.getConditions();
    } catch {
    }
    if (!Array.isArray(definitions) || definitions.length === 0) {
      definitions = FALLBACK_CONDITION_DEFINITIONS;
    }

    const normalizedDefinitions = definitions.filter((definition) =>
      definition && typeof definition.key === 'string'
    );
    const definitionsByKey = new Map(
      normalizedDefinitions.map((definition) => [definition.key, definition])
    );
    const effects = Array.isArray(entity?.activeEffects) ? entity.activeEffects : [];
    const firstEffectByKey = new Map();

    for (const effect of effects) {
      if (isDormantEffect(effect)) continue;

      const key = resolveConditionKey(effect, definitionsByKey, normalizedDefinitions);
      if (key && !firstEffectByKey.has(key)) firstEffectByKey.set(key, effect);
    }

    return normalizedDefinitions
      .filter((definition) => firstEffectByKey.has(definition.key))
      .map((definition) => {
        return definition;
      });
  }
  const CONDITION_KEYS = new Set(FALLBACK_CONDITION_DEFINITIONS.map((item) => item.key));
  const CONDITION_BY_KEY = new Map(FALLBACK_CONDITION_DEFINITIONS.map((item) => [item.key, item]));

  function safeRead(object, key) {
    try { return object?.[key]; } catch { return undefined; }
  }

  function normalizeSource(value) {
    if (typeof value !== 'string' || !value) return '';
    let source = value;
    try { source = decodeURIComponent(source); } catch {}
    return source
      .replace(/&quot;/gi, '"')
      .replace(/&#0*34;/gi, '"')
      .replace(/\\u002f/gi, '/')
      .toLowerCase();
  }

  function extractStatusKeyFromSource(value) {
    const source = normalizeSource(value);
    if (!source) return null;
    const match = source.match(/(?:^|[\\/])assets[\\/]status[\\/]([a-z0-9_-]+)\.svg(?=$|[?#\"'\x60)\s;])/i);
    if (match && CONDITION_KEYS.has(match[1])) return match[1];
    const fallback = source.match(/assets[\\/]status[\\/]([a-z0-9_-]+)\.svg/i);
    if (fallback && CONDITION_KEYS.has(fallback[1])) return fallback[1];
    return null;
  }

  function getTextureSources(node) {
    const texture = safeRead(node, 'texture') ?? safeRead(node, '_texture');
    const source = safeRead(texture, 'source') ?? safeRead(texture, 'baseTexture');
    const resource = safeRead(source, 'resource')
      ?? safeRead(source, '_resource')
      ?? safeRead(safeRead(texture, 'baseTexture'), 'resource');
    const resourceSource = safeRead(resource, 'source')
      ?? safeRead(resource, 'element')
      ?? safeRead(resource, 'bitmap')
      ?? safeRead(resource, 'image');
    const values = [
      safeRead(resource, 'src'), safeRead(resource, 'currentSrc'), safeRead(resource, 'url'),
      safeRead(resource, 'href'), safeRead(resource, 'data'), safeRead(resource, 'svg'),
      safeRead(resourceSource, 'src'), safeRead(resourceSource, 'currentSrc'),
      safeRead(resourceSource, 'url'), safeRead(resourceSource, 'href'),
      safeRead(source, 'label'), safeRead(source, 'url'), safeRead(source, 'resourceId'),
      safeRead(texture, 'label'), safeRead(texture, 'url'),
      safeRead(node, 'src'), safeRead(node, 'imageUrl'),
    ];
    const cacheIds = safeRead(texture, 'textureCacheIds') ?? safeRead(texture, '_textureCacheIds');
    if (Array.isArray(cacheIds)) values.push(...cacheIds);
    return values.filter((value) => typeof value === 'string' && value.length > 0);
  }

  function getSemanticStatusKey(node) {
    const values = [
      safeRead(node, 'label'),
      safeRead(node, 'conditionKey'),
      safeRead(node, 'statusKey'),
      safeRead(node, 'effectKey'),
    ];
    for (const value of values) {
      if (typeof value !== 'string') continue;
      const normalized = value.trim().toLowerCase();
      if (CONDITION_KEYS.has(normalized)) return normalized;
      const match = normalized.match(/(?:condition|status|effect)[\s:_./-]+([a-z0-9_-]+)/i);
      if (match && CONDITION_KEYS.has(match[1])) return match[1];
    }
    return null;
  }

  function decodeInlineSvgSource(source) {
    if (typeof source !== 'string' || !source.toLowerCase().startsWith('data:image/svg+xml')) return '';
    const comma = source.indexOf(',');
    if (comma < 0) return '';
    const metadata = source.slice(0, comma).toLowerCase();
    const payload = source.slice(comma + 1);
    try {
      if (metadata.includes(';base64')) {
        return typeof globalThis.atob === 'function' ? globalThis.atob(payload) : '';
      }
      return decodeURIComponent(payload);
    } catch {
      return '';
    }
  }

  function matchInlineTablerCondition(source, activeKeys) {
    const svg = decodeInlineSvgSource(source);
    if (!svg) return null;
    for (const key of activeKeys) {
      const icon = CONDITION_BY_KEY.get(key)?.icon ?? '';
      const iconName = icon.startsWith('tabler:') ? icon.slice(7) : icon;
      const bundled = TABLER_SVGS[iconName];
      if (!bundled) continue;
      const bundledPath = bundled.match(/\bd=\"([^\"]+)\"/i)?.[1];
      if (bundledPath && svg.includes(bundledPath)) return key;
    }
    return null;
  }

  function nodeMatchesActiveCondition(node, activeKeys) {
    if (!node || node.destroyed) return null;
    const semanticKey = getSemanticStatusKey(node);
    if (semanticKey && activeKeys.has(semanticKey)) return semanticKey;
    for (const source of getTextureSources(node)) {
      const key = extractStatusKeyFromSource(source);
      if (key && activeKeys.has(key)) return key;
      const inlineKey = matchInlineTablerCondition(source, activeKeys);
      if (inlineKey) return inlineKey;
    }
    return null;
  }

  function getNodeDimensions(node) {
    try {
      const bounds = typeof node?.getLocalBounds === 'function' ? node.getLocalBounds() : null;
      if (bounds && Number.isFinite(bounds.width) && Number.isFinite(bounds.height)) {
        return { width: Math.abs(bounds.width), height: Math.abs(bounds.height) };
      }
    } catch {}
    const width = Number(safeRead(node, 'width'));
    const height = Number(safeRead(node, 'height'));
    return {
      width: Number.isFinite(width) ? Math.abs(width) : 0,
      height: Number.isFinite(height) ? Math.abs(height) : 0,
    };
  }

  function pickSmallBadgeGroup(node, tokenRoot, ownDecoration, tokenSize, badgeSize) {
    let target = node;
    let parent = safeRead(node, 'parent');
    const maximumDimension = Math.max(badgeSize * 2.2, Math.min(34, tokenSize * 0.36));
    while (parent && parent !== tokenRoot && parent !== ownDecoration && parent !== safeRead(ownDecoration, 'parent')) {
      const dimensions = getNodeDimensions(parent);
      const children = Array.isArray(safeRead(parent, 'children')) ? parent.children : [];
      const looksLikeNamedStatusGroup = /(?:condition|status|effect)[-_ ]?(?:icons?|badges?|markers?)/i.test(String(safeRead(parent, 'label') ?? ''));
      const isSmallBadge = dimensions.width > 0 && dimensions.height > 0
        && dimensions.width <= maximumDimension
        && dimensions.height <= maximumDimension
        && children.length <= 4;
      if (looksLikeNamedStatusGroup || isSmallBadge) {
        target = parent;
        parent = safeRead(parent, 'parent');
        continue;
      }
      break;
    }
    return target;
  }

  function restoreHiddenNativeNode(node, original) {
    if (!node || safeRead(node, 'destroyed')) return;
    try {
      for (const property of ['visible', 'renderable', 'alpha']) {
        if (original[property] !== undefined) node[property] = original[property];
      }
    } catch {}
  }

  function restoreHiddenNativeObjects(state) {
    for (const [node, original] of state.hidden.entries()) {
      restoreHiddenNativeNode(node, original);
    }
    state.hidden.clear();
    restoreHiddenDomNodes(state);
  }

  function getDisplayBounds(node) {
    try {
      if (typeof node?.getBounds === 'function') {
        const bounds = node.getBounds();
        if (bounds && [bounds.x, bounds.y, bounds.width, bounds.height].every(Number.isFinite)) {
          return {
            x: bounds.x,
            y: bounds.y,
            width: Math.abs(bounds.width),
            height: Math.abs(bounds.height),
          };
        }
      }
    } catch {}
    return null;
  }

  function unionBounds(boundsList) {
    const valid = boundsList.filter((bounds) => bounds && bounds.width > 0 && bounds.height > 0);
    if (!valid.length) return null;
    const left = Math.min(...valid.map((bounds) => bounds.x));
    const top = Math.min(...valid.map((bounds) => bounds.y));
    const right = Math.max(...valid.map((bounds) => bounds.x + bounds.width));
    const bottom = Math.max(...valid.map((bounds) => bounds.y + bounds.height));
    return { x: left, y: top, width: right - left, height: bottom - top };
  }

  function boundsIntersect(a, b) {
    return !!a && !!b
      && a.x <= b.x + b.width
      && a.x + a.width >= b.x
      && a.y <= b.y + b.height
      && a.y + a.height >= b.y;
  }

  function getGlobalPosition(node) {
    try {
      if (typeof node?.getGlobalPosition === 'function') {
        const point = node.getGlobalPosition();
        if (point && Number.isFinite(point.x) && Number.isFinite(point.y)) return { x: point.x, y: point.y };
      }
    } catch {}
    const transform = safeRead(node, 'worldTransform') ?? safeRead(node, '_worldTransform');
    const tx = Number(safeRead(transform, 'tx'));
    const ty = Number(safeRead(transform, 'ty'));
    if (Number.isFinite(tx) && Number.isFinite(ty)) return { x: tx, y: ty };
    return null;
  }

  function getGlobalScale(node) {
    const transform = safeRead(node, 'worldTransform') ?? safeRead(node, '_worldTransform');
    const a = Number(safeRead(transform, 'a'));
    const b = Number(safeRead(transform, 'b'));
    const c = Number(safeRead(transform, 'c'));
    const d = Number(safeRead(transform, 'd'));
    if ([a, b, c, d].every(Number.isFinite)) {
      return { x: Math.hypot(a, b) || 1, y: Math.hypot(c, d) || 1 };
    }
    const local = safeRead(node, 'scale');
    return {
      x: Number(safeRead(local, 'x')) || 1,
      y: Number(safeRead(local, 'y')) || 1,
    };
  }

  function getTokenVisualBounds(tokenRoot, ownDecoration, tokenSize) {
    const children = safeRead(tokenRoot, 'children');
    if (Array.isArray(children)) {
      const bounds = children
        .filter((child) => child && child !== ownDecoration)
        .map(getDisplayBounds)
        .filter((entry) => entry && entry.width > 0 && entry.height > 0);
      const combined = unionBounds(bounds);
      if (combined) return combined;
    }

    const rootBounds = getDisplayBounds(tokenRoot);
    if (rootBounds && rootBounds.width > 0 && rootBounds.height > 0) return rootBounds;
    const position = getGlobalPosition(tokenRoot);
    if (position && Number.isFinite(tokenSize) && tokenSize > 0) {
      const scale = getGlobalScale(tokenRoot);
      const width = tokenSize * scale.x;
      const height = tokenSize * scale.y;
      return { x: position.x, y: position.y, width, height };
    }
    return null;
  }

  function collectNativeStatusTargets(context, activeKeys, badgeSize) {
    const ownDecoration = context?.container;
    const tokenRoot = safeRead(ownDecoration, 'parent');
    if (!tokenRoot) return { targets: new Set(), nearbyBounds: null };

    const targets = new Set();
    const visitedNodes = new Set();
    const tokenSize = Math.max(1, Number(context.getSize?.()) || 1);
    const visualBounds = getTokenVisualBounds(tokenRoot, ownDecoration, tokenSize);
    const proximityPadding = Math.max(badgeSize * 5, tokenSize * 0.28, (visualBounds ? Math.max(visualBounds.width, visualBounds.height) * 0.22 : 0), 48);
    const nearbyBounds = visualBounds ? {
      x: visualBounds.x - proximityPadding,
      y: visualBounds.y - proximityPadding,
      width: visualBounds.width + proximityPadding * 2,
      height: visualBounds.height + proximityPadding * 2,
    } : null;
    let visited = 0;
    const ownChildren = safeRead(tokenRoot, 'children');
    if (Array.isArray(ownChildren)) {
      const stack = ownChildren
        .filter((child) => child && child !== ownDecoration)
        .map((node) => ({ node, depth: 1 }));

      while (stack.length && visited < MAX_NATIVE_SCAN_NODES) {
        const entry = stack.pop();
        const node = entry?.node;
        if (!node || node === ownDecoration || safeRead(node, 'destroyed') || visitedNodes.has(node)) continue;
        visitedNodes.add(node);
        visited += 1;

        const key = nodeMatchesActiveCondition(node, activeKeys);
        if (key) {
          targets.add(pickSmallBadgeGroup(node, tokenRoot, ownDecoration, tokenSize, badgeSize));
          continue;
        }

        const nested = safeRead(node, 'children');
        if (Array.isArray(nested) && entry.depth < MAX_NATIVE_SCAN_DEPTH) {
          for (const child of nested) {
            if (child && child !== ownDecoration) stack.push({ node: child, depth: entry.depth + 1 });
          }
        }
      }
    }
    let branch = tokenRoot;
    let ancestor = safeRead(branch, 'parent');
    let ancestorLevel = 0;
    while (ancestor && ancestorLevel < MAX_NATIVE_ANCESTOR_LEVELS && visited < MAX_NATIVE_SCAN_NODES) {
      const siblings = safeRead(ancestor, 'children');
      if (Array.isArray(siblings)) {
        const stack = siblings
          .filter((child) => child && child !== branch && child !== ownDecoration)
          .map((node) => ({ node, depth: 1 }));

        while (stack.length && visited < MAX_NATIVE_SCAN_NODES) {
          const entry = stack.pop();
          const node = entry?.node;
          if (!node || node === ownDecoration || safeRead(node, 'destroyed') || visitedNodes.has(node)) continue;
          visitedNodes.add(node);
          visited += 1;

          const key = nodeMatchesActiveCondition(node, activeKeys);
          if (key) {
            const badgeTarget = pickSmallBadgeGroup(node, tokenRoot, ownDecoration, tokenSize, badgeSize);
            const candidateBounds = getDisplayBounds(badgeTarget) ?? getDisplayBounds(node);
            if (!nearbyBounds || (candidateBounds && boundsIntersect(nearbyBounds, candidateBounds))) {
              targets.add(badgeTarget);
            }
            continue;
          }

          const nested = safeRead(node, 'children');
          if (Array.isArray(nested) && entry.depth < MAX_NATIVE_SCAN_DEPTH) {
            for (const child of nested) {
              if (child && child !== ownDecoration) stack.push({ node: child, depth: entry.depth + 1 });
            }
          }
        }
      }

      branch = ancestor;
      ancestor = safeRead(ancestor, 'parent');
      ancestorLevel += 1;
    }

    return { targets, nearbyBounds };
  }

  function getInlineTablerDomKey(element, activeKeys) {
    const tagName = String(safeRead(element, 'tagName') || '').toUpperCase();
    if (tagName !== 'SVG') return null;

    let pathData = [];
    try {
      pathData = Array.from(element.querySelectorAll?.('path') ?? [])
        .map((path) => path.getAttribute?.('d'))
        .filter((value) => typeof value === 'string' && value.length > 0);
    } catch {}
    if (!pathData.length) return null;

    for (const key of activeKeys) {
      const icon = CONDITION_BY_KEY.get(key)?.icon ?? '';
      const iconName = icon.startsWith('tabler:') ? icon.slice(7) : icon;
      const bundled = TABLER_SVGS[iconName];
      if (!bundled) continue;
      const expectedPaths = [...bundled.matchAll(/<path\b[^>]*\bd="([^"]+)"/gi)]
        .map((match) => match[1]);
      if (expectedPaths.length && expectedPaths.some((expected) => pathData.includes(expected))) {
        return key;
      }
    }
    return null;
  }

  function readDomStatusKey(element) {
    const sources = [
      safeRead(element, 'currentSrc'),
      safeRead(element, 'src'),
      element.getAttribute?.('src'),
      element.getAttribute?.('href'),
      element.getAttribute?.('style'),
      element.getAttribute?.('data-image'),
      element.getAttribute?.('data-icon'),
    ];

    const tagName = String(safeRead(element, 'tagName') || '').toUpperCase();
    if (DOM_STATUS_TAGS.has(tagName)) {
      try {
        const computed = globalThis.getComputedStyle?.(element);
        sources.push(computed?.maskImage, computed?.webkitMaskImage, computed?.backgroundImage);
      } catch {}
    }

    for (const source of sources) {
      const key = extractStatusKeyFromSource(source);
      if (key) return key;
    }

    const inlineSvgKey = getInlineTablerDomKey(element, CONDITION_KEYS);
    return inlineSvgKey;
  }

  function getDomStatusIndex() {
    const now = Date.now();
    if (DOM_STATUS_CACHE.at && now - DOM_STATUS_CACHE.at < DOM_STATUS_CACHE_TTL_MS) {
      return DOM_STATUS_CACHE;
    }

    const documentRef = globalThis.document;
    if (!documentRef?.querySelectorAll) {
      DOM_STATUS_CACHE = { at: now, entries: [], ancestors: new Set() };
      return DOM_STATUS_CACHE;
    }

    const entries = [];
    let elements = [];
    try {
      elements = Array.from(documentRef.querySelectorAll(DOM_STATUS_SELECTOR)).slice(0, 5000);
    } catch {
      DOM_STATUS_CACHE = { at: now, entries: [], ancestors: new Set() };
      return DOM_STATUS_CACHE;
    }

    for (const element of elements) {
      const key = readDomStatusKey(element);
      if (key) entries.push({ element, key });
    }

    const ancestors = new Set();
    for (const entry of entries) {
      let parent = safeRead(entry.element, 'parentElement');
      for (let depth = 0; parent && depth < 16; depth += 1, parent = safeRead(parent, 'parentElement')) {
        ancestors.add(parent);
      }
    }

    DOM_STATUS_CACHE = { at: now, entries, ancestors };
    return DOM_STATUS_CACHE;
  }

  function nodeContainsConditionIcon(node) {
    if (!node) return false;
    try {
      if (readDomStatusKey(node)) return true;
      const descendants = node.querySelectorAll?.(DOM_STATUS_SELECTOR);
      if (!descendants) return false;
      for (const element of descendants) {
        if (readDomStatusKey(element)) return true;
      }
    } catch {}
    return false;
  }

  function isRelevantDomMutation(record) {
    const target = record?.target;
    if (!target) return false;
    if (DOM_STATUS_CACHE.ancestors?.has(target)) return true;

    if (record.type === 'childList') {
      for (const node of record.addedNodes ?? []) {
        if (nodeContainsConditionIcon(node)) return true;
      }
      for (const node of record.removedNodes ?? []) {
        if (nodeContainsConditionIcon(node)) return true;
      }
      return false;
    }
    const attribute = String(record.attributeName ?? '').toLowerCase();
    const tagName = String(safeRead(target, 'tagName') || '').toUpperCase();
    if (['src', 'href', 'data-image', 'data-icon'].includes(attribute)
      || ['IMG', 'SVG', 'SPAN'].includes(tagName)) {
      return !!readDomStatusKey(target);
    }
    if (['style', 'class'].includes(attribute) && tagName === 'DIV') {
      const rect = getElementRect(target);
      if (rect && rect.width <= 256 && rect.height <= 256) return !!readDomStatusKey(target);
    }
    return false;
  }

  function flushDomStatusMutationSync() {
    DOM_STATUS_SYNC_PENDING = false;
    DOM_STATUS_SYNC_HANDLE = null;
    DOM_STATUS_CACHE.at = 0;

    for (const state of [...ACTIVE_NATIVE_STATES]) {
      if (!state?.context) continue;
      const activeConditions = [...(state.activeKeys ?? [])].map((key) => ({ key }));
      syncNativeStatusVisibility(state.context, state, activeConditions);
    }
  }

  function scheduleDomStatusMutationSync() {
    if (DOM_STATUS_SYNC_PENDING) return;
    DOM_STATUS_SYNC_PENDING = true;

    if (typeof globalThis.requestAnimationFrame === 'function') {
      DOM_STATUS_SYNC_USES_TIMEOUT = false;
      DOM_STATUS_SYNC_HANDLE = globalThis.requestAnimationFrame(flushDomStatusMutationSync);
    } else {
      DOM_STATUS_SYNC_USES_TIMEOUT = true;
      DOM_STATUS_SYNC_HANDLE = globalThis.setTimeout?.(flushDomStatusMutationSync, 0) ?? null;
      if (DOM_STATUS_SYNC_HANDLE === null) flushDomStatusMutationSync();
    }
  }

  function ensureDomStatusObserver() {
    if (DOM_STATUS_OBSERVER) return;
    const Observer = globalThis.MutationObserver;
    const documentRef = globalThis.document;
    const root = documentRef?.documentElement ?? documentRef?.body;
    if (typeof Observer !== 'function' || !root) return;

    DOM_STATUS_OBSERVER = new Observer((records) => {
      if (records.some(isRelevantDomMutation)) scheduleDomStatusMutationSync();
    });
    try {
      DOM_STATUS_OBSERVER.observe(root, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: [
          'src', 'href', 'style', 'class', 'data-image', 'data-icon',
          'data-token-id', 'data-tokenid', 'data-token', 'data-state',
          'aria-expanded', 'aria-hidden', 'role', 'hidden',
        ],
      });
    } catch (error) {
      DOM_STATUS_OBSERVER.disconnect?.();
      DOM_STATUS_OBSERVER = null;
      console.warn(`[${MODULE_ID}] Не удалось включить наблюдение за DOM-значками состояний.`, error);
    }
  }

  function stopDomStatusObserverIfIdle() {
    if (ACTIVE_NATIVE_STATES.size > 0) return;
    DOM_STATUS_OBSERVER?.disconnect?.();
    DOM_STATUS_OBSERVER = null;
    if (DOM_STATUS_SYNC_PENDING && DOM_STATUS_SYNC_HANDLE !== null) {
      if (DOM_STATUS_SYNC_USES_TIMEOUT) globalThis.clearTimeout?.(DOM_STATUS_SYNC_HANDLE);
      else globalThis.cancelAnimationFrame?.(DOM_STATUS_SYNC_HANDLE);
    }
    DOM_STATUS_SYNC_PENDING = false;
    DOM_STATUS_SYNC_HANDLE = null;
    DOM_STATUS_CACHE.at = 0;
  }

  function isProtectedUiElement(element) {
    let current = element;
    for (let depth = 0; current && depth < 24; depth += 1, current = safeRead(current, 'parentElement')) {
      const tagName = String(safeRead(current, 'tagName') || '').toUpperCase();
      if (['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA', 'OPTION'].includes(tagName)) return true;

      const role = String(current.getAttribute?.('role') ?? safeRead(current, 'role') ?? '').toLowerCase();
      if (['button', 'menu', 'menuitem', 'menubar', 'option', 'listbox', 'dialog', 'alertdialog', 'toolbar', 'tab'].includes(role)) return true;

      if (current.hasAttribute?.('aria-haspopup') || current.hasAttribute?.('data-menu')
        || current.hasAttribute?.('data-menu-item') || current.hasAttribute?.('data-context-menu')) return true;

      const classNameValue = safeRead(current, 'className');
      const className = typeof classNameValue === 'string'
        ? classNameValue
        : String(safeRead(classNameValue, 'baseVal') ?? '');
      const identity = `${className} ${safeRead(current, 'id') ?? ''}`.toLowerCase();
      if (/(?:^|[\s_-])(?:context[-_]?menu|submenu|sub-menu|dropdown[-_]?menu|menu|menuitem|menu-item|menu-content|menu-list|menu-root|popover)(?:$|[\s_-])/i.test(identity)) return true;

      if (typeof current.matches === 'function') {
        try {
          if (current.matches('[role="button"], [role="menu"], [role="menuitem"], [role="menubar"], [role="option"], [role="listbox"], [role="dialog"], [aria-haspopup], button, a[href], input, select, textarea, [data-menu], [data-menu-item], [data-context-menu]')) return true;
        } catch {}
      }
    }
    return false;
  }

  function getDomTokenOwnerId(element) {
    let current = element;
    for (let depth = 0; current && depth < 8; depth += 1, current = current.parentElement) {
      const id = current.getAttribute?.('data-token-id')
        || current.getAttribute?.('data-tokenid')
        || current.getAttribute?.('data-token');
      if (typeof id === 'string' && id.trim()) return id.trim();
    }
    return null;
  }

  function getElementRect(element) {
    try {
      const rect = element?.getBoundingClientRect?.();
      if (!rect || ![rect.x, rect.y, rect.width, rect.height].every(Number.isFinite)) return null;
      if (rect.width <= 0 || rect.height <= 0) return null;
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    } catch {
      return null;
    }
  }

  function hasVisibleBadgeDecoration(element) {
    const className = String(safeRead(element, 'className') ?? '');
    const classDecoration = /(?:^|\s)(?:(?:before|after):)*(?:rounded(?:-[\w\[\]().:#/%-]+)?|border(?:-[\w\[\]().:#/%-]+)?|ring(?:-[\w\[\]().:#/%-]+)?|shadow(?:-[\w\[\]().:#/%-]+)?|bg-[\w\[\]().:#/%-]+)(?=\s|$)/i.test(className);
    if (classDecoration) return true;

    const styles = [];
    try {
      const getStyle = globalThis.getComputedStyle;
      if (typeof getStyle === 'function') {
        styles.push(getStyle(element));
        styles.push(getStyle(element, '::before'));
        styles.push(getStyle(element, '::after'));
      }
    } catch {}

    for (const style of styles) {
      if (!style) continue;
      const background = String(style.backgroundColor ?? '').replace(/\s/g, '').toLowerCase();
      const hasBackground = background && background !== 'transparent'
        && background !== 'rgba(0,0,0,0)' && !/^rgba\([^,]+,[^,]+,[^,]+,0(?:\.0+)?\)$/.test(background);
      const borderWidth = ['borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth']
        .some((key) => Number.parseFloat(style[key]) > 0)
        && ['borderTopStyle', 'borderRightStyle', 'borderBottomStyle', 'borderLeftStyle']
          .some((key) => style[key] && style[key] !== 'none');
      const hasShadow = Boolean(style.boxShadow && style.boxShadow !== 'none');
      const outlineWidth = Number.parseFloat(style.outlineWidth) > 0
        && style.outlineStyle && style.outlineStyle !== 'none';
      if (hasBackground || borderWidth || hasShadow || outlineWidth) return true;
    }
    return false;
  }

  function findDomBadgeContainer(iconElement, iconRect, badgeSize) {
    let current = safeRead(iconElement, 'parentElement');
    const maxDimension = Math.max(180, badgeSize * 14);
    const maxLevels = 5;

    for (let depth = 0; current && depth < maxLevels; depth += 1, current = safeRead(current, 'parentElement')) {
      if (isProtectedUiElement(current)) return iconElement;
      const tag = String(safeRead(current, 'tagName') || '').toUpperCase();
      if (!['DIV', 'SPAN'].includes(tag)) continue;

      const rect = getElementRect(current);
      if (!rect || rect.width > maxDimension || rect.height > maxDimension) continue;
      const widthRatio = rect.width / iconRect.width;
      const heightRatio = rect.height / iconRect.height;
      if (widthRatio < 0.85 || heightRatio < 0.85 || widthRatio > 4.5 || heightRatio > 4.5) continue;
      const containsIcon = rect.x <= iconRect.x + 1
        && rect.y <= iconRect.y + 1
        && rect.x + rect.width >= iconRect.x + iconRect.width - 1
        && rect.y + rect.height >= iconRect.y + iconRect.height - 1;
      if (!containsIcon) continue;

      if (hasVisibleBadgeDecoration(current)) {
        return current;
      }
    }
    return iconElement;
  }

  function collectDomStatusTargets(activeKeys, nearbyBounds, tokenId, badgeSize) {
    const index = getDomStatusIndex();
    const targets = new Map();
    const maxDimension = Math.max(160, badgeSize * 12);

    for (const entry of index.entries) {
      const { element, key } = entry;
      if (!activeKeys.has(key) || !element || element.isConnected === false) continue;
      if (isProtectedUiElement(element)) continue;

      const tagName = String(safeRead(element, 'tagName') || '').toUpperCase();
      if (!DOM_STATUS_TAGS.has(tagName)) continue;

      const rect = getElementRect(element);
      if (!rect || rect.width > maxDimension || rect.height > maxDimension) continue;

      const ownerId = getDomTokenOwnerId(element);
      if (ownerId && tokenId && ownerId !== tokenId) continue;
      if (!(ownerId && tokenId && ownerId === tokenId)) {
        if (!nearbyBounds || !boundsIntersect(nearbyBounds, rect)) continue;
      }

      const target = findDomBadgeContainer(element, rect, badgeSize);
      if (isProtectedUiElement(target)) continue;
      targets.set(target, { key, icon: element, ownerId });
    }

    return targets;
  }

  function restoreOneDomStatusNode(node, original) {
    if (!node || !original) return;
    const style = safeRead(node, 'style');
    if (!style) return;
    try {
      if (typeof style.setProperty === 'function') {
        if (original.visibility) style.setProperty('visibility', original.visibility, original.visibilityPriority);
        else style.removeProperty('visibility');
        if (original.pointerEvents) style.setProperty('pointer-events', original.pointerEvents, original.pointerEventsPriority);
        else style.removeProperty('pointer-events');
      } else {
        style.visibility = original.visibility;
        style.pointerEvents = original.pointerEvents;
      }
    } catch {}
  }

  function hideDomStatusNode(node, state, details) {
    if (!node || isProtectedUiElement(node) || isProtectedUiElement(details?.icon)) return;
    const style = safeRead(node, 'style');
    if (!style) return;

    let original = state.hiddenDom.get(node);
    if (!original) {
      let visibility = '';
      let visibilityPriority = '';
      let pointerEvents = '';
      let pointerEventsPriority = '';
      try {
        visibility = style.getPropertyValue?.('visibility') ?? style.visibility ?? '';
        visibilityPriority = style.getPropertyPriority?.('visibility') ?? '';
        pointerEvents = style.getPropertyValue?.('pointer-events') ?? style.pointerEvents ?? '';
        pointerEventsPriority = style.getPropertyPriority?.('pointer-events') ?? '';
      } catch {}

      original = {
        visibility,
        visibilityPriority,
        pointerEvents,
        pointerEventsPriority,
        conditionKey: details?.key ?? null,
        iconNode: details?.icon ?? (node.tagName ? node : null),
        tokenId: details?.ownerId ?? null,
      };
      state.hiddenDom.set(node, original);
    } else if (details) {
      original.conditionKey = details.key ?? original.conditionKey;
      original.iconNode = details.icon ?? original.iconNode;
      original.tokenId = details.ownerId ?? original.tokenId;
    }

    try {
      const currentVisibility = style.getPropertyValue?.('visibility') ?? style.visibility ?? '';
      const currentVisibilityPriority = style.getPropertyPriority?.('visibility') ?? '';
      const currentPointerEvents = style.getPropertyValue?.('pointer-events') ?? style.pointerEvents ?? '';
      const currentPointerEventsPriority = style.getPropertyPriority?.('pointer-events') ?? '';
      if (typeof style.setProperty === 'function') {
        if (currentVisibility !== 'hidden' || currentVisibilityPriority !== 'important') {
          style.setProperty('visibility', 'hidden', 'important');
        }
        if (currentPointerEvents !== 'none' || currentPointerEventsPriority !== 'important') {
          style.setProperty('pointer-events', 'none', 'important');
        }
      } else {
        if (currentVisibility !== 'hidden') style.visibility = 'hidden';
        if (currentPointerEvents !== 'none') style.pointerEvents = 'none';
      }
    } catch (error) {
      if (!original.iconNode || original.iconNode === node) state.hiddenDom.delete(node);
      console.warn(`[${MODULE_ID}] Не удалось скрыть штатную DOM-иконку состояния.`, error);
    }
  }

  function isStillActiveHiddenDomNode(node, original, activeKeys, tokenId) {
    const icon = original?.iconNode;
    if (!icon || icon.isConnected === false || !activeKeys.has(original.conditionKey)) return false;
    if (isProtectedUiElement(icon) || isProtectedUiElement(node)) return false;
    if (node !== icon) {
      try {
        if (typeof node?.contains === 'function' && !node.contains(icon)) return false;
      } catch { return false; }
    }
    const liveOwnerId = getDomTokenOwnerId(icon);
    if (liveOwnerId && tokenId && liveOwnerId !== tokenId) return false;
    if (original.tokenId && tokenId && original.tokenId !== tokenId) return false;
    return true;
  }

  function restoreHiddenDomNodes(state) {
    if (!state?.hiddenDom) return;
    for (const [node, original] of state.hiddenDom.entries()) {
      restoreOneDomStatusNode(node, original);
    }
    state.hiddenDom.clear();
  }

  function getConditionBadgeSize(tokenSize) {
    const size = Number(tokenSize);
    if (!Number.isFinite(size) || size <= 0) return CONDITION_BADGE_MAX_SIZE;
    return Math.max(
      CONDITION_BADGE_MIN_SIZE,
      Math.min(CONDITION_BADGE_MAX_SIZE, CONDITION_BADGE_REFERENCE_SIZE * size / TOKEN_REFERENCE_SIZE),
    );
  }

  function syncNativeStatusVisibility(context, state, conditions) {
    state.context = context;
    if (!(state.hiddenDom instanceof Map)) state.hiddenDom = new Map();
    const activeKeys = new Set((conditions ?? []).map((condition) => condition.key).filter(Boolean));
    state.activeKeys = activeKeys;
    if (activeKeys.size === 0) {
      restoreHiddenNativeObjects(state);
      return;
    }

    const badgeSize = getConditionBadgeSize(context?.getSize?.());
    const scan = collectNativeStatusTargets(context, activeKeys, badgeSize);
    const domTargets = collectDomStatusTargets(activeKeys, scan.nearbyBounds, context?.tokenId, badgeSize);

    for (const [node, original] of state.hidden.entries()) {
      if (scan.targets.has(node)) continue;
      restoreHiddenNativeNode(node, original);
      state.hidden.delete(node);
    }

    for (const node of scan.targets) {
      if (!state.hidden.has(node)) {
        state.hidden.set(node, {
          visible: safeRead(node, 'visible'),
          renderable: safeRead(node, 'renderable'),
          alpha: safeRead(node, 'alpha'),
        });
      }
      try {
        node.visible = false;
        node.renderable = false;
      } catch (error) {
        console.warn(`[${MODULE_ID}] Не удалось скрыть штатный Pixi-значок состояния.`, error);
      }
    }
    for (const [node, original] of [...state.hiddenDom.entries()]) {
      if (domTargets.has(node)) continue;
      if (isStillActiveHiddenDomNode(node, original, activeKeys, context?.tokenId)) {
        hideDomStatusNode(node, state, {
          key: original.conditionKey,
          icon: original.iconNode,
          ownerId: original.tokenId,
        });
        continue;
      }
      restoreOneDomStatusNode(node, original);
      state.hiddenDom.delete(node);
    }
    for (const [node, details] of domTargets.entries()) hideDomStatusNode(node, state, details);
  }

  function destroyChildren(container) {
    if (!container || typeof container.removeChildren !== 'function') return;

    const children = container.removeChildren();
    for (const child of children) {
      try {
        child.destroy({ children: true });
      } catch {}
    }
  }

  function parseImageValue(value) {
    if (typeof value !== 'string') return '';
    let source = value.trim();
    if (!source) return '';
    const cssUrl = source.match(/^url\(\s*(?:(["'])(.*?)\1|([^)]*?))\s*\)$/i);
    if (cssUrl) source = (cssUrl[2] ?? cssUrl[3] ?? '').trim();
    if (source.startsWith('&quot;') && source.endsWith('&quot;')) {
      source = source.slice(6, -6);
    }
    return source.replace(/^(["'])(.*)\1$/, '$2').trim();
  }

  function getConditionImageCandidates(condition) {
    const candidates = [];
    const addPath = (source, label) => {
      const parsed = parseImageValue(source);
      if (!parsed || candidates.some((entry) => entry.source === parsed)) return;
      candidates.push({ key: `${label}:${parsed}`, source: parsed });
    };

    if (SYSTEM_STATUS_ASSET_KEYS.has(condition?.key)) {
      addPath(`${SYSTEM_STATUS_ASSET_BASE}${condition.key}.svg`, 'system-status');
    }
    addPath(condition?.customImage, 'custom-image');
    addPath(condition?.image, 'image');
    addPath(condition?.style?.image, 'style-image');
    const icon = typeof condition?.icon === 'string' ? condition.icon.trim() : '';
    const iconName = icon.startsWith('tabler:') ? icon.slice('tabler:'.length) : icon;
    const bundledSvg = TABLER_SVGS[iconName];
    if (bundledSvg) {
      const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(bundledSvg)}`;
      candidates.push({ key: `tabler:${iconName}`, source: dataUrl });
    }

    return candidates;
  }

  function loadImageElement(source) {
    return new Promise((resolve, reject) => {
      const ImageConstructor = globalThis.Image;
      if (typeof ImageConstructor !== 'function') {
        reject(new Error('В клиенте недоступен Image для загрузки SVG.'));
        return;
      }

      const image = new ImageConstructor();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(`Не удалось загрузить изображение: ${source}`));
      image.decoding = 'async';
      image.src = source;
      if (image.complete && Number(image.naturalWidth || image.width) > 0) {
        resolve(image);
      }
    });
  }

  function createTintedMaskCanvas(image) {
    const documentRef = globalThis.document;
    if (!documentRef || typeof documentRef.createElement !== 'function') {
      throw new Error('В клиенте недоступен canvas для преобразования SVG-маски.');
    }

    const canvas = documentRef.createElement('canvas');
    const resolution = 96;
    canvas.width = resolution;
    canvas.height = resolution;

    const context = canvas.getContext('2d');
    if (!context) throw new Error('Не удалось создать 2D-контекст для SVG-маски.');

    const sourceWidth = Number(image.naturalWidth || image.width || resolution);
    const sourceHeight = Number(image.naturalHeight || image.height || resolution);
    const scale = Math.min(resolution / sourceWidth, resolution / sourceHeight);
    const width = sourceWidth * scale;
    const height = sourceHeight * scale;
    const x = (resolution - width) / 2;
    const y = (resolution - height) / 2;
    context.clearRect(0, 0, resolution, resolution);
    context.drawImage(image, x, y, width, height);
    context.globalCompositeOperation = 'source-in';
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, resolution, resolution);
    context.globalCompositeOperation = 'source-over';

    return canvas;
  }

  function getCachedTexture(pixi, cacheKey, source) {
    if (TEXTURE_CACHE.has(cacheKey)) return TEXTURE_CACHE.get(cacheKey);
    if (typeof pixi?.Texture?.from !== 'function') {
      return Promise.reject(new Error('В Pixi недоступен Texture.from().'));
    }
    let resolvedSource = source;
    if (!source.startsWith('data:') && typeof globalThis.document?.baseURI === 'string') {
      try { resolvedSource = new URL(source, globalThis.document.baseURI).href; }
      catch {}
    }

    const texturePromise = loadImageElement(resolvedSource).then((image) => {
      const maskCanvas = createTintedMaskCanvas(image);
      return pixi.Texture.from(maskCanvas);
    });
    TEXTURE_CACHE.set(cacheKey, texturePromise);
    texturePromise.catch(() => TEXTURE_CACHE.delete(cacheKey));
    return texturePromise;
  }

  async function getConditionTexture(pixi, condition) {
    const candidates = getConditionImageCandidates(condition);
    for (const candidate of candidates) {
      try {
        return await getCachedTexture(pixi, candidate.key, candidate.source);
      } catch (error) {
        console.warn(`[${MODULE_ID}] Не удалось загрузить значок состояния ${condition?.key ?? ''} (${candidate.source}).`, error);
      }
    }
    return null;
  }

  function addConditionIcon(pixi, badge, condition, badgeSize) {
    if (typeof pixi?.Sprite !== 'function') return;

    getConditionTexture(pixi, condition).then((texture) => {
      if (!texture || badge.destroyed || !badge.parent) return;

      try {
        const image = new pixi.Sprite(texture);
        image.anchor?.set?.(0.5);
        image.position?.set?.(0, 0);
        image.width = badgeSize * CONDITION_ICON_SCALE;
        image.height = badgeSize * CONDITION_ICON_SCALE;
        badge.addChild(image);
      } catch (error) {
        console.warn(`[${MODULE_ID}] Не удалось нарисовать значок состояния ${condition?.key ?? ''}.`, error);
      }
    }).catch((error) => {
      console.warn(`[${MODULE_ID}] Не удалось подготовить значок состояния ${condition?.key ?? ''}.`, error);
    });
  }

  function calculateBadgePositions(tokenBounds, count, badgeSize) {
    const badgeRadius = badgeSize / 2;
    const gap = badgeSize * CONDITION_BADGE_GAP_RATIO;
    const badgeSpacing = badgeSize + gap;
    const centerX = tokenBounds.x + tokenBounds.width / 2;
    const centerY = tokenBounds.y + tokenBounds.height / 2;
    const verticalClearance = Math.max(0, tokenBounds.height / 2 - badgeRadius);
    const baseOrbit = tokenBounds.width / 2 + badgeRadius + gap;
    const positions = [];
    let remaining = count;
    let ringIndex = 0;

    while (remaining > 0) {
      const orbit = baseOrbit + ringIndex * badgeSpacing;
      const angleStep = 2 * Math.asin(Math.min(1, badgeSpacing / (2 * orbit)));
      const geometryLimit = Math.asin(Math.min(1, verticalClearance / orbit));
      const separationLimit = Math.max(0, Math.PI / 2 - angleStep / 2);
      const boundaryAngle = Math.min(geometryLimit, separationLimit);
      const availableArc = boundaryAngle * 2;
      const arcCapacity = Math.max(1, Math.floor(availableArc / angleStep + 1e-9) + 1);
      const arcs = [
        { start: -Math.PI + boundaryAngle },
        { start: boundaryAngle },
      ];

      for (const arc of arcs) {
        const badgesOnArc = Math.min(arcCapacity, remaining);
        const arcAngleStep = badgesOnArc === arcCapacity && badgesOnArc > 1
          ? availableArc / (badgesOnArc - 1)
          : angleStep;

        for (let slot = 0; slot < badgesOnArc; slot += 1) {
          const angle = arc.start - arcAngleStep * slot;
          positions.push({
            x: centerX + Math.cos(angle) * orbit,
            y: centerY + Math.sin(angle) * orbit,
          });
        }

        remaining -= badgesOnArc;
        if (remaining === 0) break;
      }

      ringIndex += 1;
    }

    return positions;
  }

  function renderDecoration(context, root, api, nativeState) {
    destroyChildren(root);

    const entity = context.getEntity?.();
    if (!entity) {
      syncNativeStatusVisibility(context, nativeState, []);
      return;
    }

    let conditions;
    try {
      conditions = getActiveConditions(entity, api);
    } catch (error) {
      console.warn(`[${MODULE_ID}] Не удалось получить состояния системы D&D 5e.`, error);
      syncNativeStatusVisibility(context, nativeState, []);
      return;
    }

    syncNativeStatusVisibility(context, nativeState, conditions);
    if (conditions.length === 0) return;

    const pixi = context.pixi;
    const size = Math.max(1, Number(context.getSize?.()) || 1);
    const badgeSize = getConditionBadgeSize(size);
    const tokenBounds = { x: 0, y: 0, width: size, height: size };
    const positions = calculateBadgePositions(tokenBounds, conditions.length, badgeSize);

    conditions.forEach((condition, index) => {
      const { x, y } = positions[index];
      const radius = badgeSize / 2;
      const color = COLOR_BY_KEY[condition.key] ?? DEFAULT_COLOR;

      const badge = new pixi.Container();
      badge.position.set(x, y);

      const background = new pixi.Graphics();
      background.circle(0, 0, radius).fill({ color: 0x0b1220, alpha: CONDITION_BADGE_FILL_ALPHA });
      const borderWidth = CONDITION_BADGE_BORDER_WIDTH * badgeSize / CONDITION_BADGE_REFERENCE_SIZE;
      background.circle(0, 0, radius - borderWidth / 2)
        .stroke({ color, width: borderWidth, alpha: CONDITION_BADGE_BORDER_ALPHA });
      badge.addChild(background);
      addConditionIcon(pixi, badge, condition, badgeSize);

      root.addChild(badge);
    });
  }

  VTTModules.register(MODULE_ID, (api) => {
    api.canvas.registerTokenDecoration({
      id: DECORATION_ID,
      layer: 'above',

      create(context) {
        const root = new context.pixi.Container();
        root.label = ROOT_NAME;
        context.container.addChild(root);

        const nativeState = {
          hidden: new Map(),
          hiddenDom: new Map(),
          activeKeys: new Set(),
          elapsedMs: 0,
          context,
        };
        NATIVE_STATE_BY_ROOT.set(root, nativeState);
        ACTIVE_NATIVE_STATES.add(nativeState);
        ensureDomStatusObserver();

        renderDecoration(context, root, api, nativeState);
        if (typeof context.onTick === 'function') {
          context.onTick((deltaMs) => {
            nativeState.elapsedMs += Math.max(0, Number(deltaMs) || 0);
            if (nativeState.elapsedMs < NATIVE_SCAN_INTERVAL_MS) return;
            nativeState.elapsedMs = 0;
            if (nativeState.activeKeys.size > 0) {
              syncNativeStatusVisibility(context, nativeState, [...nativeState.activeKeys].map((key) => ({ key })));
            }
          });
        }

        return () => {
          restoreHiddenNativeObjects(nativeState);
          ACTIVE_NATIVE_STATES.delete(nativeState);
          stopDomStatusObserverIfIdle();
          NATIVE_STATE_BY_ROOT.delete(root);
          destroyChildren(root);
          if (root.parent) root.parent.removeChild(root);
          root.destroy({ children: true });
        };
      },

      update(context) {
        const root = context.container.children.find((child) => child.label === ROOT_NAME);
        if (root) {
          const state = NATIVE_STATE_BY_ROOT.get(root);
          if (state) {
            state.context = context;
            renderDecoration(context, root, api, state);
          }
          else renderDecoration(context, root, api, { hidden: new Map(), hiddenDom: new Map(), activeKeys: new Set() });
        }
      },
    });
  });
})();
