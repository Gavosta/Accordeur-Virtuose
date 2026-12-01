# Accordeur Virtuose - Tuner & Tempéraments

Application mobile et web pour musiciens combinant accordeur de précision, tempéraments historiques, dictionnaire d'accords interactif, lecteur de tablatures/paroles avec transposition et import PDF/Image par OCR.

## Fonctionnalités principales

- **Accordeur haute précision** : détection en temps réel par microphone, réglages de référence `A4`, choix des tempéraments (Tempérament Égal, Werckmeister, Kirnberger, Pythagoricien, etc.) et générateur de notes.
- **Onglet Tabs & Paroles** :
  - **Import PDF & Images avec OCR intégré (`tesseract.js`)** : extraction automatique des paroles, accords et tablatures même sur des partitions scannées.
  - **Défilement automatique intelligent** : démarrage automatique au chargement d'une partition (désactivable) avec contrôle continu de la vitesse (`0.5×` à `5.0×`).
  - **Moteur de transposition & Sélecteur de tonalité** : choix parmi les 24 tonalités majeures/mineures, transposition des accords et des numéros de frettes dans les tablatures.
  - **Tous les accords de la tonalité avec frettes** : affichage des diagrammes SVG et des numéros de frettes pour tous les accords compatibles (de base, 7e, 9e, sus4, positions CAGED sur le manche) avec écoute audio.
  - **Base de données locale synchronisée (IndexedDB)** : ajout, modification, regroupement par versions (`Solo`, `Intro`, `Tabs`) et suppression persistés hors ligne.

---

## Mettre le projet sur GitHub

```bash
git init
git add .
git commit -m "Initial commit - Accordeur Virtuose Android & Web"
git branch -M main
git remote add origin https://github.com/<VOTRE_UTILISATEUR>/<VOTRE_DEPOT>.git
git push -u origin main
```

---

## Générer l'application mobile Android (`.apk`)

### Méthode 1 : Compilation automatique via GitHub Actions (recommandée)

Ce dépôt inclut le workflow `.github/workflows/build-android-apk.yml`.
1. Poussez votre code sur la branche `main` sur GitHub.
2. Ouvrez l'onglet **Actions** de votre dépôt GitHub et sélectionnez le workflow **Build Android APK**.
3. Téléchargez l'artefact **`Accordeur-Virtuose-Android-APK`** contenant `Accordeur-Virtuose-debug.apk`.
4. Transférez le fichier `.apk` sur votre téléphone Android et installez-le.

> Astuce : Si vous créez un tag `v1.0.0` (`git tag v1.0.0 && git push --tags`), GitHub créera automatiquement une **Release** avec l'APK prêt à télécharger.

### Méthode 2 : Compilation locale avec Android Studio / Gradle

Prérequis : Node.js 20+, Java JDK 21 et Android SDK.

```bash
npm install
npm run build
npx cap sync android
```

Puis au choix :
- Ouvrir dans Android Studio : `npm run cap:open` et cliquer sur **Build > Build Bundle(s) / APK(s) > Build APK(s)**
- Ou en ligne de commande :
  ```bash
  cd android
  ./gradlew assembleDebug
  ```
  L'APK généré se trouve dans : `android/app/build/outputs/apk/debug/app-debug.apk`.
