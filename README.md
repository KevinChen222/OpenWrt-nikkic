![GitHub License](https://img.shields.io/github/license/KevinChen222/OpenWrt-nikkic?style=for-the-badge&logo=github) ![GitHub Tag](https://img.shields.io/github/v/release/KevinChen222/OpenWrt-nikkic?style=for-the-badge&logo=github) ![GitHub Downloads (all assets, all releases)](https://img.shields.io/github/downloads/KevinChen222/OpenWrt-nikkic/total?style=for-the-badge&logo=github) ![GitHub Repo stars](https://img.shields.io/github/stars/KevinChen222/OpenWrt-nikkic?style=for-the-badge&logo=github)

English | [中文](README.zh.md)

# Nikkic

Transparent Proxy with Mihomo on OpenWrt.

## Prerequisites

- OpenWrt >= 24.10
- Linux Kernel >= 5.13
- firewall4

## Feature

- Transparent Proxy (Redirect/TPROXY/TUN, IPv4 and/or IPv6)
- Access Control
- Profile Mixin
- Profile Editor
- Scheduled Restart

## Install & Update

### A. Install From Feed (Recommended)

1. Add Feed

```shell
# only needs to be run once
wget -O - https://github.com/KevinChen222/OpenWrt-nikkic/raw/refs/heads/main/feed.sh | ash
```

2. Install

```shell
# you can install from shell or `Software` menu in LuCI
# for opkg
opkg install nikkic
opkg install luci-app-nikkic
opkg install luci-i18n-nikkic-zh-cn
# for apk
apk add nikkic
apk add luci-app-nikkic
apk add luci-i18n-nikkic-zh-cn
```

### B. Install From Release

```shell
wget -O - https://github.com/KevinChen222/OpenWrt-nikkic/raw/refs/heads/main/install.sh | ash
```

## Uninstall & Reset

```shell
wget -O - https://github.com/KevinChen222/OpenWrt-nikkic/raw/refs/heads/main/uninstall.sh | ash
```

## How To Use

See [Wiki](https://github.com/KevinChen222/OpenWrt-nikkic/wiki)

## How does it work

1. Mixin and Update profile.
2. Run mihomo.
3. Set scheduled restart.
4. Set ip rule/route
5. Generate nftables and apply it.

Note that the steps above may change base on config.

## Compilation

```shell
# add feed
echo "src-git nikkic https://github.com/KevinChen222/OpenWrt-nikkic.git;main" >> "feeds.conf.default"
# update & install feeds
./scripts/feeds update -a
./scripts/feeds install -a
# make package
make package/luci-app-nikkic/compile
```

The package files will be found under `bin/packages/your_architecture/nikkic`.

## Dependencies

- ca-bundle
- curl
- yq
- firewall4
- ip-full
- kmod-inet-diag
- kmod-nft-socket
- kmod-nft-tproxy
- kmod-tun
- kmod-dummy

## Contributors

[![Contributors](https://contrib.rocks/image?repo=KevinChen222/OpenWrt-nikkic)](https://github.com/KevinChen222/OpenWrt-nikkic/graphs/contributors)

## Special Thanks

- [OpenWrt-nikki](https://github.com/nikkinikki-org/OpenWrt-nikki) (Upstream)
- [@ApoisL](https://github.com/apoiston)
- [@xishang0128](https://github.com/xishang0128)
