import XCTest

/// A member's Library is the one Library (owner, 10 Dec): every link on
/// their Overview opens their page, Back returns to their list and then to
/// where they were opened from, and nothing that is the viewer's alone
/// (Settings, Edit profile, Select, Find people) is there.
final class MemberLinksTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = true
    }

    /// The link's label on mara's demo Overview, the page it opens, and the
    /// read-out under that page's title, where the link carries a lens.
    private let links: [(label: String, page: String, summary: String?)] = [
        ("History", "History", nil),
        ("All shared", "All series", "You both"),
        ("All in progress", "Watching", nil),
        ("6", "Favourites", "New to you"), // Favourites' count
        ("8", "Watchlist", nil), // Watchlist's count
        ("Stats", "Stats", nil),
    ]

    @MainActor
    func testEveryLinkOnAMembersOverviewOpensTheirPage() throws {
        let app = openMara()

        for link in links {
            openRow("Overview", in: app)
            let button = app.buttons.matching(identifier: "profile-head-link")
                .matching(NSPredicate(format: "label == %@", link.label)).firstMatch
            reveal(button, in: app)
            guard button.exists, button.scrollOnScreen(in: app, steps: 30) else {
                let shown = app.buttons.matching(identifier: "profile-head-link").allElementsBoundByIndex.map(\.label)
                XCTFail("\(link.label) never showed; head links in the tree: \(shown)")
                backToList(app)
                continue
            }
            button.tap()
            XCTAssertTrue(pageShown(link.page, in: app), "\(link.label) didn't open \(link.page)")
            if let summary = link.summary {
                let readOut = app.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", summary)).firstMatch
                XCTAssertTrue(readOut.waitForExistence(timeout: 5), "\(link.label) opened \(link.page) without \(summary)")
            }
            backToList(app)
        }

        openRow("Overview", in: app)
        let followers = app.buttons.matching(NSPredicate(format: "label BEGINSWITH '12 followers'")).firstMatch
        reveal(followers, in: app, down: false)
        XCTAssertTrue(followers.scrollOnScreen(in: app, steps: 30), "the followers line never showed")
        followers.tap()
        XCTAssertTrue(pageShown("mara’s circle", in: app), "the followers line didn't open their Circle")

        // Back to their list (closed), then Back to your Circle, as you
        // left it: the system's Back, their Library a pushed page.
        backToList(app)
        let back = app.buttons["BackButton"].firstMatch
        XCTAssertTrue(back.waitForExistence(timeout: 5), "no Back on their Library")
        back.tap()
        XCTAssertTrue(pageShown("Circle", in: app), "Back didn't return to your Circle")
        XCTAssertTrue(maraRow(in: app).waitForExistence(timeout: 5), "your Circle lost its rows")
    }

    /// What is the viewer's alone is absent, not disabled; Share is the
    /// member's profile action.
    @MainActor
    func testAMembersLibraryHasNoneOfYourActions() throws {
        let app = openMara()

        XCTAssertTrue(app.buttons["Share @mara’s profile"].waitForExistence(timeout: 5), "no Share on their list")
        XCTAssertFalse(app.buttons["Settings"].exists, "Settings on their list")
        XCTAssertFalse(app.buttons["Edit profile"].exists, "Edit profile on their list")

        openRow("Favourites", in: app)
        XCTAssertTrue(pageShown("Favourites", in: app))
        XCTAssertTrue(app.buttons["Filter"].firstMatch.waitForExistence(timeout: 5), "no Filter on their shelf")
        XCTAssertFalse(app.buttons["Select"].exists, "Select on their shelf")
        backToList(app)

        openRow("Circle", in: app)
        XCTAssertTrue(pageShown("mara’s circle", in: app))
        XCTAssertFalse(app.buttons["Find people"].exists, "Find people on their Circle")
    }

    /// Signed in as alex, from your Library's Circle to mara's list.
    @MainActor
    private func openMara() -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn"]
        app.launch()
        let library = app.buttons["Library"]
        XCTAssertTrue(library.waitForExistence(timeout: 30))
        // A tap while launch settles can be lost: tap until it's chosen.
        for _ in 0..<3 where !library.isSelected {
            library.tap()
            let chosen = XCTNSPredicateExpectation(predicate: NSPredicate(format: "selected == true"), object: library)
            _ = XCTWaiter.wait(for: [chosen], timeout: 3)
        }
        openRow("Circle", in: app)
        let mara = maraRow(in: app)
        XCTAssertTrue(mara.waitForExistence(timeout: 10))
        mara.tap()
        XCTAssertTrue(app.buttons["Share @mara’s profile"].waitForExistence(timeout: 10), "mara's Library didn't open")
        return app
    }

    @MainActor
    private func maraRow(in app: XCUIApplication) -> XCUIElement {
        app.buttons.containing(NSPredicate(format: "label CONTAINS[c] 'mara'")).firstMatch
    }

    /// A row of their list: the root list closed, the menu beside the page
    /// open wide, the menu slid over the page from its button held tall.
    @MainActor
    private func openRow(_ title: String, in app: XCUIApplication) {
        let row = app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", title)).firstMatch
        let menu = app.buttons["Show panel"].firstMatch
        if !row.waitForExistence(timeout: 3), menu.exists { menu.tap() }
        XCTAssertTrue(row.waitForExistence(timeout: 10), "no \(title) row")
        row.scrollOnScreen(in: app)
        row.tap()
    }

    /// The page's own title (the Library's pages draw it); Stats draws
    /// none, its year's numeral heads it.
    @MainActor
    private func pageShown(_ title: String, in app: XCUIApplication) -> Bool {
        if title == "Stats" { return app.staticTexts["stats-year"].firstMatch.waitForExistence(timeout: 10) }
        let drawn = app.staticTexts.matching(identifier: "library-page-title")
            .matching(NSPredicate(format: "label == %@", title)).firstMatch
        return drawn.waitForExistence(timeout: 5)
    }

    /// Closed, the system's Back from a page to their root list (in the
    /// Duo's vertical bar); held tall and open wide the pages share one
    /// level, the menu picking each.
    @MainActor
    private func backToList(_ app: XCUIApplication) {
        guard app.windows.firstMatch.frame.width < 560 else { return }
        let back = app.buttons["BackButton"].firstMatch
        guard back.waitForExistence(timeout: 5) else { return XCTFail("no Back on the page") }
        back.tap()
        _ = app.buttons["Share @mara’s profile"].waitForExistence(timeout: 5)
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
}
