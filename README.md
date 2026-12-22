# HA Routeur · AX3600

Intégration locale Home Assistant pour les clients IPv4 observés par un Xiaomi AX3600 sous OpenWrt. Le routeur publie un instantané via un relais MQTT existant. Home Assistant crée un compteur et un capteur d’adresse IP pour chaque MAC détectée. La carte facultative permet de filtrer par nom, IP ou liaison et d’ouvrir la fiche d’un appareil.

## Installation

1. Installer l’intégration MQTT dans Home Assistant et réserver un sujet privé au collecteur. Restreindre sa publication au collecteur et sa lecture aux services autorisés.
2. Copier `custom_components/ha_routeur` sous `/config/custom_components/`, puis redémarrer Home Assistant. Dans Paramètres → Appareils et services, ajouter **HA Routeur · AX3600**. Renseigner le sujet MQTT complet sans caractère générique.
3. Sur OpenWrt, copier `openwrt/inventory.sh` dans le répertoire du collecteur. Il nécessite jshn, uci, iw, ip, brctl et awk. Vérifier les noms du pont et des deux interfaces radio. Le script suppose br-lan, phy2-ap0 en 2,4 GHz et phy1-ap0 en 5 GHz.
4. Appeler `router_inventory` avant la sérialisation du JSON existant. Publier sans rétention environ toutes les 30 secondes. Le transport et ses secrets restent propres à chaque installation.

Exemple de production du message à transmettre au relais local depuis le répertoire du script :

```sh
. /usr/share/libubox/jshn.sh
. ./inventory.sh
json_init
json_add_string source ax3600
router_inventory
json_dump
json_cleanup
```

Le message inclut un tableau `inventory` dont chaque ligne contient `mac`, `name`, `ip` et `link` (lan1, lan2, lan3, wifi24 ou wifi5). Un tiret indique une valeur absente. Ne pas publier ces données dans un ticket d’assistance. Le flux peut contenir des informations privées.

## Tableau de bord

Copier `www/ha-routeur.js` dans `/config/www/` et ajouter la ressource JavaScript module `/local/ha-routeur.js?v=1`. Ajouter la carte manuelle :

```yaml
type: custom:ha-routeur-clients
```

L’appui sur le nom affiche l’entité réseau. Pour les administrateurs, la flèche ouvre la fiche existante si une seule autre fiche partage la MAC. Sinon elle ouvre la fiche réseau. Home Assistant peut conserver des fiches distinctes par intégration. La carte ne fusionne aucune entité.

## Limites

- La table du pont et les associations Wi-Fi indiquent une observation récente. Elles ne prouvent ni la présence d’une personne, ni l’état d’alimentation d’un PC. Un équipement silencieux peut sortir de la table. Une MAC privée renouvelée crée une nouvelle identité.
- Une adresse provient d’une réservation DHCP, d’un bail ou de la table des voisins. Elle n’est pas nécessairement joignable. Les IP inconnues sont signalées. Les clients derrière un répéteur qui masque les MAC ne sont pas distingués.
- Les capteurs deviennent indisponibles après 120 secondes sans instantané valide. Les clients disparus restent dans le registre. Aucun appareil n’est supprimé. Une seule instance, jusqu’à 512 lignes par relevé.
- Le dépôt contient l’intégration, la carte générique et le module d’inventaire. Les automatismes électriques, le tableau complet d’une maison et les autres métriques du routeur restent propres à chaque installation.

## Tests

`python -B tests/test_inventory.py` vérifie le décodage sans Home Assistant. `node --check www/ha-routeur.js` vérifie la syntaxe de la carte. Vérifier également l’évolution du compteur et la réception MQTT après installation.
