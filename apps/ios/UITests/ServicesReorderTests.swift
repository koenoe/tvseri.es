import XCTest

/// Settings → Streaming services reorders by dragging, as the web's list:
/// from the grip at once, and by a touch and hold anywhere on the row. Each
/// drag takes service 3 above service 1; the rows then read in the new
/// order with their places renumbered. Closed it runs in the bottom card,
/// open wide in the full-width panel (skipped on a simulator that won't
/// turn); held tall (the system sheet) needs an unfolded Duo, which the
/// simulator can't be.
final class ServicesReorderTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    func testTheGripDragsAtOnceInTheClosedCard() throws {
        try dragThreeAboveOne(wide: false, from: .grip)
    }

    @MainActor
    func testALongPressLiftsTheRowInTheClosedCard() throws {
        try dragThreeAboveOne(wide: false, from: .row)
    }

    @MainActor
    func testTheGripDragsAtOnceInTheWidePanel() throws {
        try dragThreeAboveOne(wide: true, from: .grip)
    }

    @MainActor
    func testALongPressLiftsTheRowInTheWidePanel() throws {
        try dragThreeAboveOne(wide: true, from: .row)
    }

    // MARK: - Journey

    private enum Start: String { case grip, row }

    @MainActor
    private func dragThreeAboveOne(wide: Bool, from start: Start) throws {
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn"]
        app.launch()
        if wide { try turnWide(app) }
        defer { XCUIDevice.shared.orientation = .portrait }
        openServices(app)
        // The demo member's services: Netflix, Apple TV, BBC iPlayer.
        expectOrder(["Netflix", "Apple TV", "BBC iPlayer"], in: app, "before the drag")

        // Clear of the home indicator: a press there would leave the app.
        clear(row(3, "BBC iPlayer", in: app), in: app)
        let target = row(1, "Netflix", in: app).coordinate(withNormalizedOffset: CGVector(dx: 0.55, dy: 0.15))
        switch start {
        case .grip:
            // The web's handle: a drag from it moves the row at once.
            grip(of: row(3, "BBC iPlayer", in: app))
                .press(forDuration: 0.1, thenDragTo: target, withVelocity: .slow, thenHoldForDuration: 0.4)
        case .row:
            // Anywhere on the row: a long press lifts it, then it follows.
            row(3, "BBC iPlayer", in: app).coordinate(withNormalizedOffset: CGVector(dx: 0.55, dy: 0.5))
                .press(forDuration: 1.0, thenDragTo: target, withVelocity: .slow, thenHoldForDuration: 0.4)
        }
        expectOrder(["BBC iPlayer", "Netflix", "Apple TV"], in: app, "after the drag from the \(start.rawValue)")
        // A reorder saves without a toast, as the web's.
        XCTAssertFalse(app.buttons["Undo"].waitForExistence(timeout: 1), "a reorder showed a toast")
        try save(app, as: "services-reorder-\(start.rawValue)-\(wide ? "wide" : "closed")")
    }

    /// A slow drag from the grip lands one place up, without the row's own
    /// hold joining in; the place opens the Move menu; × still removes.
    @MainActor
    func testOnePlaceTheMoveMenuAndRemove() throws {
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn"]
        app.launch()
        openServices(app)
        clear(row(3, "BBC iPlayer", in: app), in: app)
        // The drop lands well inside the page: a finger resting within 64
        // points of its top edge scrolls the page (`ServiceDragGesture`),
        // and the 0.8 s hold there carried the row a place further.
        clearOfTheTop(row(2, "Apple TV", in: app), in: app)

        let second = row(2, "Apple TV", in: app).coordinate(withNormalizedOffset: CGVector(dx: 0.55, dy: 0.3))
        grip(of: row(3, "BBC iPlayer", in: app))
            .press(forDuration: 0.1, thenDragTo: second, withVelocity: .slow, thenHoldForDuration: 0.8)
        expectOrder(["Netflix", "BBC iPlayer", "Apple TV"], in: app, "after a one-place drag")

        app.buttons["Move Netflix"].tap()
        let bottom = app.buttons["Move to bottom"]
        XCTAssertTrue(bottom.waitForExistence(timeout: 5), "the place opened no Move menu")
        bottom.tap()
        expectOrder(["BBC iPlayer", "Apple TV", "Netflix"], in: app, "after Move to bottom")

        app.buttons["Remove Apple TV"].tap()
        expectOrder(["BBC iPlayer", "Netflix"], in: app, "after removing Apple TV")
        XCTAssertFalse(row(3, "Apple TV", in: app).exists, "Apple TV stayed")
    }

    /// A swipe that moves at once over the rows scrolls the page, and
    /// leaves the order as it was.
    @MainActor
    func testASwipeOverTheRowsStillScrolls() throws {
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn"]
        app.launch()
        openServices(app)
        clear(row(3, "BBC iPlayer", in: app), in: app)
        let first = row(1, "Netflix", in: app)
        let before = first.frame.minY
        row(2, "Apple TV", in: app).coordinate(withNormalizedOffset: CGVector(dx: 0.55, dy: 0.5))
            .press(forDuration: 0.05, thenDragTo: first.coordinate(withNormalizedOffset: CGVector(dx: 0.55, dy: -2)), withVelocity: .default, thenHoldForDuration: 0.3)
        first.settle()
        XCTAssertLessThan(first.frame.minY, before - 40, "the page didn't scroll under the swipe")
        expectOrder(["Netflix", "Apple TV", "BBC iPlayer"], in: app, "after the swipe")
    }

    /// A list longer than the card scrolls while a row is held at its top
    /// edge: the last of ten services reaches the first place.
    @MainActor
    func testAHeldRowScrollsTheListAtItsEdge() throws {
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn"]
        app.launch()
        openServices(app)
        let added = ["Amazon Prime Video", "Disney Plus", "ITVX", "Channel 4", "NOW", "Sky Go", "Paramount Plus"]
        for name in added {
            let add = app.buttons["Add \(name)"]
            // The popular grid builds its tiles as they come into view.
            XCTAssertTrue(add.scrollOnScreen(in: app), "no Add \(name): \(add.placement(in: app))")
            add.tap()
            XCTAssertTrue(row(3 + added.firstIndex(of: name)! + 1, name, in: app).waitForExistence(timeout: 5), "\(name) wasn't added")
        }
        let last = row(10, "Paramount Plus", in: app)
        XCTAssertTrue(last.scrollOnScreen(in: app), "the tenth row never came into view: \(last.placement(in: app))")
        clear(last, in: app)
        // The pushed page's header: ‹ Back where the list has ×.
        let back = app.buttons["Back"].firstMatch
        XCTAssertLessThan(row(1, "Netflix", in: app).frame.minY, back.frame.maxY, "the list fits the card: nothing to scroll")

        // Rest the finger just under the header: the list scrolls up to it.
        let edge = back.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).withOffset(CGVector(dx: 160, dy: 44))
        grip(of: last).press(forDuration: 0.1, thenDragTo: edge, withVelocity: .slow, thenHoldForDuration: 4)
        expectOrder(["Paramount Plus", "Netflix", "Apple TV"], in: app, "after holding at the edge")
    }

    @MainActor
    private func openServices(_ app: XCUIApplication) {
        XCTAssertTrue(app.buttons["Library"].waitForExistence(timeout: 30))
        app.buttons["Library"].tap()
        let gear = app.buttons["Settings"]
        XCTAssertTrue(gear.waitForExistence(timeout: 10))
        gear.tap()
        let section = app.buttons["Streaming services"].firstMatch
        XCTAssertTrue(section.waitForExistence(timeout: 10), "Settings has no Streaming services")
        section.tap()
        XCTAssertTrue(row(1, "Netflix", in: app).waitForExistence(timeout: 10), "the member's services never came")
    }

    // MARK: - Rows

    /// A row reads "<place>. <name>" to VoiceOver.
    @MainActor
    private func row(_ place: Int, _ name: String, in app: XCUIApplication) -> XCUIElement {
        app.descendants(matching: .any)
            .matching(NSPredicate(format: "label == %@", "\(place). \(name)"))
            .firstMatch
    }

    /// Scrolls the page until `element` sits in the window's top two
    /// thirds, dragging down the margin beside the rows.
    @MainActor
    private func clear(_ element: XCUIElement, in app: XCUIApplication) {
        let window = app.windows.firstMatch.frame
        let limit = window.height * 2 / 3
        for _ in 0..<4 where element.frame.maxY > limit {
            let distance = min(element.frame.maxY - limit + 24, window.height / 3)
            let x = element.frame.minX - 12
            let origin = app.coordinate(withNormalizedOffset: .zero)
            origin.withOffset(CGVector(dx: x, dy: limit))
                .press(forDuration: 0.05, thenDragTo: origin.withOffset(CGVector(dx: x, dy: limit - distance)), withVelocity: .default, thenHoldForDuration: 0.3)
            element.settle()
        }
        XCTAssertLessThanOrEqual(element.frame.maxY, limit, "\(element.label) stayed low: \(element.placement(in: app))")
    }

    /// Scrolls the page back until `element` sits clear of the drag's
    /// autoscroll band (64 points inside the top of the page's scroll view)
    /// with room to spare, dragging the margin beside the rows.
    @MainActor
    private func clearOfTheTop(_ element: XCUIElement, in app: XCUIApplication) {
        let center = CGPoint(x: element.frame.midX, y: element.frame.midY)
        let page = app.scrollViews.allElementsBoundByIndex
            .filter { $0.frame.contains(center) }
            .min { $0.frame.height < $1.frame.height }
        let top = max(page?.frame.minY ?? 0, 0) + 64 + 32
        for _ in 0..<4 where element.frame.minY < top {
            let distance = top - element.frame.minY + 16
            let x = element.frame.minX - 12
            let y = element.frame.midY
            let origin = app.coordinate(withNormalizedOffset: .zero)
            origin.withOffset(CGVector(dx: x, dy: y))
                .press(forDuration: 0.05, thenDragTo: origin.withOffset(CGVector(dx: x, dy: y + distance)), withVelocity: .default, thenHoldForDuration: 0.3)
            element.settle()
        }
        XCTAssertGreaterThanOrEqual(element.frame.minY, top, "\(element.label) stayed high: \(element.placement(in: app))")
    }

    /// The grip: the row's leading 30 points (hidden from VoiceOver, whose
    /// moves are the row's actions).
    @MainActor
    private func grip(of row: XCUIElement) -> XCUICoordinate {
        row.coordinate(withNormalizedOffset: CGVector(dx: 0, dy: 0.5)).withOffset(CGVector(dx: 18, dy: 0))
    }

    /// Every row in its place, numbered from 1, and drawn top to bottom.
    @MainActor
    private func expectOrder(_ names: [String], in app: XCUIApplication, _ moment: String, file: StaticString = #filePath, line: UInt = #line) {
        // The rows as they read, for a failure's message.
        let shown = { app.descendants(matching: .any)
            .matching(NSPredicate(format: "label MATCHES %@", "^[0-9]+\\. .+"))
            .allElementsBoundByIndex.map(\.label) }
        var lastY = -CGFloat.infinity
        for (index, name) in names.enumerated() {
            let element = row(index + 1, name, in: app)
            XCTAssertTrue(element.waitForExistence(timeout: 5), "\(moment): no row “\(index + 1). \(name)” in \(shown())", file: file, line: line)
            XCTAssertGreaterThan(element.frame.midY, lastY, "\(moment): “\(name)” isn't below the row before it", file: file, line: line)
            lastY = element.frame.midY
        }
    }

    @MainActor
    private func save(_ app: XCUIApplication, as name: String) throws {
        let shot = XCUIScreen.main.screenshot()
        let attachment = XCTAttachment(screenshot: shot)
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
        if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
            try shot.pngRepresentation.write(to: URL(filePath: folder).appending(path: "\(name).png"))
        }
    }
}
