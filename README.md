# SGCF — Système de Gestion Comptable et Financière

Frontend web (UI seule, sans backend) pour la gestion comptable et financière.

## Stack

- **React 18** + **Vite** + **TypeScript**
- **Tailwind CSS**
- **React Router v6**
- **Zustand** (état global + persistance auth en localStorage)
- **React Hook Form** + **Zod** (formulaires et validation)
- **@dnd-kit** (Kanban drag & drop)
- **lucide-react** (icônes)

## Installation

```bash
npm install
```

## Lancement

```bash
npm run dev
```

Ouvrir [http://localhost:5173](http://localhost:5173).

## Connexion démo

Sur l’écran de login, utiliser les boutons rapides :

- **Login as Admin**
- **Login as Manager**
- **Login as Employé**
- **Login as Client**

Ou choisir un utilisateur dans la liste déroulante. Aucune requête réseau : tout est simulé en local (Zustand + localStorage pour l’auth).

## Structure

```
src/
  app/           # Router, layout, config des routes
  components/    # UI réutilisables (Button, Card, Modal, etc.) + layout (Sidebar, TopBar)
  features/      # Modules par domaine (auth, dashboard, clients, invoices, etc.)
  store/         # Zustand (auth, app state, toasts)
  mock/           # Données de seed
  types/          # Types TypeScript
  lib/            # Utilitaires (cn, formatCurrency, etc.)
```

## Pages principales

| Route | Rôles | Description |
|-------|--------|-------------|
| `/login` | — | Connexion démo (4 rôles) |
| `/dashboard` | Tous | Tableau de bord selon le rôle |
| `/clients` | Tous | Liste clients (création si Manager/Admin) |
| `/clients/:id` | Tous | Détail client, onglets (Sociétés, etc.) |
| `/companies/:id` | Tous | Détail société |
| `/companies/:id/pricing` | Manager, Admin | Override tarification (FIXE / PAR PÉRIODE) |
| `/admin/users` | Admin | Utilisateurs et rôles |
| `/admin/types` | Admin | Types de société et calendriers fiscaux |
| `/admin/types/new` | Admin | Création type (étapes 1–3) |
| `/due-items` | Tous | Échéances, filtres, “Prêt à facturer”, “Générer facture” |
| `/invoices` | Tous | Liste factures |
| `/invoices/:id` | Tous | Détail facture, Envoyer / Marquer payée |
| `/payments` | Tous | Liste des paiements |
| `/documents` | Tous | Explorateur de dossiers/fichiers (arbre, upload simulé, aperçu) |
| `/tasks` | Admin, Manager, Employé | Kanban (drag & drop), détail tâche, commentaires |
| `/calendar` | Tous | Calendrier (échéances, tâches) |
| `/email` | Tous | UI type messagerie (dossiers, lecture, nouveau message) |
| `/ai-studio` | Tous | Modèles, prompt, sortie LaTeX / PDF / historique (génération simulée) |
| `/settings` | Tous | Profil, notifications, sécurité ; Admin : config système |

## Données et flux simulés

- **Créer un type** → crée un calendrier type avec tarifs par défaut.
- **Créer une société** → choix du type → génération des échéances (12 mois + bilan).
- **Override tarification** → mise à jour effective pour les montants.
- **Générer facture** depuis une échéance “Prêt à facturer” → création d’une facture en brouillon.
- **Marquer facture payée** → enregistrement d’un paiement.
- **Téléverser un document** → ajout d’une entrée fichier dans le store.
- **AI Studio – Générer** → retour LaTeX simulé ; “Compiler PDF” → document ajouté au dossier société.

## Design

- Fond clair (#F6F8FB), cartes blanches, bords arrondis (rounded-2xl), ombres légères.
- Couleur principale : bleu marine (#1e3a5f).
- Accents : jaune/doré pour les CTA, vert/rouge pour succès/alerte.
- Sidebar à gauche, barre en haut (recherche, notifications, rôle, menu utilisateur).
- Fil d’Ariane et en-tête de page homogènes.

## Build

```bash
npm run build
```

Sortie dans `dist/`.

## Aucun backend

Toutes les actions (création client/société, factures, documents, AI, etc.) sont simulées en mémoire (Zustand) ; la persistance est limitée à l’auth (localStorage). Recharger la page réinitialise les données sauf la session.
