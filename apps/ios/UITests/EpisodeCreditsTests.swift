import XCTest

/// The owner's finding (6 Dec): the episode sheet's credits didn't scroll.
/// Tulsa King S04E01 (the demo answers) credits 27 people, more than the
/// credits box holds. The credits are a vertical list in a masked box (the
/// web's `CreditsRoll`): closed it never moves by itself; open wide it rolls
/// until a touch stops it. Either way a finger must scroll it down to the
/// last person, McKenna Quigley Harrington (the last of Starring), and the
/// list must stay where the finger left it.
final class EpisodeCreditsTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    override func tearDown() async throws {
        XCUIDevice.shared.orientation = .portrait
    }

    /// Closed (the outer display held upright): the still scroller.
    @MainActor
    func testAFingerScrollsTheCreditsToTheLastPersonClosed() throws {
        try scrollToTheLastPerson(wide: false)
    }

    /// The wide pose (the closed display on its side lays out wide): the
    /// roll, which the first touch stops.
    @MainActor
    func testAFingerScrollsTheCreditsToTheLastPersonWide() throws {
        try scrollToTheLastPerson(wide: true)
    }

    @MainActor
    private func scrollToTheLastPerson(wide: Bool) throws {
        let pose = wide ? "wide" : "closed"
        XCUIDevice.shared.orientation = wide ? .landscapeLeft : .portrait
        let app = launchDemo(.signedOut, ["-TVSOpenSeries", "153312", "-TVSOpenEpisode", "4:1"])
        if wide { try turnWide(app) }

        let credits = app.descendants(matching: .any)["episode-credits"].firstMatch
        XCTAssertTrue(credits.waitForExistence(timeout: 15), "the episode sheet never showed its credits")
        let first = credits.descendants(matching: .any)["credit-person-16483"].firstMatch
        XCTAssertTrue(first.waitForExistence(timeout: 5), "Sylvester Stallone isn't in the credits")
        let last = credits.descendants(matching: .any)["credit-person-3783745"].firstMatch

        // A first drag stops a roll (and scrolls a still list).
        drag(credits)
        let stopped = settledFrame(of: first)
        Thread.sleep(forTimeInterval: 1.5)
        XCTAssertEqual(first.frame.minY, stopped.minY, accuracy: 1, "the credits moved without a finger")

        // Then drags reach the last person and leave the list there. Each
        // drag's screen goes to the snapshot folder, and the first face's
        // travel into the failure, so a stuck list shows why.
        var travel: [Int] = [Int(first.frame.minY)]
        shoot("credits-\(pose)-0")
        for step in 1...40 where !(last.exists && credits.frame.contains(last.frame)) {
            drag(credits)
            travel.append(Int(first.frame.minY))
            if step % 5 == 0 { shoot("credits-\(pose)-\(step)") }
        }
        XCTAssertTrue(
            last.exists && credits.frame.contains(last.frame),
            "drags never brought the last person into the credits box; box \(credits.frame), first person's y per drag \(travel), last \(last.exists ? "\(last.frame)" : "missing")"
        )
        let resting = settledFrame(of: last)
        Thread.sleep(forTimeInterval: 1.5)
        XCTAssertEqual(last.frame.minY, resting.minY, accuracy: 1, "the credits moved after the last drag")
    }

    /// A slow drag up over the middle of the box, held at the end so it
    /// doesn't fling.
    @MainActor
    private func drag(_ element: XCUIElement) {
        let from = element.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.85))
        let to = element.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.1))
        from.press(forDuration: 0.1, thenDragTo: to, withVelocity: .slow, thenHoldForDuration: 0.3)
    }

    /// The element's frame once the scroll view has come to rest.
    @MainActor
    private func settledFrame(of element: XCUIElement) -> CGRect {
        Thread.sleep(forTimeInterval: 1)
        return element.frame
    }
}
