'use strict';
'require form';
'require view';
'require uci';
'require ui';
'require poll';
'require tools.nikkic as nikkic';

const SAFE_RESTART_STEPS = [
    { key: 'preflight', label: function () { return _('Pre-flight'); } },
    { key: 'killswitch_on', label: function () { return _('Kill-Switch On'); } },
    { key: 'restarting', label: function () { return _('Restarting'); } },
    { key: 'verifying', label: function () { return _('Verifying'); } },
    { key: 'done', label: function () { return _('Done'); } }
];

function renderStatus(running) {
    return updateStatus(E('input', { id: 'core_status', style: 'border: unset; font-style: italic; font-weight: bold;', readonly: '' }), running);
}

function updateStatus(element, running) {
    if (element) {
        element.style.color = running ? 'green' : 'red';
        element.value = running ? _('Running') : _('Not Running');
    }
    return element;
}

function phaseIndex(phase) {
    if (phase === 'preflight') return 0;
    if (phase === 'killswitch_on') return 1;
    if (phase === 'restarting') return 2;
    if (phase === 'verifying' || phase === 'killswitch_off') return 3;
    if (phase === 'done') return 4;
    return -1;
}

function renderSafeRestartPanel(container, status, onUnlock) {
    if (!container) {
        return;
    }

    const st = status || {};
    const state = st.state || 'idle';
    const phase = st.phase || 'idle';
    const ksActive = !!st.killswitch_active;
    const autoUnlocked = !!st.auto_unlocked;
    const hasError = !!(st.error && String(st.error).length > 0);
    const hasLog = !!(st.log_tail && String(st.log_tail).length > 0);
    const shouldShow = (state !== 'idle') || ksActive || autoUnlocked || hasError;

    container.style.display = shouldShow ? '' : 'none';
    if (!shouldShow) {
        container.textContent = '';
        return;
    }

    const curIdx = phaseIndex(phase);
    const stateBadgeStyle = (state === 'done')
        ? 'background: #2e7d32; color: #fff;'
        : (state === 'failed')
            ? 'background: #c62828; color: #fff;'
            : 'background: #1565c0; color: #fff;';

    const stateLabel = (state === 'done')
        ? _('Completed')
        : (state === 'failed')
            ? _('Failed')
            : (state === 'running')
                ? _('In Progress')
                : _('Idle');

    const stepNodes = SAFE_RESTART_STEPS.map(function (step, idx) {
        let bg = '#e0e0e0';
        let fg = '#424242';
        let border = '#bdbdbd';
        if (state === 'done' || (curIdx > idx)) {
            bg = '#e8f5e9';
            fg = '#1b5e20';
            border = '#66bb6a';
        } else if (curIdx === idx && state === 'running') {
            bg = '#e3f2fd';
            fg = '#0d47a1';
            border = '#42a5f5';
        }
        return E('span', {
            style: `display: inline-block; padding: 3px 8px; margin: 2px 4px 2px 0; border-radius: 3px; border: 1px solid ${border}; background: ${bg}; color: ${fg}; font-size: 90%; font-weight: ${curIdx === idx ? 'bold' : 'normal'};`
        }, `${idx + 1}. ${step.label()}`);
    });

    if (state === 'failed' || phase === 'failed') {
        stepNodes.push(E('span', {
            style: 'display: inline-block; padding: 3px 8px; margin: 2px 4px 2px 0; border-radius: 3px; border: 1px solid #ef5350; background: #ffebee; color: #b71c1c; font-size: 90%; font-weight: bold;'
        }, _('Failed')));
    }

    const elapsedSec = Number.isFinite(Number(st.elapsed_sec)) ? Number(st.elapsed_sec) : 0;
    const maxSec = Number.isFinite(Number(st.killswitch_max_sec)) && Number(st.killswitch_max_sec) > 0
        ? Number(st.killswitch_max_sec)
        : 30;

    const metaItems = [
        E('span', {
            style: `display: inline-block; padding: 2px 8px; border-radius: 3px; font-weight: bold; font-size: 90%; margin-right: 10px; ${stateBadgeStyle}`
        }, stateLabel),
        E('span', { style: 'margin-right: 12px;' }, `${_('Phase')}: ${phase}`),
        E('span', { style: 'margin-right: 12px;' }, `${_('Elapsed')}: ${elapsedSec}s / ${maxSec}s`),
        E('span', {
            style: `font-weight: bold; color: ${ksActive ? '#c62828' : '#2e7d32'};`
        }, ksActive ? _('WAN Kill-Switch: Active') : _('WAN Kill-Switch: Inactive'))
    ];

    const children = [
        E('h3', {}, _('Safe Restart Status')),
        E('div', { style: 'margin-bottom: 8px;' }, stepNodes),
        E('div', { style: 'margin-bottom: 8px; line-height: 1.6;' }, metaItems)
    ];

    if (st.message) {
        children.push(E('div', { style: 'margin-bottom: 8px;' }, String(st.message)));
    }

    if (autoUnlocked) {
        children.push(E('div', {
            style: 'margin: 8px 0; padding: 10px 12px; border: 1px solid #e65100; border-left: 4px solid #e65100; background: #fff3e0; color: #bf360c; border-radius: 3px; font-weight: bold;'
        }, _('WARNING: Safe restart failed and WAN was automatically unlocked by the failsafe. Traffic is currently on direct WAN WITHOUT proxy protection!')));
    }

    if (hasError) {
        children.push(E('div', {
            style: 'margin: 8px 0; padding: 8px 12px; border: 1px solid #ef9a9a; border-left: 4px solid #c62828; background: #ffebee; color: #b71c1c; border-radius: 3px; white-space: pre-wrap; word-break: break-word;'
        }, String(st.error)));
    }

    if (ksActive && state !== 'running') {
        children.push(E('div', { style: 'margin: 10px 0;' }, [
            E('button', {
                type: 'button',
                class: 'btn cbi-button cbi-button-negative',
                click: function (ev) {
                    const btn = ev.currentTarget;
                    btn.disabled = true;
                    return Promise.resolve(onUnlock()).finally(function () {
                        btn.disabled = false;
                    });
                }
            }, _('Manual Unlock WAN'))
        ]));
    }

    if (hasLog) {
        children.push(E('details', { open: (state === 'failed') ? '' : null, style: 'margin-top: 8px;' }, [
            E('summary', { style: 'cursor: pointer; font-weight: bold;' }, _('Safe Restart Log Tail')),
            E('pre', {
                style: 'margin-top: 6px; padding: 8px; max-height: 240px; overflow: auto; white-space: pre-wrap; word-break: break-all; background: rgba(0, 0, 0, 0.05); border: 1px solid rgba(0, 0, 0, 0.15); border-radius: 3px;'
            }, String(st.log_tail))
        ]));
    }

    container.textContent = '';
    container.appendChild(E('div', { class: 'cbi-section-node', style: 'padding: 12px;' }, children));
}

return view.extend({
    load: function () {
        return Promise.all([
            uci.load('nikkic'),
            nikkic.version(),
            nikkic.status(),
            nikkic.listProfiles(),
            L.resolveDefault(nikkic.safeRestartStatus(), null)
        ]);
    },
    render: function (data) {
        const subscriptions = uci.sections('nikkic', 'subscription');
        const appVersion = data[1]?.app ?? '';
        const coreVersion = data[1]?.core ?? '';
        const running = data[2];
        const profiles = data[3];
        const initialSafeRestartStatus = data[4];

        let m, s, o;
        let fastPollTimer = null;
        let lastKnownState = initialSafeRestartStatus?.state || 'idle';

        const safeRestartSection = E('div', {
            id: 'safe_restart_section',
            class: 'cbi-section',
            style: 'display: none;'
        });

        function refreshCoreStatus() {
            return L.resolveDefault(nikkic.status()).then(function (isRunning) {
                updateStatus(document.getElementById('core_status'), isRunning);
            });
        }

        function handleUnlock() {
            return nikkic.safeRestartUnlock().then(function (res) {
                applySafeRestartStatus(res);
                if (res && res.ok) {
                    ui.addNotification(_('Manual Unlock WAN'), E('p', res.message || _('WAN kill-switch unlocked.')), 'info');
                } else {
                    ui.addNotification(_('Manual Unlock WAN Failed'), E('p', res?.error || _('Failed to unlock WAN kill-switch.')), 'danger');
                }
            }).catch(function (err) {
                ui.addNotification(_('Manual Unlock WAN Failed'), E('p', String(err)), 'danger');
            });
        }

        function stopFastPoll() {
            if (fastPollTimer !== null) {
                window.clearTimeout(fastPollTimer);
                fastPollTimer = null;
            }
        }

        function scheduleFastPoll() {
            stopFastPoll();
            fastPollTimer = window.setTimeout(function () {
                fastPollTimer = null;
                if (!document.getElementById('safe_restart_section')) {
                    return;
                }
                L.resolveDefault(nikkic.safeRestartStatus(), null).then(function (st) {
                    if (st) {
                        applySafeRestartStatus(st);
                    }
                    if (st && st.state === 'running') {
                        scheduleFastPoll();
                    }
                });
            }, 1000);
        }

        function applySafeRestartStatus(st) {
            if (!st) {
                return;
            }
            const prevState = lastKnownState;
            lastKnownState = st.state || 'idle';
            renderSafeRestartPanel(safeRestartSection, st, handleUnlock);
            if (st.state === 'running') {
                if (fastPollTimer === null) {
                    scheduleFastPoll();
                }
            } else {
                stopFastPoll();
                if (prevState === 'running') {
                    refreshCoreStatus();
                }
            }
        }

        m = new form.Map('nikkic', _('Nikkic'), `${_('Transparent Proxy with Concord on OpenWrt.')} <a href="https://github.com/KevinChen222/OpenWrt-nikkic" target="_blank">${_('How To Use')}</a>`);

        s = m.section(form.TableSection, 'status', _('Status'));
        s.anonymous = true;

        o = s.option(form.Value, '_app_version', _('App Version'));
        o.readonly = true;
        o.load = function () {
            return appVersion;
        };
        o.write = function () { };

        o = s.option(form.Value, '_core_version', _('Core Version'));
        o.readonly = true;
        o.load = function () {
            return coreVersion;
        };
        o.write = function () { };

        o = s.option(form.DummyValue, '_core_status', _('Core Status'));
        o.cfgvalue = function () {
            return renderStatus(running);
        };
        poll.add(function () {
            const tasks = [refreshCoreStatus()];
            if (fastPollTimer === null) {
                tasks.push(L.resolveDefault(nikkic.safeRestartStatus(), null).then(function (st) {
                    if (st) {
                        applySafeRestartStatus(st);
                    }
                }));
            }
            return Promise.all(tasks);
        });

        o = s.option(form.Button, 'safe_restart');
        o.inputstyle = 'apply';
        o.inputtitle = _('Safe Restart (Leak-Proof)');
        o.onclick = function () {
            return nikkic.safeRestart().then(function (res) {
                applySafeRestartStatus(res);
                if (res && res.conflict) {
                    ui.addNotification(_('Safe Restart'), E('p', _('A safe restart is already in progress.')), 'info');
                    scheduleFastPoll();
                } else if (res && res.supported === false) {
                    ui.addNotification(_('Safe Restart Unavailable'), E('p', res.error || _('nikkic-safe-restart is not installed.')), 'danger');
                } else if (res && !res.ok && res.state !== 'running') {
                    ui.addNotification(_('Safe Restart Failed'), E('p', res.error || _('Failed to start safe restart.')), 'danger');
                } else {
                    scheduleFastPoll();
                }
            }).catch(function (err) {
                ui.addNotification(_('Safe Restart Failed'), E('p', String(err)), 'danger');
            });
        };

        o = s.option(form.Button, 'reload');
        o.inputstyle = 'action';
        o.inputtitle = _('Reload Service');
        o.onclick = function () {
            return nikkic.reload();
        };

        o = s.option(form.Button, 'restart');
        o.inputstyle = 'negative';
        o.inputtitle = _('Restart Service');
        o.onclick = function () {
            return nikkic.restart();
        };

        o = s.option(form.Button, 'update_dashboard');
        o.inputstyle = 'positive';
        o.inputtitle = _('Update Dashboard (Official Zashboard)');
        o.onclick = function () {
            return nikkic.updateDashboard().then(function (res) {
                if (res && (res.ok || res.success)) {
                    ui.addNotification(_('Update Dashboard'), E('p', res.output || _('Official Zashboard updated successfully.')), 'info');
                } else {
                    ui.addNotification(_('Update Dashboard Failed'), E('pre', { style: 'white-space: pre-wrap; margin: 0;' }, res?.output || _('Failed to update dashboard.')), 'danger');
                }
            }).catch(function (err) {
                ui.addNotification(_('Update Dashboard Failed'), E('p', String(err)), 'danger');
            });
        };

        o = s.option(form.Button, 'open_dashboard');
        o.inputtitle = _('Open Dashboard');
        o.onclick = function () {
            return nikkic.openDashboard();
        };

        s = m.section(form.NamedSection, 'config', 'config', _('App Config'));

        o = s.option(form.Flag, 'enabled', _('Enable'));
        o.rmempty = false;

        o = s.option(form.ListValue, 'profile', _('Choose Profile'));
        o.optional = true;

        for (const profile of profiles) {
            o.value('file:' + profile.name, _('File:') + profile.name);
        };

        for (const subscription of subscriptions) {
            o.value('subscription:' + subscription['.name'], _('Subscription:') + subscription['.name']);
        };

        o = s.option(form.Value, 'start_delay', _('Start Delay'));
        o.datatype = 'uinteger';
        o.placeholder = _('Start Immidiately');

        o = s.option(form.Flag, 'scheduled_restart', _('Scheduled Restart'));
        o.rmempty = false;

        o = s.option(form.Value, 'scheduled_restart_cron', _('Scheduled Restart Cron'));
        o.retain = true;
        o.rmempty = false;
        o.depends('scheduled_restart', '1');

        o = s.option(form.Flag, 'test_profile', _('Test Profile'));
        o.rmempty = false;

        o = s.option(form.Flag, 'core_only', _('Core Only'));
        o.rmempty = false;

        s = m.section(form.NamedSection, 'procd', 'procd', _('procd Config'));

        s.tab('general', _('General Config'));

        o = s.taboption('general', form.Flag, 'fast_reload', _('Fast Reload'));
        o.rmempty = false;

        o = s.taboption('general', form.Value, 'concord_memory_limit', _('Concord Memory Limit'), _('Optional memory limit passed to Concord (--memory-limit). Accepts raw bytes or suffixes like 256M, 512M, 1G. Leave empty for unlimited.'));
        o.placeholder = _('Unlimited');
        o.validate = function (section_id, value) {
            if (!value || value.trim() === '') {
                return true;
            }
            if (/^[0-9]+([KkMmGg]([Ii]?[Bb])?)?$/.test(value.trim())) {
                return true;
            }
            return _('Expecting raw bytes or a size with K/M/G suffix (e.g. 256M, 512M, 1G).');
        };

        s.tab('rlimit', _('RLIMIT Config'));

        o = s.taboption('rlimit', form.Value, 'rlimit_nproc_soft', _('Number of Processes Soft Limit'));
        o.datatype = 'uinteger';

        o = s.taboption('rlimit', form.Value, 'rlimit_nproc_hard', _('Number of Processes Hard Limit'));
        o.datatype = 'uinteger';

        o = s.taboption('rlimit', form.Value, 'rlimit_address_space_soft', _('Address Space Size Soft Limit'));
        o.datatype = 'uinteger';
        o.placeholder = _('Unlimited');

        o = s.taboption('rlimit', form.Value, 'rlimit_address_space_hard', _('Address Space Size Hard Limit'));
        o.datatype = 'uinteger';
        o.placeholder = _('Unlimited');

        o = s.taboption('rlimit', form.Value, 'rlimit_data_soft', _('Heap Size Soft Limit'));
        o.datatype = 'uinteger';
        o.placeholder = _('Unlimited');

        o = s.taboption('rlimit', form.Value, 'rlimit_data_hard', _('Heap Size Hard Limit'));
        o.datatype = 'uinteger';
        o.placeholder = _('Unlimited');

        o = s.taboption('rlimit', form.Value, 'rlimit_stack_soft', _('Stack Size Soft Limit'));
        o.datatype = 'uinteger';
        o.placeholder = _('Unlimited');

        o = s.taboption('rlimit', form.Value, 'rlimit_stack_hard', _('Stack Size Hard Limit'));
        o.datatype = 'uinteger';
        o.placeholder = _('Unlimited');

        o = s.taboption('rlimit', form.Value, 'rlimit_nofile_soft', _('Number of Open Files Soft Limit'));
        o.datatype = 'uinteger';

        o = s.taboption('rlimit', form.Value, 'rlimit_nofile_hard', _('Number of Open Files Hard Limit'));
        o.datatype = 'uinteger';

        s.tab('environment_variable', _('Environment Variable Config'));

        o = s.taboption('environment_variable', form.Value, 'env_go_max_procs', 'GOMAXPROCS');
        o.datatype = 'uinteger';
        o.placeholder = _('Unlimited');

        o = s.taboption('environment_variable', form.Value, 'env_go_mem_limit', 'GOMEMLIMIT');
        o.datatype = 'uinteger';
        o.placeholder = _('Unlimited');

        o = s.taboption('environment_variable', form.DynamicList, 'env_safe_paths', _('Safe Paths'));
        o.load = function (section_id) {
            return this.super('load', section_id)?.split(':');
        };
        o.write = function (section_id, formvalue) {
            this.super('write', section_id, formvalue?.join(':'));
        };

        o = s.taboption('environment_variable', form.Flag, 'env_disable_loopback_detector', _('Disable Loopback Detector'));
        o.rmempty = false;

        o = s.taboption('environment_variable', form.Flag, 'env_disable_quic_go_gso', _('Disable GSO of quic-go'));
        o.rmempty = false;

        o = s.taboption('environment_variable', form.Flag, 'env_disable_quic_go_ecn', _('Disable ECN of quic-go'));
        o.rmempty = false;

        o = s.taboption('environment_variable', form.Flag, 'env_skip_system_ipv6_check', _('Skip System IPv6 Check'));
        o.rmempty = false;

        return m.render().then(function (mapEl) {
            const firstSection = mapEl.querySelector('.cbi-section');
            if (firstSection && firstSection.parentNode) {
                firstSection.parentNode.insertBefore(safeRestartSection, firstSection.nextSibling);
            } else {
                mapEl.appendChild(safeRestartSection);
            }
            if (initialSafeRestartStatus) {
                applySafeRestartStatus(initialSafeRestartStatus);
            }
            return mapEl;
        });
    }
});

