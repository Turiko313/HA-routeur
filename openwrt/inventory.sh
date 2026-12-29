#!/bin/sh
# OpenWrt, bridge br-lan. Source after jshn.sh, call router_inventory.
router_clients() {
 {
  uci show dhcp | awk -F"'" '{split($1,f,"."); k=f[2];if(f[3]=="mac=")mac[k]=$2;if(f[3]=="name=")name[k]=$2;if(f[3]=="ip=")ip[k]=$2}
    END{for(k in mac)print "R",mac[k],(ip[k]?ip[k]:"-"),(name[k]?name[k]:"-")}'
  awk '{print "D",$2,$3,$4}' /tmp/dhcp.leases
  ip -4 neigh show dev br-lan | awk '$2=="lladdr" && $0 !~ /FAILED|INCOMPLETE/ {print "N",$3,$1}'
  for path in /sys/class/net/lan*/brport/port_no; do
   [ -r "$path" ] || continue
   port=$(cat "$path")
   dev=$(basename "$(dirname "$(dirname "$path")")")
   echo "P $((port)) $dev"
  done
  brctl showmacs br-lan | awk '$3=="no"{print "B",$2,$1}'
  for dev in phy2-ap0 phy1-ap0; do
   band=wifi5
   [ "$dev" = phy2-ap0 ] && band=wifi24
   iw dev "$dev" station dump 2>/dev/null | awk -v b="$band" '/^Station /{m=$2}$1=="authorized:" && $2=="yes"{print "W",m,b}'
  done
 } | awk '
 $1=="P" {ports[$2]=$3;next}
 {m=tolower($2);if(length(m)!=17 || m !~ /^[0-9a-f][02468ace](:[0-9a-f][0-9a-f])+$/)next}
 $1=="R" || $1=="D" || $1=="N" {
  if($3~/^[0-9.]+$/ && ($1=="D" || !addr[m]))addr[m]=$3
  if(!name[m] && $4~/^[a-zA-Z0-9_][a-zA-Z0-9_.-]*$/)name[m]=substr($4,1,63)
 }
 $1=="B" && ports[$3] {link[m]=ports[$3]}
 $1=="W" {link[m]=$3}
 END{for(m in link) print m,(addr[m]?addr[m]:"-"),link[m],(name[m]?name[m]:"-")}' | sort
}
# One sample per association. Keep large byte counters as decimal strings.
router_wifi_sample() {
 local dev band
 awk '{print "T",$1}' /proc/uptime
 for dev in phy2-ap0 phy1-ap0; do
  band=wifi5
  [ "$dev" = phy2-ap0 ] && band=wifi24
  iw dev "$dev" station dump 2>/dev/null | awk -v b="$band" '
   function emit() {
    if (m && down!="" && up!="" && age!="") print b,m,down,up,age
   }
   /^Station / {emit(); m=tolower($2); down=up=age=""}
   $1=="tx" && $2=="bytes:" {down=$3}
   $1=="rx" && $2=="bytes:" {up=$3}
   $1=="connected" && $2=="time:" {age=$3}
   END {emit()}'
 done
}

# Input sections: previous sample, current sample and current address inventory.
# Output rates are bits/s from the client perspective, not negotiated link speed.
router_wifi_rates() {
 awk '
  $1=="T" {n++; t[n]=$2; next}
  $1=="clients" {n=3; next}
  n==1 || n==2 {
   key=$1 SUBSEP $2
   down[n,key]=$3; up[n,key]=$4; age[n,key]=$5; next
  }
  n==3 && $3~/^wifi(24|5)$/ {
   k=$3 SUBSEP $1; elapsed=t[2]-t[1]
   if (!((2,k) in down)) next
   rx=tx="-"
   if ((1,k) in down && elapsed>0 && elapsed<=120 &&
       age[2,k]+0>=age[1,k]+0 && age[2,k]+1>=elapsed &&
       down[2,k]+0>=down[1,k]+0 && up[2,k]+0>=up[1,k]+0) {
    rx=sprintf("%.0f",(down[2,k]-down[1,k])*8/elapsed)
    tx=sprintf("%.0f",(up[2,k]-up[1,k])*8/elapsed)
   }
   print $3,$2,$4,rx,tx
  }'
}

router_inventory() {
 local clients current rates
 clients=$(router_clients)
 if json_select wifi 2>/dev/null; then
  current=$(router_wifi_sample)
  rates=$(printf '%s\n' "${router_wifi_previous:-T 0}" "$current" clients "$clients" | router_wifi_rates)
  router_wifi_previous="$current"
  json_add_string rates "$rates"
  json_select ..
 fi
 json_add_array inventory
 while read -r hw address medium hostname; do
  [ -n "$hw" ] || continue
  json_add_object ""
  json_add_string mac "$hw"
  json_add_string ip "$address"
  json_add_string link "$medium"
  json_add_string name "$hostname"
  json_close_object
 done <<EOF
$clients
EOF
 json_close_array
}
