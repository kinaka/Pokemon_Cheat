(function (global) {
    'use strict';

    const sharedMessages = Object.freeze({
        'label.unknown': 'unknown',
        'label.romAccess': 'ROM access',
        'label.readU8': 'Read U8',
        'label.readU16': 'Read U16',
        'label.readU32': 'Read U32',
        'label.writeU8': 'Write U8',
        'label.writeU16': 'Write U16',
        'label.writeU32': 'Write U32',
        'label.writeData': 'Write data',
        'label.readCode': 'Read game code',
        'label.replaceItem': 'Replacement item',
        'label.pcItem': 'Initial PC item',
        'label.pcItemCount': 'Initial PC-item quantity',
        'label.monCount': 'Pokémon count',
        'label.moveCount': 'Move count',
        'label.itemCount': 'Item count'
    });

    const messages = Object.freeze({
        zh: Object.freeze({
            'hero.title': '内置修改器补丁机',
            'hero.copy': 'ROM 只在当前浏览器中处理，不会上传。',
            'compatibility.updated': '兼容库更新于：',
            'language.label': '界面语言',
            'file.title': '载入 ROM',
            'file.choose': '选择 GBA 文件',
            'file.hint': '支持 .gba，也可以直接拖入页面',
            'rom.empty': '尚未载入 ROM',
            'version.unknown': '未知',
            'error.gbaFileOnly': '仅支持导入gba格式文件',
            'error.romSize': '无效的ROM',
            'error.assetsMissing': '无法加载内置修改器数据',
            'error.charactersLoad': '无法加载字符编码数据文件',
            'error.charactersInvalid': '字符编码数据文件不完整',
            'error.specialVersionConfig': '特殊版本配置无效，索引：{index}',
            'error.mapping': '缺少地址映射：{name}',
            'error.pointer': '无法读取 {name} 引用的数据',
            'error.projectData': '缺少 {project} 的内置修改器数据',
            'error.projectDataSource': '未配置 {project} 的内置修改器数据文件',
            'error.projectDataLoad': '无法加载 {project} 的内置修改器数据',
            'error.projectDataInvalid': '{project} 的内置修改器数据文件不完整',
            'error.noFreeSpace': '未找到足够大的 FF/00 空白区域，请手动输入空位地址',
            'error.spaceCapacity': '地址 0x{offset} 无法容纳 0x{size} 字节的数据',
            'error.startMenu': '无法读取开始菜单数据',
            'error.exitCallback': '无法读取“退出”菜单函数',
            'error.itemTable': '无法确认原始道具名称表，ROM 的道具结构可能已被修改',
            'error.pcItems': '无法读取玩家电脑初始道具数据',
            'error.metadata': '补丁元数据缺少 {name}',
            'error.integer': '{label} 必须是 {min} 到 {max} 之间的整数',
            'error.range': '{label} 超出范围：0x{offset} + 0x{size}',
            'error.ipsAddress': 'IPS 无法记录 0xFFFFFF 以上地址的修改，请使用 UPS',
            'error.spaceHex': '空位地址必须是十六进制',
            'error.spaceRange': '空位地址超出 GBA ROM 范围',
            'drop.title': '释放以载入 ROM',
            'drop.help': '可在页面任意位置拖入 GBA 文件',
            'settings.title': '补丁设置',
            'settings.mode': '启动方式',
            'settings.modeMenu': '替换菜单“退出”',
            'settings.modeItem': '替换道具',
            'settings.replaceItem': '替换道具',
            'settings.keyItem': '重要道具',
            'settings.pcItem': '玩家电脑初始道具',
            'settings.initialCount': '初始数量 (十进制)',
            'settings.monCount': '精灵数量 (十进制)',
            'settings.moveCount': '技能数量 (十进制)',
            'settings.itemCount': '道具数量 (十进制)',
            'settings.autoCount': '0 表示由内置修改器自动判断',
            'settings.space': '空位地址 (十六进制)',
            'settings.spacePlaceholder': '自动查找',
            'settings.spaceHelp': '留空则依次查找 FF、00 空位',
            'output.title': '生成文件',
            'output.help': '每次生成都会从原始 ROM 重新计算，不会叠加上一次的修改。',
            'output.gba': '下载修改后的 GBA',
            'output.ups': '下载 UPS 补丁',
            'output.ips': '下载 IPS 补丁',
            'output.ipsNote': 'IPS 只能记录 0xFFFFFF 以内的修改地址，超出时请使用 UPS。',
            'log.title': '处理信息',
            'log.clear': '清空',
            'log.waiting': '等待载入 ROM。',
            'item.fallback': '道具 {id}',
            'status.cleared': '处理信息已清空。',
            'status.readingSummary': '正在读取 {file}…',
            'status.readingRom': '正在读取本地 ROM。',
            'status.version': '识别版本：{version}（{id}）',
            'status.itemTable': '道具名称表：0x{offset}',
            'status.itemCount': '已读取 {count} 个道具名称。',
            'status.pcItemCorrected': '初始道具编号 0x{from} 超出已读取列表，已修正为 0x00D。',
            'status.ready': 'ROM 结构检查通过，可以生成补丁。',
            'status.generating': '正在生成…',
            'status.generated': '{type} 文件已生成并开始下载。',
            'log.gameVersion': '游戏版本：{version}（{id}）',
            'log.cheaterSize': '内置修改器大小：0x{size} 字节',
            'log.spaceOffset': '使用空位地址：0x{offset}',
            'log.written': '内置修改器数据写入完成。',
            'log.preparingRom': '正在准备 ROM 工作副本…',
            'log.findingSpace': '正在检查注入空间…',
            'log.preparingPatch': '正在准备修改器数据和地址…',
            'log.installingHooks': '正在修改入口和关联指针…',
            'log.applyingConfig': '正在应用附加配置并写入数据…',
            'log.collectingChanges': '正在收集并核对 ROM 改动…',
            'log.exporting': '正在创建 {type} 文件…',
            'log.keyItem': '道具 0x{replaceId} 的口袋已改为重要道具。',
            'log.menuInstalled': '菜单“退出”入口修改完成，共替换 {count} 个回调指针。',
            'log.menuSkipped': '未配置菜单“退出”回调地址，已直接输出导入的原始 ROM。',
            'log.itemInstalled': '道具 0x{replaceId} 已替换，电脑初始道具设为 0x{pcId} × {count}。',
            'log.itemInstalledRebuild': '道具 0x{replaceId} 已替换。',
            'error.originalStructureReason': '不是受支持的原版结构，可能是重编译或大幅修改的 ROM',
            'error.unsupportedRom': '不支持的 ROM：游戏代码 {code}',
            'version.rebuildSuffix': '-重编译',
            'version.BPEE': '美版绿宝石',
            'version.BPEJ': '日版绿宝石',
            'version.BPED': '德版绿宝石',
            'version.BPEF': '法版绿宝石',
            'version.BPEI': '意大利绿宝石',
            'version.BPES': '西班牙绿宝石',
            'version.BPRE': '美版火红1.0',
            'version.BPRE_REV1': '美版火红1.1',
            'version.BPRJ': '日版火红',
            'version.BPRD': '德版火红',
            'version.BPRF': '法版火红',
            'version.BPRI': '意大利火红',
            'version.BPRS': '西班牙火红',
            'version.BPGE': '美版叶绿1.0',
            'version.BPGE_REV1': '美版叶绿1.1',
            'version.AXVE': '美版红宝石1.0',
            'version.AXVE_REV1': '美版红宝石1.1',
            'version.AXVE_REV2': '美版红宝石1.2',
            'version.AXVJ': '日版红宝石',
            'version.AXVD': '德版红宝石',
            'version.AXVF': '法版红宝石',
            'version.AXVI': '意大利红宝石',
            'version.AXVS': '西班牙红宝石',
            'version.AXPE': '美版蓝宝石1.0',
            'version.AXPE_REV1': '美版蓝宝石1.1',
            'version.AXPE_REV2': '美版蓝宝石1.2'
        }),
        en: Object.freeze({
            'hero.title': 'In-Game Cheat Patcher',
            'hero.copy': 'ROMs are processed locally in this browser and are never uploaded.',
            'compatibility.updated': 'Compatibility library updated:',
            'language.label': 'Interface language',
            'file.title': 'Load ROM',
            'file.choose': 'Choose a GBA file',
            'file.hint': 'Supports .gba — or drop a file anywhere',
            'rom.empty': 'No ROM loaded',
            'version.unknown': 'Unknown',
            'error.gbaFileOnly': 'Only GBA files are supported',
            'error.romSize': 'Invalid ROM size',
            'error.assetsMissing': 'The bundled patcher resources could not be loaded',
            'error.charactersLoad': 'Could not load the character-data file',
            'error.charactersInvalid': 'The character-data file is incomplete',
            'error.specialVersionConfig': 'Special-version configuration is invalid at index {index}',
            'error.mapping': 'Address mapping is missing: {name}',
            'error.pointer': 'Could not read the data referenced by {name}',
            'error.projectData': 'Bundled patcher data for {project} is missing',
            'error.projectDataSource': 'No cheat-data file is configured for {project}',
            'error.projectDataLoad': 'Could not load cheat data for {project}',
            'error.projectDataInvalid': 'The cheat-data file for {project} is incomplete',
            'error.noFreeSpace': 'No sufficiently large FF/00 region was found. Enter a free-space offset manually',
            'error.spaceCapacity': 'Offset 0x{offset} cannot hold 0x{size} bytes of data',
            'error.startMenu': 'Could not read the start-menu data',
            'error.exitCallback': 'Could not read the Exit menu function',
            'error.itemTable': 'The original item-name table could not be confirmed. The ROM item structure may have been modified',
            'error.pcItems': 'Could not read the initial PC-item data',
            'error.metadata': 'Patch metadata is missing {name}',
            'error.integer': '{label} must be an integer from {min} to {max}',
            'error.range': '{label} is out of bounds: 0x{offset} + 0x{size}',
            'error.ipsAddress': 'IPS cannot store changes above 0xFFFFFF. Use UPS instead',
            'error.spaceHex': 'The free-space offset must be hexadecimal',
            'error.spaceRange': 'The free-space offset is outside the GBA ROM range',
            'drop.title': 'Drop to load the ROM',
            'drop.help': 'Drop a GBA file anywhere on this page',
            'settings.title': 'Patch settings',
            'settings.mode': 'Launch method',
            'settings.modeMenu': 'Replace the Exit menu item',
            'settings.modeItem': 'Replace an item',
            'settings.replaceItem': 'Item to replace',
            'settings.keyItem': 'Key Item',
            'settings.pcItem': 'Initial PC item',
            'settings.initialCount': 'Initial quantity (decimal)',
            'settings.monCount': 'Pokémon count (decimal)',
            'settings.moveCount': 'Move count (decimal)',
            'settings.itemCount': 'Item count (decimal)',
            'settings.autoCount': '0 lets the in-game patcher detect it automatically',
            'settings.space': 'Free-space offset (hexadecimal)',
            'settings.spacePlaceholder': 'Find automatically',
            'settings.spaceHelp': 'Leave blank to search FF space, then 00 space',
            'output.title': 'Generate files',
            'output.help': 'Every output is regenerated from the original ROM, so changes never stack.',
            'output.gba': 'Download patched GBA',
            'output.ups': 'Download UPS patch',
            'output.ips': 'Download IPS patch',
            'output.ipsNote': 'IPS cannot store changes above 0xFFFFFF. Use UPS for higher offsets.',
            'log.title': 'Processing details',
            'log.clear': 'Clear',
            'log.waiting': 'Waiting for a ROM.',
            'item.fallback': 'Item {id}',
            'status.cleared': 'Processing details cleared.',
            'status.readingSummary': 'Reading {file}…',
            'status.readingRom': 'Reading the local ROM.',
            'status.version': 'Detected version: {version} ({id})',
            'status.itemTable': 'Item-name table: 0x{offset}',
            'status.itemCount': 'Loaded {count} item names.',
            'status.pcItemCorrected': 'Initial item 0x{from} exceeds the loaded list and was changed to 0x00D.',
            'status.ready': 'The ROM structure passed validation and is ready to patch.',
            'status.generating': 'Generating…',
            'status.generated': '{type} was generated and the download has started.',
            'log.gameVersion': 'Game version: {version} ({id})',
            'log.cheaterSize': 'In-game patcher size: 0x{size} bytes',
            'log.spaceOffset': 'Free-space offset: 0x{offset}',
            'log.written': 'In-game patcher data written.',
            'log.preparingRom': 'Preparing a working ROM copy…',
            'log.findingSpace': 'Checking injection space…',
            'log.preparingPatch': 'Preparing patch data and addresses…',
            'log.installingHooks': 'Updating entry points and related pointers…',
            'log.applyingConfig': 'Applying additional settings and writing data…',
            'log.collectingChanges': 'Collecting and checking ROM changes…',
            'log.exporting': 'Creating the {type} file…',
            'log.keyItem': 'Item 0x{replaceId} was moved to the Key Items pocket.',
            'log.menuInstalled': 'The Exit menu entry was replaced; {count} callback pointer(s) updated.',
            'log.menuSkipped': 'No Exit-menu callback address is configured; the imported ROM was returned unchanged.',
            'log.itemInstalled': 'Item 0x{replaceId} was replaced; initial PC item is 0x{pcId} × {count}.',
            'log.itemInstalledRebuild': 'Item 0x{replaceId} was replaced.',
            'error.originalStructureReason': 'Not a supported original layout; the ROM may be rebuilt or heavily modified',
            'error.unsupportedRom': 'Unsupported ROM: game code {code}',
            'version.rebuildSuffix': '-Rebuilt',
            'version.BPEE': 'Emerald (English)',
            'version.BPEJ': 'Emerald (Japanese)',
            'version.BPED': 'Emerald (German)',
            'version.BPEF': 'Emerald (French)',
            'version.BPEI': 'Emerald (Italian)',
            'version.BPES': 'Emerald (Spanish)',
            'version.BPRE': 'FireRed 1.0 (English)',
            'version.BPRE_REV1': 'FireRed 1.1 (English)',
            'version.BPRJ': 'FireRed (Japanese)',
            'version.BPRD': 'FireRed (German)',
            'version.BPRF': 'FireRed (French)',
            'version.BPRI': 'FireRed (Italian)',
            'version.BPRS': 'FireRed (Spanish)',
            'version.BPGE': 'LeafGreen 1.0 (English)',
            'version.BPGE_REV1': 'LeafGreen 1.1 (English)',
            'version.AXVE': 'Ruby 1.0 (English)',
            'version.AXVE_REV1': 'Ruby 1.1 (English)',
            'version.AXVE_REV2': 'Ruby 1.2 (English)',
            'version.AXVJ': 'Ruby (Japanese)',
            'version.AXVD': 'Ruby (German)',
            'version.AXVF': 'Ruby (French)',
            'version.AXVI': 'Ruby (Italian)',
            'version.AXVS': 'Ruby (Spanish)',
            'version.AXPE': 'Sapphire 1.0 (English)',
            'version.AXPE_REV1': 'Sapphire 1.1 (English)',
            'version.AXPE_REV2': 'Sapphire 1.2 (English)'
        })
    });

    const LOCALE_STORAGE_KEY = 'cheater-v2-locale';

    function readSavedLocale() {
        try {
            const saved = global.localStorage.getItem(LOCALE_STORAGE_KEY);
            return saved === 'zh' || saved === 'en' ? saved : null;
        }
        catch (error) {
            return null;
        }
    }

    function detectSystemLocale() {
        const language = global.navigator.language || global.navigator.userLanguage || '';
        return /^zh(?:-|$)/i.test(language) ? 'zh' : 'en';
    }

    function saveLocale(value) {
        try {
            global.localStorage.setItem(LOCALE_STORAGE_KEY, value);
        }
        catch (error) {
            // Local files or privacy settings may make localStorage unavailable.
        }
    }

    let locale = readSavedLocale() || detectSystemLocale();

    function t(key, values) {
        const dictionary = messages[locale] || messages.zh;
        let value = sharedMessages[key] || dictionary[key] || messages.zh[key] || key;
        if (values) {
            value = value.replace(/\{([A-Za-z0-9_]+)\}/g, (match, name) =>
                Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : match);
        }
        return value;
    }

    function apply(root) {
        const scope = root || document;
        document.documentElement.lang = locale === 'en' ? 'en' : 'zh-CN';
        document.title = t('hero.title');
        for (const element of scope.querySelectorAll('[data-i18n]')) {
            element.textContent = t(element.dataset.i18n);
        }
        for (const element of scope.querySelectorAll('[data-i18n-placeholder]')) {
            element.setAttribute('placeholder', t(element.dataset.i18nPlaceholder));
        }
        for (const element of scope.querySelectorAll('[data-i18n-aria-label]')) {
            element.setAttribute('aria-label', t(element.dataset.i18nAriaLabel));
        }
        document.documentElement.classList.remove('i18n-pending');
    }

    function setLocale(value) {
        locale = value === 'en' ? 'en' : 'zh';
        saveLocale(locale);
        apply(document);
        document.dispatchEvent(new CustomEvent('cheater:languagechange', { detail: { locale } }));
    }

    global.CheaterV2 = Object.assign(global.CheaterV2 || {}, {
        i18n: Object.freeze({ t, apply, setLocale, getLocale: () => locale })
    });
})(window);
