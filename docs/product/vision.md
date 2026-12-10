# Moneybox

> A private, mobile-first family allowance and savings wallet.

**Status:** concept / MVP — December 2026  

## 1. Vision

Moneybox est une tirelire numérique familiale. Les parents conservent l'argent réel ; les enfants disposent d'un wallet représentant le montant que leurs parents leur doivent. Un enfant peut demander un retrait en espèces ou le paiement d'un achat par un parent. Le parent confirme le règlement réel et le ledger est mis à jour.

L'objectif n'est pas de devenir une banque, d'émettre une cryptomonnaie ou de gérer les fonds de tiers. L'application doit être utilisable rapidement, sans compte bancaire pour les enfants, sans carte, sans blockchain et sans intégration bancaire.

Principes :

- Mobile-first, utilisable sur iOS et Android, avec lecture offline et synchronisation différée.
- Comptabilité fiable, historique auditable et permissions explicites.
- Infrastructure minimale, auto-hébergée, portable et peu coûteuse.
- UX simple pour les enfants ; contrôle et validation pour les parents.
- Développement indépendant, assisté par IA.

## 2. Périmètre du MVP

### Parent

- [ ] Créer une famille et inviter un deuxième parent ou un enfant via QR code / invitation à usage unique.
- [ ] Créer les wallets des enfants et consulter leurs soldes et historiques.
- [ ] Créditer manuellement un wallet (argent de poche, cadeau, récompense).
- [ ] Configurer un versement récurrent (hebdomadaire ou mensuel).
- [ ] Accepter/refuser une demande de retrait et confirmer le règlement réel.
- [ ] Effectuer une correction comptable explicite et auditée.
- [ ] Gérer les appareils associés et révoquer un appareil perdu.

### Enfant

- [ ] Consulter son solde disponible, son historique et son prochain versement.
- [ ] Demander un retrait ou le paiement d'un achat (motif facultatif).
- [ ] Créer des objectifs d'épargne (console, Fortnite, vélo, etc.).
- [ ] Recevoir des notifications pour les versements et décisions parentales.
- [ ] Lire ses données en mode offline ; soumettre une demande différée au retour du réseau.

### Après le MVP

- Transferts entre enfants, autorisés par les parents ; invitations aux grands-parents.
- Poches d'épargne avec réservations effectives, tâches et récompenses, budgets, avances, intérêts pédagogiques.
- Gouvernance déclarative : limites par montant, période, wallet, rôle, action et destinataire.
- Signatures transactionnelles par appareil, si leur valeur fonctionnelle est démontrée.
- QR codes de transactions offline ; règlement définitif toujours par l'autorité centrale, sauf conception distincte ultérieure.
- Export CSV/JSON, multi-devises, localisation, éventuelle PWA ou mode totalement local.

### Hors périmètre

Blockchain, UTXO, consensus distribué, smart contracts, monnaie publique, détention de fonds de tiers, paiement réel automatisé, intégration bancaire, crypto trading, microservices, Kubernetes, Redis/Kafka et moteur de politiques générique avant validation du besoin.

## 3. Stack cible

| Couche | Choix initial |
|---|---|
| Mobile | Expo / React Native / TypeScript / Expo Router |
| Cache mobile | `expo-sqlite` |
| Secrets mobile | OS Keychain / Keystore, via API native appropriée |
| API | Rust / Axum / Tokio |
| SQL | PostgreSQL / SQLx, migrations versionnées |
| HTTP client | reqwest |
| Push | Expo Push Service, abstraction vers APNs / FCM |
| Jobs & queue | PostgreSQL, transactional outbox |
| Rate limiting | governor ou équivalent, débit mesuré en notifications |
| Observabilité | tracing, logs structurés, health checks |
| Infra | VPS Linux, Docker Compose, Caddy / ACME TLS |
| CI/CD | GitHub Actions |
| Backups | pg_dump ou pgBackRest, stockage distant chiffré, restauration testée |

Pas de dépendance obligatoire à Supabase ou Firebase en tant que backend. FCM reste utilisé sous Expo pour la livraison Android. Le choix du fournisseur VPS reste ouvert.

## 4. Architecture

```mermaid
flowchart TD
    P[Parent mobile] -->|HTTPS| C[Caddy]
    K[Child mobile] -->|HTTPS| C
    C --> A[Moneybox API - Axum]
    A --> D[(PostgreSQL)]
    W[Scheduler / Outbox worker] --> D
    W --> E[Expo Push Service]
    E --> AP[APNs / iOS]
    E --> FC[FCM / Android]
    D --> B[Encrypted offsite backups]
```

Un modular monolith Rust suffit. API et workers peuvent tourner dans le même binaire au début. PostgreSQL est la source de vérité ; SQLite est une projection locale, pas une seconde autorité comptable.

Ports publics : 443, 80 si nécessaire pour ACME/redirection. SSH réservé à un accès administratif restreint (VPN ou IP autorisées). PostgreSQL et Axum ne publient aucun port sur Internet ; réseaux Docker privés et firewall hôte. Aucun accès SQL direct depuis le mobile.

## 5. Ledger et règles comptables

Utiliser un ledger **en partie double**, pas un modèle UTXO. Montants en unités mineures entières (`BIGINT`, centimes), jamais en virgule flottante. EUR uniquement au départ. Le wallet représente une dette du parent envers l'enfant ; il ne constitue pas un compte bancaire ni un dépôt réel géré par Moneybox.

Exemple conceptuel (vue comptable de l'émetteur familial) :

| Événement | Débit | Crédit |
|---|---|---|
| Argent de poche 20 € | Compte allocation 20 € | Dette envers enfant 20 € |
| Retrait effectivement payé 10 € | Dette envers enfant 10 € | Compte règlement 10 € |
| Transfert enfant A → B 5 € | Dette envers A 5 € | Dette envers B 5 € |

Le compte de règlement est un compte de suivi interne, pas une connexion au compte bancaire réel. Une réserve de cash déclarative pourrait être ajoutée plus tard ; aucune garantie de couverture automatique.

### Invariants

- Somme algébrique des écritures égale à zéro, par transaction et devise.
- Chaque transaction comptabilisée est atomique et immutable ; correction par contrepassation, jamais par suppression.
- Aucun solde enfant négatif au MVP ; validation et verrouillage transactionnels côté serveur.
- Les écritures et les soldes matérialisés sont mis à jour dans la même transaction SQL.
- Identifiant d'idempotence unique par famille et opération ; un retry ne produit pas un nouveau crédit.
- Pas de transaction inter-familles ; contrôle d'appartenance systématique.
- L'historique est la source de vérité ; un job de réconciliation vérifie les projections.

### Tables candidates

```text
families
members                  # parent / child
family_memberships
invitations
devices                   # identité, révocation, push token
wallets
ledger_accounts
ledger_transactions
ledger_entries
account_balances
allowance_schedules
withdrawal_requests
saving_goals
sync_events
notification_outbox
```

Schéma indicatif ; garder les migrations simples, ajouter les tables à mesure des besoins.

### Cycle de retrait

`REQUESTED -> APPROVED -> SETTLED` ou `REJECTED / CANCELLED`.

À l'approbation, réserver le montant atomiquement afin d'éviter deux retraits concurrents. Le parent confirme le règlement réel (espèces ou achat payé) ; le règlement consomme la réservation et comptabilise le débit une seule fois. Une demande annulée/refusée libère la réservation. Distinguer solde comptable et montant disponible. Un paiement réel effectué en dehors de l'application ne peut pas être vérifié automatiquement.

## 6. Identité, permissions et cryptographie

Objectif UX : pas de mot de passe ni d'adresse e-mail obligatoire pour chaque enfant. Un parent autorisé invite un appareil et valide son rattachement à la famille.

- Authentification via passkeys/WebAuthn (à privilégier si UX et intégration native satisfaisantes), ou challenge-response à clé d'appareil via une bibliothèque auditée. Choisir après un spike iOS/Android, ne pas inventer un protocole cryptographique.
- Invitation courte durée, usage unique, aléatoire et non devinable ; association parentale confirmée.
- Clés privées protégées par le keystore natif ; ne pas supposer que toutes les clés Expo sont hardware-backed ou non exportables. Vérifier les garanties sur chaque plateforme.
- Sessions révocables, tokens courts, renouvellement sécurisé, contrôle serveur de l'appartenance et du rôle à chaque requête.
- Parent : crédit, configuration, approbation, règlement, invitations et révocation. Enfant : lecture de son wallet et demandes autorisées. Visibilité des autres wallets restreinte.
- PostgreSQL : compte runtime non-superuser et non-propriétaire, rôles séparés migrations/backup ; contraintes SQL, isolation multi-tenant, RLS en défense supplémentaire si retenue.
- Aucun secret dans le repo, les logs, le bundle mobile ou les payloads push. Limiter les données personnelles des enfants.
- Prévoir récupération du compte parent et remplacement d'appareil dès le MVP ; tester la révocation des sessions.

### Évolution : transactions signées

Le pattern historique de transactions cryptographiques reste une option, non un prérequis au premier MVP :

```text
build_tx / preflight -> sign_tx -> submit_tx -> validate -> settle
```

Si implémenté, signer une représentation canonique incluant version de protocole, domaine, action, famille, source/destination, montant, devise, identifiant unique et expiration. Utiliser une bibliothèque éprouvée. Le preflight est indicatif : le serveur revalide signature, permissions, règles et solde sous transaction SQL au settlement. Séparer identité d'authentification et autorisation transactionnelle si nécessaire. Prévoir rotation et révocation des clés. Les règles futures pourraient être de type `source.hasCredential(...)`, `destination.hasCredential(...)`, `maxAmount`, `dailyLimit`, etc. Pas de SBT ou de moteur générique obligatoire pour Moneybox.

## 7. Synchronisation et offline

API REST, synchronisation incrémentale par curseur. Exemple :

```http
GET /v1/sync?after=427
```

- Snapshot initial cohérent, puis événements ordonnés et paginés.
- Curseur par famille ou flux autorisé ; aucune fuite d'événements privés entre enfants.
- Attribuer les séquences avec un mécanisme garantissant l'ordre de visibilité des commits (p. ex. verrou transactionnel sur un compteur de famille), et non un simple `BIGSERIAL` supposé ordonné par commit.
- Appliquer événements et curseur localement dans une même transaction SQLite ; déduplication et reprise après interruption.
- Synchroniser au lancement, au retour au premier plan, sur reconnexion et lors d'un signal push ; SSE éventuellement plus tard.
- Commandes offline conservées dans une outbox locale avec identifiant d'idempotence, statut pending/accepted/rejected.
- Le solde offline est une projection potentiellement périmée ; afficher la dernière synchro et distinguer pending de settled.
- Le serveur reste l'autorité : une demande offline ne garantit pas la disponibilité des fonds ni un règlement définitif.
- Nouveau téléphone : enrôlement puis téléchargement d'un snapshot autorisé.

## 8. Push notifications et jobs

Expo Push Service est le point d'entrée initial pour iOS et Android. Le service de push est distinct des offres EAS Build/Update. Les notifications distantes natives exigent les credentials APNs/FCM appropriés et un build compatible ; vérifier les modalités et tarifs courants avant publication.

### Pipeline

```text
Domain transaction
  -> PostgreSQL transactional outbox
  -> Tokio worker (claim / lease)
  -> global rate limiter
  -> Expo HTTP batches
  -> push tickets
  -> receipt polling
```

- Insérer l'événement et l'outbox dans la même transaction que le ledger.
- Claim des jobs via `FOR UPDATE SKIP LOCKED`, lease persistante et reprise des jobs expirés ; ne pas conserver un verrou SQL pendant l'appel réseau.
- Batch jusqu'à 100 notifications par requête ; quota Expo de référence : 600 **notifications**/s/projet, pas 600 requêtes/s. Vérifier la documentation avant mise en production.
- Limiteur configurable (par exemple 100/s pour le MVP, plafond conservateur de 400/s si nécessaire), basé sur le nombre de messages ; global à tous les workers si plusieurs instances.
- Retry avec exponential backoff + jitter pour 429/5xx, prise en compte de `Retry-After`, nombre maximal de tentatives, dead-letter/état terminal.
- Stocker les tickets, consulter les receipts et désactiver les tokens `DeviceNotRegistered` ; distinguer acceptation par le provider et livraison effective.
- Livraison at-least-once côté worker, doublons possibles après erreur réseau : déduplication client par event ID ; jamais de dépendance métier à la réception du push.
- Protéger l'accès à Expo avec un access token côté serveur, si activé ; payload minimal, pas de solde/montant/nom d'enfant sur écran verrouillé par défaut.
- Le push est un signal de synchronisation, pas le transport des écritures comptables.

```rust
pub trait PushProvider {
    // Signature indicative ; définir les types et contraintes async au moment de l'implémentation.
    async fn send_batch(&self, notifications: &[Notification])
        -> Result<Vec<PushTicket>, PushError>;
}
```

Implémentations candidates : `ExpoPushProvider`, `MockPushProvider`, puis éventuellement `ApnsPushProvider`, `FcmPushProvider`, `WebPushProvider`.

### Événements utiles

- Argent de poche crédité.
- Demande de retrait à approuver.
- Retrait accepté, refusé ou réglé.
- Objectif d'épargne atteint.

### Scheduler

Worker PostgreSQL pour les versements récurrents. Timezone par famille, dates d'échéance explicites, règle de rattrapage documentée (par défaut : verser chaque échéance due une seule fois). Clé unique `(schedule_id, occurrence_at)` ; écritures, mise à jour de l'échéance et outbox dans la même transaction. Aucun cron externe indispensable.

## 9. API — première ébauche

```text
POST /v1/families
POST /v1/invitations
POST /v1/invitations/redeem
POST /v1/auth/challenge
POST /v1/auth/verify
POST /v1/auth/refresh
GET  /v1/wallets
GET  /v1/wallets/{id}/transactions
POST /v1/wallets/{id}/credits
POST /v1/withdrawals
POST /v1/withdrawals/{id}/approve
POST /v1/withdrawals/{id}/reject
POST /v1/withdrawals/{id}/settle
POST /v1/withdrawals/{id}/cancel
GET  /v1/allowances
POST /v1/allowances
GET  /v1/goals
POST /v1/goals
GET  /v1/sync
POST /v1/devices/push-token
POST /v1/devices/{id}/revoke
GET  /healthz
```

Routes indicatives ; adapter l'auth aux passkeys si retenues. OpenAPI, erreurs métier structurées, pagination et idempotence sur les mutations. Les endpoints ne remplacent pas les vérifications d'autorisation au niveau de chaque objet.

## 10. Repository layout

```text
moneybox/
├── README.md
├── apps/
│   └── mobile/               # Expo / React Native
├── backend/
│   ├── Cargo.toml            # Rust workspace
│   ├── crates/
│   │   ├── ledger/
│   │   └── server/           # API, auth, sync, scheduler, push
│   └── migrations/
├── infra/
│   ├── compose.yaml
│   ├── Caddyfile
│   └── backup/
├── docs/                     # ADRs et specs
└── .github/workflows/
```

Ne pas créer prématurément une crate par fonctionnalité ; extraire `governance`, `crypto` et `sync` si le besoin se confirme. Aucun code n'est encore présent.

## 11. Roadmap et estimation

Estimations indicatives en heures de travail effectif pour un développeur expérimenté assisté par IA ; non contractuelles. Le but est de shipper un prototype familial, pas une fintech auditée.

| Étape | Livrable | Charge |
|---|---|---:|
| 0 | Bootstrap, Compose, migrations, CI minimale | 3–5 h |
| 1 | Ledger, crédits/débits, invariants et tests SQL | 5–8 h |
| 2 | Famille, rôles, enrôlement, auth, API | 6–10 h |
| 3 | UI mobile parent/enfant, historique, retraits, objectifs simples | 10–16 h |
| 4 | SQLite, sync incrémentale et offline pending | 5–9 h |
| 5 | Versements récurrents, outbox et Expo push | 5–8 h |
| 6 | Backups, déploiement VPS, tests E2E iOS/Android, corrections | 6–12 h |
| **Total** | **MVP familial** | **40–68 h** |

**Premier vertical slice :** viser 1 à 2 sessions de travail pour créer deux wallets, créditer 20 €, consulter l'historique et régler une demande de retrait. Authentification et isolation indispensables avant exposition publique ; le premier prototype peut tourner localement.

### Definition of done

- [ ] Un parent crédite un wallet ; l'enfant voit le montant et reçoit une notification.
- [ ] Un retrait approuvé et réglé ne débite qu'une fois, même après retry.
- [ ] Deux demandes concurrentes ne peuvent pas dépenser le même solde.
- [ ] Un enfant ne peut pas créditer son wallet ni accéder à une autre famille.
- [ ] Le versement récurrent survit au redémarrage du serveur sans doublon.
- [ ] La synchronisation rattrape les événements perdus ; les transactions offline restent pending jusqu'à acceptation.
- [ ] Une installation sur un nouveau téléphone restaure les données autorisées.
- [ ] La révocation d'un appareil est effective ; aucun secret en clair dans les logs.
- [ ] Une restauration réelle depuis un backup distant est testée.
- [ ] Échec du push sans impact sur le ledger.

## 12. Infrastructure, coûts et distribution

- VPS 2 vCPU / 4 Go RAM : ordre de grandeur 4–8 €/mois.
- Backups distants chiffrés : 1–3 €/mois ; domaine ~1 €/mois en moyenne.
- Expo Push / APNs / FCM : pas de facturation par notification dans les conditions de référence ; tarifs à revérifier.
- Apple Developer Program : prévoir l'abonnement annuel pour distribution native et push APNs ; vérifier le tarif local. Google Play : frais d'inscription ponctuels ; vérifier les conditions de distribution.
- EAS Build/Update : offres gratuites limitées et offres payantes ; build local possible (iOS nécessite macOS/Xcode pour un build local). Pas de dépendance obligatoire aux builds cloud Expo.
- PWA alternative sans store : Web Push sur iOS pour les web apps installées sur l'écran d'accueil, cache IndexedDB, VAPID ; à évaluer si l'objectif devient zéro abonnement Apple.

Budget VPS + backup + domaine indicatif : **6–12 €/mois**, hors comptes développeurs. Ne pas surdimensionner. Vérifier périodiquement les mises à jour, les logs, l'espace disque, la disponibilité, les backups et les certificats. Objectifs initiaux à confirmer : backup quotidien, RPO 24 h, restauration en quelques heures.

## 13. Garde-fous et décisions ouvertes

- Projet familial indépendant ; pas de fonds clients, pas de promesse de rendement réel, pas de services de paiement tiers au MVP.
- Moneybox est un nom de travail ; vérifier marques et disponibilité du nom avant publication. Ne pas utiliser Fortnite comme marque du produit.
- Avant commercialisation : vérifier RGPD, données de mineurs, réglementation financière et conditions des stores ; audit sécurité adapté.
- Décider : passkeys vs device-key auth ; distribution native vs PWA ; fournisseur VPS/backup ; règles de récupération et droits du deuxième parent ; gestion des objectifs comme simple projection ou réservation comptable.

## 14. Références techniques

- [Axum](https://github.com/tokio-rs/axum)
- [SQLx](https://github.com/launchbadge/sqlx)
- [PostgreSQL](https://www.postgresql.org/docs/)
- [Expo SQLite](https://docs.expo.dev/versions/latest/sdk/sqlite/)
- [Expo SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/)
- [Expo Push — sending notifications](https://docs.expo.dev/push-notifications/sending-notifications/)
- [Expo Push — FAQ](https://docs.expo.dev/push-notifications/faq/)
- [Expo pricing](https://expo.dev/pricing)
- [governor](https://docs.rs/governor/)
- [WebAuthn](https://www.w3.org/TR/webauthn-3/)
- [Caddy](https://caddyserver.com/docs/)

---

**Ship the smallest useful family wallet first. Keep the ledger boring, the infrastructure small, and the product useful.**
