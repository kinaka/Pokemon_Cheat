(function (global) {
    'use strict';

    const t = (key, values) => global.CheaterV2.i18n.t(key, values);

    function makeIps(original, modified) {
        const output = [0x50, 0x41, 0x54, 0x43, 0x48]; // PATCH
        const length = Math.max(original.length, modified.length);
        let position = 0;

        while (position < length) {
            if (byteAt(original, position) === byteAt(modified, position)) {
                position++;
                continue;
            }
            const start = position;
            if (start > 0xffffff) {
                throw new Error(t('error.ipsAddress'));
            }
            const record = [];
            while (position < length
                && byteAt(original, position) !== byteAt(modified, position)
                && record.length < 0xffff) {
                if (position > 0xffffff) {
                    throw new Error(t('error.ipsAddress'));
                }
                record.push(byteAt(modified, position));
                position++;
            }
            output.push((start >>> 16) & 0xff, (start >>> 8) & 0xff, start & 0xff);
            output.push((record.length >>> 8) & 0xff, record.length & 0xff);
            for (const byte of record) {
                output.push(byte);
            }
        }

        output.push(0x45, 0x4f, 0x46); // EOF
        return new Uint8Array(output);
    }

    function makeUps(original, modified) {
        const output = [0x55, 0x50, 0x53, 0x31]; // UPS1
        writeVlv(output, original.length);
        writeVlv(output, modified.length);

        const length = Math.max(original.length, modified.length);
        let position = 0;
        let previousSeek = 1;
        while (position < length) {
            if (byteAt(original, position) === byteAt(modified, position)) {
                position++;
                continue;
            }
            const currentSeek = position + 1;
            writeVlv(output, currentSeek - previousSeek);
            while (position < length && byteAt(original, position) !== byteAt(modified, position)) {
                output.push(byteAt(original, position) ^ byteAt(modified, position));
                position++;
            }
            output.push(0);
            previousSeek = currentSeek + (position - (currentSeek - 1)) + 1;
            position++;
        }

        writeU32(output, crc32(original));
        writeU32(output, crc32(modified));
        writeU32(output, crc32(new Uint8Array(output)));
        return new Uint8Array(output);
    }

    function writeVlv(output, input) {
        let value = input >>> 0;
        while (true) {
            const part = value & 0x7f;
            value >>>= 7;
            if (value === 0) {
                output.push(0x80 | part);
                return;
            }
            output.push(part);
            value = (value - 1) >>> 0;
        }
    }

    function writeU32(output, value) {
        const unsigned = value >>> 0;
        output.push(unsigned & 0xff, (unsigned >>> 8) & 0xff, (unsigned >>> 16) & 0xff, (unsigned >>> 24) & 0xff);
    }

    function crc32(bytes) {
        const table = crc32.table || (crc32.table = makeCrcTable());
        let crc = 0xffffffff;
        for (let i = 0; i < bytes.length; i++) crc = (crc >>> 8) ^ table[(crc ^ bytes[i]) & 0xff];
        return (crc ^ 0xffffffff) >>> 0;
    }

    function makeCrcTable() {
        const table = new Uint32Array(256);
        for (let n = 0; n < 256; n++) {
            let value = n;
            for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
            table[n] = value >>> 0;
        }
        return table;
    }

    function byteAt(bytes, index) { return index < bytes.length ? bytes[index] : 0; }

    function downloadBytes(bytes, fileName) {
        const blob = new Blob([bytes], { type: 'application/octet-stream' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = fileName;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    global.CheaterV2 = Object.assign(global.CheaterV2 || {}, {
        makeIps,
        makeUps,
        crc32,
        downloadBytes
    });
})(window);
