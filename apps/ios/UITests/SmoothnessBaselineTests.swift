import XCTest

/// Measurement only: the smoothness baseline on the owner's Duo, on the demo
/// stack (`-TVSDemo`: stub API, real TMDB art). Run it through the
/// `tvseries-perf` scheme, which runs only this suite (the `tvseries` scheme
/// skips it), and whose Profile configuration is Release's optimised build
/// with the demo stack and none of Debug's recorders or console. Every
/// scenario measures hitches (`XCTHitchMetric`) for 3 iterations, plus the
/// system signposts where they apply and the app's own (`PerfSignposts`: a
/// mark, a series page's content). Each logs the pose (window size) and the
/// device's thermal state and Low Power Mode, either of which caps the
/// frame rate.
///
/// Elements are reached by their frame in the window and pressed by
/// coordinate, so a scenario never hangs on `isHittable` (the 9 Dec run
/// held tall found the poster never hittable; why isn't known yet: each
/// scroll step logs the tile's frame and hittability).
///
/// `testF…` and `testTrace…` are manual: they run only with `PERF_MANUAL`
/// (`TEST_RUNNER_PERF_MANUAL=1`), selected by `-only-testing`.
final class SmoothnessBaselineTests: XCTestCase {
    // Home flicks use the pose the Duo is held in. XCTest runs both on the main thread.
    override func setUp() {
        continueAfterFailure = false
        if !name.contains("testB") { MainActor.assumeIsolated { XCUIDevice.shared.orientation = .portrait } }
    }

    override func tearDown() {
        if !name.contains("testB") { MainActor.assumeIsolated { XCUIDevice.shared.orientation = .portrait } }
    }

    // MARK: a. Cold launch to Home

    @MainActor
    func testA1ColdLaunch() {
        logDevice("a1-launch")
        let app = demoApp()
        measure(metrics: [XCTApplicationLaunchMetric(waitUntilResponsive: true)], options: options()) {
            app.launch()
            _ = app.buttons["Home"].waitForExistence(timeout: 30)
            app.terminate()
        }
    }

    @MainActor
    func testA2LaunchToSettledHomeHitches() {
        logDevice("a2-launch-hitches")
        let app = demoApp()
        measure(metrics: [XCTHitchMetric(application: app)], options: options()) {
            app.launch()
            XCTAssertTrue(app.buttons["Home"].waitForExistence(timeout: 30))
            // The splash hands over and the Spotlight's first art fades in.
            sleep(3)
            app.terminate()
        }
    }

    // MARK: b. Flicks on Home

    @MainActor
    func testB1HomeVerticalFlicks() {
        let app = launchHome("b1-home-vertical")
        let home = app.windows.firstMatch
        measure(metrics: [XCTHitchMetric(application: app), XCTOSSignpostMetric.scrollingAndDecelerationMetric], options: manual()) {
            startMeasuring()
            for _ in 0..<4 { home.swipeUp(velocity: .fast) }
            for _ in 0..<4 { home.swipeDown(velocity: .fast) }
            stopMeasuring()
        }
    }

    @MainActor
    func testB2HomeHorizontalRow() {
        let app = launchHome("b2-home-row")
        let tile = app.buttons["VisionQuest"]
        scrollIntoView(tile, in: app)
        measureRow(in: app, tile: tile, pairs: 3)
    }

    @MainActor
    func testB3PremieresSideways() {
        let app = launchHome("b3-premieres")
        let lead = premiere(in: app)
        scrollIntoView(lead, in: app)
        measureRow(in: app, tile: lead, pairs: 3)
    }

    @MainActor
    private func premiere(in app: XCUIApplication) -> XCUIElement {
        app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "Bad Monkey, Season 3 premiere")).firstMatch
    }

    @MainActor
    func testB4HomeColdFlick() { measureCold(emptyDisk: false, sideways: false) }

    @MainActor
    func testB5HomeEmptyCache() { measureCold(emptyDisk: true, sideways: false) }

    @MainActor
    func testB6PremieresFirstFlick() { measureCold(emptyDisk: false, sideways: true) }

    @MainActor
    func testB7PremieresEmptyCache() { measureCold(emptyDisk: true, sideways: true) }

    /// Relaunch even for the iteration XCTest discards. Otherwise the first
    /// measured fling only travels over tickets already visited in memory.
    @MainActor
    private func measureCold(emptyDisk: Bool, sideways: Bool) {
        let app = demoApp()
        if emptyDisk { app.launchArguments.append("-TVSDemoColdArtwork") }
        measure(metrics: [XCTHitchMetric(application: app), XCTOSSignpostMetric.scrollingAndDecelerationMetric], options: manual()) {
            let launch = Date.now
            app.launch()
            defer { app.terminate() }
            let home = app.windows.firstMatch
            if sideways {
                let lead = premiere(in: app)
                let band = home.frame.insetBy(dx: 0, dy: 80)
                for _ in 0..<5 {
                    if lead.exists, band.contains(CGPoint(x: band.midX, y: lead.frame.midY)) { break }
                    home.swipeUp(velocity: .fast)
                }
                guard lead.exists, band.contains(CGPoint(x: band.midX, y: lead.frame.midY)) else {
                    XCTFail("Premieres never reached the window")
                    return
                }
                let (right, left) = rowEnds(in: app, tile: lead)
                startMeasuring()
                right.press(forDuration: 0.01, thenDragTo: left, withVelocity: .fast, thenHoldForDuration: 0)
                sleep(1)
                stopMeasuring()
                if lead.exists { XCTAssertLessThan(lead.frame.minX, 0) }
            } else {
                startMeasuring()
                let delay = Date.now.timeIntervalSince(launch)
                home.swipeUp(velocity: .fast)
                sleep(1)
                stopMeasuring()
                print("PERF first flick requested-after=\(delay)")
            }
            logDevice("cold emptyDisk=\(emptyDisk) sideways=\(sideways)", app: app)
        }
    }

    @MainActor
    private func rowEnds(in app: XCUIApplication, tile: XCUIElement) -> (XCUICoordinate, XCUICoordinate) {
        // Start inside the window even when the first tile is narrow. Return
        // after each flick so the next one has room to travel.
        let window = app.windows.firstMatch
        let origin = window.coordinate(withNormalizedOffset: .zero)
        let width = window.frame.width
        let y = tile.frame.midY
        let right = origin.withOffset(CGVector(dx: width * 0.73, dy: y))
        let left = origin.withOffset(CGVector(dx: width * 0.17, dy: y))
        return (right, left)
    }

    @MainActor
    private func measureRow(in app: XCUIApplication, tile: XCUIElement, pairs: Int) {
        let (right, left) = rowEnds(in: app, tile: tile)
        measure(metrics: [XCTHitchMetric(application: app), XCTOSSignpostMetric.scrollingAndDecelerationMetric], options: manual()) {
            startMeasuring()
            for _ in 0..<pairs {
                right.press(forDuration: 0.01, thenDragTo: left, withVelocity: .fast, thenHoldForDuration: 0)
                left.press(forDuration: 0.01, thenDragTo: right, withVelocity: .fast, thenHoldForDuration: 0)
            }
            sleep(1)
            stopMeasuring()
        }
    }

    @MainActor
    func testB8FirstSecondDisk() { measureFirstSecond(emptyDisk: false) }

    @MainActor
    func testB9FirstSecondEmptyCache() { measureFirstSecond(emptyDisk: true) }

    @MainActor
    private func measureFirstSecond(emptyDisk: Bool) {
        let app = demoApp()
        app.launchArguments.append("-TVSDemoFirstFlick")
        if emptyDisk { app.launchArguments.append("-TVSDemoColdArtwork") }
        let delay = XCTOSSignpostMetric(subsystem: Self.subsystem, category: Self.category, name: "Home to first flick")
        let flick = XCTOSSignpostMetric(subsystem: Self.subsystem, category: Self.category, name: "First Home flick")
        measure(metrics: [XCTHitchMetric(application: app), delay, flick], options: manual()) {
            startMeasuring()
            app.launch()
            // Keep the measurement open through the two-second deceleration.
            sleep(4)
            stopMeasuring()
            logDevice("first emptyDisk=\(emptyDisk)", app: app)
            app.terminate()
        }
    }

    // MARK: c. Tile → series (zoom), scroll, back

    @MainActor
    func testC1SeriesZoomScrollAndBack() {
        let app = launchHome("c1-series-zoom")
        let tile = app.buttons["VisionQuest"]
        let page = app.buttons["More actions for The Bear"]
        measure(metrics: [
            XCTHitchMetric(application: app),
            XCTOSSignpostMetric.navigationTransitionMetric,
            XCTOSSignpostMetric.scrollingAndDecelerationMetric,
        ], options: manual()) {
            scrollIntoView(tile, in: app)
            startMeasuring()
            press(tile)
            XCTAssertTrue(page.waitForExistence(timeout: 10))
            sleep(1)
            for _ in 0..<3 { app.windows.firstMatch.swipeUp(velocity: .fast) }
            for _ in 0..<3 { app.windows.firstMatch.swipeDown(velocity: .fast) }
            swipeBack(app)
            XCTAssertTrue(page.waitForNonExistence(timeout: 5))
            sleep(1)
            stopMeasuring()
        }
    }

    /// The zoom alone, for the custom-transition signpost (the push and the
    /// pop, nothing else in the window).
    @MainActor
    func testC2SeriesZoomOnly() {
        let app = launchHome("c2-zoom-only")
        let tile = app.buttons["VisionQuest"]
        let page = app.buttons["More actions for The Bear"]
        measure(metrics: [XCTHitchMetric(application: app), XCTOSSignpostMetric.customNavigationTransitionMetric], options: manual()) {
            scrollIntoView(tile, in: app)
            startMeasuring()
            press(tile)
            XCTAssertTrue(page.waitForExistence(timeout: 10))
            sleep(1)
            swipeBack(app)
            XCTAssertTrue(page.waitForNonExistence(timeout: 5))
            sleep(1)
            stopMeasuring()
        }
    }

    /// Tile to wall: the app's `Series content` interval, from the page's
    /// load to the frame that shows its wall. The first iteration is the
    /// cold open (nothing kept on this launch), the others warm.
    @MainActor
    func testC3PushToContent() {
        let app = launchHome("c3-push-to-content")
        let tile = app.buttons["VisionQuest"]
        let page = app.buttons["More actions for The Bear"]
        measure(metrics: [
            XCTOSSignpostMetric(subsystem: Self.subsystem, category: Self.category, name: "Series content"),
            XCTHitchMetric(application: app),
        ], options: manual()) {
            scrollIntoView(tile, in: app)
            startMeasuring()
            press(tile)
            XCTAssertTrue(page.waitForExistence(timeout: 10))
            sleep(1)
            stopMeasuring()
            swipeBack(app)
            XCTAssertTrue(page.waitForNonExistence(timeout: 5))
            sleep(1)
        }
    }

    // MARK: h. A mark on the wall, signed in

    /// Tap to drawn: the app's `Mark` interval, from the press to the frame
    /// that shows it. The demo's write fails 1.5 s later and the mark is
    /// taken back, so every iteration marks the same episode.
    @MainActor
    func testH1MarkOnTheWall() {
        let app = launchDemo(.signedIn, tab: "Home")
        sleep(4)
        logDevice("h1-mark", app: app)
        let tile = app.buttons["VisionQuest"]
        scrollIntoView(tile, in: app)
        press(tile)
        XCTAssertTrue(app.buttons["More actions for The Bear"].waitForExistence(timeout: 10))
        sleep(2)
        // A pill is a toggle, not a button.
        let pills = app.descendants(matching: .any)
        let unwatched = pills.matching(NSPredicate(format: "label BEGINSWITH 'Mark '")).firstMatch
        scrollIntoView(unwatched, in: app)
        let key = unwatched.label
        let pill = pills.matching(NSPredicate(format: "label == %@", key)).firstMatch
        measure(metrics: [
            XCTOSSignpostMetric(subsystem: Self.subsystem, category: Self.category, name: "Mark"),
            XCTHitchMetric(application: app),
        ], options: manual()) {
            startMeasuring()
            press(pill)
            sleep(1)
            stopMeasuring()
            // Taken back once the demo's write fails.
            XCTAssertTrue(pill.waitForExistence(timeout: 6), "\(key) never came back")
            sleep(2)
        }
    }

    // MARK: d. Synopsis and the Remote

    @MainActor
    func testD1SynopsisAndRemoteSheets() {
        let app = launchHome("d1-sheets")
        let tile = app.buttons["VisionQuest"]
        scrollIntoView(tile, in: app)
        press(tile)
        let more = app.buttons["More actions for The Bear"]
        XCTAssertTrue(more.waitForExistence(timeout: 10))
        sleep(2)
        let readMore = app.buttons["Read more"].firstMatch
        XCTAssertTrue(readMore.waitForExistence(timeout: 10))
        let synopsis = app.staticTexts["Synopsis"].firstMatch
        // The Remote's keys are only looked at, never tapped.
        let remoteKey = app.buttons["Watched next episode"]
        measure(metrics: [XCTHitchMetric(application: app)], options: manual()) {
            startMeasuring()
            readMore.tap()
            XCTAssertTrue(synopsis.waitForExistence(timeout: 6))
            sleep(1)
            app.buttons["Close"].firstMatch.tap()
            XCTAssertTrue(synopsis.waitForNonExistence(timeout: 5))
            sleep(1)
            more.tap()
            XCTAssertTrue(remoteKey.waitForExistence(timeout: 6))
            sleep(1)
            app.buttons["Close"].firstMatch.tap()
            XCTAssertTrue(remoteKey.waitForNonExistence(timeout: 5))
            sleep(1)
            stopMeasuring()
        }
    }

    // MARK: e. Rotation

    @MainActor
    func testE1RotateOnHome() {
        let app = launchHome("e1-rotate-home")
        measure(metrics: [XCTHitchMetric(application: app)], options: manual()) {
            rotateThreeTimes(app, label: "e1")
        }
    }

    @MainActor
    func testE2RotateOnSeries() {
        let app = launchHome("e2-rotate-series")
        let tile = app.buttons["VisionQuest"]
        scrollIntoView(tile, in: app)
        press(tile)
        XCTAssertTrue(app.buttons["More actions for The Bear"].waitForExistence(timeout: 10))
        sleep(2)
        measure(metrics: [XCTHitchMetric(application: app)], options: manual()) {
            rotateThreeTimes(app, label: "e2")
        }
    }

    // MARK: g. Stats (the Gantt), signed in

    @MainActor
    func testG1StatsFlicks() {
        let app = launchDemo(.signedIn, tab: "Library")
        app.buttons["Library"].tap()
        app.openLibraryRow("Your year")
        sleep(4)
        logDevice("g1-stats", app: app)
        let window = app.windows.firstMatch
        measure(metrics: [XCTHitchMetric(application: app), XCTOSSignpostMetric.scrollingAndDecelerationMetric], options: manual()) {
            startMeasuring()
            for _ in 0..<4 { window.swipeUp(velocity: .fast) }
            for _ in 0..<4 { window.swipeDown(velocity: .fast) }
            stopMeasuring()
        }
    }

    // MARK: f. Folding by hand (manual)

    /// 30 s on Home for the owner to fold and unfold the Duo. The window's
    /// size is read every 3 s (a light hierarchy query): a change is the
    /// evidence that someone folded.
    @MainActor
    func testF1FoldByHand() throws {
        try XCTSkipUnless(ProcessInfo.processInfo.environment["PERF_MANUAL"] != nil, "manual only")
        let app = launchHome("f1-fold")
        let options = XCTMeasureOptions()
        options.iterationCount = 1
        options.invocationOptions = [.manuallyStart, .manuallyStop]
        measure(metrics: [XCTHitchMetric(application: app)], options: options) {
            print("PERF FOLD WINDOW OPEN \(Date.now.ISO8601Format()): fold and unfold now, 30 s")
            startMeasuring()
            var sizes: [String] = []
            for _ in 0..<10 {
                sizes.append(size(of: app))
                sleep(3)
            }
            stopMeasuring()
            print("PERF FOLD WINDOW CLOSED \(Date.now.ISO8601Format()) sizes \(sizes)")
            print("PERF FOLD changed=\(Set(sizes).count > 1)")
        }
    }

    // MARK: Trace driver (manual)

    /// One launch and no relaunches, so Instruments can attach: 10 s idle
    /// (attach), then about 45 s of the flicks in b.
    @MainActor
    func testTraceDriverHomeFlicks() throws {
        try XCTSkipUnless(ProcessInfo.processInfo.environment["PERF_MANUAL"] != nil, "manual only")
        let app = launchHome("trace-driver")
        print("PERF TRACE IDLE \(Date.now.ISO8601Format())")
        sleep(10)
        print("PERF TRACE FLICKS START \(Date.now.ISO8601Format())")
        let home = app.windows.firstMatch
        let start = Date.now
        while Date.now.timeIntervalSince(start) < 40 {
            for _ in 0..<4 { home.swipeUp(velocity: .fast) }
            for _ in 0..<4 { home.swipeDown(velocity: .fast) }
        }
        print("PERF TRACE FLICKS END \(Date.now.ISO8601Format())")
        sleep(3)
    }

    // MARK: Helpers

    /// `PerfSignposts`' log, in the app.
    private static let subsystem = "es.tvseri.app"
    private static let category = "Perf"

    @MainActor
    private func demoApp() -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedOut"]
        return app
    }

    @MainActor
    private func launchHome(_ label: String) -> XCUIApplication {
        let app = launchDemo(.signedOut, tab: "Home")
        // Let the first art arrive and decode before anything is measured.
        sleep(4)
        logDevice(label, app: app)
        return app
    }

    private func options() -> XCTMeasureOptions {
        let options = XCTMeasureOptions()
        options.iterationCount = 3
        return options
    }

    private func manual() -> XCTMeasureOptions {
        let manual = options()
        manual.invocationOptions = [.manuallyStart, .manuallyStop]
        return manual
    }

    /// Brings `element` wholly into the window's middle with short held drags
    /// (held, so no momentum carries it past), logging the frames each step.
    /// A visible tile is the test, not `isHittable` (see the type's note).
    @MainActor
    private func scrollIntoView(_ element: XCUIElement, in app: XCUIApplication) {
        XCTAssertTrue(element.waitForExistence(timeout: 10), "\(element) doesn't exist")
        let window = app.windows.firstMatch.frame
        let band = window.insetBy(dx: 0, dy: 16)
        let grip = app.windows.firstMatch.coordinate(withNormalizedOffset: CGVector(dx: 0.08, dy: 0.5))
        for step in 0..<12 {
            let frame = element.frame
            print("PERF scroll step=\(step) element=\(frame) window=\(window) hittable=\(element.isHittable)")
            if band.minY <= frame.minY, frame.maxY <= band.maxY, !frame.isEmpty { return }
            let distance = frame.isEmpty ? window.height * 0.35 : min(abs(frame.midY - window.midY), window.height * 0.35)
            let up = frame.isEmpty || frame.midY > window.midY
            grip.press(forDuration: 0.05, thenDragTo: grip.withOffset(CGVector(dx: 0, dy: up ? -distance : distance)), withVelocity: .slow, thenHoldForDuration: 0.3)
        }
        XCTFail("\(element) never came wholly into view: \(element.frame) in \(window)")
    }

    /// A tap at the element's centre, which needs no hittability.
    @MainActor
    private func press(_ element: XCUIElement) {
        element.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
    }

    @MainActor
    private func rotateThreeTimes(_ app: XCUIApplication, label: String) {
        startMeasuring()
        for _ in 0..<3 {
            XCUIDevice.shared.orientation = .landscapeLeft
            sleep(2)
            XCUIDevice.shared.orientation = .portrait
            sleep(2)
        }
        stopMeasuring()
        print("PERF \(label) after rotations size \(size(of: app))")
    }

    @MainActor
    private func size(of app: XCUIApplication) -> String {
        let frame = app.windows.firstMatch.frame
        return "\(Int(frame.width))x\(Int(frame.height))"
    }

    @MainActor
    private func logDevice(_ label: String, app: XCUIApplication? = nil) {
        let info = ProcessInfo.processInfo
        let window = app.map { size(of: $0) } ?? "n/a"
        print("PERF \(label) window=\(window) thermal=\(info.thermalState.rawValue) lowPower=\(info.isLowPowerModeEnabled)")
    }
}
