import Core
import Foundation
import Testing

/// Settings: which rows a viewer sees, where the On tvseri.es rows lead,
/// the server's copy over the bundled defaults, and the one navigation
/// state the three poses share.
@MainActor
struct SettingsTests {
    // MARK: Rows

    /// The server keeps its "Connect streaming services" row for the builds
    /// that open the website there; this build connects services in the app,
    /// so Settings lists its own section and leaves that row out.
    @Test func connectedAppsIsASectionHereAndAWebRowForOlderBuilds() throws {
        let url = try #require(AppConfig.bundled.webLink(.connectedApps)?.url(host: "www.tvseri.es"))
        #expect(url.absoluteString.hasSuffix("/settings/connected-apps"))
        let rows = SettingsRows(signedIn: true, config: .bundled)
        #expect(rows.sections.contains(.connectedApps))
        #expect(!rows.webLinks.contains { $0.kind == .connectedApps })
        let none = AppConfig(settings: AppConfig.Settings(webLinks: []))
        #expect(none.webLink(.connectedApps) == nil)
    }

    @Test func signedInShowsTheAccountsSectionsTheWebRowsAndSignOut() {
        let rows = SettingsRows(signedIn: true, config: .bundled)

        // The web's order: Profile, Streaming services, Connected apps, Your data
        #expect(rows.sections == [.profile, .services, .connectedApps, .yourData, .acknowledgements])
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
        (SettingsWebLink.Kind.connectedApps, "https://www.tvseri.es/settings/connected-apps"),
        (.importHistory, "https://www.tvseri.es/settings/import"),
        (.exportHistory, "https://www.tvseri.es/settings/data"),
    ])
    func eachWebRowOpensItsOwnPage(_ kind: SettingsWebLink.Kind, _ expected: String) throws {
        let link = try #require(AppConfig.bundled.settings.webLinks.first { $0.kind == kind })

        #expect(link.url(host: "www.tvseri.es")?.absoluteString == expected)
    }

    @Test func theBundledCopyIsThePrototypes() {
        let links = AppConfig.bundled.settings.webLinks

        #expect(links.map(\.title) == ["Connect streaming services", "Import from a CSV file", "Export your history"])
        #expect(links.map(\.subtitle) == [
            "Sync what you watch automatically, with the tvseri.es browser extension",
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
          {"id":"connected-apps","title":"Connect a service","subtitle":"Sync it each night","path":"/settings/connected-apps"}
        ]}}
        """#)

        let rows = SettingsRows(signedIn: true, config: config)

        #expect(rows.webLinks.map(\.kind) == [.exportHistory])
        #expect(rows.webLinks.map(\.title) == ["Download your history"])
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

    @Test func atTheRootTheLeadingButtonCloses() {
        let navigation = SettingsNavigation()

        #expect(navigation.leading(split: false) == .close)
        #expect(navigation.leading(split: true) == .close)
        #expect(navigation.page(split: false) == nil)
    }

    @Test func aSectionPushesStackedAndBackReturnsToTheList() {
        var navigation = SettingsNavigation()
        navigation.open(.yourData)

        #expect(navigation.page(split: false) == .section(.yourData))
        #expect(navigation.leading(split: false) == .back)

        navigation.back()

        #expect(navigation.page(split: false) == nil)
        #expect(navigation.leading(split: false) == .close)
    }

    @Test func openWideCloseStaysAndTheListKeepsItsPick() {
        var navigation = SettingsNavigation()
        let sections = SettingsRows(signedIn: true, config: .bundled).sections

        #expect(navigation.shown(in: sections) == .profile)

        navigation.open(.acknowledgements)

        #expect(navigation.leading(split: true) == .close)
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
        #expect(navigation.leading(split: true) == .back)

        navigation.back()

        #expect(navigation.page(split: false) == .section(.acknowledgements))
        #expect(navigation.leading(split: true) == .close)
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
}
