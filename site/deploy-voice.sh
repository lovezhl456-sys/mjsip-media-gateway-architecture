#!/bin/bash
set -euo pipefail
umask 077

fail() { printf '%s\n' "$*" >&2; exit 1; }
mode="${1:-echo}"
[[ $# -le 1 && ( "$mode" == echo || "$mode" == full ) ]] || fail "用法：bash deploy-voice.sh [echo|full]"
[[ "$(uname -s)-$(uname -m)" == Darwin-arm64 ]] || fail "此部署入口适用于 Apple Silicon macOS。"
root="$(cd "${VOICE_WORKSPACE:-$PWD}" && pwd -P)"
arch="$root/mjsip-media-gateway-architecture/site"
probe="$root/mjsip-call-test"
gateway="$root/mjsip-media-gateway"
compat="$root/speech-compat-gateway"
gateway_jar="$gateway/target/mjsip-media-gateway-0.1.0-SNAPSHOT.jar"
compat_jar="$compat/target/speech-compat-gateway-0.1.0-SNAPSHOT.jar"
assets="$probe/.local/rustpbx-0.5.0"

for file in "$arch/deployment.html" "$probe/start.command" "$probe/start-rustpbx.command" "$gateway/scripts/mvnw" "$compat/scripts/start.sh"; do
  [[ -f "$file" ]] || fail "缺少项目文件：$file。请从项目负责人提供的同级源码工作区运行。"
done
grep -q MJSIP_ECHO_ONLY "$probe/start.command" || fail "拨测项目需包含本部署页配套的 start.command。"
grep -q -- --console "$probe/start-rustpbx.command" || fail "拨测项目需包含支持 RustPBX 管理后台的启动器。"
if [[ "$mode" == full ]]; then
  for file in "$gateway/.local/"{streaming-cascade,openai-live,moss-realtime}.env "$compat/.local/openai-live.env"; do
    [[ -s "$file" && "$(stat -f %Lp "$file")" == 600 ]] || fail "请在目标机配置非空的 0600 凭据文件：$file"
  done
fi

export PATH="/opt/homebrew/bin:$PATH"
command -v brew >/dev/null || fail "请先准备 Apple Silicon Homebrew。"
command -v python3 >/dev/null || brew install python
python3 -c 'import sys; sys.exit(sys.version_info < (3, 9))' || fail "需要 Python 3.9 或更新版本。"

# Avoid taking over any existing service. Check the exact ports used by the launchers.
(cd "$probe" && python3 -B - <<'PY'
from configure import check_ports

check_ports(
    [8080, 8088, 15060, 15061, 15066, 15866],
    [5070, 15060, 15061, 15860, 15861, *range(37200, 37280),
     *range(38700, 38900), *range(40000, 40200)],
)
PY
)
if [[ "$mode" == full ]]; then
  (cd "$probe" && python3 -B -c 'from configure import check_ports; check_ports([18120], [])')
fi

for dependency in nginx rg; do
  formula="$dependency"
  [[ "$dependency" != rg ]] || formula=ripgrep
  command -v "$dependency" >/dev/null || brew install "$formula"
done
command -v freeswitch >/dev/null || brew install freeswitch
export PATH="$(brew --prefix)/bin:$PATH"
freeswitch -version | grep -Eq 'version: 1\.11\.3([- ]|$)' || fail "需要 FreeSWITCH 1.11.3，请在目标机安装该版本。"
if ! node -e 'if (!globalThis.WebSocket || Number(process.versions.node.split(".")[0]) < 22) process.exit(1)' 2>/dev/null; then
  brew install node@22
  export PATH="$(brew --prefix node@22)/bin:$PATH"
fi

# The project's toolchain may supply a suitable local JDK and Maven.
source "$gateway/scripts/toolchain.sh"
if ! java -version 2>&1 | grep -Eq 'version "17[."-]'; then
  brew install openjdk@17
  export JAVA_HOME="$(brew --prefix openjdk@17)/libexec/openjdk.jdk/Contents/Home"
  export PATH="$JAVA_HOME/bin:$PATH"
fi
if [[ ! -s "$gateway_jar" || "${VOICE_REBUILD:-0}" == 1 ]]; then
  command -v mvn >/dev/null || brew install maven
  if [[ ! -e "$root/media-core" ]]; then
    git clone https://github.com/RestComm/media-core.git "$root/media-core"
    git -C "$root/media-core" checkout --detach 07b8703343708599f60af66bae62aded77ee81b5
  fi
  (
    cd "$gateway"
    ./scripts/bootstrap-mjsip.sh
    MEDIA_CORE_SOURCE="$root/media-core" ./scripts/bootstrap-media-core.sh
    ./scripts/mvnw -DskipTests package
  )
fi
if [[ "$mode" == full && ( ! -s "$compat_jar" || "${VOICE_REBUILD:-0}" == 1 ) ]]; then
  command -v mvn >/dev/null || brew install maven
  (cd "$compat" && ./scripts/build.sh -DskipTests package)
fi

mkdir -p "$probe/.local" "$assets"
run="$(mktemp -d "$probe/.local/deployment.XXXXXXXX")"
children=()
stop() {
  trap - EXIT
  if (( ${#children[@]} )); then
    kill "${children[@]}" 2>/dev/null || true
    wait "${children[@]}" 2>/dev/null || true
  fi
}
trap stop EXIT
trap 'exit 130' INT
trap 'exit 143' TERM HUP
printf '运行日志 %s\n' "$run"

if [[ ! -d "$assets/templates" || ! -d "$assets/static" || ! -d "$assets/locales" || ! -x "${RUSTPBX_BIN:-$assets/rustpbx}" ]]; then
  curl -fLsS --retry 2 https://static.crates.io/crates/rustpbx/rustpbx-0.5.0.crate -o "$run/rustpbx.crate"
  (cd "$run" && printf '%s  rustpbx.crate\n' d76a646031a7015395a9ce393e2a1421f08f63d58b16f787e2b08a3fe3f083ec | shasum -a 256 -c -)
  tar -xzf "$run/rustpbx.crate" -C "$run"
  source_dir="$run/rustpbx-0.5.0"
  for directory in templates static locales; do
    [[ -d "$assets/$directory" ]] || cp -R "$source_dir/$directory" "$assets/"
  done
  if [[ ! -x "${RUSTPBX_BIN:-$assets/rustpbx}" ]]; then
    [[ -z "${RUSTPBX_BIN:-}" ]] || fail "RUSTPBX_BIN 必须指向可执行的 0.5.0 制品。"
    command -v cargo >/dev/null || brew install rust
    command -v cmake >/dev/null || brew install cmake
    command -v pkg-config >/dev/null || brew install pkgconf
    CARGO_TARGET_DIR="$assets/build" cargo build --release --locked --bin rustpbx --manifest-path "$source_dir/Cargo.toml"
    install -m 0755 "$assets/build/release/rustpbx" "$assets/rustpbx"
  fi
fi

python3 - "$run" "$arch" "$probe" <<'PY'
from pathlib import Path
import re
import sys

run, arch, probe = map(Path, sys.argv[1:])

def nginx_path(path):
    if any(char in str(path) for char in '\"$\\\n\r'):
        raise SystemExit("工作区路径包含 Nginx 配置无法安全处理的字符。")
    return '"' + str(path) + '/"'

locations = (probe / "nginx.conf").read_text()
locations, count = re.subn(r"(?m)^    alias .*;$",
                           lambda _: "    alias " + nginx_path(probe / "site") + ";", locations)
if count != 1:
    raise SystemExit("拨测 Nginx 模板的静态目录定义已变化，请核对部署脚本。")
(run / "nginx.conf").write_text(f"""
pid nginx.pid;
error_log error.log;
events {{}}
http {{
    include mime.types;
    access_log off;
    server {{
        listen 127.0.0.1:8080;
        location = / {{ return 302 /mjsip-architecture/; }}
        location /mjsip-architecture/ {{
            alias {nginx_path(arch)};
            index index.html;
        }}
        {locations}
    }}
}}
""", encoding="utf-8")
PY
# Define types used by the two static sites without relying on global Nginx config.
cat > "$run/mime.types" <<'TYPES'
types {
    text/html html;
    text/css css;
    text/javascript js mjs;
    application/json json;
    image/svg+xml svg;
    audio/wav wav;
    audio/mpeg mp3;
    text/plain sh mmd;
}
TYPES

nginx -t -p "$run/" -c nginx.conf -e "$run/error.log"
nginx -p "$run/" -c nginx.conf -e "$run/error.log" -g 'daemon off;' > "$run/nginx.log" 2>&1 &
children+=("$!")

wait_http() {
  local url="$1" attempt
  for ((attempt=0; attempt<120; attempt++)); do
    kill -0 "${children[@]}" 2>/dev/null || fail "服务提前退出，请检查 $run 日志。"
    if curl -fs --max-time 1 "$url" >/dev/null; then return; fi
    sleep 0.25
  done
  fail "等待服务超时：$url。请检查 $run 日志。"
}
wait_http http://127.0.0.1:8080/mjsip-call-test/

if [[ "$mode" == full ]]; then
  bash "$compat/scripts/start.sh" > "$run/compat.log" 2>&1 &
  children+=("$!")
  wait_http http://127.0.0.1:18120/healthz
fi

echo_only=0
if [[ "$mode" == echo ]]; then echo_only=1; fi
if [[ -z "${BROWSER_RTP_IP:-}" ]]; then
  interface="$(route -n get default 2>/dev/null | awk '$1 == "interface:" {print $2}' || true)"
  BROWSER_RTP_IP="$(ipconfig getifaddr "$interface" 2>/dev/null || true)"
fi
MJSIP_NO_OPEN=1 MJSIP_DIAL_LAYOUT=unified MJSIP_ECHO_ONLY="$echo_only" \
  BROWSER_RTP_IP="${BROWSER_RTP_IP:-127.0.0.1}" \
  MJSIP_GATEWAY_DIR="$gateway" MJSIP_GATEWAY_JAR="$gateway_jar" MJSIP_SIP_PORT=5070 \
  MJSIP_UNIFIED_RTP_MIN=40000 MJSIP_UNIFIED_RTP_MAX=40199 \
  bash "$probe/start.command" > "$run/freeswitch-launcher.log" 2>&1 &
children+=("$!")
wait_http http://127.0.0.1:8088/healthz

bash "$probe/start-rustpbx.command" > "$run/rustpbx.log" 2>&1 &
children+=("$!")
wait_http http://127.0.0.1:15866/console/

python3 - <<'PY'
import base64
from http.client import HTTPConnection
import os
import time

for route in ("sip", "sip-rustpbx"):
    for _ in range(40):
        http = HTTPConnection("127.0.0.1", 8080, timeout=1)
        try:
            http.request("GET", f"/mjsip-call-test/{route}", headers={
                "Origin": "http://127.0.0.1:8080", "Connection": "Upgrade", "Upgrade": "websocket",
                "Sec-WebSocket-Key": base64.b64encode(os.urandom(16)).decode(),
                "Sec-WebSocket-Version": "13", "Sec-WebSocket-Protocol": "sip",
            })
            if http.getresponse().status == 101:
                break
        except OSError:
            pass
        finally:
            http.close()
        time.sleep(0.25)
    else:
        raise SystemExit(f"SIP WebSocket 未就绪：{route}")
PY

printf '拨测页 http://127.0.0.1:8080/mjsip-call-test/?route=9901\n'
printf '部署页 http://127.0.0.1:8080/mjsip-architecture/deployment.html\n'
printf '保持此终端运行，Ctrl+C 停止本次部署。\n'
while kill -0 "${children[@]}" 2>/dev/null; do sleep 1; done
fail "服务已退出，请检查 $run 日志。"
