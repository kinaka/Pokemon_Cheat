(function () {
    'use strict';

    const api = window.CheaterV2;
    const t = (key, values) => api.i18n.t(key, values);
    const elements = {
        language: document.getElementById('language-select'),
        compatibilityUpdatedAt: document.getElementById('compatibility-updated-at'),
        file: document.getElementById('rom-file'),
        summary: document.getElementById('rom-summary'),
        editor: document.getElementById('editor'),
        mode: document.getElementById('mode'),
        itemSettings: document.getElementById('item-settings'),
        replaceItem: document.getElementById('replace-item'),
        keyItem: document.getElementById('key-item'),
        generationStatus: document.getElementById('generation-status'),
        pcItemField: document.getElementById('pc-item-field'),
        pcItemCountField: document.getElementById('pc-item-count-field'),
        pcItem: document.getElementById('pc-item'),
        pcItemCount: document.getElementById('pc-item-count'),
        monCount: document.getElementById('mon-count'),
        moveCount: document.getElementById('move-count'),
        itemCount: document.getElementById('item-count'),
        spaceOffset: document.getElementById('space-offset'),
        gba: document.getElementById('download-gba'),
        ips: document.getElementById('download-ips'),
        ups: document.getElementById('download-ups'),
        clearLog: document.getElementById('clear-log'),
        log: document.getElementById('log'),
        dropOverlay: document.getElementById('drop-overlay')
    };

    const state = {
        original: null,
        version: null,
        patcher: null,
        initial: null,
        fileName: '',
        sourceFileName: '',
        loadError: null,
        generating: false
    };
    let dragDepth = 0;
    let loadRequestId = 0;

    api.i18n.apply(document);
    elements.compatibilityUpdatedAt.textContent = api.compatibilityBuiltAt || '--';
    elements.language.value = api.i18n.getLocale();
    elements.language.addEventListener('change', () => api.i18n.setLocale(elements.language.value));
    document.addEventListener('cheater:languagechange', refreshLanguageDependentContent);
    elements.file.addEventListener('change', loadSelectedRom);
    elements.mode.addEventListener('change', updateModeVisibility);
    elements.gba.addEventListener('click', () => generateAndDownload('gba'));
    elements.ips.addEventListener('click', () => generateAndDownload('ips'));
    elements.ups.addEventListener('click', () => generateAndDownload('ups'));
    elements.clearLog.addEventListener('click', () => setLog([{ text: t('status.cleared'), kind: 'muted' }]));
    window.addEventListener('dragenter', handleDragEnter);
    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('dragleave', handleDragLeave);
    window.addEventListener('drop', handleDrop);
    window.addEventListener('dragend', hideDropOverlay);

    async function loadSelectedRom() {
        const file = elements.file.files && elements.file.files[0];
        if (!file) return;
        elements.file.value = '';
        await loadRomFile(file);
    }

    async function loadRomFile(file) {
        if (state.generating) return;
        const requestId = ++loadRequestId;
        clearState();
        if (!/\.gba$/i.test(file.name)) {
            state.loadError = {
                fileName: file.name,
                version: null,
                unknownVersion: true,
                code: 'UNSUPPORTED_FILE_FORMAT',
                message: ''
            };
            showLoadError();
            return;
        }
        setSummary(t('status.readingSummary', { file: file.name }), '');
        setLog([{ text: t('status.readingRom'), kind: 'muted' }]);
        try {
            const [buffer] = await Promise.all([
                file.arrayBuffer(),
                api.loadCharacters()
            ]);
            const bytes = new Uint8Array(buffer);
            if (requestId !== loadRequestId) return;
            const original = new api.RomBuffer(bytes);
            const version = api.detectVersion(original);
            const locale = api.i18n.getLocale();
            await api.loadProjectData(version.assetProject || version.project, locale);
            if (requestId !== loadRequestId) return;
            const patcher = new api.CheaterPatcher(bytes, version, locale);
            const initial = patcher.readInitialSettings();

            state.original = bytes;
            state.version = version;
            state.patcher = patcher;
            state.initial = initial;
            state.fileName = stripExtension(file.name);
            state.sourceFileName = file.name;

            populateItems(initial.items);
            restoreInitialSettings();
            enableEditor();
            showReadyState();
        }
        catch (error) {
            if (requestId !== loadRequestId) return;
            const loadError = {
                fileName: file.name,
                version: error.version || null,
                unknownVersion: false,
                code: error.code || '',
                message: error.message || String(error)
            };
            clearState();
            state.loadError = loadError;
            showLoadError();
        }
    }

    function handleDragEnter(event) {
        if (!isFileDrag(event)) return;
        event.preventDefault();
        dragDepth++;
        elements.dropOverlay.hidden = false;
    }

    function handleDragOver(event) {
        if (!isFileDrag(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
        elements.dropOverlay.hidden = false;
    }

    function handleDragLeave(event) {
        if (elements.dropOverlay.hidden) return;
        event.preventDefault();
        dragDepth = Math.max(0, dragDepth - 1);
        if (dragDepth === 0) hideDropOverlay();
    }

    function handleDrop(event) {
        if (!event.dataTransfer || event.dataTransfer.files.length === 0) return;
        event.preventDefault();
        const files = Array.from(event.dataTransfer.files || []);
        const file = files.find((entry) => /\.gba$/i.test(entry.name)) || files[0];
        hideDropOverlay();
        if (file) loadRomFile(file);
    }

    function isFileDrag(event) {
        return Boolean(event.dataTransfer)
            && Array.from(event.dataTransfer.types || []).includes('Files');
    }

    function hideDropOverlay() {
        dragDepth = 0;
        elements.dropOverlay.hidden = true;
    }

    function populateItems(items) {
        const fragmentA = document.createDocumentFragment();
        const fragmentB = document.createDocumentFragment();
        for (const item of items) {
            const name = item.name || t('item.fallback', { id: item.id });
            const label = `0x${api.toHex(item.id, 3)} ${name}`;
            fragmentA.appendChild(new Option(label, String(item.id)));
            fragmentB.appendChild(new Option(label, String(item.id)));
        }
        elements.replaceItem.replaceChildren(fragmentA);
        elements.pcItem.replaceChildren(fragmentB);
    }

    function restoreInitialSettings() {
        if (!state.initial) return;
        elements.mode.value = 'menu';
        elements.replaceItem.value = String(state.initial.replaceItemId);
        elements.keyItem.checked = false;
        elements.pcItem.value = String(state.initial.pcItemId || 1);
        elements.pcItemCount.value = String(Math.min(99, state.initial.pcItemCount || 1));
        elements.monCount.value = '0';
        elements.moveCount.value = '0';
        elements.itemCount.value = '0';
        elements.spaceOffset.value = '';
        updateModeVisibility();
    }

    function updateModeVisibility() {
        elements.itemSettings.hidden = elements.mode.value !== 'item';
        const hidePcItems = Boolean(state.version && state.version.rebuild);
        elements.pcItemField.hidden = hidePcItems;
        elements.pcItemCountField.hidden = hidePcItems;
    }

    function readOptions() {
        return {
            mode: elements.mode.value,
            replaceItemId: Number(elements.replaceItem.value),
            keyItem: elements.keyItem.checked,
            pcItemId: Number(elements.pcItem.value),
            pcItemCount: Number(elements.pcItemCount.value),
            monCount: Number(elements.monCount.value),
            moveCount: Number(elements.moveCount.value),
            itemCount: Number(elements.itemCount.value),
            spaceOffset: parseOptionalHex(elements.spaceOffset.value)
        };
    }

    async function generateAndDownload(type) {
        if (!state.patcher || !state.original || state.generating) return;
        state.generating = true;
        const button = elements[type];
        const oldText = button.textContent;
        const controls = [elements.file, elements.language, elements.clearLog,
            ...elements.editor.querySelectorAll('input, select, button')];
        const previousDisabled = controls.map(control => control.disabled);
        controls.forEach(control => { control.disabled = true; });
        button.textContent = t('status.generating');
        elements.editor.setAttribute('aria-busy', 'true');
        elements.generationStatus.textContent = t('status.generating');
        elements.generationStatus.hidden = false;
        setLog([{ text: t('status.generating'), kind: 'muted' }]);
        try {
            const options = readOptions();
            await nextPaint();
            const locale = api.i18n.getLocale();
            await api.loadProjectData(state.version.assetProject || state.version.project, locale);
            const patcher = new api.CheaterPatcher(state.original, state.version, locale);
            const result = await patcher.buildAsync(options, async message => {
                appendLog(message);
                elements.generationStatus.textContent = message;
                await nextPaint();
            });
            if (result.unchanged) {
                api.downloadBytes(result.bytes, state.sourceFileName);
                return;
            }
            appendLog(t('log.exporting', { type: type.toUpperCase() }));
            elements.generationStatus.textContent = t('log.exporting', { type: type.toUpperCase() });
            await nextPaint();
            let bytes;
            let suffix;
            if (type === 'gba') {
                bytes = result.bytes;
                suffix = '(patched).gba';
            }
            else if (type === 'ips') {
                bytes = api.makeIps(state.original, result.bytes);
                suffix = '.ips';
            }
            else {
                bytes = api.makeUps(state.original, result.bytes);
                suffix = '.ups';
            }
            api.downloadBytes(bytes, state.fileName + suffix);
            appendLog({
                text: t('status.generated', { type: type.toUpperCase() }), kind: 'success'
            });
        }
        catch (error) {
            appendLog({ text: error.message || String(error), kind: 'error' });
        }
        finally {
            state.generating = false;
            controls.forEach((control, index) => { control.disabled = previousDisabled[index]; });
            button.textContent = oldText;
            elements.editor.setAttribute('aria-busy', 'false');
            elements.generationStatus.hidden = true;
        }
    }

    function parseOptionalHex(text) {
        const value = text.trim();
        if (!value) return null;
        const normalized = value.replace(/^0x/i, '');
        if (!/^[0-9a-f]+$/i.test(normalized)) throw new Error(t('error.spaceHex'));
        const parsed = parseInt(normalized, 16);
        if (!Number.isSafeInteger(parsed) || parsed <= 0 || parsed >= api.ROM_SIZE_32MB) {
            throw new Error(t('error.spaceRange'));
        }
        return parsed;
    }

    function setSummary(text, kind) {
        elements.summary.className = `rom-summary${kind ? ` ${kind}` : ''}`;
        elements.summary.replaceChildren();
        const dot = document.createElement('span');
        dot.className = 'status-dot';
        const label = document.createElement('span');
        label.className = 'summary-message';
        label.textContent = text;
        elements.summary.append(dot, label);
    }

    function setRomSummary(fileName, version, kind, detail, size, unknownVersion) {
        elements.summary.className = `rom-summary${kind ? ` ${kind}` : ''}`;
        const dot = document.createElement('span');
        dot.className = 'status-dot';
        const content = document.createElement('span');
        content.className = 'rom-summary-content';
        const fileLabel = document.createElement('span');
        fileLabel.className = 'rom-file-name';
        fileLabel.textContent = fileName;
        content.appendChild(fileLabel);

        if (version || unknownVersion) {
            const versionLabel = document.createElement('span');
            versionLabel.className = version
                ? `rom-version rom-version-${version.code.toLowerCase()}`
                : 'rom-version rom-version-unknown';
            versionLabel.textContent = `[${version ? api.versionName(version) : t('version.unknown')}]`;
            content.append(' ', versionLabel);
        }
        if (size != null) {
            const sizeLabel = document.createElement('span');
            sizeLabel.className = 'rom-size';
            sizeLabel.textContent = ` · ${formatBytes(size)}`;
            content.appendChild(sizeLabel);
        }
        if (detail) {
            const detailLabel = document.createElement('span');
            detailLabel.className = 'rom-error';
            detailLabel.textContent = ` (${detail})`;
            content.appendChild(detailLabel);
        }
        elements.summary.replaceChildren(dot, content);
    }

    function setLog(entries) {
        elements.log.innerHTML = '';
        for (const entry of entries) appendLog(entry);
    }

    function appendLog(entry) {
        const item = document.createElement('li');
        item.textContent = entry.text || entry;
        if (entry.kind) item.className = entry.kind;
        elements.log.appendChild(item);
    }

    function enableEditor() {
        elements.editor.classList.remove('is-disabled');
        elements.editor.setAttribute('aria-disabled', 'false');
    }

    function disableEditor() {
        elements.editor.classList.add('is-disabled');
        elements.editor.setAttribute('aria-disabled', 'true');
    }

    function clearState() {
        state.original = null;
        state.version = null;
        state.patcher = null;
        state.initial = null;
        state.fileName = '';
        state.sourceFileName = '';
        state.loadError = null;
        disableEditor();
    }

    function showReadyState() {
        if (!state.version || !state.initial || !state.original) return;
        const versionName = api.versionName(state.version);
        setRomSummary(state.sourceFileName, state.version, 'ok', '', state.original.length);
        const entries = [
            { text: t('status.version', { version: versionName, id: state.version.id }), kind: 'success' },
            { text: t('status.itemTable', { offset: api.toHex(state.initial.itemTable, 6) }), kind: '' },
            { text: t('status.itemCount', { count: state.initial.items.length }), kind: '' }
        ];
        if (state.initial.pcItemIdCorrected) {
            entries.push({
                text: t('status.pcItemCorrected', { from: api.toHex(state.initial.storedPcItemId, 3) }),
                kind: ''
            });
        }
        entries.push({ text: t('status.ready'), kind: '' });
        setLog(entries);
    }

    function showLoadError() {
        if (!state.loadError) return;
        const detail = state.loadError.code === 'ORIGINAL_STRUCTURE'
            ? t('error.originalStructureReason')
            : state.loadError.code === 'UNSUPPORTED_FILE_FORMAT'
                ? t('error.gbaFileOnly')
                : state.loadError.message;
        setRomSummary(
            state.loadError.fileName,
            state.loadError.version,
            'error',
            detail,
            null,
            state.loadError.unknownVersion
        );
        setLog([{ text: detail, kind: 'error' }]);
    }

    function refreshLanguageDependentContent() {
        elements.language.value = api.i18n.getLocale();
        if (state.initial) {
            const replaceValue = elements.replaceItem.value;
            const pcValue = elements.pcItem.value;
            populateItems(state.initial.items);
            elements.replaceItem.value = replaceValue;
            elements.pcItem.value = pcValue;
            showReadyState();
        }
        else if (state.loadError) {
            showLoadError();
        }
        else {
            setSummary(t('rom.empty'), '');
            setLog([{ text: t('log.waiting'), kind: 'muted' }]);
        }
    }

    function stripExtension(name) { return name.replace(/\.[^.]+$/, ''); }
    function formatBytes(size) { return `${(size / 1024 / 1024).toFixed(2)} M`; }
    function nextPaint() {
        return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }
})();
