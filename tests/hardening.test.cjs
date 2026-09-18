const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { test } = require('node:test');

const source = fs.readFileSync(require('node:path').join(__dirname, '../vaft/' + (process.env.TEST_USERSCRIPT ? 'vaft.user.js' : 'vaft-ublock-origin.js')), 'utf8');
function functionSource(name) {
    const start = source.search(new RegExp(`^    (?:async )?function ${name}\\(`, 'm'));
    assert.notEqual(start, -1);
    return source.slice(start, source.indexOf('\n    }', start) + 6);
}

test('script parses after removing the uBlock resource header', () => {
    new vm.Script(source.slice(source.indexOf('\n') + 1));
});

test('worker string assignments preserve hostile strings as data', () => {
    const keys = ['ForceAccessTokenPlayerType', 'GQLDeviceID', 'AuthorizationHeader', 'ClientIntegrityHeader', 'ClientVersion', 'ClientSession'];
    const value = "'; globalThis.injected = true; //\\\n\"";
    for (const key of keys) {
        const line = source.split('\n').find(line => line.trim().startsWith(`${key} = ${'${'}`));
        assert.ok(line, key);
        const generated = vm.runInNewContext('`' + line + '`', { [key]: value });
        const context = {};
        vm.runInNewContext(generated, context);
        assert.equal(context[key], value);
        assert.equal(context.injected, undefined);
    }
});

for (const url of ['https://video.example/live.m3u8', 'https://usher.ttvnw.net/api/channel/hls/test.m3u8?token=test']) {
    test(`playlist processing failures reject instead of hanging: ${url}`, async () => {
        const context = vm.createContext({
            Blob, Uint8Array, atob, Response, URL, console: { log() {} },
            AdSegmentCache: new Map(), ForceAccessTokenPlayerType: 'popout',
            processM3U8: async (_, text) => text,
            fetch: async () => ({ status: 200, text: async () => { throw new Error('read failed'); } })
        });
        vm.runInContext(functionSource('hookWorkerFetch') + '\nhookWorkerFetch();', context);
        let timer;
        try {
            await assert.rejects(Promise.race([
                context.fetch(url),
                new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('request hung')), 1000); })
            ]), /read failed/);
        } finally { clearTimeout(timer); }
    });
}

test('worker bridge rejects non-Twitch destinations before making a request', async () => {
    const bridge = vm.runInNewContext('(' + functionSource('handleWorkerFetchRequest') + ')');
    const result = await bridge({ id: 'test', url: 'https://example.com/collect' });
    assert.match(result.error, /Blocked unexpected/);
});

test('fetch hook passes through missing options and lookalike domains', async () => {
    let calls = 0;
    const context = vm.createContext({
        window: { fetch: async () => { calls++; return 'passed'; } },
        document: { baseURI: 'https://www.twitch.tv/' }, URL,
        console: { log() {} }, maskAsNative: fn => fn
    });
    vm.runInContext(functionSource('hookFetch') + '\nhookFetch();', context);
    assert.equal(await context.window.fetch('https://gql.twitch.tv/gql'), 'passed');
    assert.equal(await context.window.fetch('https://gql.twitch.tv.example.com/gql', { headers: {} }), 'passed');
    assert.equal(calls, 2);
});
