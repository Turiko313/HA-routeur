#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
. ./openwrt/inventory.sh
# AP TX -> station reception. Test large counters, reset and reassociation.
actual=$(router_wifi_rates <<'DATA'
T 500.00
wifi5 a 5000000000 12000 120
wifi24 b 9000 12000 5
wifi24 c 100 200 80
wifi24 d 50 50 220
T 502.00
wifi5 a 5000250000 12100 122
wifi24 b 500 12400 7
wifi24 c 200 300 1
wifi24 d 50 50 222
wifi5 e 20 20 2
clients
a 10.0.0.1 wifi5 tv
b 10.0.0.2 wifi24 b
c 10.0.0.3 wifi24 c
d 10.0.0.4 wifi24 d
e 10.0.0.5 wifi5 e
DATA
)
test "$actual" = "wifi5 10.0.0.1 tv 1000000 400
wifi24 10.0.0.2 b - -
wifi24 10.0.0.3 c - -
wifi24 10.0.0.4 d 0 0
wifi5 10.0.0.5 e - -"
echo "Wi-Fi rates OK"
