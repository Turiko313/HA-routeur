#!/bin/sh
export LC_ALL=C
. /usr/share/libubox/jshn.sh
# Compare interface counters in memory. Down = router TX, up = router RX.
lan_rates() {
 local snapshot
 snapshot=$(awk 'NR==1{t=$1;next} $1~/^lan[123]:$/{
   d=substr($1,1,4);f="/sys/class/net/" d "/carrier_changes"
   changes="-";getline changes < f;close(f)
   print d,t,$10,$2,changes
 }' /proc/uptime /proc/net/dev)
 rates=$(printf '%s\n%s\n' "$lan_previous" "$snapshot" | awk '
 NF==5{
   d=$1;dt=$2-t[d]
   if(d in t && dt>0 && dt<120 && $3>=tx[d] && $4>=rx[d] && $5==c[d])
     printf "%s %.3f %.3f\n",d,($3-tx[d])*8/1000000/dt,($4-rx[d])*8/1000000/dt
   t[d]=$2;tx[d]=$3;rx[d]=$4;c[d]=$5
 }')
 lan_previous="$snapshot"
}

# Add physical links and the stations recently learned by the LAN bridge.
port_telemetry() {
 local records dev up speed num clients rates target label_ip rtt
 lan_rates
 records=$(
  {
   uci show dhcp | awk -F"'" '{split($1,f,".");if(f[3]=="name=")name[f[2]]=$2;if(f[3]=="mac=")mac[f[2]]=tolower($2)}END{for(k in mac)print "R",mac[k],name[k]}'
   awk '{print "D",$2,$3,$4}' /tmp/dhcp.leases
   ip -4 neigh show dev br-lan | awk '$2=="lladdr" && !/FAILED|INCOMPLETE/{print "N",$3,$1}'
   brctl showmacs br-lan | awk '$3=="no"{print "B",$2,$1}'
  } | awk '
   {m=tolower($2)}
   $1=="R"{label[m]=$3}
   $1=="D"{ip[m]=$3;if(!label[m]&&$4!="*")label[m]=$4}
   $1=="N" && !ip[m]{ip[m]=$3}
   $1=="B"{
    n=label[m];a=ip[m]
    if(n==""||n~/^[a-fA-F0-9][a-fA-F0-9]-/)n=a
    if(n=="")n="Appareil-"substr(m,13)
    gsub(/[^a-zA-Z0-9:._-]/,"",n)
    print $3,substr(n,1,63),a
   }' | sort
 )
 for dev in wan lan1 lan2 lan3; do
  up=$(cat "/sys/class/net/$dev/carrier" 2>/dev/null)
  case "$up" in 0|1) json_add_int "$dev" "$up";; *) json_add_null "$dev";; esac
  [ "$dev" = lan2 ] && link="$up"
  speed=''
  clients=''
  if [ "$up" = 1 ]; then
   speed=$(cat "/sys/class/net/$dev/speed" 2>/dev/null)
   if [ "$dev" != wan ]; then
    num=$(cat "/sys/class/net/$dev/brport/port_no" 2>/dev/null)
    if [ -n "$num" ]; then
     clients=$(printf '%s\n' "$records" | awk -v p="$((num))" '$1==p{print $2}')
    fi
   fi
  elif [ "$up" = 0 ]; then speed=0
  fi
  case "$speed" in ''|*[!0-9]*) json_add_null "${dev}_speed";; *) json_add_int "${dev}_speed" "$speed";; esac
  [ "$dev" != wan ] || continue
  json_add_string "${dev}_clients" "$clients"
  target=''; rtt=''; label_ip=''
  set --
  if [ "$up" = 1 ]; then
   set -- $(printf '%s\n' "$rates" | awk -v d="$dev" '$1==d{print $2,$3}')
   if [ -n "$num" ]; then
    target=$(printf '%s\n' "$records" | awk -v p="$((num))" '
      $1==p && $3~/^[0-9]+[.][0-9]+[.][0-9]+[.][0-9]+$/ {print $3; exit}')
   fi
   if [ -n "$target" ]; then
    label_ip="$target"
    rtt=$(ping -I br-lan -c 1 -W 1 "$target" 2>/dev/null | awk -F' = ' '/round-trip/{split($2,a,"/");if(a[2]~/^[0-9.]+$/)print a[2]}')
   fi
  fi
  if [ "$#" = 2 ]; then
   json_add_double "${dev}_down" "$1"
   json_add_double "${dev}_up" "$2"
  else
   json_add_null "${dev}_down"
   json_add_null "${dev}_up"
  fi
  json_add_string "${dev}_target" "$label_ip"
  if [ -n "$rtt" ]; then json_add_double "${dev}_ping" "$rtt"; else json_add_null "${dev}_ping"; fi
 done
}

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

sample(){
 awk '/^cpu /{printf "%.0f %.0f ",$2+$3+$4+$5+$6+$7+$8+$9,$5+$6}' /proc/stat
 awk '{printf "%s ",$1}' /proc/uptime
 awk '$1=="wan:"{print $2,$10}' /proc/net/dev
}
last=$(sample)
router_wifi_previous=$(router_wifi_sample)
lan_rates
sleep 2

 now=$(sample)
 set -- $last $now
 [ "$#" = 10 ] || exit 1
 last="$now"
 json_init
 json_add_string source ax3600
 set -- $(echo "$@"|awk '{t=$8-$3;c=$6-$1;if(t<=0||c<=0)exit;printf "%.1f %.2f %.2f %.2f",100*(1-($7-$2)/c),$8/3600,($9>=$4?($9-$4)*8/t/1000000:0),($10>=$5?($10-$5)*8/t/1000000:0)}')
 [ "$#" = 4 ] || exit 1
 json_add_double cpu "$1"; json_add_double uptime "$2"; json_add_double rx "$3";json_add_double tx "$4"
 json_add_double ram "$(awk '/^MemTotal:/{t=$2}/^MemAvailable:/{printf "%.1f",100*(1-$2/t)}' /proc/meminfo)"
 json_add_double temp "$(awk '$1>m{m=$1}END{printf "%.1f",m/1000}' /sys/class/thermal/thermal_zone*/temp)"
 json_add_int leases "$(wc -l </tmp/dhcp.leases)"
 json_add_int sessions "$(cat /proc/sys/net/netfilter/nf_conntrack_count)"

# Sourced by collect. Export only the fields used on the private AX3600 dashboard.
ax_system() {
 local DISTRIB_RELEASE DISTRIB_REVISION DISTRIB_TARGET rules redirects id key name proto ip ext port enabled stats value
 . /etc/openwrt_release
 json_add_object systeme
 json_add_string version "$DISTRIB_RELEASE"
 json_add_string revision "$DISTRIB_REVISION"
 json_add_string cible "$DISTRIB_TARGET"
 json_add_string noyau "$(uname -r)"
 json_add_int capacite "$(cat /proc/sys/net/netfilter/nf_conntrack_max)"
 json_add_int libre_ko "$(df -k /overlay | awk 'END{print $4+0}')"
 json_add_int total_ko "$(df -k /overlay | awk 'END{print $2+0}')"
 json_add_string charge "$(cut -d' ' -f1-3 /proc/loadavg)"
 json_add_string canaux "$(iw dev | awk '$1=="channel"{print $2,$6}' | sort -n | tr '\n' ' ')"
 rules=$(nft list chain inet fw4 dstnat_wan 2>/dev/null)
 redirects=$(uci -q show firewall | sed -n 's/^firewall\.\([^.=]*\)=redirect$/\1/p')
 json_add_array nat
 for id in $redirects; do
  key=firewall.$id
  [ "$(uci -q get "$key.src")" = wan ] || continue
  [ "$(uci -q get "$key.target")" = DNAT ] || continue
  name=$(uci -q get "$key.name")
  proto=$(uci -q get "$key.proto")
  ip=$(uci -q get "$key.dest_ip")
  ext=$(uci -q get "$key.src_dport")
  port=$(uci -q get "$key.dest_port")
  enabled=$(uci -q get "$key.enabled")
  json_add_object ""
  json_add_string nom "${name:-$id}"
  json_add_string protocole "${proto:-tcp udp}"
  json_add_string externe "$ext"
  json_add_string cible "$ip"
  json_add_string interne "${port:-$ext}"
  case "$enabled" in 0|off|false|no) json_add_int active 0;; *) json_add_int active 1;; esac
  stats=$(printf '%s\n' "$rules" | awk -v ip="$ip" -v port="$port" -v ext="$ext" -v proto="${proto:-tcp udp}" '
   /dnat ip to/ {
    p="";d="";n="";dst=""
    for(i=1;i<=NF;i++){
     if($i=="dport"){p=$(i-1);d=$(i+1)}
     if($i=="packets")n=$(i+1)
     if($i=="to")dst=$(i+1)
    }
    if(index(" " proto " "," " p " ") && d==ext && (dst==ip ":" port || (dst==ip && (port=="" || port==ext))) && n~/^[0-9]+$/){sum+=n;found=1}
   } END{if(found)printf "%.0f",sum}')
  if [ -n "$stats" ];then json_add_int paquets "$stats";fi
  json_close_object
 done
 json_close_array
 json_close_object
}
ax_system

port_telemetry
 json_add_object wifi
 for pair in 24:phy2-ap0 5:phy1-ap0; do
  band=${pair%:*};dev=${pair#*:}
  rows=$(iw dev "$dev" station dump 2>/dev/null|awk '/^Station /{m=$2}/^[ \t]*signal:/{print m,$2}')
  count=$(echo "$rows"|awk 'NF==2{n++}END{print n+0}')
  n=$((n+count))
  if [ "$band" = 24 ];then n24=$count;else n5=$count;fi
  names=$({ uci show dhcp |awk -F"'" '{split($1,a,".");if(a[3]=="name=")name[a[2]]=$2;if(a[3]=="mac=")m[a[2]]=tolower($2)}END{for(k in m)print "N",m[k],name[k]}';awk '{print "I",$2,$3}' /tmp/dhcp.leases;ip -4 neigh show dev br-lan|awk '/lladdr/{print "I",$3,$1}';echo "$rows";}|awk '$1=="N"{a[$2]=$3;next}$1=="I"{ip[$2]=$3;next}NF==2{v=a[$1];if(v==""||v~/^[0-9a-fA-F][0-9a-fA-F][_-]/)v=ip[$1];if(v=="")v="Station";gsub(/[^a-zA-Z0-9._-]/,"",v);print v,"\302\267",$2,"dBm"}'|sort)
  json_add_string "b$band" "$names"
 done
 json_close_object
 json_add_int wifi24 "$n24";json_add_int wifi5 "$n5";json_add_int stations "$n"
router_inventory
gw=$(ip -4 route show default | awk '$2=="via"{print $3;exit}')
latency=""
if [ -n "$gw" ];then
 latency=$(ping -c 1 -W 2 "$gw" | awk -F' = ' '/round-trip/{split($2,a,"/");print a[2]}')
fi
if [ -n "$latency" ];then json_add_double latency "$latency";json_add_int internet 1;else json_add_int internet 0;fi
if nslookup openwrt.org >/dev/null 2>&1;then json_add_int dns 1;else json_add_int dns 0;fi
json_dump
