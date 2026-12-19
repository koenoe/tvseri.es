import Core
import Foundation
import Testing

/// Settings: which rows a viewer sees, where the On tvseri.es rows lead,
/// the server's copy over the bundled defaults, and the one navigation
/// state the three poses share.
@MainActor
struct SettingsTests {
    // MARK: Rows

    /// Connecting a service is the app's own page now, never a web row:
    /// a stored record that still names the row leaves it out.
    @Test func connectedAppsIsASectionNotAWebRow() throws {
        let config = try decode(#"""
        {"settings":{"webLinks":[
          {"id":"connected-apps","title":"Connect streaming services","subtitle":"","path":"/settings/connected-apps"},
          {"id":"import","title":"Import","subtitle":"","path":"/settings/import"}
        ]}}
        """#)

        let rows = SettingsRows(signedIn: true, config: config)

        #expect(rows.sections.contains(.connectedApps))
        #expect(rows.webLinks.map(\.kind) == [.importHistory])
    }

    @Test func signedInShowsTheAccountsSectionsTheWebRowsAndSignOut() {
        let rows = SettingsRows(signedIn: true, config: .bundled)

        #expect(rows.sections == [.profile, .passkeys, .services, .connectedApps, .yourData, .acknowledgements])
        #expect(rows.webLinks.map(\.kind) == [.importHistory, .exportHistory])
        #expect(rows.showsSignOut)
        #expect(!rows.showsSignIn)
    }

    @Test func signedOutHidesTheWebRowsAndEverythingOfTheAccount() {
        let rows = SettingsRows(signedIn: false, config: .bundled)

        #expect(rows.sections == [.acknowledgements])
        #expect(rows.webLinks.isEmpty)
        #expect(!rows.showsSignOut)
        #expect(rows.showsSignIn)
    }

    // MARK: Where the web rows lead

    @Test(arguments: [
        (SettingsWebLink.Kind.importHistory, "https://www.tvseri.es/settings/import"),
        (.exportHistory, "https://www.tvseri.es/settings/data"),
    ])
    func eachWebRowOpensItsOwnPage(_ kind: SettingsWebLink.Kind, _ expected: String) throws {
        let link = try #require(AppConfig.bundled.settings.webLinks.first { $0.kind == kind })

        #expect(link.url(host: "www.tvseri.es")?.absoluteString == expected)
    }

    @Test func theBundledCopyIsThePrototypes() {
        let links = AppConfig.bundled.settings.webLinks

        #expect(links.map(\.title) == ["Import from a CSV file", "Export your history"])
        #expect(links.map(\.subtitle) == [
            "Bring your watch history in",
            "Download everything you\u{2019}ve tracked",
        ])
    }

    @Test(arguments: ["https://evil.example/x", "//evil.example/x", "settings/import", "", "/\\evil.example", "/\t/evil.example", "/settings /import"])
    func aLinkThatIsntAPathOnTheSiteLeadsNowhere(_ path: String) {
        let link = SettingsWebLink(kind: .importHistory, title: "Import", subtitle: "", path: path)

        #expect(link.url(host: "www.tvseri.es") == nil)
    }

    // MARK: Server copy over the bundled defaults

    @Test func theServersCopyAndOrderWin() throws {
        let config = try decode(#"""
        {"settings":{"webLinks":[
          {"id":"export","title":"Download your history","subtitle":"A CSV of every mark","path":"/settings/data"},
          {"id":"import","title":"Bring it in","subtitle":"A CSV file","path":"/settings/import"}
        ]}}
        """#)

        let rows = SettingsRows(signedIn: true, config: config)

        #expect(rows.webLinks.map(\.kind) == [.exportHistory, .importHistory])
        #expect(rows.webLinks.map(\.title) == ["Download your history", "Bring it in"])
    }

    @Test func aRowTheServerDoesntKnowOrALinkOffTheSiteFallsBack() throws {
        let config = try decode(#"""
        {"settings":{"webLinks":[
          {"id":"later-kind","title":"New","subtitle":"","path":"/settings/new"},
          {"id":"import","title":"Import","subtitle":"Bring it in","path":"https://elsewhere.example/import"}
        ]}}
        """#)

        let rows = SettingsRows(signedIn: true, config: config)

        // The unknown kind has no icon in this build: left out. The bad link
        // keeps the server's place but takes the bundled row.
        #expect(rows.webLinks.count == 1)
        #expect(rows.webLinks.first == AppConfig.bundled.settings.webLinks.first { $0.kind == .importHistory })
    }

    @Test func anAnswerWithoutSettingsKeepsTheBundledRows() throws {
        let config = try decode(#"{"builds":{"ios":{"minimum":1,"recommended":1}}}"#)

        #expect(config == .bundled)
    }

    @Test func theModelKeepsTheServersConfigAndTheBundledOneWhenItFails() async throws {
        let h = Harness()
        await h.server.answerAPI { request in
            guard request.url?.path == "/api/app/config" else { return (404, [:], Data()) }
            let body = #"{"settings":{"webLinks":[{"id":"import","title":"Import a file","subtitle":"CSV","path":"/settings/import"}]}}"#
            return (200, ["Content-Type": "application/json"], Data(body.utf8))
        }
        let model = h.model()
        #expect(model.config == .bundled)

        await model.refreshConfig()
        #expect(model.config.settings.webLinks.map(\.title) == ["Import a file"])

        await h.server.failAPI(with: URLError(.notConnectedToInternet))
        await model.refreshConfig()
        #expect(model.config.settings.webLinks.map(\.title) == ["Import a file"])
    }

    @Test func theBundledConfigIsTheServersDefault() throws {
        let file = Contract.root.appending(path: "app/config/default.json")
        let contractDefault = try JSONDecoder().decode(AppConfig.self, from: Data(contentsOf: file))

        #expect(contractDefault == .bundled)
    }

    @Test(arguments: ["app", "app-future"])
    func everyConfigFixtureDecodes(_ generation: String) throws {
        for file in try Contract.files(generation, "config") {
            #expect(throws: Never.self, "\(generation)/config/\(file.lastPathComponent)") {
                try JSONDecoder().decode(AppConfig.self, from: Data(contentsOf: file))
            }
        }
    }

    // MARK: Navigation

    @Test func atTheListBackLeavesSettings() {
        let navigation = SettingsNavigation()

        #expect(!navigation.goesBack(split: false))
        #expect(!navigation.goesBack(split: true))
        #expect(navigation.page(split: false) == nil)
    }

    /// An opened pass stands over Connected apps, which stays under it
    /// stacked; Back puts it away in either pose
    @Test func aPassPagePushesOverConnectedApps() {
        var navigation = SettingsNavigation()
        navigation.openPass("netflix")
        #expect(navigation.page(split: false) == .section(.connectedApps))
        #expect(navigation.pass == "netflix")
        #expect(navigation.page(split: true) == .section(.connectedApps))
        // Open wide only its movement says when the bar is its own
        #expect(navigation.goesBack(split: false) && !navigation.goesBack(split: true))
        navigation.back()
        #expect(navigation.pass == nil)
        #expect(navigation.page(split: false) == .section(.connectedApps))
        navigation.openPass("netflix")
        navigation.open(.profile)
        #expect(navigation.page(split: false) == .section(.profile))
        #expect(navigation.pass == nil)
    }

    @Test func aSectionPushesStackedAndBackReturnsToTheList() {
        var navigation = SettingsNavigation()
        navigation.open(.yourData)

        #expect(navigation.page(split: false) == .section(.yourData))
        #expect(navigation.goesBack(split: false))

        navigation.back()

        #expect(navigation.page(split: false) == nil)
        #expect(!navigation.goesBack(split: false))
    }

    @Test func openWideASectionIsNoStepAndTheListKeepsItsPick() {
        var navigation = SettingsNavigation()
        let sections = SettingsRows(signedIn: true, config: .bundled).sections

        #expect(navigation.shown(in: sections) == .profile)

        navigation.open(.acknowledgements)

        #expect(!navigation.goesBack(split: true))
        #expect(navigation.shown(in: sections) == .acknowledgements)
    }

    @Test func aPickTheViewerCantSeeFallsBackToTheFirstSection() {
        var navigation = SettingsNavigation()
        navigation.open(.yourData)

        #expect(navigation.shown(in: [.acknowledgements]) == .acknowledgements)
    }

    @Test func aLicenceStacksOnAcknowledgementsInEveryPose() {
        var navigation = SettingsNavigation()
        navigation.open(.acknowledgements)
        navigation.openLicence("Inter")

        #expect(navigation.page(split: false) == .licence("Inter"))
        #expect(navigation.licence == "Inter")
        #expect(navigation.goesBack(split: true))

        navigation.back()

        #expect(navigation.page(split: false) == .section(.acknowledgements))
        #expect(!navigation.goesBack(split: true))
    }

    /// Home's sync note asks for a card; the list's own row asks for none
    @Test func aCardAskedForOpensConnectedAppsOnIt() {
        var navigation = SettingsNavigation()
        navigation.openConnectedApp("bbc")
        #expect(navigation.page(split: false) == .section(.connectedApps))
        #expect(navigation.askedApp == "bbc")

        navigation.open(.connectedApps)
        #expect(navigation.askedApp == nil)
    }

    @Test func howItWorksStacksOnConnectedAppsInEveryPose() {
        var navigation = SettingsNavigation()
        navigation.openHowItWorks()

        #expect(navigation.page(split: false) == .howItWorks)
        #expect(navigation.page(split: true) == .howItWorks)
        #expect(navigation.goesBack(split: true))

        navigation.back()

        #expect(navigation.page(split: false) == .section(.connectedApps))
        #expect(!navigation.goesBack(split: true))

        // Another section leaves it
        navigation.openHowItWorks()
        navigation.open(.profile)
        #expect(navigation.page(split: false) == .section(.profile))
    }

    @Test func foldingKeepsWhereTheViewerWas() {
        var navigation = SettingsNavigation()
        // Picked open wide, then folded: the same section, pushed.
        navigation.open(.acknowledgements)

        #expect(navigation.page(split: false) == .section(.acknowledgements))
    }

    private func decode(_ json: String) throws -> AppConfig {
        try JSONDecoder().decode(AppConfig.self, from: Data(json.utf8))
    }

    /// Open wide, the list shows on every opening and only its button
    /// moves it; a section picked or a step back leaves it as it is
    @Test func theSidebarOpensShownAndOnlyItsButtonMovesIt() {
        var navigation = SettingsNavigation()
        #expect(!navigation.sidebarHidden)
        navigation.toggleSidebar()
        navigation.open(.connectedApps)
        navigation.back()
        #expect(navigation.sidebarHidden)
        navigation.toggleSidebar()
        #expect(!navigation.sidebarHidden)
        #expect(!SettingsNavigation().sidebarHidden)
    }
}
