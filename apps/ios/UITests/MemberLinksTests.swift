import XCTest

/// A member's Library is the one Library (owner, 10 Dec): every link on
/// their Overview opens their page, the menu goes between their pages, Back
/// returns to where they were opened from, and nothing that is the viewer's alone
/// (Settings, Edit profile, Select) is there.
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
            app.openLibraryLanding()
            let button = app.buttons.matching(identifier: "profile-head-link")
                .matching(NSPredicate(format: "label == %@", link.label)).firstMatch
            reveal(button, in: app)
            guard button.exists, button.scrollOnScreen(in: app, steps: 30) else {
                let shown = app.buttons.matching(identifier: "profile-head-link").allElementsBoundByIndex.map(\.label)
                XCTFail("\(link.label) never showed; head links in the tree: \(shown)")
                continue
            }
            button.tap()
            XCTAssertTrue(pageShown(link.page, in: app), "\(link.label) didn't open \(link.page)")
            if let summary = link.summary {
                let readOut = app.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", summary)).firstMatch
                XCTAssertTrue(readOut.waitForExistence(timeout: 5), "\(link.label) opened \(link.page) without \(summary)")
            }
        }

        app.openLibraryLanding()
        let followers = app.buttons.matching(NSPredicate(format: "label BEGINSWITH '12 followers'")).firstMatch
        reveal(followers, in: app, down: false)
        XCTAssertTrue(followers.scrollOnScreen(in: app, steps: 30), "the followers line never showed")
        followers.tap()
        XCTAssertTrue(pageShown("mara’s circle", in: app), "the followers line didn't open their Circle")

        // Back to your Circle, as you left it. Their Circle is a page over
        // their landing (Back finds the landing first, owner 11 Dec) unless
        // open wide their sidebar beside it switched it in place.
        let back = app.buttons["BackButton"].firstMatch
        XCTAssertTrue(back.waitForExistence(timeout: 5), "no Back on their page")
        back.tap()
        if !pageShown("Circle", in: app) {
            XCTAssertTrue(app.buttons["library-landing"].firstMatch.waitForExistence(timeout: 5) || app.staticTexts["Your compatibility"].firstMatch.waitForExistence(timeout: 5), "Back from their Circle didn't find their landing")
            XCTAssertTrue(back.waitForExistence(timeout: 5), "no Back on their landing")
            back.tap()
        }
        XCTAssertTrue(pageShown("Circle", in: app), "Back didn't return to your Circle")
        XCTAssertTrue(maraRow(in: app).waitForExistence(timeout: 5), "your Circle lost its rows")
    }

    /// What is the viewer's alone is absent, not disabled; Follow is the
    /// member's profile action, and no profile has Share.
    @MainActor
    func testAMembersLibraryHasNoneOfYourActions() throws {
        let app = openMara()

        XCTAssertTrue(app.buttons.matching(NSPredicate(format: "label IN %@", ["Follow", "Following"])).firstMatch.waitForExistence(timeout: 5), "no Follow on their page")
        XCTAssertFalse(app.buttons["Share @mara’s profile"].exists, "Share on their page")
        XCTAssertFalse(app.buttons["Settings"].exists, "Settings on their page")
        XCTAssertFalse(app.buttons["Edit profile"].exists, "Edit profile on their page")

        app.openLibraryRow("Favourites")
        XCTAssertTrue(pageShown("Favourites", in: app))
        XCTAssertTrue(app.buttons["Filter"].firstMatch.waitForExistence(timeout: 5), "no Filter on their shelf")
        XCTAssertFalse(app.buttons["Select"].exists, "Select on their shelf")

        app.openLibraryRow("Circle")
        XCTAssertTrue(pageShown("mara’s circle", in: app))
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
        app.openLibraryRow("Circle")
        let mara = maraRow(in: app)
        XCTAssertTrue(mara.waitForExistence(timeout: 10))
        mara.tap()
        XCTAssertTrue(app.buttons["BackButton"].firstMatch.waitForExistence(timeout: 10), "mara's Library didn't open")
        return app
    }

    @MainActor
    private func maraRow(in app: XCUIApplication) -> XCUIElement {
        app.buttons.containing(NSPredicate(format: "label CONTAINS[c] 'mara'")).firstMatch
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
