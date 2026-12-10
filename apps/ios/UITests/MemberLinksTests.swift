import XCTest

/// Every link on a member's page goes somewhere (10 Dec audit: pushed from
/// the Library's Circle, seven of them did nothing, and Home opened the same
/// member as another page). Each link moves the page to its tab; Overview
/// brings it back for the next.
final class MemberLinksTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = true
    }

    /// The link's label on mara's demo page and the tab it opens.
    private let links: [(label: String, tab: String)] = [
        ("History", "History"),
        ("All shared", "Library"),
        ("All in progress", "Library"),
        ("6", "Library"), // Favourites' count
        ("8", "Library"), // Watchlist's count
        ("Stats", "Stats"),
    ]

    @MainActor
    func testEveryLinkOnAMembersPageNavigates() throws {
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn"]
        app.launch()
        XCTAssertTrue(app.buttons["Library"].waitForExistence(timeout: 30))
        app.buttons["Library"].tap()

        let circle = app.buttons["Circle"].firstMatch
        XCTAssertTrue(circle.waitForExistence(timeout: 10))
        circle.scrollOnScreen(in: app)
        circle.tap()
        let mara = app.buttons.containing(NSPredicate(format: "label CONTAINS[c] 'mara'")).firstMatch
        XCTAssertTrue(mara.waitForExistence(timeout: 10))
        mara.tap()

        let overviewTab = app.buttons["profile-section-Overview"].firstMatch
        XCTAssertTrue(overviewTab.waitForExistence(timeout: 10), "mara's page didn't open")

        for link in links {
            let button = app.buttons.matching(identifier: "profile-head-link")
                .matching(NSPredicate(format: "label == %@", link.label)).firstMatch
            reveal(button, in: app)
            guard button.exists, button.scrollOnScreen(in: app, steps: 30) else {
                let shown = app.buttons.matching(identifier: "profile-head-link").allElementsBoundByIndex.map(\.label)
                XCTFail("\(link.label) never showed; head links in the tree: \(shown)")
                continue
            }
            button.tap()
            XCTAssertTrue(tab(link.tab, in: app).waitForSelection(), "\(link.label) didn't open \(link.tab)")
            backToOverview(app)
        }

        let followers = app.buttons.matching(NSPredicate(format: "label BEGINSWITH '12 followers'")).firstMatch
        reveal(followers, in: app, down: false)
        XCTAssertTrue(followers.scrollOnScreen(in: app, steps: 30), "the followers line never showed")
        followers.tap()
        XCTAssertTrue(tab("Circle", in: app).waitForSelection(), "the followers line didn't open Circle")
    }

    /// The member page's own tab (not the app's): the chosen one carries `isSelected`.
    @MainActor
    private func tab(_ title: String, in app: XCUIApplication) -> XCUIElement {
        app.buttons["profile-section-\(title)"].firstMatch
    }

    /// Drags the page until a lazily built element is in the tree (the
    /// shared `scrollOnScreen` needs it there to measure).
    @MainActor
    private func reveal(_ element: XCUIElement, in app: XCUIApplication, down: Bool = true) {
        let window = app.windows.firstMatch.frame
        let origin = app.coordinate(withNormalizedOffset: .zero)
        let low = origin.withOffset(CGVector(dx: 16, dy: window.height * 0.75))
        let high = origin.withOffset(CGVector(dx: 16, dy: window.height * 0.25))
        for _ in 0..<30 where !element.exists {
            (down ? low : high).press(forDuration: 0.05, thenDragTo: down ? high : low, withVelocity: .default, thenHoldForDuration: 0.3)
        }
    }

    @MainActor
    private func backToOverview(_ app: XCUIApplication) {
        let overview = tab("Overview", in: app)
        overview.scrollOnScreen(in: app)
        overview.tap()
        _ = overview.waitForSelection()
    }
}

private extension XCUIElement {
    @MainActor
    func waitForSelection(timeout: TimeInterval = 5) -> Bool {
        let expectation = XCTNSPredicateExpectation(predicate: NSPredicate(format: "selected == true"), object: self)
        return XCTWaiter.wait(for: [expectation], timeout: timeout) == .completed
    }
}
