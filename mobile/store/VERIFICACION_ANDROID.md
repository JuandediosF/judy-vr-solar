# Verificación de compilación Android

Registro de la compilación local de la app Flutter de JuDy Simulator. Sirve
para reproducir el build y para que CI compruebe lo mismo en cada PR.

## Entorno verificado

| Componente | Versión |
| --- | --- |
| Flutter | 3.47.4 (canal stable) |
| Dart | 3.13.3 |
| Android SDK | 36.0.0 (`platforms;android-36`, `build-tools;36.0.0`) |
| JDK local | Android Studio JBR (Java 25; el proyecto compila con target 17) |
| JDK de CI | Eclipse Temurin 17 |
| Gradle | 9.3.1 (wrapper) |
| Android Gradle Plugin | 9.1.0 |

## Comandos y resultado

Ejecutados desde `mobile/` en un árbol limpio (`flutter clean`):

```bash
flutter pub get
flutter analyze          # No issues found!
flutter test             # 26 tests passed
flutter build apk --release --split-per-abi --obfuscate \
  --split-debug-info=build/simbolos --dart-define=DEMO_MODE=true
flutter build apk --release --dart-define=DEMO_MODE=true
```

Resultado de los builds:

```text
✓ app-armeabi-v7a-release.apk (14.4 MB)
✓ app-arm64-v8a-release.apk  (17.1 MB)
✓ app-x86_64-release.apk     (18.5 MB)
✓ app-release.apk            (51.2 MB, universal)
```

Artefactos locales en `mobile/build/app/outputs/flutter-apk/`:

```text
c8ce8f50a703e942b0b104c4ac674613d592eb709dff4a6123629002bf0e797f  judy-simulator-0.1.0-arm64-v8a-release.apk
a0be83c4000efe07beb759650b1594f9851c64de2b98972d2593b8d4ba017208  judy-simulator-0.1.0-armeabi-v7a-release.apk
0df1523a1eac40546ca74113be1dae3a1b4bab2dacf6e7e3f1c14827db9e7ebb  judy-simulator-0.1.0-universal-release.apk
ca2ba47ae347a2822b1d1d34cbcce14d218f385cd576bb1aa58a23b7fce0c291  judy-simulator-0.1.0-x86_64-release.apk
```

## Comprobaciones del APK

Con `aapt dump badging` y `apksigner verify`:

- Paquete: `mx.judysimulator.app`
- Versión: `0.1.0` (versionCode `1` universal; `1001`/`2001`/`4001` en los APK por ABI)
- `minSdkVersion`: 24 (Android 7.0)
- `targetSdkVersion`: 36
- `compileSdkVersion`: 36
- ABI universal: `arm64-v8a`, `armeabi-v7a` y `x86_64`
- Firma: APK Signature Scheme v2 válida

La firma es la **clave debug** porque este equipo no tiene
`android/key.properties`. Es válida para instalar y probar la app, pero no para
publicar en Google Play ni para actualizar una instalación existente. La APK
distribuible se genera con `store/scripts/publicar_release.ps1` o con el
workflow `build-apk.yml`, que exige el keystore de release en Secrets.

## Límites de esta verificación

- No hay un AVD utilizable en este equipo (el paquete de imagen de sistema está
  incompleto), así que no se hizo una prueba de instalación en emulador.
- La verificación funcional cubierta es `flutter test`: modelos, cliente HTTP,
  modo demo, sesión y recorrido de widgets splash → login → dashboard.
- El APK no se publicó en ningún servicio externo.
