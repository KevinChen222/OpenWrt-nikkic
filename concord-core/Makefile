include $(TOPDIR)/rules.mk

PKG_NAME:=concord-core
PKG_VERSION:=0.1.1.3
PKG_RELEASE:=1

PKG_LICENSE:=GPL-3.0-or-later
PKG_MAINTAINER:=KevinChen222

CONCORD_RELEASE_TAG:=v0.1.1%2B3
CONCORD_LOCAL_BIN?=$(wildcard $(CURDIR)/local-bin/concord)

ifeq ($(strip $(CONCORD_LOCAL_BIN)),)
  ifeq ($(ARCH),aarch64)
    CONCORD_TARGET:=aarch64-unknown-linux-musl
    PKG_HASH:=05bb3193f2be25218bdc68857bb457c1333444fcf826c213e30964d8f2698a12
  else ifeq ($(ARCH),x86_64)
    CONCORD_TARGET:=x86_64-unknown-linux-musl
    PKG_HASH:=fe3855ab200091af5bee9807839037959765fdaa38fd67553a9657b7375ccabc
  endif

  ifneq ($(CONCORD_TARGET),)
    PKG_SOURCE:=concord-v$(PKG_VERSION)-$(CONCORD_TARGET)
    PKG_SOURCE_URL:=https://github.com/concord-net/concord/releases/download/$(CONCORD_RELEASE_TAG)
  endif
endif

RSTRIP:=:

include $(INCLUDE_DIR)/package.mk

define Package/concord-core
  SECTION:=net
  CATEGORY:=Network
  TITLE:=Concord high-performance proxy core in Rust.
  URL:=https://github.com/concord-net/concord
  DEPENDS:=@(aarch64||x86_64) +ca-bundle +ip-full +kmod-inet-diag +kmod-tun +libstdcpp +libgcc
endef

define Package/concord-core/description
  Concord is a high-performance, mihomo-compatible proxy core written in Rust,
  packaged in an isolated /usr/libexec/nikkic namespace for nikkic.
endef

ifneq ($(strip $(CONCORD_LOCAL_BIN)),)
define Build/Prepare
	mkdir -p $(PKG_BUILD_DIR)
	test -f "$(CONCORD_LOCAL_BIN)"
	$(CP) "$(CONCORD_LOCAL_BIN)" $(PKG_BUILD_DIR)/concord
	chmod 0755 $(PKG_BUILD_DIR)/concord
endef
else
define Build/Prepare
	mkdir -p $(PKG_BUILD_DIR)
	$(CP) "$(DL_DIR)/$(PKG_SOURCE)" $(PKG_BUILD_DIR)/concord
	chmod 0755 $(PKG_BUILD_DIR)/concord
endef
endif

define Build/Configure
endef

define Build/Compile
endef

define Package/concord-core/install
	$(INSTALL_DIR) $(1)/usr/libexec/nikkic
	$(INSTALL_BIN) $(PKG_BUILD_DIR)/concord $(1)/usr/libexec/nikkic/concord
	$(INSTALL_BIN) $(CURDIR)/files/concord-shim $(1)/usr/libexec/nikkic/concord-shim
endef

$(eval $(call BuildPackage,concord-core))
