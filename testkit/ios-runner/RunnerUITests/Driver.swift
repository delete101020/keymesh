import XCTest

// A command loop for driving the simulator with real taps (KM-007). The Mac writes cmd.json into
// DRIVER_DIR; this test runs it and answers in res.json. The simulator shares the Mac's file system,
// which is what lets the two sides talk without a network.
final class Driver: XCTestCase {
    let dir = ProcessInfo.processInfo.environment["DRIVER_DIR"] ?? "/tmp/keymesh-ios-driver"

    func app(_ bundle: String?) -> XCUIApplication {
        XCUIApplication(bundleIdentifier: bundle ?? "com.apple.mobilesafari")
    }

    func find(_ c: [String: Any]) -> XCUIElement? {
        let a = app(c["bundle"] as? String)
        let label = c["label"] as? String ?? ""
        let pred = (c["contains"] as? Bool ?? false)
            ? NSPredicate(format: "label CONTAINS %@ OR identifier == %@", label, label)
            : NSPredicate(format: "label == %@ OR identifier == %@", label, label)
        let q: XCUIElementQuery
        switch c["type"] as? String {
        case "button": q = a.descendants(matching: .button)
        case "field": q = a.descendants(matching: .textField)
        case "secure": q = a.descendants(matching: .secureTextField)
        case "link": q = a.descendants(matching: .link)
        case "text": q = a.descendants(matching: .staticText)
        default: q = a.descendants(matching: .any)
        }
        let e = q.matching(pred).firstMatch
        let timeout = c["timeout"] as? Double ?? 5
        return e.waitForExistence(timeout: timeout) ? e : nil
    }

    func run(_ c: [String: Any]) -> [String: Any] {
        switch c["op"] as? String ?? "" {
        case "tap":
            guard let e = find(c) else { return ["ok": false, "error": "not found"] }
            // A failed tap would end the loop, so check first and report instead.
            if !e.isHittable { return ["ok": false, "error": "not hittable", "frame": NSCoder.string(for: e.frame)] }
            if let dx = c["dx"] as? Double, let dy = c["dy"] as? Double {
                e.coordinate(withNormalizedOffset: CGVector(dx: dx, dy: dy)).tap()
            } else { e.tap() }
            return ["ok": true]
        case "exists":
            return ["ok": true, "exists": find(c) != nil]
        case "type":
            if c["label"] != nil {
                guard let e = find(c) else { return ["ok": false, "error": "not found"] }
                e.tap()
                e.typeText(c["text"] as? String ?? "")
            } else {
                app(c["bundle"] as? String).typeText(c["text"] as? String ?? "")
            }
            return ["ok": true]
        case "tapxy":
            let a = app(c["bundle"] as? String)
            a.coordinate(withNormalizedOffset: CGVector(dx: 0, dy: 0))
                .withOffset(CGVector(dx: c["x"] as? Double ?? 0, dy: c["y"] as? Double ?? 0)).tap()
            return ["ok": true]
        case "tree":
            return ["ok": true, "tree": app(c["bundle"] as? String).debugDescription]
        case "activate":
            app(c["bundle"] as? String).activate()
            return ["ok": true]
        case "terminate":
            app(c["bundle"] as? String).terminate()
            return ["ok": true]
        case "swipe":
            let a = app(c["bundle"] as? String)
            switch c["dir"] as? String {
            case "left": a.swipeLeft()
            case "right": a.swipeRight()
            case "up": a.swipeUp()
            default: a.swipeDown()
            }
            return ["ok": true]
        case "home":
            XCUIDevice.shared.press(.home)
            return ["ok": true]
        case "state":
            return ["ok": true, "state": app(c["bundle"] as? String).state.rawValue]
        default:
            return ["ok": false, "error": "unknown op"]
        }
    }

    func testServe() throws {
        continueAfterFailure = true
        let fm = FileManager.default
        let cmd = dir + "/cmd.json", res = dir + "/res.json"
        try? fm.createDirectory(atPath: dir, withIntermediateDirectories: true)
        try? fm.removeItem(atPath: cmd)
        fm.createFile(atPath: dir + "/ready", contents: Data())
        while true {
            guard let data = fm.contents(atPath: cmd),
                  let c = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
                Thread.sleep(forTimeInterval: 0.1)
                continue
            }
            try? fm.removeItem(atPath: cmd)
            if c["op"] as? String == "quit" { break }
            var out = run(c)
            out["id"] = c["id"]
            let body = try JSONSerialization.data(withJSONObject: out)
            try body.write(to: URL(fileURLWithPath: res + ".tmp"))
            try? fm.removeItem(atPath: res)
            try fm.moveItem(atPath: res + ".tmp", toPath: res)
        }
    }
}
