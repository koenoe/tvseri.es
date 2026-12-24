import XCTest

/// A long press on a series tile opens its menu over the lifted tile
/// (Overlays · Context menu board; the lists are `SeriesMenu`'s, owner
/// 12 Dec). Signed out a discovery tile offers Sign in to track and Share;
/// Up next leads with its step and Open Remote, and no title wraps at the
/// default type size.
final class ContextMenuTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    func testALongPressOnAPosterListsTheSignedOutKeys() throws {
        XCUIDevice.shared.orientation = .portrait
        let app = launchDemo(.signedOut, tab: "Home")
        let tile = app.buttons["VisionQuest"]
        XCTAssertTrue(tile.scrollOnScreen(in: app), "the Top Picks poster never came into view: \(tile.placement(in: app))")

        tile.press(forDuration: 1.2)

        for key in ["Sign in to track", "Share"] {
            XCTAssertTrue(app.buttons[key].waitForExistence(timeout: 3), "the menu has no “\(key)”")
        }
        shoot("context-menu-signed-out-poster")
    }

    /// Up next's menu: its step, Open Remote and Share, none of the
    /// Remote's own keys; Open Remote opens the Remote as the menu goes.
    @MainActor
    func testOpenRemoteFromTheUpNextMenuOpensTheRemote() throws {
        let app = longPressUpNext()
        for key in ["Open Remote", "Share"] {
            XCTAssertTrue(app.buttons[key].waitForExistence(timeout: 3), "the card's menu has no “\(key)”")
        }
        for gone in ["Edit watch history", "Stop watching", "Snooze 3 months"] {
            XCTAssertFalse(app.buttons[gone].exists, "the card's menu still has “\(gone)”")
        }
        shoot("context-menu-up-next")

        app.buttons["Open Remote"].tap()
        // The Remote's own key, which the menu no longer has.
        XCTAssertTrue(app.buttons["Edit watch history"].waitForExistence(timeout: 5), "the Remote never opened from the menu")
    }

    /// Discover keeps no toast of its own: a write from its menu that fails
    /// (the demo's every mark does) says so in the shell's.
    @MainActor
    func testAFailedWriteFromDiscoversMenuSaysSo() {
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn"]
        app.launch()
        let tab = app.buttons["Discover"]
        XCTAssertTrue(tab.waitForExistence(timeout: 30), "no Discover tab")
        tab.tap()
        let tile = app.buttons["Breaking Bad"].firstMatch
        XCTAssertTrue(tile.waitForExistence(timeout: 20), "Discover never showed its favourites")
        XCTAssertTrue(tile.scrollOnScreen(in: app), "Breaking Bad never came into view: \(tile.placement(in: app))")

        tile.press(forDuration: 1.2)
        let key = app.descendants(matching: .any).matching(NSPredicate(format: "label == 'Favourite'")).firstMatch
        XCTAssertTrue(key.waitForExistence(timeout: 3), "the menu has no Favourite")
        key.tap()
        XCTAssertTrue(app.buttons["Try again"].waitForExistence(timeout: 8), "the failed write said nothing")
    }

    /// Every key's title on one line at the default type size: a key
    /// without a second line is as tall as Share, which can't wrap; the
    /// mark adds only its one-line second line (a wrapped title would add a
    /// whole body line more).
    @MainActor
    func testEveryTitleIsOneLineAtTheDefaultTypeSize() throws {
        let app = longPressUpNext()
        let share = app.buttons["Share"]
        XCTAssertTrue(share.waitForExistence(timeout: 3), "the card's menu has no Share")
        let oneLine = share.frame.height
        continueAfterFailure = true
        for title in ["Open Remote", "Favourite", "Watching again"] {
            let key = app.descendants(matching: .any).matching(NSPredicate(format: "label == %@ AND elementType != %d", title, XCUIElement.ElementType.staticText.rawValue)).firstMatch
            guard key.exists else { continue }
            print("menu title “\(title)”: \(key.frame), Share's \(share.frame)")
            XCTAssertEqual(key.frame.height, oneLine, accuracy: 1, "“\(title)” wraps")
        }
        let mark = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Mark watched'")).firstMatch
        XCTAssertTrue(mark.exists, "the card's menu has no Mark watched")
        print("menu title “\(mark.label)”: \(mark.frame), Share's \(share.frame)")
        XCTAssertLessThan(mark.frame.height, oneLine + 26, "“Mark watched” wraps")
        // Its second line names the episode, inside the menu.
        let line = app.staticTexts.matching(NSPredicate(format: "label MATCHES %@", "S[0-9]+E[0-9]+( · .+)?")).allElementsBoundByIndex
            .first { $0.frame.minY >= mark.frame.minY && $0.frame.maxY <= mark.frame.maxY + 1 }
        let named = mark.label.range(of: #"S\d+E\d+"#, options: .regularExpression) != nil
        XCTAssertTrue(line != nil || named, "“Mark watched” has no episode line: \(mark.label)")
    }

    /// Home's Continue watching card, held down: the first ⋯ on Home names
    /// its series, and the card is the button its label starts with (the
    /// landing has no Up next since 11 Dec: Home owns it).
    @MainActor
    private func longPressUpNext(arguments: [String] = []) -> XCUIApplication {
        XCUIDevice.shared.orientation = .portrait
        let app = launchDemo(.signedIn, arguments)
        XCTAssertTrue(app.staticTexts["Continue watching"].waitForExistence(timeout: 10), "Home has no Continue watching")
        let more = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'More actions for '")).firstMatch
        XCTAssertTrue(more.waitForExistence(timeout: 10), "Continue watching has no card")
        let series = String(more.label.dropFirst("More actions for ".count))
        let card = app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "\(series), ")).firstMatch
        XCTAssertTrue(card.scrollOnScreen(in: app), "the \(series) card never came into view: \(card.placement(in: app))")
        card.press(forDuration: 1.2)
        return app
    }
}
