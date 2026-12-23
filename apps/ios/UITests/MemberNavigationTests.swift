import XCTest

/// A member's Library is a page pushed on the stack it was opened from, so
/// it leaves the way every pushed page does (HIG, Navigation): the edge
/// swipe tracks the finger and a half swipe let go early stays; a
/// reselected tab pops it; and the page it
/// covers is out of VoiceOver's reach until Back returns to it, as it was.
/// Closed (upright), and open wide where the simulator turns the window on
/// its side (a window wider than tall): the closed Duo simulator keeps it
/// upright, so there the wide pass is left out, said in the log. Held tall
/// needs the inner display, which only the Device Hub turns on: the poses
/// and the fold are `MemberLibraryHostTests`, in process.
final class MemberNavigationTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = true
    }

    @MainActor
    override func tearDown() async throws {
        XCUIDevice.shared.orientation = .portrait
    }

    private let orientations: [UIDeviceOrientation] = [.portrait, .landscapeLeft]

    @MainActor
    func testTheEdgeSwipeLeavesAMemberForYourCircleAsItWas() {
        for orientation in orientations {
            guard let (app, before) = openMaraFromYourCircle(orientation) else { continue }
            swipeBack(app)
            XCTAssertTrue(yourCircle(in: app).waitForExistence(timeout: 5), "the edge swipe didn't return to your Circle (\(orientation.rawValue))")
            XCTAssertFalse(maraShown(app), "mara's Library stayed (\(orientation.rawValue))")
            XCTAssertEqual(circleRowFrame(in: app), before, "your Circle moved (\(orientation.rawValue))")
            app.terminate()
        }
    }

    @MainActor
    func testAHalfSwipeLetGoEarlyStaysOnTheMember() {
        for orientation in orientations {
            guard let app = openMara(orientation) else { continue }
            let edge = app.coordinate(withNormalizedOffset: CGVector(dx: 0.005, dy: 0.5))
            let third = app.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.5))
            // Slowly, and held before lifting: no velocity to finish it.
            edge.press(forDuration: 0.1, thenDragTo: third, withVelocity: .slow, thenHoldForDuration: 0.6)
            sleep(1)
            XCTAssertTrue(maraShown(app), "a third of a swipe left mara's Library (\(orientation.rawValue))")
            XCTAssertFalse(yourCircle(in: app).exists, "your Circle came back under a cancelled swipe (\(orientation.rawValue))")
            app.terminate()
        }
    }

    /// The page under a member's is off screen and out of the tree: VoiceOver
    /// can't land on it (the stack takes it out, as under any push).
    @MainActor
    func testYourPageUnderAMemberIsOutOfVoiceOversReach() {
        for orientation in orientations {
            guard let app = openMara(orientation) else { continue }
            XCTAssertFalse(yourCircle(in: app).exists, "your Circle's title is reachable under mara's (\(orientation.rawValue))")
            app.terminate()
        }
    }

    @MainActor
    func testTheBackButtonIsTheSystems() {
        for orientation in orientations {
            guard let app = openMara(orientation) else { continue }
            let back = app.buttons["BackButton"].firstMatch
            XCTAssertTrue(back.waitForExistence(timeout: 5), "no system Back on mara's Library (\(orientation.rawValue))")
            back.tap()
            XCTAssertTrue(yourCircle(in: app).waitForExistence(timeout: 5), "Back didn't return to your Circle (\(orientation.rawValue))")
            app.terminate()
        }
    }

    @MainActor
    func testReselectingTheTabLeavesTheMember() {
        for orientation in orientations {
            guard let app = openMara(orientation) else { continue }
            app.buttons["Library"].firstMatch.tap()
            XCTAssertTrue(yourCircle(in: app).waitForExistence(timeout: 5), "the reselected tab kept mara's Library (\(orientation.rawValue))")
            XCTAssertFalse(maraShown(app))

            // Home's stack goes to its root, from under a member from Search.
            app.buttons["Home"].firstMatch.tap()
            openFromSearch("@nina", in: app)
            app.buttons["Home"].firstMatch.tap()
            XCTAssertTrue(app.staticTexts["Continue watching"].waitForExistence(timeout: 5), "the reselected Home kept nina's Library (\(orientation.rawValue))")
            XCTAssertFalse(memberBack(in: app).exists, "nina's Library stayed")
            app.terminate()
        }
    }

    /// From Search over Home: Back brings Search back with its query, over
    /// Home where it was.
    @MainActor
    func testBackReturnsToSearchOverHomeAsItWas() {
        for orientation in orientations {
            guard let app = launch(orientation) else { continue }
            let header = app.staticTexts["This week for you"]
            XCTAssertTrue(header.waitForExistence(timeout: 20))
            header.scrollOnScreen(in: app)
            let before = header.frame
            let field = openFromSearch("@nina", in: app)
            XCTAssertFalse(app.staticTexts["Continue watching"].exists, "Home is reachable under nina's Library (\(orientation.rawValue))")
            swipeBack(app)
            XCTAssertTrue(field.waitForExistence(timeout: 5), "Back didn't bring Search back (\(orientation.rawValue))")
            XCTAssertEqual(field.value as? String, "@nina", "Search lost its query (\(orientation.rawValue))")
            XCTAssertEqual(header.frame, before, "Home moved under Search (\(orientation.rawValue))")
            app.terminate()
        }
    }

    // MARK: - Steps

    /// The app signed in, in the pose; `nil` on its side when the window
    /// stays upright, so no pass claims the wide pose it didn't reach.
    @MainActor
    private func launch(_ orientation: UIDeviceOrientation) -> XCUIApplication? {
        XCUIDevice.shared.orientation = orientation
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn"]
        app.launch()
        XCTAssertTrue(app.buttons["Library"].waitForExistence(timeout: 30))
        let window = app.windows.firstMatch
        let sideways = orientation.isLandscape
        for _ in 0..<10 where sideways != (window.frame.width > window.frame.height) {
            usleep(500_000)
        }
        guard (window.frame.width > window.frame.height) == sideways else {
            print("MemberNavigationTests: the window stayed \(window.frame.size) on its side; the wide pass is left out")
            app.terminate()
            return nil
        }
        return app
    }

    /// Signed in as alex, from your Library's Circle to mara's Library.
    @MainActor
    private func openMara(_ orientation: UIDeviceOrientation) -> XCUIApplication? {
        openMaraFromYourCircle(orientation)?.app
    }

    /// The same, with where mara's row sat in your Circle.
    @MainActor
    private func openMaraFromYourCircle(_ orientation: UIDeviceOrientation) -> (app: XCUIApplication, row: CGRect)? {
        guard let app = launch(orientation) else { return nil }
        let library = app.buttons["Library"].firstMatch
        // A tap while launch settles can be lost: tap until it's chosen.
        for _ in 0..<3 where !library.isSelected {
            library.tap()
            let chosen = XCTNSPredicateExpectation(predicate: NSPredicate(format: "selected == true"), object: library)
            _ = XCTWaiter.wait(for: [chosen], timeout: 3)
        }
        app.openLibraryRow("Circle")
        XCTAssertTrue(yourCircle(in: app).waitForExistence(timeout: 10), "your Circle didn't open")
        let mara = maraRow(in: app)
        XCTAssertTrue(mara.waitForExistence(timeout: 10))
        let row = mara.frame
        mara.tap()
        XCTAssertTrue(memberBack(in: app).waitForExistence(timeout: 10), "mara's Library didn't open")
        sleep(1)
        return (app, row)
    }

    @MainActor
    @discardableResult
    private func openFromSearch(_ handle: String, in app: XCUIApplication) -> XCUIElement {
        let circle = app.buttons.matching(identifier: "Search").allElementsBoundByIndex.first { $0.frame.height >= 40 }
        XCTAssertNotNil(circle, "no Search circle in the tab bar")
        circle?.tap()
        let field = app.textFields.firstMatch
        XCTAssertTrue(field.waitForExistence(timeout: 5), "Search didn't open")
        field.typeText(handle)
        let member = app.buttons.matching(NSPredicate(format: "label CONTAINS %@", handle)).firstMatch
        XCTAssertTrue(member.waitForExistence(timeout: 10), "no member for \(handle)")
        member.tap()
        let name = handle.dropFirst()
        XCTAssertTrue(memberBack(in: app).waitForExistence(timeout: 10), "\(name)'s Library didn't open")
        sleep(1)
        return field
    }

    @MainActor
    private func maraRow(in app: XCUIApplication) -> XCUIElement {
        app.buttons.containing(NSPredicate(format: "label CONTAINS[c] 'mara'")).firstMatch
    }

    @MainActor
    private func circleRowFrame(in app: XCUIApplication) -> CGRect {
        let row = maraRow(in: app)
        return row.waitForExistence(timeout: 5) ? row.frame : .null
    }

    @MainActor
    private func maraShown(_ app: XCUIApplication) -> Bool {
        memberBack(in: app).exists
    }

    /// The system's Back of a pushed page: here only a member's Library is
    /// pushed, so it marks theirs in sight.
    @MainActor
    private func memberBack(in app: XCUIApplication) -> XCUIElement {
        app.buttons["BackButton"].firstMatch
    }

    /// The system's Back swipe from the leading edge, finished.
    @MainActor
    private func swipeBack(_ app: XCUIApplication) {
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.005, dy: 0.5))
            .press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.9, dy: 0.5)))
        sleep(1)
    }

    /// Your Circle's page title: the page has no bar action of its own to
    /// find it by (Find people went, owner 11 Dec).
    @MainActor
    private func yourCircle(in app: XCUIApplication) -> XCUIElement {
        app.staticTexts.matching(identifier: "library-page-title")
            .matching(NSPredicate(format: "label == 'Circle'")).firstMatch
    }
}
