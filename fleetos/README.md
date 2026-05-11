# 🚛 FleetOS — Fleet Management System

SaaS FMS single-page application. Frontend-only (localStorage comme BDD).  
En production, remplacer `js/utils/db.js` par des appels `fetch()` vers une API NestJS/FastAPI.

---

## 📁 Structure du projet

```
fleetos/
├── index.html                  ← Point d'entrée unique (SPA)
│
├── css/
│   └── app.css                 ← Feuille de styles globale (design tokens, composants)
│
├── js/
│   ├── app.js                  ← Contrôleur principal + actions CRUD globales
│   │
│   ├── utils/
│   │   ├── db.js               ← Couche données (localStorage / simuler BDD)
│   │   ├── helpers.js          ← Formatters, pills, icônes, utilitaires UI
│   │   └── auth.js             ← Authentification (login, register, session, rôles)
│   │
│   ├── components/
│   │   └── ui.js               ← Router SPA, système de toasts, modal générique
│   │
│   └── pages/
│       ├── dashboard.js        ← Tableau de bord (stats, carte, alertes, IA, TCO)
│       ├── vehicles.js         ← Véhicules (liste, détail, édition)
│       ├── operations.js       ← Drivers, Fuel, Maintenance, Alerts, Violations, Claims
│       └── management.js       ← Contracts, Billing, Reporting, RSE, Notifications, Settings, Geo, Calendar
│
└── data/                       ← Fichiers JSON de référence (seed data)
    ├── users.json
    ├── companies.json
    ├── vehicles.json
    ├── drivers.json
    ├── fuel.json
    ├── maintenance.json
    ├── alerts.json
    ├── violations.json
    ├── claims.json
    └── invoices.json
```

---

## 🔐 Comptes de démonstration

| Rôle | Email | Mot de passe |
|---|---|---|
| Administrateur | admin@fleetos.fr | Admin1234! |
| Fleet Manager | fleet@fleetos.fr | Fleet1234! |
| Conducteur | driver@fleetos.fr | Driver123! |

---

## ✨ Fonctionnalités

### Auth
- ✅ Login email/password avec validation
- ✅ Création de compte (Register) avec contrôle doublon
- ✅ Session persistante (localStorage)
- ✅ Rôles : admin / fleet_manager / driver
- ✅ Déconnexion

### 17 pages navigables
| Page | Fonctionnalités |
|---|---|
| **Dashboard** | Stats flotte, carte GPS live, alertes, prédictions IA, TCO |
| **Véhicules** | Table complète, filtres par statut, détail, édition CRUD |
| **Conducteurs** | Score de conduite, permis, habilitations, édition |
| **Géolocalisation** | Carte simulée, alertes GPS, flotte en direct |
| **Start & Stop** | Redirection partenaire + données synchronisées |
| **Carburant** | Historique pleins, détection anomalies IA, ajout plein |
| **Calendrier** | Vue mensuelle navigable, événements flotte |
| **Maintenance** | Ordres de réparation, IA prédictive, mark done |
| **Infractions** | Liste, mark payée, ajout infraction |
| **Sinistres** | Déclaration, suivi dossier |
| **Alertes** | Niveaux critique/urgent/attention, résolution |
| **Contrats & Docs** | Contrat global, documents véhicules, CT/assurance |
| **Facturation** | TCO, factures Factur-X, calcul auto TVA 20% |
| **Reporting & IA** | KPIs, chatbot NLP, TCO par véhicule |
| **RSE & CO₂** | Bilan carbone, simulation électrique, rapports CSRD |
| **Notifications** | Centre de notifications, marquer tout lu |
| **Paramètres** | Profil utilisateur, société, règles alertes, gestion utilisateurs |

### CRUD opérationnel
- ➕ Ajouter véhicule (génère VEH-2026-XXXXX automatiquement)
- ➕ Ajouter conducteur (avec assignation véhicule)
- ➕ Ajouter plein carburant (calcul automatique)
- ➕ Créer ordre de réparation (avec calcul coût)
- ➕ Ajouter infraction
- ➕ Déclarer sinistre
- ✏️ Modifier véhicule (statut, km, CT, conducteur, score IA)
- ✏️ Modifier conducteur (score, permis, statut)
- ✏️ Modifier profil utilisateur
- ✏️ Modifier paramètres société
- ✓ Résoudre alertes / marquer maintenance terminée / infraction payée

---

## 🏗️ Stack technique (MVP recommandé)

```
Backend  : NestJS + TypeScript + Prisma ORM
Database : PostgreSQL + TimescaleDB (GPS) + Redis (alertes)
Frontend : Next.js 14 + shadcn/ui + Tailwind
Auth     : JWT + Bcrypt
Paiement : Stripe (abonnements véhicule/mois)
Email    : Resend
SMS      : Twilio
GPS      : Traccar (webhook → NestJS)
IA       : Claude API (NLP) + FastAPI Python (ML)
Déploiement : Railway/Render + Vercel + Supabase
```

---

## 🗺️ Roadmap MVP (3-6 mois)

- **M1** : Auth, Companies, Vehicles, Drivers (CRUD complet)
- **M2** : Maintenance, Fuel, Documents, Stripe, Notifications
- **M3** : GPS Traccar, Geofencing, Alertes temps réel, Socket.io
- **M4-5** : Violations, Claims, Dashboard KPIs, IA basique
- **M6** : Maintenance prédictive IA, RSE/CSRD, Factur-X, Beta clients
