#!/bin/sh

set -u

DEFAULT_UI_URL="https://github.com/Zephyruso/zashboard/releases/latest/download/dist.zip"
DEFAULT_UI_PATH="ui"

if [ -f "${IPKG_INSTROOT:-}/etc/nikkic/scripts/include.sh" ]; then
	. "${IPKG_INSTROOT:-}/etc/nikkic/scripts/include.sh"
else
	RUN_DIR="/etc/nikkic/run"
	APP_LOG_PATH="/var/log/nikkic/app.log"
	log() {
		:
	}
	prepare_files() {
		:
	}
fi

if [ -n "${NIKKIC_RUN_DIR:-}" ]; then
	RUN_DIR="$NIKKIC_RUN_DIR"
fi

if [ -n "${NIKKIC_APP_LOG_PATH:-}" ]; then
	APP_LOG_PATH="$NIKKIC_APP_LOG_PATH"
fi

if [ -z "${NIKKIC_RUN_DIR:-}" ]; then
	prepare_files
fi

err() {
	log "Dashboard" "$1"
	printf '%s\n' "$1" >&2
}

validate_ui_path() {
	p="$1"
	if [ -z "$p" ]; then
		return 1
	fi
	case "$p" in
		/*|*/|.|..)
			return 1
			;;
		*../*|*/..|*/../*|*./*|*/.|*//*)
			return 1
			;;
		*[!A-Za-z0-9._/-]*)
			return 1
			;;
	esac
	return 0
}

ui_url="${NIKKIC_UI_URL:-}"
if [ -z "$ui_url" ] && command -v uci > /dev/null 2>&1; then
	ui_url=$(uci -q get nikkic.mixin.ui_url 2> /dev/null || true)
fi
if [ -z "$ui_url" ]; then
	ui_url="$DEFAULT_UI_URL"
fi

ui_path="${NIKKIC_UI_PATH:-}"
if [ -z "$ui_path" ] && command -v uci > /dev/null 2>&1; then
	ui_path=$(uci -q get nikkic.mixin.ui_path 2> /dev/null || true)
fi
if [ -z "$ui_path" ]; then
	ui_path="$DEFAULT_UI_PATH"
fi

if ! validate_ui_path "$ui_path"; then
	err "Invalid ui_path '$ui_path': must be a safe relative subdirectory inside $RUN_DIR (not '.', '..', or absolute)."
	exit 1
fi

case "$ui_url" in
	http://*|https://*|file://*)
		;;
	*)
		err "Invalid ui_url '$ui_url': only http(s) URLs are supported."
		exit 1
		;;
esac

if ! command -v curl > /dev/null 2>&1; then
	err "Required command 'curl' is not installed."
	exit 1
fi

if ! command -v unzip > /dev/null 2>&1; then
	err "Required command 'unzip' is not installed."
	exit 1
fi

mkdir -p "$RUN_DIR" || {
	err "Failed to create run directory: $RUN_DIR"
	exit 1
}

pid="$$"
tmp_zip="/tmp/nikkic-dashboard.${pid}.zip"
stage_dir="${RUN_DIR}/.ui-staging.${pid}"
new_dir="${RUN_DIR}/.ui-new.${pid}"
backup_dir="${RUN_DIR}/.ui-backup.${pid}"
target_dir="${RUN_DIR}/${ui_path}"

cleanup() {
	rm -f "$tmp_zip"
	rm -rf "$stage_dir" "$new_dir" "$backup_dir"
}
trap cleanup EXIT INT TERM

rm -f "$tmp_zip"
rm -rf "$stage_dir" "$new_dir" "$backup_dir"
mkdir -p "$stage_dir" || {
	err "Failed to create staging directory: $stage_dir"
	exit 1
}

log "Dashboard" "Downloading dashboard archive from $ui_url"
if ! curl -fsSL -m 120 --connect-timeout 15 --retry 2 -o "$tmp_zip" "$ui_url" 2> /dev/null; then
	err "Failed to download dashboard archive from $ui_url"
	exit 1
fi

if ! unzip -q -o "$tmp_zip" -d "$stage_dir" 2> /dev/null; then
	err "Failed to extract dashboard archive."
	exit 1
fi

src_dir=""
if [ -f "$stage_dir/index.html" ]; then
	src_dir="$stage_dir"
elif [ -d "$stage_dir/dist" ] && [ ! -L "$stage_dir/dist" ] && [ -f "$stage_dir/dist/index.html" ]; then
	src_dir="$stage_dir/dist"
else
	dir_count=0
	only_dir=""
	for entry in "$stage_dir"/*; do
		if [ -d "$entry" ] && [ ! -L "$entry" ]; then
			dir_count=$((dir_count + 1))
			only_dir="$entry"
		fi
	done
	if [ "$dir_count" -eq 1 ] && [ -f "$only_dir/index.html" ]; then
		src_dir="$only_dir"
	fi
fi

if [ -z "$src_dir" ] || [ ! -d "$src_dir" ] || [ -L "$src_dir" ]; then
	err "Dashboard archive does not contain a valid index.html directory."
	exit 1
fi

if [ "$src_dir" = "$stage_dir" ]; then
	mv "$stage_dir" "$new_dir" || {
		err "Failed to stage extracted dashboard directory."
		exit 1
	}
else
	mv "$src_dir" "$new_dir" || {
		err "Failed to move extracted dashboard subdirectory."
		exit 1
	}
	rm -rf "$stage_dir"
fi

target_parent=$(dirname "$target_dir")
mkdir -p "$target_parent" || {
	err "Failed to create parent directory: $target_parent"
	exit 1
}

had_backup=0
if [ -L "$target_dir" ]; then
	rm -f "$target_dir" || {
		err "Failed to remove symlink at $target_dir"
		exit 1
	}
elif [ -e "$target_dir" ]; then
	mv "$target_dir" "$backup_dir" || {
		err "Failed to back up existing dashboard directory: $target_dir"
		exit 1
	}
	had_backup=1
fi

if ! mv "$new_dir" "$target_dir"; then
	if [ "$had_backup" -eq 1 ] && [ -e "$backup_dir" ]; then
		mv "$backup_dir" "$target_dir" > /dev/null 2>&1 || true
	fi
	err "Failed to install dashboard to $target_dir"
	exit 1
fi

rm -rf "$backup_dir"

if [ ! -d "$target_dir" ] || [ -L "$target_dir" ] || [ ! -f "$target_dir/index.html" ]; then
	err "Post-install verification failed: $target_dir is not a valid real directory with index.html."
	exit 1
fi

log "Dashboard" "Dashboard updated successfully at $target_dir"
printf 'Dashboard updated: %s\n' "$target_dir"
exit 0
