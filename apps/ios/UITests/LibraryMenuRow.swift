import XCTest

extension XCUIApplication {
    /// A row of the Library's menu: where the menu isn't showing (closed and
    /// held tall, or open wide put away) the menu button brings it first.
    @MainActor
    func openLibraryRow(_ title: String) {
        tapInLibraryMenu(buttons.matching(NSPredicate(format: "label BEGINSWITH %@", title)).firstMatch, named: title)
    }

    /// The identity at the menu's head: the way to the landing (owner,
    /// 10 Dec: no Overview row).
    @MainActor
    func openLibraryLanding() {
        tapInLibraryMenu(buttons["library-landing"].firstMatch, named: "landing")
    }

    /// Your Settings: at the menu card's top trailing corner, level with the
    /// menu button, there while the menu shows.
    @MainActor
    func openLibrarySettings() {
        tapInLibraryMenu(buttons["library-settings"].firstMatch, named: "Settings")
    }

    /// Opens the first series on a Library page from its poster: the tile's
    /// link exposes no label of its own, so it's the unlabelled button its
    /// "More actions for …" sits on. Returns the title, or nil if the page
    /// shows no tile.
    @MainActor
    func openFirstLibraryTile() -> String? {
        let more = buttons.matching(NSPredicate(format: "label BEGINSWITH 'More actions for '")).firstMatch
        guard more.waitForExistence(timeout: 10) else { return nil }
        let title = String(more.label.dropFirst("More actions for ".count))
        let corner = CGPoint(x: more.frame.midX, y: more.frame.midY)
        let posters = buttons.matching(NSPredicate(format: "label == ''")).allElementsBoundByIndex
        guard let poster = posters.first(where: { $0.frame.contains(corner) && $0.frame.width > 100 }) else { return nil }
        poster.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.6)).tap()
        return title
    }

    @MainActor
    private func tapInLibraryMenu(_ target: XCUIElement, named name: String) {
        if !(target.exists && target.isHittable) {
            let toggle = buttons["side-panel-toggle"].firstMatch
            if toggle.waitForExistence(timeout: 5) { toggle.tap() }
        }
        XCTAssertTrue(target.waitForExistence(timeout: 10), "the Library's menu has no \(name)")
        target.scrollOnScreen(in: self)
        target.tap()
    }
}
