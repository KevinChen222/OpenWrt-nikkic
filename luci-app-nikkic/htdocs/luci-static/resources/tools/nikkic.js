'use strict';
'require baseclass';
'require uci';
'require fs';
'require rpc';
'require request';

const callRCList = rpc.declare({
    object: 'rc',
    method: 'list',
    params: ['name'],
    expect: { '': {} }
});

const callRCInit = rpc.declare({
    object: 'rc',
    method: 'init',
    params: ['name', 'action'],
    expect: { '': {} }
});

const callFileWrite = rpc.declare({
    object: 'file',
    method: 'write',
    params: ['path', 'data', 'append', 'mode']
});

const callNikkicVersion = rpc.declare({
    object: 'luci.nikkic',
    method: 'version',
    expect: { '': {} }
});

const callNikkicProfile = rpc.declare({
    object: 'luci.nikkic',
    method: 'profile',
    params: ['defaults'],
    expect: { '': {} }
});

const callNikkicUpdateSubscription = rpc.declare({
    object: 'luci.nikkic',
    method: 'update_subscription',
    params: ['section_id'],
    expect: { '': {} }
});

const callNikkicAPI = rpc.declare({
    object: 'luci.nikkic',
    method: 'api',
    params: ['method', 'path', 'query', 'body'],
    expect: { '': {} }
});

const callNikkicGetIdentifiers = rpc.declare({
    object: 'luci.nikkic',
    method: 'get_identifiers',
    expect: { '': {} }
});

const callNikkicDebug = rpc.declare({
    object: 'luci.nikkic',
    method: 'debug',
    expect: { '': {} }
});

const callNikkicUpdateDashboard = rpc.declare({
    object: 'luci.nikkic',
    method: 'update_dashboard',
    expect: { '': {} }
});

const callNikkicSafeRestart = rpc.declare({
    object: 'luci.nikkic',
    method: 'safe_restart',
    expect: { '': {} }
});

const callNikkicSafeRestartStatus = rpc.declare({
    object: 'luci.nikkic',
    method: 'safe_restart_status',
    expect: { '': {} }
});

const callNikkicSafeRestartUnlock = rpc.declare({
    object: 'luci.nikkic',
    method: 'safe_restart_unlock',
    expect: { '': {} }
});

const homeDir = '/etc/nikkic';
const profilesDir = `${homeDir}/profiles`;
const subscriptionsDir = `${homeDir}/subscriptions`;
const mixinFilePath = `${homeDir}/mixin.yaml`;
const runDir = `${homeDir}/run`;
const runProfilePath = `${runDir}/config.yaml`;
const providersDir = `${runDir}/providers`;
const ruleProvidersDir = `${providersDir}/rule`;
const proxyProvidersDir = `${providersDir}/proxy`;
const rulesDir = `${runDir}/rules`;
const proxiesDir = `${runDir}/proxies`;
const logDir = `/var/log/nikkic`;
const appLogPath = `${logDir}/app.log`;
const coreLogPath = `${logDir}/core.log`;
const debugLogPath = `${logDir}/debug.log`;
const nftDir = `${homeDir}/nftables`;

return baseclass.extend({
    homeDir: homeDir,
    profilesDir: profilesDir,
    subscriptionsDir: subscriptionsDir,
    mixinFilePath: mixinFilePath,
    runDir: runDir,
    runProfilePath: runProfilePath,
    ruleProvidersDir: ruleProvidersDir,
    proxyProvidersDir: proxyProvidersDir,
    rulesDir: rulesDir,
    proxiesDir: proxiesDir,
    appLogPath: appLogPath,
    coreLogPath: coreLogPath,
    debugLogPath: debugLogPath,

    status: async function () {
        return (await callRCList('nikkic'))?.nikkic?.running;
    },

    reload: function () {
        return callRCInit('nikkic', 'reload');
    },

    restart: function () {
        return callRCInit('nikkic', 'restart');
    },

    writefile: function (path, data, mode) {
        data = (data != null) ? String(data) : '';
        mode = (mode != null) ? mode : 0o644;

        const encoder = new TextEncoder();
        const decoder = new TextDecoder();
        const chunkSize = 8 * 1024;

        const bytes = encoder.encode(data);

        if (bytes.length <= chunkSize) {
            return callFileWrite(path, data, false, mode);
        }

        let promise = Promise.resolve();
        for(let offset = 0; offset < bytes.length; offset += chunkSize) {
            const chunkStart = offset;
            const chunkEnd = Math.min(offset + chunkSize, bytes.length);
            const isLastChunk = chunkEnd === bytes.length;
            const chunkBytes = bytes.slice(chunkStart, chunkEnd);
            const chunk = decoder.decode(chunkBytes, { stream: !isLastChunk });
            const append = offset > 0;
            promise = promise.then(() => callFileWrite(path, chunk, append, mode));
        }

        return promise;
    },

    version: function () {
        return callNikkicVersion();
    },

    profile: function (defaults) {
        return callNikkicProfile(defaults);
    },

    updateSubscription: function (section_id) {
        return callNikkicUpdateSubscription(section_id);
    },

    updateDashboard: function () {
        return callNikkicUpdateDashboard();
    },

    safeRestart: function () {
        return callNikkicSafeRestart();
    },

    safeRestartStatus: function () {
        return callNikkicSafeRestartStatus();
    },

    safeRestartUnlock: function () {
        return callNikkicSafeRestartUnlock();
    },

    openDashboard: async function () {
        const profile = await callNikkicProfile({
            'external-ui-name': null,
            'external-controller': null,
            'external-controller-tls': null,
            'secret': null
        });
        const uiName = profile['external-ui-name'];
        const apiListen = profile['external-controller'] || uci.get('nikkic', 'mixin', 'api_listen');
        const apiTLSListen = profile['external-controller-tls'];
        const apiSecret = profile['secret'] ?? uci.get('nikkic', 'mixin', 'api_secret') ?? '';
        if (!apiListen && !apiTLSListen) {
            return Promise.reject('API has not been configured');
        }

        let protocol;
        let port;
        if (apiTLSListen) {
            protocol = 'https';
            port = apiTLSListen.substring(apiTLSListen.lastIndexOf(':') + 1);
        } else {
            protocol = 'http';
            port = apiListen.substring(apiListen.lastIndexOf(':') + 1);
        }

        const params = {
            host: window.location.hostname,
            hostname: window.location.hostname,
            port: port,
            secret: apiSecret
        };
        const query = new URLSearchParams(params).toString();
        let url;
        if (uiName) {
            url = `${protocol}://${window.location.hostname}:${port}/ui/${uiName}/?${query}`;
        } else {
            url = `${protocol}://${window.location.hostname}:${port}/ui/?${query}`;
        }

        setTimeout(function () { window.open(url, '_blank') }, 0);

        return Promise.resolve();
    },

    getIdentifiers: function () {
        return callNikkicGetIdentifiers();
    },

    listProfiles: function () {
        return L.resolveDefault(fs.list(this.profilesDir), []);
    },

    listRuleProviders: function () {
        return Promise.all([
            L.resolveDefault(fs.list(this.ruleProvidersDir), []),
            L.resolveDefault(fs.list(this.rulesDir), []),
        ]).then((results) => {
            const items = [];
            const dirs = [
                { dir: this.ruleProvidersDir, prefix: 'providers/rule', entries: results[0] },
                { dir: this.rulesDir, prefix: 'rules', entries: results[1] },
            ];
            for (const { dir, prefix, entries } of dirs) {
                for (const entry of entries || []) {
                    if (!entry || !entry.name || entry.type === 'directory') {
                        continue;
                    }
                    if (/\.mrs$/i.test(entry.name)) {
                        continue;
                    }
                    items.push({
                        name: `${prefix}/${entry.name}`,
                        path: `${dir}/${entry.name}`,
                    });
                }
            }
            items.sort((a, b) => a.name.localeCompare(b.name));
            return items;
        });
    },

    listProxyProviders: function () {
        return Promise.all([
            L.resolveDefault(fs.list(this.proxyProvidersDir), []),
            L.resolveDefault(fs.list(this.proxiesDir), []),
        ]).then((results) => {
            const items = [];
            const dirs = [
                { dir: this.proxyProvidersDir, prefix: 'providers/proxy', entries: results[0] },
                { dir: this.proxiesDir, prefix: 'proxies', entries: results[1] },
            ];
            for (const { dir, prefix, entries } of dirs) {
                for (const entry of entries || []) {
                    if (!entry || !entry.name || entry.type === 'directory') {
                        continue;
                    }
                    items.push({
                        name: `${prefix}/${entry.name}`,
                        path: `${dir}/${entry.name}`,
                    });
                }
            }
            items.sort((a, b) => a.name.localeCompare(b.name));
            return items;
        });
    },

    getAppLog: function () {
        return L.resolveDefault(fs.read_direct(this.appLogPath));
    },

    getCoreLog: function () {
        return L.resolveDefault(fs.read_direct(this.coreLogPath));
    },

    clearAppLog: function () {
        return this.writefile(this.appLogPath, '');
    },

    clearCoreLog: function () {
        return this.writefile(this.coreLogPath, '');
    },

    debug: function () {
        return callNikkicDebug();
    },
})
