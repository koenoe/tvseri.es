import XCTest

/// A Search result opens on the tab Search was opened over, in every tab,
/// signed in or out, upright (closed) and on its side (open wide). 9 Dec, on
/// the Duo: signed out on Library, a result closed Search and nothing opened,
/// as the signed-out Library's stack had no path or destinations to push on.
final class SearchPushTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = true
    }

    @MainActor
    override func tearDown() async throws {
        XCUIDevice.shared.orientation = .portrait
    }

    @MainActor
    func testAResultOpensItsSeriesPageOnEveryTabSignedOut() throws {
        try openAResultOnEveryTab(wide: false)
    }

    @MainActor
    func testAResultOpensItsSeriesPageOnEveryTabSignedOutOpenWide() throws {
        try openAResultOnEveryTab(wide: true)
    }

    @MainActor
    func testAResultAndAMemberOpenOnEveryTabSignedIn() throws {
        try openAResultAndAMemberOnEveryTab(wide: false)
    }

    @MainActor
    func testAResultAndAMemberOpenOnEveryTabSignedInOpenWide() throws {
        try openAResultAndAMemberOnEveryTab(wide: true)
    }

    private let tabs = ["Home", "Discover", "Library"]

    @MainActor
    private func openAResultOnEveryTab(wide: Bool) throws {
        for tab in tabs {
            let app = try launch(.signedOut, wide: wide, tab: tab)
            openSeries(in: app, label: "\(tab), signed out")
            app.terminate()
        }
    }

    @MainActor
    private func openAResultAndAMemberOnEveryTab(wide: Bool) throws {
        for tab in tabs {
            let label = "\(tab), signed in"
            var app = try launch(.signedIn, wide: wide, tab: tab)
            openSeries(in: app, label: label)
            app.terminate()

            app = try launch(.signedIn, wide: wide, tab: tab)
            let field = openSearch(in: app, label: label)
            field.typeText("@nina")
            let member = app.buttons.matching(NSPredicate(format: "label CONTAINS '@nina'")).firstMatch
            XCTAssertTrue(member.waitForExistence(timeout: 10), "no member for @nina (\(label))")
            member.tap()
            XCTAssertTrue(field.waitForNonExistence(timeout: 5), "Search stayed up over the profile (\(label))")
            XCTAssertTrue(
                app.staticTexts.matching(NSPredicate(format: "label CONTAINS[c] 'nina'")).firstMatch.waitForExistence(timeout: 10),
                "nina's profile didn't open (\(label))"
            )
            app.terminate()
        }
    }

    @MainActor
    private func launch(_ start: DemoStart, wide: Bool, tab: String) throws -> XCUIApplication {
        XCUIDevice.shared.orientation = wide ? .landscapeLeft : .portrait
        let app = launchDemo(start, tab: "Home")
        if wide { try turnWide(app) }
        if tab != "Home" { app.buttons[tab].firstMatch.tap() }
        return app
    }

    @MainActor
    private func openSeries(in app: XCUIApplication, label: String) {
        let field = openSearch(in: app, label: label)
        field.typeText("bear")
        let result = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'The Bear'")).firstMatch
        XCTAssertTrue(result.waitForExistence(timeout: 5), "no result for bear (\(label))")
        result.tap()
        XCTAssertTrue(field.waitForNonExistence(timeout: 5), "Search stayed up (\(label))")
        XCTAssertTrue(app.buttons["More actions for The Bear"].waitForExistence(timeout: 10), "the series page didn't open (\(label))")
    }
}
