import XCTest

/// A person from a series' cast (PERSON-10DEC, decision 6): the cast & crew
/// sheet closes, the person's page is pushed on the series' stack, and Back
/// returns to the series page, by the bar's Back and by the edge swipe. The
/// demo stack answers every person with Bryan Cranston's page (the contract
/// fixture).
final class PersonJourneyTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    func testACastRowOpensThePersonAndBackReturnsToTheSeries() {
        let (app, name) = openPersonFromCast()
        app.buttons["BackButton"].firstMatch.tap()
        XCTAssertTrue(name.waitForNonExistence(timeout: 5), "Back didn't leave the person page")
        XCTAssertTrue(app.buttons["More actions for Tulsa King"].waitForExistence(timeout: 5), "Back didn't return to the series page")
    }

    @MainActor
    func testTheEdgeSwipeLeavesAPersonOpenedFromTheCast() {
        // Debug's start opens the card; it once reopened as the series page
        // came back under the swipe and locked the stack (10 Dec).
        let (app, name) = openPersonFromCast()
        swipeBack(app)
        XCTAssertTrue(name.waitForNonExistence(timeout: 5), "the edge swipe didn't leave the person page")
        XCTAssertTrue(app.buttons["More actions for Tulsa King"].waitForExistence(timeout: 5), "the edge swipe didn't return to the series page")
    }

    /// The cast card opened by a tap on the page, not Debug's start.
    @MainActor
    func testTheEdgeSwipeLeavesAPersonOpenedFromATappedCastCard() {
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn", "-TVSOpenSeries", "153312"]
        app.launch()
        let cast = app.buttons["All cast and crew, 399 people"].firstMatch
        XCTAssertTrue(cast.waitForExistence(timeout: 20), "no cast on the series page")
        cast.tap()
        let row = app.buttons["cast-person-16483"].firstMatch
        XCTAssertTrue(row.waitForExistence(timeout: 10), "the cast card never showed Sylvester Stallone")
        row.tap()
        let name = app.staticTexts["Bryan Cranston"].firstMatch
        XCTAssertTrue(name.waitForExistence(timeout: 10), "the person page didn't open")
        swipeBack(app)
        XCTAssertTrue(name.waitForNonExistence(timeout: 5), "the edge swipe didn't leave the person page")
    }

    /// A face's "Open person": a push with no overlay up.
    @MainActor
    func testTheEdgeSwipeLeavesAPersonOpenedFromAFacesMenu() {
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn", "-TVSOpenSeries", "153312"]
        app.launch()
        let cast = app.buttons["All cast and crew, 399 people"].firstMatch
        XCTAssertTrue(cast.waitForExistence(timeout: 20), "no cast on the series page")
        // A press at a coordinate doesn't scroll, so bring the faces into the window first.
        let window = app.windows.firstMatch.frame
        for _ in 0..<4 where !window.contains(cast.frame) {
            app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.7))
                .press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.45)))
        }
        cast.coordinate(withNormalizedOffset: CGVector(dx: 0.08, dy: 0.5)).press(forDuration: 1.2)
        let open = app.buttons["Open person"].firstMatch
        XCTAssertTrue(open.waitForExistence(timeout: 5), "no Open person in the face's menu")
        open.tap()
        let name = app.staticTexts["Bryan Cranston"].firstMatch
        XCTAssertTrue(name.waitForExistence(timeout: 10), "the person page didn't open")
        swipeBack(app)
        XCTAssertTrue(name.waitForNonExistence(timeout: 5), "the edge swipe didn't leave the person page")
        // A push straight from the page, no overlay to wait for: one page,
        // not the whole stack replaced.
        XCTAssertTrue(app.buttons["More actions for Tulsa King"].waitForExistence(timeout: 5), "the edge swipe didn't return to the series")
    }

    /// A series in Known for is pushed over the person and stays (11 Dec, on
    /// the Duo: the series appeared without the slide and the person slid
    /// back over it). Back pops exactly one page: the person, then the
    /// series the cast came from. Closed only: held tall needs the inner
    /// display, which only the Device Hub turns on.
    @MainActor
    func testAKnownForSeriesStaysOpenAndBackReturnsToThePerson() {
        let (app, name) = openPersonFromCast()
        let poster = app.buttons["Breaking Bad"].firstMatch
        XCTAssertTrue(poster.scrollOnScreen(in: app), "Known for's Breaking Bad never came into view: \(poster.placement(in: app))")
        poster.tap()

        // Demo answers every series but Tulsa King with The Bear's page.
        let series = app.buttons["More actions for The Bear"]
        XCTAssertTrue(series.waitForExistence(timeout: 5), "the Known for series didn't open")
        stayed(series, over: name, "the series page didn't stay: the person came back over it")

        back(app)
        XCTAssertTrue(name.waitForExistence(timeout: 5), "Back didn't return to the person")
        XCTAssertTrue(series.waitForNonExistence(timeout: 5), "Back didn't leave the series")
        back(app)
        XCTAssertTrue(app.buttons["More actions for Tulsa King"].waitForExistence(timeout: 5), "the second Back didn't return to Tulsa King")
    }

    /// A collaborator is pushed over the person and stays. Every demo person
    /// answers Bryan Cranston's page, so the pushed one is told apart by its
    /// scroll: it opens at the top, where Frequent collaborators is out of
    /// view, while the page it covers was scrolled down to them.
    @MainActor
    func testACollaboratorStaysOpenAndBackReturnsToThePerson() {
        let (app, _) = openPersonFromCast()
        let collaborator = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Aaron Paul'")).firstMatch
        XCTAssertTrue(collaborator.scrollOnScreen(in: app), "Aaron Paul never came into view: \(collaborator.placement(in: app))")
        collaborator.tap()

        let top = app.staticTexts["Bryan Cranston"].firstMatch
        XCTAssertTrue(top.waitForExistence(timeout: 5), "the collaborator's page didn't open")
        sleep(2)
        XCTAssertFalse(collaborator.isOnScreen(in: app), "the collaborator didn't stay: the scrolled-down person came back over it")
        XCTAssertFalse(app.buttons["More actions for Tulsa King"].exists, "the stack fell back to the series")

        back(app)
        XCTAssertTrue(collaborator.waitForExistence(timeout: 5) && collaborator.isOnScreen(in: app), "Back didn't return to the person, as it was scrolled")
        XCTAssertFalse(app.buttons["More actions for Tulsa King"].exists, "Back popped more than one page")
        back(app)
        XCTAssertTrue(app.buttons["More actions for Tulsa King"].waitForExistence(timeout: 5), "the second Back didn't return to Tulsa King")
    }

    /// A family name on a person's page opens theirs on the same stack, and
    /// Back returns one page, whichever tab's stack the person was pushed
    /// on (11 Dec, on the Duo: the spouse's name did nothing). The demo
    /// links Robin Dearden to James Degus's page.
    @MainActor
    func testAFamilyNameOpensTheirPageFromHome() {
        let (app, name) = openPersonFromCast()
        opensTheSpouse(app, over: name, "Home")
        back(app)
        XCTAssertTrue(app.buttons["More actions for Tulsa King"].waitForExistence(timeout: 5), "Home: the second Back didn't return to Tulsa King")
    }

    @MainActor
    func testAFamilyNameOpensTheirPageFromDiscover() {
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn"]
        app.launch()
        let tab = app.buttons["Discover"]
        XCTAssertTrue(tab.waitForExistence(timeout: 30), "no Discover tab")
        tab.tap()
        XCTAssertTrue(app.staticTexts["Duration"].firstMatch.waitForExistence(timeout: 20), "Discover's first section never showed")
        let hbo = app.buttons["HBO"].firstMatch
        XCTAssertTrue(hbo.scrollOnScreen(in: app, steps: 14), "the Network section's HBO never showed: \(hbo.placement(in: app))")
        hbo.tap()
        let poster = app.buttons["The Sopranos"].firstMatch
        XCTAssertTrue(poster.waitForExistence(timeout: 20), "HBO's landing has no The Sopranos")
        poster.tap()
        // Demo answers every series but Tulsa King with The Bear's page.
        let series = app.buttons["More actions for The Bear"].firstMatch
        XCTAssertTrue(series.waitForExistence(timeout: 20), "the series didn't open from Discover")
        let name = openPersonFromSeriesCast(app)
        opensTheSpouse(app, over: name, "Discover")
        back(app)
        XCTAssertTrue(series.waitForExistence(timeout: 5), "Discover: the second Back didn't return to the series")
    }

    @MainActor
    func testAFamilyNameOpensTheirPageFromTheLibrary() {
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn"]
        app.launch()
        XCTAssertTrue(app.buttons["Library"].waitForExistence(timeout: 10))
        app.buttons["Library"].tap()
        app.openLibraryRow("Watching")
        let opened = app.openFirstLibraryTile()
        XCTAssertNotNil(opened, "no series on Watching")
        let page = opened == "Tulsa King" ? "Tulsa King" : "The Bear"
        let watching = app.staticTexts.matching(identifier: "library-page-title").matching(NSPredicate(format: "label == 'Watching'")).firstMatch
        XCTAssertTrue(watching.waitForNonExistence(timeout: 10), "the series didn't open from Watching")
        let series = app.buttons["More actions for \(page)"].firstMatch
        XCTAssertTrue(series.waitForExistence(timeout: 10), "the series didn't open from Watching")
        let name = openPersonFromSeriesCast(app)
        opensTheSpouse(app, over: name, "Library")
        back(app)
        XCTAssertTrue(series.waitForExistence(timeout: 5), "Library: the second Back didn't return to the series")
    }

    /// The series page's Cast & crew card, its first person.
    @MainActor
    private func openPersonFromSeriesCast(_ app: XCUIApplication) -> XCUIElement {
        let cast = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'All cast and crew'")).firstMatch
        XCTAssertTrue(cast.scrollOnScreen(in: app), "no cast on the series: \(cast.placement(in: app))")
        cast.tap()
        let row = app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH 'cast-person-'")).firstMatch
        XCTAssertTrue(row.waitForExistence(timeout: 10), "the cast card showed no one")
        row.tap()
        XCTAssertTrue(row.waitForNonExistence(timeout: 5), "the cast card stayed up over the person")
        let name = app.staticTexts["Bryan Cranston"].firstMatch
        XCTAssertTrue(name.waitForExistence(timeout: 10), "the person page didn't open")
        return name
    }

    /// Taps Robin Dearden: James Degus's page is pushed and stays, and Back
    /// returns to the person it was opened from.
    @MainActor
    private func opensTheSpouse(_ app: XCUIApplication, over person: XCUIElement, _ place: String) {
        let spouse = app.links["Robin Dearden"].firstMatch
        XCTAssertTrue(spouse.waitForExistence(timeout: 10), "\(place): Robin Dearden isn't a link on the person page")
        XCTAssertTrue(spouse.scrollOnScreen(in: app), "\(place): Robin Dearden never came into view: \(spouse.placement(in: app))")
        spouse.tap()
        let degus = app.staticTexts["James Degus"].firstMatch
        XCTAssertTrue(degus.waitForExistence(timeout: 10), "\(place): tapping Robin Dearden opened nothing")
        stayed(degus, over: person, "\(place): the spouse's page didn't stay: the person came back over it")
        back(app)
        XCTAssertTrue(person.waitForExistence(timeout: 5), "\(place): Back didn't return to the person")
        XCTAssertTrue(degus.waitForNonExistence(timeout: 5), "\(place): Back didn't leave the spouse's page")
    }

    /// Holds a moment past the push (the bounce came within 100 ms of it),
    /// then checks the pushed page is still the one up.
    @MainActor
    private func stayed(_ shown: XCUIElement, over covered: XCUIElement, _ message: String) {
        sleep(2)
        XCTAssertTrue(shown.exists, message)
        XCTAssertFalse(covered.exists, message)
    }

    @MainActor
    private func back(_ app: XCUIApplication) {
        let button = app.buttons["BackButton"].firstMatch
        XCTAssertTrue(button.waitForExistence(timeout: 5), "no Back")
        button.tap()
    }

    /// Back as the edge swipe: the vertical bar's Back has no stable label.
    @MainActor
    private func swipeBack(_ app: XCUIApplication) {
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.005, dy: 0.5))
            .press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.9, dy: 0.5)))
    }

    @MainActor
    private func openPersonFromCast() -> (XCUIApplication, XCUIElement) {
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn", "-TVSOpenSeries", "153312", "-TVSOpenSheet", "credits"]
        app.launch()

        // Sylvester Stallone's row in the sheet, not his face on the page.
        let row = app.buttons["cast-person-16483"].firstMatch
        XCTAssertTrue(row.waitForExistence(timeout: 20), "the cast sheet never showed Sylvester Stallone")
        row.tap()

        XCTAssertTrue(row.waitForNonExistence(timeout: 5), "the cast sheet stayed up over the person")
        let name = app.staticTexts["Bryan Cranston"].firstMatch
        XCTAssertTrue(name.waitForExistence(timeout: 10), "the person page didn't open")
        XCTAssertTrue(app.buttons["BackButton"].firstMatch.waitForExistence(timeout: 5), "no Back on the person page")
        return (app, name)
    }

    /// From your Library the same: a series from Watching, a person from
    /// its Cast & crew card (the overlay the bounce came from), a Known for
    /// series over the person stays up, and Back
    /// walks back one page at a time to Watching (11 Dec: every push is one
    /// append to the stack's path, the Library's too).
    @MainActor
    func testFromTheLibraryAKnownForSeriesStaysAndBackWalksBackOneAtATime() {
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn"]
        app.launch()
        XCTAssertTrue(app.buttons["Library"].waitForExistence(timeout: 10))
        app.buttons["Library"].tap()
        app.openLibraryRow("Watching")
        let opened = app.openFirstLibraryTile()
        XCTAssertNotNil(opened, "no series on Watching")
        // Demo answers every series but Tulsa King with The Bear's page.
        let page = opened == "Tulsa King" ? "Tulsa King" : "The Bear"
        // Watching's tile carries the same "More actions for": the page
        // under a push leaves the hierarchy, so its title going tells them apart.
        let watching = app.staticTexts.matching(identifier: "library-page-title").matching(NSPredicate(format: "label == 'Watching'")).firstMatch
        let series = app.buttons["More actions for \(page)"].firstMatch
        XCTAssertTrue(watching.waitForNonExistence(timeout: 10), "the series didn't open from Watching")
        XCTAssertTrue(series.waitForExistence(timeout: 10), "the series didn't open from Watching")

        let cast = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'All cast and crew'")).firstMatch
        XCTAssertTrue(cast.scrollOnScreen(in: app), "no cast on the series: \(cast.placement(in: app))")
        cast.tap()
        let row = app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH 'cast-person-'")).firstMatch
        XCTAssertTrue(row.waitForExistence(timeout: 10), "the cast card showed no one")
        row.tap()
        XCTAssertTrue(row.waitForNonExistence(timeout: 5), "the cast card stayed up over the person")
        let name = app.staticTexts["Bryan Cranston"].firstMatch
        XCTAssertTrue(name.waitForExistence(timeout: 10), "the person page didn't open")

        let poster = app.buttons["Breaking Bad"].firstMatch
        XCTAssertTrue(poster.scrollOnScreen(in: app), "Known for's Breaking Bad never came into view: \(poster.placement(in: app))")
        poster.tap()
        let knownFor = app.buttons["More actions for The Bear"]
        XCTAssertTrue(knownFor.waitForExistence(timeout: 5), "the Known for series didn't open")
        stayed(knownFor, over: name, "the series page didn't stay: the person came back over it")

        back(app)
        XCTAssertTrue(name.waitForExistence(timeout: 5), "Back didn't return to the person")
        back(app)
        XCTAssertTrue(series.waitForExistence(timeout: 5), "the second Back didn't return to the series")
        XCTAssertFalse(name.exists, "the second Back didn't leave the person")
        XCTAssertFalse(watching.exists, "the second Back went past the series")
        back(app)
        XCTAssertTrue(watching.waitForExistence(timeout: 5), "the third Back didn't return to Watching")
    }
}
