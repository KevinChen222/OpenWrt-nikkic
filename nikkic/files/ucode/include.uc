import { access, readfile, popen } from 'fs';

export function shellquote(s) {
	return `'${replace(s, "'", "'\\''")}'`;
};

export function uci_bool(obj) {
	return obj == null ? null : obj == '1';
};

export function uci_int(obj) {
	return obj == null ? null : int(obj);
};

export function uci_array(obj) {
	if (obj == null) {
		return [];
	}
	if (type(obj) == 'array') {
		return uniq(obj);
	}
	return [obj];
};

export function trim_all(obj) {
	if (obj == null) {
		return null;
	}
	if (type(obj) == 'string') {
		if (length(obj) == 0) {
			return null;
		}
		return obj;
	}
	if (type(obj) == 'array') {
		if (length(obj) == 0) {
			return null;
		}
		return obj;
	}
	if (type(obj) == 'object') {
		const obj_keys = keys(obj);
		for (let key in obj_keys) {
			obj[key] = trim_all(obj[key]);
			if (obj[key] == null) {
				delete obj[key];
			}
		}
		if (length(keys(obj)) == 0) {
			return null;
		}
		return obj;
	}
	return obj;
};

export function get_cgroups_version() {
	return system('mount | grep -q -w "^cgroup"') == 0 ? 1 : 2;
};

export function get_users() {
	return map(split(readfile('/etc/passwd'), '\n'), (x) => split(x, ':')[0]);
};

export function get_groups() {
	return map(split(readfile('/etc/group'), '\n'), (x) => split(x, ':')[0]);
};

export function get_cgroups() {
	const result = [];
	if (get_cgroups_version() == 2) {
		const cgroup_path = '/sys/fs/cgroup/';
		const process = popen(`find ${cgroup_path} -type d -mindepth 1`);
		if (process) {
			for (let line = process.read('line'); length(line); line = process.read('line')) {
				push(result, substr(trim(line), length(cgroup_path)));
			}
		}
	}
	return result;
};

export function load_profile() {
	let result = {};
	const filepath = '/etc/nikkic/run/config.yaml';
	if (!access(filepath, 'r')) {
		return result;
	}
	const process = popen(`yq -M -p yaml -o json '.' ${filepath}`);
	if (process) {
		const raw = process.read('all');
		process.close();
		if (raw && length(trim(raw)) > 0) {
			try {
				const parsed = json(raw);
				if (type(parsed) == 'object') {
					result = parsed;
				}
			} catch (e) {}
		}
	}
	return result;
};

export function parse_listen_address(addr) {
	if (type(addr) != 'string') {
		return null;
	}
	const s = trim(addr);
	if (length(s) == 0) {
		return null;
	}

	let host = '';
	let port_str = '';
	let bracketed = false;

	if (substr(s, 0, 1) == '[') {
		const close = index(s, ']');
		if (close <= 1 || substr(s, close + 1, 1) != ':') {
			return null;
		}
		host = substr(s, 1, close - 1);
		port_str = substr(s, close + 2);
		bracketed = true;
		if (index(host, ':') < 0 || !match(host, /^[0-9a-fA-F:.]+$/)) {
			return null;
		}
	} else {
		if (index(s, ']') >= 0) {
			return null;
		}
		const colon = rindex(s, ':');
		if (colon < 0 || index(s, ':') != colon) {
			return null;
		}
		host = substr(s, 0, colon);
		port_str = substr(s, colon + 1);
	}

	if (!match(port_str, /^[0-9]+$/)) {
		return null;
	}
	const port = int(port_str);
	if (port < 1 || port > 65535) {
		return null;
	}

	const lc_host = lc(host);
	if (lc_host == '' || lc_host == '::' || lc_host == '0:0:0:0:0:0:0:0') {
		return { host: host, port: port, ipv4: true, ipv6: true, loopback: false };
	}
	if (lc_host == '0.0.0.0') {
		return { host: host, port: port, ipv4: true, ipv6: false, loopback: false };
	}
	if (lc_host == '::1' || lc_host == '0:0:0:0:0:0:0:1') {
		return { host: host, port: port, ipv4: false, ipv6: true, loopback: true };
	}
	if (bracketed || index(lc_host, ':') >= 0) {
		return { host: host, port: port, ipv4: false, ipv6: true, loopback: false };
	}
	if (lc_host == 'localhost') {
		return { host: host, port: port, ipv4: true, ipv6: false, loopback: true };
	}

	const octets = split(host, '.');
	if (length(octets) != 4) {
		return null;
	}
	for (let o in octets) {
		if (!match(o, /^[0-9]+$/) || int(o) > 255) {
			return null;
		}
	}
	if (match(host, /^127\./)) {
		return { host: host, port: port, ipv4: true, ipv6: false, loopback: true };
	}
	return { host: host, port: port, ipv4: true, ipv6: false, loopback: false };
};
