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
router_inventory() {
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
$(router_clients)
EOF
 json_close_array
}
