(() => {
  'use strict';

  const MODULE_ID = 'condition-pins';
  const STYLE_ID = 'condition-pins-native-status-layout';
  const GRID_SELECTOR = '.status-grid';
  const BADGE_SELECTOR = ':scope > .status-badge';
  const OVERLAY_SELECTOR = ':scope > .status-overlay';
  const BADGE_SIZE_RATIO = 14 / 100;
  const BADGE_GAP_RATIO = 2 / 14;
  const MAX_ORBIT_COUNT = 24;

  const STYLE_TEXT = `
.status-grid[data-condition-pins-grid="true"] {
  display: block !important;
  overflow: visible !important;
}
.status-grid[data-condition-pins-grid="true"] > .status-badge[data-condition-pins-badge="true"],
.status-overlay[data-condition-pins-badge="true"] {
  position: absolute !important;
  left: var(--condition-pins-x) !important;
  top: var(--condition-pins-y) !important;
  right: auto !important;
  bottom: auto !important;
  width: var(--condition-pins-size) !important;
  height: auto !important;
  min-width: 0 !important;
  min-height: 0 !important;
  max-width: none !important;
  max-height: none !important;
  aspect-ratio: 1 / 1 !important;
  box-sizing: border-box !important;
  margin: 0 !important;
  padding: 0 !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  transform: translate(-50%, -50%) !important;
  transform-origin: center center !important;
  border: 1px solid rgba(148, 163, 184, 0.86) !important;
  border-radius: 50% !important;
  background: rgba(11, 18, 32, 0.9) !important;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.48) !important;
  color: #f8fafc !important;
  opacity: 1 !important;
  overflow: hidden !important;
  pointer-events: none !important;
  z-index: 2 !important;
}
.status-grid[data-condition-pins-grid="true"] > .status-badge[data-condition-pins-badge="true"] > img,
.status-grid[data-condition-pins-grid="true"] > .status-badge[data-condition-pins-badge="true"] > svg,
.status-overlay[data-condition-pins-badge="true"] > img,
.status-overlay[data-condition-pins-badge="true"] > svg {
  display: block !important;
  width: 71.4286% !important;
  height: 71.4286% !important;
  min-width: 0 !important;
  min-height: 0 !important;
  max-width: 71.4286% !important;
  max-height: 71.4286% !important;
  flex: 0 0 71.4286% !important;
  object-fit: contain !important;
}
`;

  const observedGrids = new Set();
  const managedGrids = new Set();
  const previousBadgesByGrid = new WeakMap();

  let mutationObserver = null;
  let resizeObserver = null;
  let scheduledFrame = null;
  let isStarted = false;

  function getComputedStyleSafe(element) {
    try {
      return globalThis.getComputedStyle?.(element) ?? null;
    } catch {
      return null;
    }
  }

  function readElementSize(element, property, fallback = 0) {
    const computedValue = Number.parseFloat(getComputedStyleSafe(element)?.[property] ?? '');
    if (Number.isFinite(computedValue) && computedValue > 0) return computedValue;

    const inlineValue = Number.parseFloat(element?.style?.getPropertyValue?.(property) ?? '');
    if (Number.isFinite(inlineValue) && inlineValue > 0) return inlineValue;

    const offsetProperty = property === 'width' ? 'offsetWidth' : 'offsetHeight';
    const offsetValue = Number(element?.[offsetProperty]);
    return Number.isFinite(offsetValue) && offsetValue > 0 ? offsetValue : fallback;
  }

  function setAttribute(element, name, value = 'true') {
    if (element?.getAttribute?.(name) !== value) {
      element?.setAttribute?.(name, value);
    }
  }

  function setCssVariable(element, name, value) {
    if (!element?.style?.setProperty) return;

    const normalizedValue = String(value);
    if (element.style.getPropertyValue(name) !== normalizedValue) {
      element.style.setProperty(name, normalizedValue);
    }
  }

  function clearBadgeLayout(badge) {
    if (!badge) return;

    badge.removeAttribute?.('data-condition-pins-badge');
    badge.style?.removeProperty?.('--condition-pins-x');
    badge.style?.removeProperty?.('--condition-pins-y');
    badge.style?.removeProperty?.('--condition-pins-size');
  }

  function getBadgeSize(tokenDiameter) {
    const diameter = Number(tokenDiameter);
    if (!Number.isFinite(diameter) || diameter <= 0) return 0;

    return diameter * BADGE_SIZE_RATIO;
  }

  function calculateBadgePositions(tokenBounds, badgeCount, badgeSize) {
    const badgeRadius = badgeSize / 2;
    const gap = badgeSize * BADGE_GAP_RATIO;
    const badgeSpacing = badgeSize + gap;
    const centerX = tokenBounds.x + tokenBounds.width / 2;
    const centerY = tokenBounds.y + tokenBounds.height / 2;
    const verticalClearance = Math.max(0, tokenBounds.height / 2 - badgeRadius);
    const baseOrbit = tokenBounds.width / 2 + badgeRadius + gap;
    const positions = [];
    let remainingBadges = badgeCount;

    for (let orbitIndex = 0; remainingBadges > 0 && orbitIndex < MAX_ORBIT_COUNT; orbitIndex += 1) {
      const orbitRadius = baseOrbit + orbitIndex * badgeSpacing;
      const angleStep = 2 * Math.asin(Math.min(1, badgeSpacing / (2 * orbitRadius)));
      const geometryLimit = Math.asin(Math.min(1, verticalClearance / orbitRadius));
      const separationLimit = Math.max(0, Math.PI / 2 - angleStep / 2);
      const boundaryAngle = Math.min(geometryLimit, separationLimit);
      const availableArc = boundaryAngle * 2;
      const arcCapacity = Math.max(1, Math.floor(availableArc / angleStep + 1e-9) + 1);
      const arcs = [
        { start: -Math.PI + boundaryAngle },
        { start: boundaryAngle },
      ];

      for (const arc of arcs) {
        const badgesOnArc = Math.min(arcCapacity, remainingBadges);
        const arcAngleStep = badgesOnArc === arcCapacity && badgesOnArc > 1
          ? availableArc / (badgesOnArc - 1)
          : angleStep;

        for (let slot = 0; slot < badgesOnArc; slot += 1) {
          const angle = arc.start - arcAngleStep * slot;
          positions.push({
            x: centerX + Math.cos(angle) * orbitRadius,
            y: centerY + Math.sin(angle) * orbitRadius,
          });
        }

        remainingBadges -= badgesOnArc;
        if (remainingBadges === 0) break;
      }
    }

    return positions;
  }

  function getStatusBadges(grid) {
    try {
      return Array.from(grid.querySelectorAll(BADGE_SELECTOR));
    } catch {
      return Array.from(grid.children ?? []).filter((element) => element?.classList?.contains('status-badge'));
    }
  }

  function getStatusOverlay(grid) {
    const parent = grid?.parentElement;
    if (!parent) return null;

    try {
      return parent.querySelector(OVERLAY_SELECTOR);
    } catch {
      return Array.from(parent.children ?? [])
        .find((element) => element?.classList?.contains('status-overlay')) ?? null;
    }
  }

  function restoreRemovedBadges(grid, currentBadges, currentOverlay) {
    const previous = previousBadgesByGrid.get(grid);
    if (!previous) return;

    for (const badge of previous.badges) {
      if (!currentBadges.has(badge)) clearBadgeLayout(badge);
    }

    if (previous.overlay && previous.overlay !== currentOverlay) {
      clearBadgeLayout(previous.overlay);
    }
  }

  function getOverlayOrigin(grid, gridWidth, gridHeight) {
    const parent = grid.parentElement;
    const parentWidth = readElementSize(parent, 'width', Number(parent?.clientWidth) || gridWidth);
    const computedTop = getComputedStyleSafe(grid)?.top;
    const inlineTop = grid.style?.getPropertyValue?.('top') ?? '';
    const gridTop = Number.parseFloat(computedTop || inlineTop || '');
    const localTop = Number.isFinite(gridTop) ? gridTop : -gridHeight;

    return {
      x: parentWidth / 2 - gridWidth / 2,
      y: localTop,
    };
  }

  function applyGridLayout(grid) {
    if (!grid?.isConnected) return false;

    const badges = getStatusBadges(grid).filter((badge) => badge?.isConnected !== false);
    const badgeSet = new Set(badges);
    const overlay = getStatusOverlay(grid);
    const validOverlay = overlay?.isConnected !== false ? overlay : null;

    restoreRemovedBadges(grid, badgeSet, validOverlay);

    const items = [...badges];
    if (validOverlay && !items.includes(validOverlay)) items.push(validOverlay);

    if (items.length === 0) {
      grid.removeAttribute?.('data-condition-pins-grid');
      previousBadgesByGrid.delete(grid);
      return false;
    }

    const width = readElementSize(grid, 'width', Number(grid.clientWidth) || 0);
    const height = readElementSize(grid, 'height', Number(grid.clientHeight) || width);
    if (width <= 0 || height <= 0) return false;

    const tokenDiameter = Math.min(width, height);
    const badgeDiameter = getBadgeSize(tokenDiameter);
    const positions = calculateBadgePositions({ x: 0, y: 0, width, height }, items.length, badgeDiameter);
    if (positions.length === 0) return false;

    setAttribute(grid, 'data-condition-pins-grid');

    const overlayOrigin = validOverlay ? getOverlayOrigin(grid, width, height) : null;
    const overlayParent = validOverlay?.parentElement;
    const overlayParentWidth = validOverlay
      ? readElementSize(overlayParent, 'width', Number(overlayParent?.clientWidth) || width)
      : width;
    const overlayParentHeight = validOverlay
      ? readElementSize(overlayParent, 'height', Number(overlayParent?.clientHeight) || height)
      : height;

    items.forEach((element, index) => {
      const position = positions[index];
      const isOverlay = element === validOverlay;
      const coordinateWidth = isOverlay ? overlayParentWidth : width;
      const coordinateHeight = isOverlay ? overlayParentHeight : height;
      const x = isOverlay ? overlayOrigin.x + position.x : position.x;
      const y = isOverlay ? overlayOrigin.y + position.y : position.y;

      setAttribute(element, 'data-condition-pins-badge');
      setCssVariable(element, '--condition-pins-x', `${(x / coordinateWidth) * 100}%`);
      setCssVariable(element, '--condition-pins-y', `${(y / coordinateHeight) * 100}%`);
      setCssVariable(element, '--condition-pins-size', `${(badgeDiameter / coordinateWidth) * 100}%`);
    });

    previousBadgesByGrid.set(grid, { badges: badgeSet, overlay: validOverlay });
    return true;
  }

  function ensureStyleSheet() {
    const document = globalThis.document;
    if (!document?.createElement) return;

    let style = document.getElementById?.(STYLE_ID);
    if (!style) {
      style = document.createElement('style');
      style.id = STYLE_ID;
      style.type = 'text/css';
      (document.head ?? document.documentElement ?? document.body)?.appendChild(style);
    }

    if (style.textContent !== STYLE_TEXT) {
      style.textContent = STYLE_TEXT;
    }
  }

  function clearGridLayout(grid) {
    if (!grid) return;

    const previous = previousBadgesByGrid.get(grid);
    for (const badge of previous?.badges ?? []) clearBadgeLayout(badge);
    if (previous?.overlay) clearBadgeLayout(previous.overlay);

    for (const badge of getStatusBadges(grid)) clearBadgeLayout(badge);
    clearBadgeLayout(getStatusOverlay(grid));
    grid.removeAttribute?.('data-condition-pins-grid');
    previousBadgesByGrid.delete(grid);
  }

  function scanStatusGrids() {
    const document = globalThis.document;
    if (!document?.querySelectorAll) return;

    let grids;
    try {
      grids = Array.from(document.querySelectorAll(GRID_SELECTOR));
    } catch {
      return;
    }

    for (const grid of grids) {
      if (applyGridLayout(grid)) {
        managedGrids.add(grid);
      } else {
        managedGrids.delete(grid);
      }

      if (resizeObserver && !observedGrids.has(grid)) {
        try {
          resizeObserver.observe(grid);
          observedGrids.add(grid);
        } catch {
          // The grid may have been detached while the scan was running.
        }
      }
    }

    for (const grid of observedGrids) {
      if (grid.isConnected === false || !grids.includes(grid)) {
        resizeObserver?.unobserve?.(grid);
        observedGrids.delete(grid);
      }
    }

    for (const grid of managedGrids) {
      if (grid.isConnected === false || !grids.includes(grid)) {
        clearGridLayout(grid);
        managedGrids.delete(grid);
      }
    }
  }

  function scheduleScan() {
    if (scheduledFrame !== null) return;

    if (typeof globalThis.requestAnimationFrame === 'function') {
      scheduledFrame = globalThis.requestAnimationFrame(() => {
        scheduledFrame = null;
        scanStatusGrids();
      });
      return;
    }

    scheduledFrame = globalThis.setTimeout?.(() => {
      scheduledFrame = null;
      scanStatusGrids();
    }, 0) ?? null;

    if (scheduledFrame === null) scanStatusGrids();
  }

  function isManagedBadgeStyleMutation(record) {
    const target = record?.target;
    if (!target || record.attributeName !== 'style') return false;

    return target.matches?.(
      '.status-badge[data-condition-pins-badge="true"], .status-overlay[data-condition-pins-badge="true"]',
    ) === true;
  }

  function containsStatusGrid(element) {
    if (!element || element.nodeType !== 1) return false;

    try {
      return Boolean(element.matches?.(GRID_SELECTOR) || element.querySelector?.(GRID_SELECTOR));
    } catch {
      return false;
    }
  }

  function hasRelevantMutation(record) {
    if (record.type === 'attributes') {
      if (isManagedBadgeStyleMutation(record)) return false;
      if (record.target?.matches?.(GRID_SELECTOR)) return true;

      return record.attributeName === 'class'
        && record.target?.matches?.('.status-badge, .status-overlay') === true;
    }

    if (record.type !== 'childList') return false;
    if (record.target?.closest?.(GRID_SELECTOR)) return true;
    if (containsStatusGrid(record.target)) return true;

    const changedNodes = [...(record.addedNodes ?? []), ...(record.removedNodes ?? [])];
    return changedNodes.some((node) => {
      if (containsStatusGrid(node)) return true;
      if (node?.nodeType !== 1) return false;

      return node.matches?.('.status-badge, .status-overlay')
        || Boolean(node.closest?.(GRID_SELECTOR));
    });
  }

  function onMutations(records) {
    if (records.some(hasRelevantMutation)) scheduleScan();
  }

  function start() {
    if (isStarted) {
      ensureStyleSheet();
      scanStatusGrids();
      return;
    }

    isStarted = true;
    ensureStyleSheet();

    const MutationObserverConstructor = globalThis.MutationObserver;
    const observationRoot = globalThis.document?.documentElement;

    if (typeof MutationObserverConstructor === 'function' && observationRoot) {
      mutationObserver = new MutationObserverConstructor(onMutations);
      try {
        mutationObserver.observe(observationRoot, {
          subtree: true,
          childList: true,
          attributes: true,
          attributeFilter: ['class', 'style'],
        });
      } catch {
        mutationObserver.disconnect();
        mutationObserver = null;
      }
    }

    if (typeof globalThis.ResizeObserver === 'function') {
      resizeObserver = new globalThis.ResizeObserver(scheduleScan);
    }

    globalThis.addEventListener?.('resize', scheduleScan, { passive: true });
    scanStatusGrids();
  }

  if (globalThis.VTTModules?.register) {
    globalThis.VTTModules.register(MODULE_ID, start);
  }

  start();
})();
