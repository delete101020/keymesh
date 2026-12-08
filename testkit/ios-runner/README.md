# iOS runner

Real taps on the iOS Simulator without macOS Accessibility (KM-007). `Driver.testServe` is an XCUITest that
loops on commands written into `DRIVER_DIR`; `drive.mjs` sends them. Test data only.

```sh
export DEVELOPER_DIR=~/Downloads/Xcode.app/Contents/Developer   # Xcode 16.4 lives there on the dev Mac
SIM=<udid from xcrun simctl list devices>
xcrun simctl boot $SIM
xcodebuild build-for-testing -project testkit/ios-runner/Runner.xcodeproj -scheme RunnerUITests \
  -destination "platform=iOS Simulator,id=$SIM" -derivedDataPath /tmp/keymesh-ios-dd
TEST_RUNNER_DRIVER_DIR=/tmp/keymesh-ios-driver xcodebuild test-without-building \
  -project testkit/ios-runner/Runner.xcodeproj -scheme RunnerUITests \
  -destination "platform=iOS Simulator,id=$SIM" -derivedDataPath /tmp/keymesh-ios-dd &
node testkit/ios-runner/drive.mjs '{"op":"tree"}'          # Safari's accessibility tree
node testkit/ios-runner/drive.mjs '{"op":"tap","label":"Tạo","type":"button"}'
node testkit/ios-runner/drive.mjs '{"op":"quit"}'
```

Ops: `tap` (`label`, optional `type`, `contains`, `bundle`, `dx`/`dy`), `type` (`text`, optional `label`),
`tapxy`, `swipe` (`dir`), `exists`, `tree`, `activate`, `terminate`, `home`, `state`. `bundle` defaults to Safari;
SpringBoard is `com.apple.springboard`.

Face ID: `xcrun simctl spawn $SIM notifyutil -s com.apple.BiometricKit.enrollmentChanged 1` then
`notifyutil -p com.apple.BiometricKit.enrollmentChanged` enrolls; `notifyutil -p com.apple.BiometricKit_Sim.pearl.match`
(or `.nomatch`) answers a prompt.
