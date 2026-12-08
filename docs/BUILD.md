# Build guide

Prerequisites: JDK 17, Android SDK platform/build tools 36, Gradle 8.9+, Python 3.12+, Node.js 20+, pnpm 9+, Docker (for PostGIS).

Run `./build.sh backend`, `./build.sh web`, or `./build.sh android`. Run `./build.sh up` to start PostgreSQL/PostGIS. Run `./build.sh` for all components.

The first build downloads dependencies. Android APK output is copied to `dist/IndiaPropertyIntelligence-debug.apk`. GitHub Actions builds web, backend and Android independently.

This is an initial scaffold. Complete production security, migrations, authentication and authorised integrations before deployment.
