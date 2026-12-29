# HA Routeur 2.2

Intégration Home Assistant pour Xiaomi AX3600 sous OpenWrt. Le panneau **AX3600** se crée automatiquement dans la barre latérale des administrateurs à l’adresse `/ha-routeur`. Les fichiers de la carte se trouvent dans le composant. Aucune copie manuelle dans www n’est nécessaire.

## Installation

1. Dans Marketplace, ajouter le dépôt public `Turiko313/HA-routeur` comme intégration personnalisée. Si Marketplace ne peut pas accéder au dépôt, extraire le dossier `custom_components/ha_routeur` de la version publiée dans `/config/custom_components/ha_routeur`.
2. Redémarrer Home Assistant, puis ajouter **HA Routeur · AX3600** dans Appareils et services. Home Assistant 2026.12 ou ultérieur est requis.
3. Choisir la connexion directe SSH ou le flux MQTT existant. Une seule entrée est prise en charge.
4. Dans les options, activer ou désactiver les notifications persistantes de nouveaux appareils. Le premier inventaire initialise la liste des MAC connues. Une MAC privée renouvelée peut produire une nouvelle alerte. Si une automatisation gère déjà ces alertes, désactiver leur envoi par le composant.

## Connexion directe

Saisir l’adresse du routeur, son port SSH, le compte, son mot de passe et l’empreinte SHA256 de la clé hôte, préalablement vérifiée depuis une console de confiance. La clé est vérifiée avant authentification. Aucun service supplémentaire à installer sur le routeur. Le mot de passe est conservé dans la configuration locale de Home Assistant. Protéger les sauvegardes. Employer un compte disposant des seules permissions de lecture nécessaires. Les routeurs configurés exclusivement pour une connexion par clé peuvent utiliser le mode MQTT.

Le script `probe.sh` est envoyé sur l’entrée standard de sh, sans écriture sur le routeur. Il lit le pont br-lan, les interfaces wan et lan1 à lan3, les deux radios phy2-ap0 et phy1-ap0, les voisins, les baux et les redirections WAN IPv4 de fw4. Il utilise notamment jshn, uci, iw, ip, brctl et nft. Le modèle visé est l’AX3600 sous OpenWrt 25.12 avec cette topologie. Les métriques non prises en charge sur d’autres matériels peuvent manquer. Le test de latence vise la passerelle WAN et le contrôle DNS résout openwrt.org. Les débits sont échantillonnés sur deux secondes toutes les 30 secondes.

## Débits par appareil Wi-Fi

Dans le panneau AX3600, chaque ligne indique l’IPv4 connue, la réception ↓ et l’émission ↑ vues depuis l’appareil. Les compteurs de la station Wi-Fi incluent le trafic local et toutes ses adresses. Un client à plusieurs IP partage donc une seule mesure. Le débit réel moyen est calculé par différence des octets transmis et reçus par le point d’accès, en tenant compte du temps écoulé. La vitesse de liaison théorique est indépendante de cette mesure.

En mode direct, la sonde compare deux relevés espacés de deux secondes. En MQTT, mettre également à jour `openwrt/inventory.sh` sur le routeur. Charger le fichier et appeler `router_inventory` au même niveau de shell à chaque tour, après avoir refermé l’objet `wifi` et avant `json_dump`. Conserver le même processus entre deux relevés. Le champ facultatif `wifi.rates` contient une ligne par station avec bande, IP, nom, débit descendant et montant en bit/s. Aucun historique de paquets ni fichier d’état sur le routeur.

Un tiret indique une mesure absente ou ambiguë, par exemple au premier relevé, après une reconnexion, avec un ancien collecteur ou derrière un relais qui ne remonte pas les compteurs individuels. Un débit nul est affiché explicitement.

## Migration MQTT

Les entrées 1.x conservent le sujet, les identifiants des capteurs et les anciennes ressources. Conserver le collecteur et ses automatisations. Les installations MQTT doivent fournir le JSON de `probe.sh` ou un message compatible, sans rétention. Un message minimal contient `source` égal à `ax3600` et un tableau `inventory` dont chaque ligne contient `mac`, `name`, `ip` et `link` (lan1, lan2, lan3, wifi24 ou wifi5). Les graphiques et la vue système nécessitent les métriques correspondantes. Restreindre les droits du sujet aux services concernés. Le script `openwrt/inventory.sh` peut enrichir un collecteur existant avec la fonction router_inventory, à appeler avant json_dump.

Les liaisons par adresse MAC unique réutilisent la fiche existante pour la navigation. Comme Home Assistant sépare les appareils par intégration, les capteurs IP correspondants sont regroupés sous le routeur. Les clients sans correspondance unique gardent une fiche réseau. Les anciennes fiches sans entité peuvent être retirées depuis leur menu après vérification de leurs références. Les fiches personnalisées et les entités des autres intégrations ne sont pas supprimées automatiquement.

## Vue et limites

Le panneau présente la version, les ressources, les liaisons, les débits, six heures d’historique si Recorder est actif, les compteurs NAT disponibles, les clients Wi-Fi et leur signal. Le filtre recherche par IP ou nom. L’appui sur le nom ouvre le capteur et la flèche ouvre la fiche. Une réservation ou un bail ne prouve pas qu’un appareil répond. Un appareil silencieux peut sortir du pont. Les adresses inconnues sont indiquées et le relevé expire après 120 secondes sans données. La liste est limitée à 512 clients par message. Les entités contiennent des informations privées, même si le panneau exige un compte administrateur.

## Vérification

Exécuter `python -B -m unittest discover -s tests`, puis contrôler la syntaxe des modules JavaScript avec Node. Vérifier les relevés sur le routeur et conserver une sauvegarde avant migration.

## Capteurs de la version 2.1

La fiche routeur expose les mesures système, les canaux, les liens Ethernet, les débits, les latences, le nombre de clients et les redirections NAT. Les détails et les compteurs par règle sont des attributs de la mesure des redirections chargées. Le signal Wi-Fi est associé au client par son nom ou son IP sur la même bande. En cas de doublon ou de mesure absente, la valeur est indisponible.

Pour les interfaces statiques sans bail, le fichier facultatif `/config/ha_routeur_clients.json` associe une MAC en minuscules à un objet comportant `name` et `ip`. L'adresse déclarée sert uniquement en l'absence de mesure pour cette MAC. Aucune réservation DHCP n’est créée. Ne jamais inclure ce fichier local dans le dépôt. Recharger l’intégration après une modification.
