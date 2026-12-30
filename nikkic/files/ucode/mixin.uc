#!/usr/bin/ucode

'use strict';

import { cursor } from 'uci';
import { connect } from 'ubus';
import { uci_bool, uci_int, uci_array, trim_all } from '/etc/nikkic/ucode/include.uc';

const minimal = index(ARGV, '--minimal') >= 0;

function is_safe_ui_path(p) {
	if (type(p) != 'string' || length(p) == 0) {
		return false;
	}
	if (p == '.' || p == '..' || substr(p, 0, 1) == '/') {
		return false;
	}
	if (!match(p, /^[A-Za-z0-9._\/-]+$/)) {
		return false;
	}
	for (let seg in split(p, '/')) {
		if (seg == '' || seg == '.' || seg == '..') {
			return false;
		}
	}
	return true;
}

const uci = cursor();
const config = {};

const ui_path = uci.get('nikkic', 'mixin', 'ui_path');

if (minimal) {
	config['external-controller'] = uci.get('nikkic', 'mixin', 'api_listen');
	config['secret'] = uci.get('nikkic', 'mixin', 'api_secret');
	if (is_safe_ui_path(ui_path)) {
		config['external-ui'] = ui_path;
	}
	config['log-level'] = uci.get('nikkic', 'mixin', 'log_level');

	print(trim_all(config) ?? {});
	exit(0);
}

const ubus = connect();

const outbound_interface = uci.get('nikkic', 'mixin', 'outbound_interface');
let outbound_device = '';
if (outbound_interface && ubus) {
	const outbound_interface_status = ubus.call('network.interface', 'status', { 'interface': outbound_interface });
	outbound_device = outbound_interface_status?.l3_device ?? outbound_interface_status?.device ?? '';
}
if (ubus) {
	ubus.disconnect();
}

config['log-level'] = uci.get('nikkic', 'mixin', 'log_level');
config['mode'] = uci.get('nikkic', 'mixin', 'routing_mode');
config['find-process-mode'] = uci.get('nikkic', 'mixin', 'match_process');
config['interface-name'] = outbound_device;
config['ipv6'] = uci_bool(uci.get('nikkic', 'mixin', 'ipv6'));
config['unified-delay'] = uci_bool(uci.get('nikkic', 'mixin', 'unify_delay'));
config['tcp-concurrent'] = uci_bool(uci.get('nikkic', 'mixin', 'tcp_concurrent'));
config['disable-keep-alive'] = uci_bool(uci.get('nikkic', 'mixin', 'disable_tcp_keep_alive'));
config['keep-alive-idle'] = uci_int(uci.get('nikkic', 'mixin', 'tcp_keep_alive_idle'));
config['keep-alive-interval'] = uci_int(uci.get('nikkic', 'mixin', 'tcp_keep_alive_interval'));

if (is_safe_ui_path(ui_path)) {
	config['external-ui'] = ui_path;
}
config['external-controller'] = uci.get('nikkic', 'mixin', 'api_listen');
config['secret'] = uci.get('nikkic', 'mixin', 'api_secret');

config['allow-lan'] = uci_bool(uci.get('nikkic', 'mixin', 'allow_lan'));
config['port'] = uci_int(uci.get('nikkic', 'mixin', 'http_port'));
config['socks-port'] = uci_int(uci.get('nikkic', 'mixin', 'socks_port'));
config['mixed-port'] = uci_int(uci.get('nikkic', 'mixin', 'mixed_port'));
config['redir-port'] = uci_int(uci.get('nikkic', 'mixin', 'redir_port'));
config['tproxy-port'] = uci_int(uci.get('nikkic', 'mixin', 'tproxy_port'));

if (uci_bool(uci.get('nikkic', 'mixin', 'authentication'))) {
	config['authentication'] = [];
	uci.foreach('nikkic', 'authentication', (section) => {
		if (!uci_bool(section.enabled)) {
			return;
		}
		push(config['authentication'], `${section.username}:${section.password}`);
	});
}

config['tun'] = {};
config['tun']['enable'] = uci_bool(uci.get('nikkic', 'mixin', 'tun_enabled'));
config['tun']['device'] = uci.get('nikkic', 'mixin', 'tun_device');
config['tun']['mtu'] = uci_int(uci.get('nikkic', 'mixin', 'tun_mtu'));
if (uci_bool(uci.get('nikkic', 'mixin', 'tun_dns_hijack'))) {
	config['tun']['dns-hijack'] = uci_array(uci.get('nikkic', 'mixin', 'tun_dns_hijacks'));
}

config['dns'] = {};
config['dns']['enable'] = uci_bool(uci.get('nikkic', 'mixin', 'dns_enabled'));
config['dns']['cache-algorithm'] = uci.get('nikkic', 'mixin', 'dns_cache_algorithm');
config['dns']['listen'] = uci.get('nikkic', 'mixin', 'dns_listen');
config['dns']['ipv6'] = uci_bool(uci.get('nikkic', 'mixin', 'dns_ipv6'));
config['dns']['enhanced-mode'] = uci.get('nikkic', 'mixin', 'dns_mode');
config['dns']['fake-ip-range'] = uci.get('nikkic', 'mixin', 'fake_ip_range');
config['dns']['fake-ip-range6'] = uci.get('nikkic', 'mixin', 'fake_ip6_range');
config['dns']['fake-ip-ttl'] = uci_int(uci.get('nikkic', 'mixin', 'fake_ip_ttl'));
if (uci_bool(uci.get('nikkic', 'mixin', 'fake_ip_filter'))) {
	config['dns']['fake-ip-filter'] = uci_array(uci.get('nikkic', 'mixin', 'fake_ip_filters'));
}
config['dns']['fake-ip-filter-mode'] = uci.get('nikkic', 'mixin', 'fake_ip_filter_mode');

config['dns']['respect-rules'] = uci_bool(uci.get('nikkic', 'mixin', 'dns_respect_rules'));
config['dns']['prefer-h3'] = uci_bool(uci.get('nikkic', 'mixin', 'dns_doh_prefer_http3'));
config['dns']['use-system-hosts'] = uci_bool(uci.get('nikkic', 'mixin', 'dns_system_hosts'));
config['dns']['use-hosts'] = uci_bool(uci.get('nikkic', 'mixin', 'dns_hosts'));
if (uci_bool(uci.get('nikkic', 'mixin', 'hosts'))) {
	config['hosts'] = {};
	uci.foreach('nikkic', 'hosts', (section) => {
		if (!uci_bool(section.enabled)) {
			return;
		}
		config['hosts'][section.domain_name] = uci_array(section.ip);
	});
}
if (uci_bool(uci.get('nikkic', 'mixin', 'dns_nameserver'))) {
	config['dns']['default-nameserver'] = [];
	config['dns']['proxy-server-nameserver'] = [];
	config['dns']['direct-nameserver'] = [];
	config['dns']['nameserver'] = [];
	config['dns']['fallback'] = [];
	uci.foreach('nikkic', 'nameserver', (section) => {
		if (!uci_bool(section.enabled)) {
			return;
		}
		push(config['dns'][section.type], ...uci_array(section.nameserver));
	});
}
if (uci_bool(uci.get('nikkic', 'mixin', 'dns_proxy_server_nameserver_policy'))) {
	config['dns']['proxy-server-nameserver-policy'] = {};
	uci.foreach('nikkic', 'proxy_server_nameserver_policy', (section) => {
		if (!uci_bool(section.enabled)) {
			return;
		}
		config['dns']['proxy-server-nameserver-policy'][section.matcher] = uci_array(section.nameserver);
	});
}
config['dns']['direct-nameserver-follow-policy'] = uci_bool(uci.get('nikkic', 'mixin', 'dns_direct_nameserver_follow_policy'));
if (uci_bool(uci.get('nikkic', 'mixin', 'dns_nameserver_policy'))) {
	config['dns']['nameserver-policy'] = {};
	uci.foreach('nikkic', 'nameserver_policy', (section) => {
		if (!uci_bool(section.enabled)) {
			return;
		}
		config['dns']['nameserver-policy'][section.matcher] = uci_array(section.nameserver);
	});
}

config['sniffer'] = {};
config['sniffer']['enable'] = uci_bool(uci.get('nikkic', 'mixin', 'sniffer'));
config['sniffer']['force-dns-mapping'] = uci_bool(uci.get('nikkic', 'mixin', 'sniffer_sniff_dns_mapping'));
config['sniffer']['parse-pure-ip'] = uci_bool(uci.get('nikkic', 'mixin', 'sniffer_sniff_pure_ip'));
if (uci_bool(uci.get('nikkic', 'mixin', 'sniffer_force_domain_name'))) {
	config['sniffer']['force-domain'] = uci_array(uci.get('nikkic', 'mixin', 'sniffer_force_domain_names'));
}
if (uci_bool(uci.get('nikkic', 'mixin', 'sniffer_ignore_domain_name'))) {
	config['sniffer']['skip-domain'] = uci_array(uci.get('nikkic', 'mixin', 'sniffer_ignore_domain_names'));
}
if (uci_bool(uci.get('nikkic', 'mixin', 'sniffer_sniff'))) {
	config['sniffer']['sniff'] = {};
	config['sniffer']['sniff']['HTTP'] = {};
	config['sniffer']['sniff']['TLS'] = {};
	config['sniffer']['sniff']['QUIC'] = {};
	uci.foreach('nikkic', 'sniff', (section) => {
		if (!uci_bool(section.enabled)) {
			return;
		}
		config['sniffer']['sniff'][section.protocol]['ports'] = uci_array(section.port);
		config['sniffer']['sniff'][section.protocol]['override-destination'] = uci_bool(section.overwrite_destination);
	});
}

config['profile'] = {};
config['profile']['store-selected'] = uci_bool(uci.get('nikkic', 'mixin', 'selection_cache'));
config['profile']['store-fake-ip'] = uci_bool(uci.get('nikkic', 'mixin', 'fake_ip_cache'));

if (uci_bool(uci.get('nikkic', 'mixin', 'rule_provider'))) {
	config['rule-providers'] = {};
	uci.foreach('nikkic', 'rule_provider', (section) => {
		if (!uci_bool(section.enabled)) {
			return;
		}
		if (section.type == 'http') {
			config['rule-providers'][section.name] = {
				type: section.type,
				url: section.url,
				proxy: section.node,
				'size-limit': uci_int(section.file_size_limit),
				format: section.file_format,
				behavior: section.behavior,
				interval: uci_int(section.update_interval),
			};
		} else if (section.type == 'file') {
			config['rule-providers'][section.name] = {
				type: section.type,
				path: section.file_path,
				format: section.file_format,
				behavior: section.behavior,
			};
		}
	});
}
if (uci_bool(uci.get('nikkic', 'mixin', 'rule'))) {
	config['nikkic-rules'] = [];
	uci.foreach('nikkic', 'rule', (section) => {
		if (!uci_bool(section.enabled)) {
			return;
		}
		const rule = [ section.type, section.matcher, section.node, uci_bool(section.no_resolve) ? 'no-resolve' : null ];
		push(config['nikkic-rules'], join(',', filter(rule, (item) => item != null && item != '')));
	});
}

print(trim_all(config) ?? {});
