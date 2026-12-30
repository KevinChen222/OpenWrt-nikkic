#!/bin/sh

# Nikkic's uninstaller

# uninstall
if [ -x "/bin/opkg" ]; then
	opkg list-installed luci-i18n-nikkic-* | cut -d ' ' -f 1 | xargs opkg remove
	opkg remove luci-app-nikkic
	opkg remove nikkic
	opkg remove mihomo-meta mihomo-alpha
elif [ -x "/usr/bin/apk" ]; then
	apk list --installed --manifest luci-i18n-nikkic-* | cut -d ' ' -f 1 | xargs apk del
	apk del luci-app-nikkic
	apk del nikkic
	apk del mihomo-meta mihomo-alpha
fi
# remove config
rm -f /etc/config/nikkic
# remove files
rm -rf /etc/nikkic
# remove log
rm -rf /var/log/nikkic
# remove temp
rm -rf /var/run/nikkic
# remove feed
if [ -x "/bin/opkg" ]; then
	if grep -q nikkic /etc/opkg/customfeeds.conf; then
		sed -i '/nikkic/d' /etc/opkg/customfeeds.conf
	fi
	wget -O "nikkic.pub" "https://nikkic.pages.dev/key-build.pub"
	opkg-key remove nikkic.pub
	rm -f nikkic.pub
elif [ -x "/usr/bin/apk" ]; then
	if grep -q nikkic /etc/apk/repositories.d/customfeeds.list; then
		sed -i '/nikkic/d' /etc/apk/repositories.d/customfeeds.list
	fi
	rm -f /etc/apk/keys/nikkic.pem
fi
