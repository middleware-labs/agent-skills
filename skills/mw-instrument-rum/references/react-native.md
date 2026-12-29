# React Native RUM

Source: https://docs.middleware.io/get-started/rum/react.md · `@middleware.io/middleware-react-native` 2.3.4 (latest on npm, *verified* 2026-12-29) · RN 0.68+

2.3.4 pulls in `android-sdk` 3.2.2 and needs `MiddlewareRum` 2.3.3 on iOS, which isn't on CocoaPods trunk. Before `pod install`, add both sources at the top of `ios/Podfile`:
```ruby
source 'https://github.com/middleware-labs/cocoapods-specs.git'
source 'https://cdn.cocoapods.org/'
```
`MiddlewareRum` 2.3.3 no longer depends on Reachability. If the Podfile has a `pod 'Reachability', :modular_headers => true` line from an older setup, remove it when upgrading.

```bash
npm install @middleware.io/middleware-react-native@2.3.4   # or yarn add
cd ios && pod install --repo-update   # upgrading an existing install: pod update MiddlewareRum
```
Android also needs core library desugaring (see `android.md`).

**Expo:** requires a dev build (not Expo Go). Add the SDK's config plugin to `app.json`:
```json
"plugins": ["@middleware.io/middleware-react-native"]
```
Then `npx expo prebuild --clean`. From 2.3.3 the plugin adds the specs-repo sources to the generated `ios/Podfile` and keeps Expo's default deployment target, so no local plugin is needed (*verified* 2026-12-28, Expo SDK 58 / RN 0.88: prebuild, `pod install --repo-update` resolved `MiddlewareRum` 2.3.3, simulator build). It raises `ios.deploymentTarget` only when the app sets one below `iosDeploymentTarget` (default `13.0`). Set `cocoapodsSpecsSource: false` only if the Podfile gets the sources some other way. Upgrading from 2.3.2 or earlier: delete the `with-middleware-pod-sources` local plugin and its `app.json` entry, and the `iosDeploymentTarget` option if it was only there for the workaround. Re-apply desugaring after every prebuild (or via a config plugin).

## Init

```tsx
import { MiddlewareWrapper } from '@middleware.io/middleware-react-native';

const config = {
  serviceName: '<service-name>',
  projectName: '<project-name>',
  accountKey: '<rum-token>',
  target: '<target>',
  deploymentEnvironment: 'production',
  globalAttributes: { 'app.version': '1.0.0' },
};

export default function App() {
  return (
    <MiddlewareWrapper configuration={config}>
      {/* app */}
    </MiddlewareWrapper>
  );
}
```
Optional config: `appStartEnabled`, `debug`, `sessionRecording`, `recordingOptions`, `disableSessionRecordingV3`, `sessionSamplingRatio`, `networkInstrumentation`, `tapInstrumentation`, `tracePropagationTargets`, `tracePropagationFormat`, `ignoreUrls`, `captureNetworkHeaders`, `captureResponseBodies`, `ignoreHeaders`.

Taps (2.3.4+): `MiddlewareWrapper` records each tap as a `tap` span for the session timeline and heatmap, naming the pressed component by its `testID` or `accessibilityLabel`. Suggest `testID`s on key buttons so the heatmap reads well. Input values are never sent; `mw-no-capture` in a `testID` or `accessibilityLabel` keeps that element's text out. It renders a `View` with `flex: 1` around the app; `tapInstrumentation: false` turns taps off and removes that `View`.

Navigation: `startNavigationTracking(navigationRef)` with React Navigation's `NavigationContainer ref`.
Runtime: `MiddlewareRum.setGlobalAttributes`, `reportError`, `updateLocation`, `debug/info/warn/error`.

Changes need a **native rebuild** — a Metro reload is not enough.
