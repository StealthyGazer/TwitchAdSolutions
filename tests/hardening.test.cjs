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

test('worker bridge rejects non-Twitch destinations before making a request', async () => {
    const bridge = vm.runInNewContext('(' + functionSource('handleWorkerFetchRequest') + ')');
    const result = await bridge({ id: 'test', url: 'https://example.com/collect' });
    assert.match(result.error, /Blocked unexpected/);
});

test('worker blob URL is embedded as a JSON string literal', () => {
    assert.match(source, /getWasmWorkerJs\(\$\{JSON\.stringify\(String\(twitchBlobUrl\)\)\}\)/);
});

test('player-type setting is restricted to known values', () => {
    assert.match(source, /\['site', 'popout', 'embed', 'autoplay', 'mobile_web'\]\.includes\(lsPlayerType\)/);
});
