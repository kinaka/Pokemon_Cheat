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
            'version.AXPE_REV2': '美版蓝宝石1.2',

            /* ---- 扩展层 · 自定义设置卡片 ---- */
            'ext.title': '自定义设置',
            'ext.itemName': '自定义道具名称',
            'ext.itemNamePlaceholder': '留空则沿用原名称，最多 6 个汉字或 13 个字母',
            'ext.itemDesc': '自定义道具介绍',
            'ext.itemDescPlaceholder': '留空沿用原介绍 · 超长写入空区并改指针',
            'ext.wmAuthor': '自定义署名',
            'ext.wmNamePlaceholder': '最多 2 个汉字，留空则无署名',
            'ext.wmVersion': '移除右上角版本号',
            'ext.exportPayload': '导出载荷 .bin',
            'ext.exportInfo': '导出符号表 .json',
            'ext.exportTemplate': '导出配置模板',
            'ext.reloadConfig': '重载 config.json',
            'ext.details': '本次应用的扩展修改',
            'ext.hitsEmpty': '本次尚未应用任何扩展修改。',
            'ext.hintMenuMode': '启动方式为「替换菜单“退出”」，切换为「替换道具」后可设置。',
            'ext.missingChars': '字库里没有「{chars}」',
            'ext.missingCharsSkipped': '字库里没有「{chars}」，这些字会被跳过',
            'ext.warnFileProtocol': '当前以 file:// 打开，浏览器会拦截数据文件读取。请改用「启动.bat」通过本地服务访问。',
            'ext.alertLoadPayload': '请先载入一个 ROM，再导出载荷。',
            'ext.alertLoadSymbols': '请先载入一个 ROM，再导出符号表。',
            'ext.statusPrefix': '配置：',
            'ext.statusConfigMissing': '未读取到 ext/config.json，使用默认设置',
            'ext.statusConfigMissingReason': '未读取到 ext/config.json，使用默认设置（{error}）',
            'ext.statusOverrides': '载荷替换 {count} 项',
            'ext.statusPayloadPatches': '载荷补丁 {count} 条',
            'ext.statusPostPatches': '生成后补丁 {count} 条',
            'ext.statusAuthor': '署名「{name}」',
            'ext.statusRemoveAuthor': '移除署名',
            'ext.statusRemoveVersion': '移除版本号',

            /* 错误信息（会进日志） */
            'ext.err.hexOdd': '十六进制串长度必须为正偶数：{hex}',
            'ext.err.offsetParse': '地址无法解析：{value}',
            'ext.err.emptyFile': '文件为空',
            'ext.err.outOfRange': '越界 0x{offset}',
            'ext.err.outOfRangeShort': '越界',
            'ext.err.badItemId': '替换道具 ID 无效',
            'ext.err.noDescPointer': '该道具没有有效的介绍指针',
            'ext.err.descNoSpace': '原介绍只有 {capacity} 字节，载荷之后也没有 {need} 字节空区，请缩短到约 {chars} 个汉字',

            /* 载荷与水印 */
            'ext.payload.overrideOk': '载荷已替换 {path}（{bytes} 字节）',
            'ext.payload.overrideFail': '载荷替换失败 {path}：{error}',
            'ext.payload.patchOk': '载荷补丁 @0x{offset} 写入 {bytes} 字节',
            'ext.payload.patchOkNote': '载荷补丁 @0x{offset} 写入 {bytes} 字节（{note}）',
            'ext.payload.patchSkip': '载荷补丁跳过：{error}',
            'ext.payload.length': '载荷长度 {from} → {to} 字节',
            'ext.payload.lengthChanged': '载荷长度 {from} → {to} 字节（长度已变化，请确认内部相对偏移）',
            'ext.wm.noAuthor': '水印：载荷中未找到署名串，已跳过',
            'ext.wm.authorMissing': '水印：字库缺少「{chars}」，署名未替换',
            'ext.wm.authorTooLong': '水印：署名最多 2 个汉字（当前 {bytes} 字节），未替换',
            'ext.wm.authorNoStart': '水印：署名串起始位置无法定位，已跳过',
            'ext.wm.authorSet': '水印：署名已改为「{name}」',
            'ext.wm.authorRemoved': '水印：已移除左上角署名',
            'ext.wm.noVersion': '水印：载荷中未找到版本串，已跳过',
            'ext.wm.versionNoStart': '水印：版本串起始位置无法定位，已跳过',
            'ext.wm.versionRemoved': '水印：已移除右上角版本号',
            'ext.wm.guards': '水印：已解除 {count} 处校验分支（原逻辑校验失败会跳回载荷入口）',

            /* 命中详情 */
            'ext.hit.itemName': '道具名称 → 「{name}」',
            'ext.hit.descInPlace': '道具介绍 → 「{text}」（原地改写）',
            'ext.hit.descMoved': '道具介绍 → 「{text}」（新开 {bytes} 字节）',
            'ext.log.hitPrefix': '生成后 · ',

            /* 写进「处理信息」的日志 */
            'ext.log.prefix': '扩展：',
            'ext.log.nameModeOff': '未启用「替换道具」模式，道具改名已跳过',
            'ext.log.nameTre3': 'TRE3 布局的道具名走独立指针，暂不支持改名',
            'ext.log.nameMissing': '字库缺字「{chars}」，已忽略这些字符',
            'ext.log.nameTooLong': '名称需 {need} 字节，超出 {slot} 字节槽位，改名已跳过',
            'ext.log.nameDone': '道具 #{id} 名称已改为「{name}」（{used}/{slot} 字节）',
            'ext.log.nameFail': '道具改名失败 {error}',
            'ext.log.descModeOff': '未启用「替换道具」模式，道具介绍已跳过',
            'ext.log.descTre3': 'TRE3 布局暂不支持改写道具介绍',
            'ext.log.descEmpty': '道具介绍编码后为空，已跳过',
            'ext.log.descInPlace': '道具 #{id} 介绍已原地改写（{used}/{capacity} 字节）',
            'ext.log.descMoved': '道具 #{id} 介绍已写入空区 0x{offset} 并改指针（{bytes} 字节）',
            'ext.log.descFail': '道具介绍改写失败 {error}',
            'ext.post.search': '搜索替换 {count} 处',
            'ext.post.searchNote': '搜索替换 {count} 处：{note}',
            'ext.post.write': '@0x{offset} 写入 {bytes} 字节',
            'ext.post.writeNote': '@0x{offset} 写入 {bytes} 字节：{note}',
            'ext.post.skip': '跳过一条（{error}）',

            /* 配置模板 */
            'ext.template.doc': 'payloadPatches 改内置修改器自身字节，长度必须保持不变；postPatches 改最终 ROM。',
            'ext.template.patchNote': '示例：原地改两字节',
            'ext.template.postNote': '示例：搜索替换'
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
            'version.AXPE_REV2': 'Sapphire 1.2 (English)',

            /* ---- Extension · custom settings card ---- */
            'ext.title': 'Custom settings',
            'ext.itemName': 'Custom item name',
            'ext.itemNamePlaceholder': 'Leave blank to keep the original name',
            'ext.itemDesc': 'Custom item description',
            'ext.itemDescPlaceholder': 'Leave blank to keep the original description',
            'ext.wmAuthor': 'Custom signature',
            'ext.wmNamePlaceholder': 'Max 2 CJK characters; blank for none',
            'ext.wmVersion': 'Remove the version label',
            'ext.exportPayload': 'Export payload (.bin)',
            'ext.exportInfo': 'Export symbols (.json)',
            'ext.exportTemplate': 'Export config template',
            'ext.reloadConfig': 'Reload config.json',
            'ext.details': 'Extension changes applied in this run',
            'ext.hitsEmpty': 'No extension changes have been applied yet.',
            'ext.hintMenuMode': 'The launch method is “Replace the Exit menu item”. Switch to “Replace an item” to use these settings.',
            'ext.missingChars': 'Not in the character set: {chars}',
            'ext.missingCharsSkipped': 'Not in the character set: {chars} — these characters will be skipped',
            'ext.warnFileProtocol': 'This page was opened via file://, so the browser blocks data-file reads. Open it through the local server instead.',
            'ext.alertLoadPayload': 'Load a ROM before exporting the payload.',
            'ext.alertLoadSymbols': 'Load a ROM before exporting the symbol table.',
            'ext.statusPrefix': 'Config: ',
            'ext.statusConfigMissing': 'ext/config.json could not be read; using the defaults',
            'ext.statusConfigMissingReason': 'ext/config.json could not be read; using the defaults ({error})',
            'ext.statusOverrides': 'payload overrides: {count}',
            'ext.statusPayloadPatches': 'payload patches: {count}',
            'ext.statusPostPatches': 'post-patches: {count}',
            'ext.statusAuthor': 'signature “{name}”',
            'ext.statusRemoveAuthor': 'signature removed',
            'ext.statusRemoveVersion': 'version label removed',

            /* Errors (these end up in the log) */
            'ext.err.hexOdd': 'The hex string must have a positive even number of digits: {hex}',
            'ext.err.offsetParse': 'Could not parse the offset: {value}',
            'ext.err.emptyFile': 'the file is empty',
            'ext.err.outOfRange': 'out of range at 0x{offset}',
            'ext.err.outOfRangeShort': 'out of range',
            'ext.err.badItemId': 'invalid replacement item ID',
            'ext.err.noDescPointer': 'this item has no valid description pointer',
            'ext.err.descNoSpace': 'The original description holds only {capacity} bytes and no {need}-byte free space follows the payload. Shorten it to about {chars} CJK characters',

            /* Payload and watermark */
            'ext.payload.overrideOk': 'payload replaced with {path} ({bytes} bytes)',
            'ext.payload.overrideFail': 'payload override failed for {path}: {error}',
            'ext.payload.patchOk': 'payload patch at 0x{offset} wrote {bytes} bytes',
            'ext.payload.patchOkNote': 'payload patch at 0x{offset} wrote {bytes} bytes ({note})',
            'ext.payload.patchSkip': 'payload patch skipped: {error}',
            'ext.payload.length': 'payload length {from} → {to} bytes',
            'ext.payload.lengthChanged': 'payload length {from} → {to} bytes (the length changed — check the internal offsets)',
            'ext.wm.noAuthor': 'watermark: no signature string found in the payload; skipped',
            'ext.wm.authorMissing': 'watermark: the character set lacks {chars}; the signature was not replaced',
            'ext.wm.authorTooLong': 'watermark: the signature allows at most 2 CJK characters (currently {bytes} bytes); not replaced',
            'ext.wm.authorNoStart': 'watermark: the start of the signature string could not be located; skipped',
            'ext.wm.authorSet': 'watermark: the signature is now “{name}”',
            'ext.wm.authorRemoved': 'watermark: the top-left signature was removed',
            'ext.wm.noVersion': 'watermark: no version string found in the payload; skipped',
            'ext.wm.versionNoStart': 'watermark: the start of the version string could not be located; skipped',
            'ext.wm.versionRemoved': 'watermark: the top-right version label was removed',
            'ext.wm.guards': 'watermark: released {count} checksum branch(es) that jumped back to the payload entry on failure',

            /* Applied-change details */
            'ext.hit.itemName': 'item name → “{name}”',
            'ext.hit.descInPlace': 'item description → “{text}” (rewritten in place)',
            'ext.hit.descMoved': 'item description → “{text}” ({bytes} bytes of free space)',
            'ext.log.hitPrefix': 'post-patch · ',

            /* Log lines written to the processing panel */
            'ext.log.prefix': 'Extension: ',
            'ext.log.nameModeOff': '“Replace an item” mode is off; the item rename was skipped',
            'ext.log.nameTre3': 'TRE3-layout item names use a separate pointer and cannot be renamed yet',
            'ext.log.nameMissing': 'the character set lacks {chars}; those characters were ignored',
            'ext.log.nameTooLong': 'the name needs {need} bytes and exceeds the {slot}-byte slot; rename skipped',
            'ext.log.nameDone': 'item #{id} renamed to “{name}” ({used}/{slot} bytes)',
            'ext.log.nameFail': 'item rename failed: {error}',
            'ext.log.descModeOff': '“Replace an item” mode is off; the description rewrite was skipped',
            'ext.log.descTre3': 'TRE3 layouts do not support rewriting item descriptions yet',
            'ext.log.descEmpty': 'the description encoded to nothing; skipped',
            'ext.log.descInPlace': 'item #{id} description rewritten in place ({used}/{capacity} bytes)',
            'ext.log.descMoved': 'item #{id} description written to free space 0x{offset} and the pointer updated ({bytes} bytes)',
            'ext.log.descFail': 'item description rewrite failed: {error}',
            'ext.post.search': 'search-and-replace: {count} hit(s)',
            'ext.post.searchNote': 'search-and-replace: {count} hit(s) — {note}',
            'ext.post.write': 'wrote {bytes} bytes at 0x{offset}',
            'ext.post.writeNote': 'wrote {bytes} bytes at 0x{offset} — {note}',
            'ext.post.skip': 'one entry skipped ({error})',

            /* Config template */
            'ext.template.doc': 'payloadPatches edits the patcher bytes in place and must keep the length unchanged; postPatches edits the final ROM.',
            'ext.template.patchNote': 'Example: change two bytes in place',
            'ext.template.postNote': 'Example: search and replace'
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
