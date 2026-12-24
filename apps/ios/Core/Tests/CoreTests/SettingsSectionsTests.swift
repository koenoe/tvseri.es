@testable import Core
import Foundation
import Testing

/// Settings' Profile, Streaming services and Your data: the server's answers
/// as the contract holds them, the services shelf's rules (the web's
/// `restOf`, `movesFor`, `servicesLine`), the profile form, and the writes.
@MainActor
struct SettingsSectionsTests {
    private static let decoder = JSONDecoder()

    // MARK: Contract

    @Test func theCountsReadAsTheirNumbers() throws {
        let counts = try decode(SettingsCounts.self, "app/settings-counts/member.json")
        #expect(counts == SettingsCounts(episodes: 5341, series: 227, hours: 2640, firstMarkYear: 2023))

        let partial = try decode(SettingsCounts.self, "app/settings-counts/runtime-failed.json")
        #expect(partial.hours == nil)
        #expect(partial.episodes == 5341)
    }

    @Test func theServicesAnswerReadsAsTheMembersRegionAndOrder() throws {
        let services = try decode(SettingsServices.self, "app/settings-services/member.json")

        #expect(services.region.name == "United Kingdom")
        #expect(services.region.inSentence == "the United Kingdom")
        // detected where the phone is; a picked country is the member's choice
        #expect(services.region.chosen == false)
        let changed = try decode(SettingsServices.self, "app/settings-services/region-changed.json")
        #expect(changed.region.chosen == true)
        #expect(services.selected.map(\.name) == ["Netflix", "BBC iPlayer", "Apple TV+", "Prime Video", "Disney+", "ITVX"])
        #expect(services.selected.first?.connection == "netflix")
        #expect(services.countries.count > 240)
        #expect(services.countries.contains(.init(code: "NL", name: "Netherlands")))
    }

    @Test func eachRowThatCanSyncReadsAsTheServerDecidedIt() throws {
        let sync = try decode(ServicesSync.self, "app/settings-services-sync/synced.json")
        let services = try decode(SettingsServices.self, "app/settings-services/member.json")
        let netflix = try #require(services.selected.first { $0.id == 8 })
        let row = try #require(sync.row(for: netflix))
        // Linked: ↗ to its card, no ×
        #expect(row.card == "netflix")
        #expect(row.manage == "Manage Netflix in Connected apps")
        #expect(row.connect == nil)
        #expect(row.removable == false)
        #expect(row.line?.dot == .receiving)
        // Its day on the device's clock, then the profile
        let last = Date(timeIntervalSince1970: (row.line?.moment?.at ?? 0) / 1000)
        #expect(row.line?.words(now: last, timeZone: .gmt) == "Last sync today · Robin")

        // Disney+, only ever synced by hand, says it in its own words
        let disney = try #require(sync.rows.first { $0.card == "disney" }?.line)
        let synced = Date(timeIntervalSince1970: (disney.moment?.at ?? 0) / 1000)
        #expect(disney.words(now: synced, timeZone: .gmt) == "Last synced today")

        // Plex's too; a service that can't sync has no row
        #expect(sync.rows.first { $0.card == "plex" }?.removable == false)
        let itvx = try #require(services.selected.first { $0.id == 41 })
        #expect(sync.row(for: itvx) == nil)
        #expect(sync.note.link == "connected apps")

        // Not linked: Connect to sync beside ×
        let member = try decode(ServicesSync.self, "app/settings-services-sync/member.json")
        let unlinked = try #require(member.row(for: netflix))
        #expect(unlinked.connect == "Connect to sync")
        #expect(unlinked.removable)
        #expect(unlinked.line == nil)
    }

    @Test func theNoteShowsOnlyWhileAServiceThatCanSyncIsListed() throws {
        var services = try decode(SettingsServices.self, "app/settings-services/member.json")
        #expect(services.showsSyncNote(nil))
        services.selected = services.selected.filter { $0.connection == nil }
        #expect(!services.showsSyncNote(nil))
        // Plex alone: its row says so
        let sync = try decode(ServicesSync.self, "app/settings-services-sync/synced.json")
        let plex = try #require(sync.rows.first { $0.card == "plex" })
        services.selected = [service(plex.id, "Plex")]
        #expect(services.showsSyncNote(sync))
    }

    @Test func aWorkedUsernameHintReadsAsTheServerWordsIt() throws {
        let taken = try decode(UsernameCheck.self, "app/username-check/taken.json")
        #expect(taken == UsernameCheck(canSave: false, message: "tvseri.es/u/avery is taken", tone: .bad))

        let future = try decode(UsernameCheck.self, "app-future/username-check/new-fields.json")
        #expect(future.tone == .unknown)
    }

    @Test func aServicesSaveReadsTheListTheServerKept() throws {
        let result = try decode(ProfileWatchProvidersResult.self, "app/profile-watch-providers/updated.json")

        #expect(result.services.map(\.id) == [8, 337])
    }

    // MARK: The Streaming services line

    @Test func theServicesLineSaysWhereThenWhat() {
        let netflix = service(8, "Netflix")
        let prime = service(9, "Prime Video")

        #expect(ServicesShelf.line(region: nil, services: []) == "Pick your country and services")
        #expect(ServicesShelf.line(region: "United Kingdom", services: []) == "United Kingdom · none picked yet")
        #expect(ServicesShelf.line(region: "United Kingdom", services: [netflix]) == "United Kingdom · Netflix")
        #expect(ServicesShelf.line(region: "United Kingdom", services: [netflix, prime]) == "United Kingdom · 2 services")
        #expect(ServicesShelf.line(region: nil, services: [netflix, prime]) == "2 services")
    }

    // MARK: Popular

    @Test func popularLeavesOutWhatIsPickedUnderAnyOfItsIds() {
        let providers = [service(8, "Netflix", "netflix"), service(1796, "Netflix basic with Ads", "netflix"), service(38, "BBC iPlayer")]

        let popular = ServicesShelf.popular(providers: providers, selected: [service(8, "Netflix", "netflix")], query: "", showAll: false)

        #expect(popular.tiles.map(\.id) == [38])
    }

    // MARK: The same service

    /// The web's `holdsService`: TMDB lists some services under another id
    /// per region, by the same name or as the same connectable service;
    /// Netflix with Ads (no `connection`) is its own pick.
    @Test func aServiceIsTheSameUnderAnotherRegionsID() {
        let primeUK = service(9, "Amazon Prime Video", "prime")
        let primeNL = service(119, "Prime Video", "prime")
        let netflix = service(8, "Netflix", "netflix")
        let withAds = service(1796, "Netflix Standard with Ads")

        #expect(ServicesShelf.holds([primeUK], primeNL))
        #expect(ServicesShelf.holds([service(72, "Videoland")], service(563, "VIDEOLAND")))
        #expect(!ServicesShelf.holds([netflix], withAds))
        #expect(!ServicesShelf.holds([withAds], netflix))
        #expect(!ServicesShelf.holds([service(38, "BBC iPlayer")], service(39, "Now TV")))
        #expect(!ServicesShelf.holds([], netflix))

        let popular = ServicesShelf.popular(providers: [netflix, primeNL], selected: [primeUK], query: "", showAll: false)
        #expect(popular.tiles == [netflix])
    }

    /// The welcome after a move from the UK to the Netherlands: Prime Video
    /// is still picked there, and a tap takes it off, never adds a second.
    @Test func aPickUnderAnotherRegionsIDTogglesAsThatService() {
        let primeUK = service(9, "Amazon Prime Video", "prime")
        let primeNL = service(119, "Prime Video", "prime")
        let netflix = service(8, "Netflix", "netflix")
        let iPlayer = service(38, "BBC iPlayer")

        #expect(ServicesShelf.heldIDs(of: [netflix, primeNL], by: [iPlayer, primeUK]) == [119])
        #expect(ServicesShelf.toggled(primeNL, in: [iPlayer, primeUK]) == [iPlayer])
        #expect(ServicesShelf.toggled(primeNL, in: [primeUK, primeNL]) == [])
        #expect(ServicesShelf.toggled(netflix, in: [iPlayer]) == [iPlayer, netflix])
        #expect(ServicesShelf.leftOut([iPlayer, primeUK], by: [netflix, primeNL]) == [iPlayer])
    }

    /// Whatever two regions list, the picked ones lead and the rest follow,
    /// each in the region's own order and every service once. The welcome
    /// kept the old region's order, so the new one's own services sat last,
    /// under the fold.
    @Test(arguments: UInt64(0)..<100)
    func theLeadKeepsTheRegionsOwnOrder(seed: UInt64) {
        var rng = SeededGenerator(seed: seed)
        let providers = (1...20).map { service($0, "Service \($0)") }.shuffled(using: &rng)
        let picked = Set((1...30).shuffled(using: &rng).prefix(Int.random(in: 0...8, using: &rng)))

        let shown = ServicesShelf.leading(picked, in: providers)

        let lead = shown.prefix { picked.contains($0.id) }
        let rest = shown.dropFirst(lead.count)
        #expect(Array(lead) == providers.filter { picked.contains($0.id) }, "seed \(seed)")
        #expect(Array(rest) == providers.filter { !picked.contains($0.id) }, "seed \(seed)")
    }

    @Test func popularFoldsPastSevenOnlyWhenMoreThanThreeWouldHide() {
        let eleven = (1...11).map { service($0, "Service \($0)") }
        let ten = Array(eleven.prefix(10))

        let folded = ServicesShelf.popular(providers: eleven, selected: [], query: "", showAll: false)
        #expect(folded.tiles.count == 7)
        #expect(folded.fold == .showAll(11))

        let open = ServicesShelf.popular(providers: eleven, selected: [], query: "", showAll: true)
        #expect(open.tiles.count == 11)
        #expect(open.fold == .showFewer)

        let whole = ServicesShelf.popular(providers: ten, selected: [], query: "", showAll: false)
        #expect(whole.tiles.count == 10)
        #expect(whole.fold == .none)
    }

    @Test func aFilterShowsEveryMatchAndNeverFolds() {
        let providers = (1...20).map { service($0, $0 == 5 ? "Sky Go" : "Service \($0)") }

        let sky = ServicesShelf.popular(providers: providers, selected: [], query: "  SKY ", showAll: false)
        #expect(sky.tiles.map(\.name) == ["Sky Go"])
        #expect(sky.fold == .none)

        let none = ServicesShelf.popular(providers: providers, selected: [], query: "zzz", showAll: false)
        #expect(none.tiles.isEmpty)
    }

    // MARK: Moves

    @Test(arguments: [
        (0, 4, [ServicesShelf.Move.down, .bottom]),
        (1, 4, [.up, .down, .bottom]),
        (2, 4, [.top, .up, .down]),
        (3, 4, [.top, .up]),
        (0, 2, [.down]),
        (0, 1, []),
    ])
    func theMoveMenuOffersOnlyWhatMovesIt(_ index: Int, _ count: Int, _ expected: [ServicesShelf.Move]) {
        #expect(ServicesShelf.moves(at: index, count: count) == expected)
    }

    @Test func aMovePutsTheServiceWhereItSays() {
        let list = [service(1, "A"), service(2, "B"), service(3, "C"), service(4, "D")]

        #expect(ServicesShelf.moved(list, from: 2, .top).map(\.id) == [3, 1, 2, 4])
        #expect(ServicesShelf.moved(list, from: 2, .up).map(\.id) == [1, 3, 2, 4])
        #expect(ServicesShelf.moved(list, from: 1, .down).map(\.id) == [1, 3, 2, 4])
        #expect(ServicesShelf.moved(list, from: 0, .bottom).map(\.id) == [2, 3, 4, 1])
    }

    // MARK: Dragging

    /// A dragged row lands where its middle is: past half a row on, it
    /// takes the next place; never off either end.
    @Test(arguments: [
        (2, -129.0, 0), (2, -95.0, 1), (2, -31.0, 2), (2, -33.0, 1),
        (0, 33.0, 1), (0, 500.0, 3), (3, -900.0, 0), (1, 0.0, 1),
    ])
    func aDraggedRowLandsWhereItsMiddleIs(_ from: Int, _ translation: Double, _ expected: Int) {
        #expect(ServicesShelf.dropIndex(from: from, translation: translation, pitch: 64, count: 4) == expected)
    }

    /// The rows it passes step aside by one place: up when it goes down
    /// past them, down when it goes up; the rest stay.
    @Test func theRowsItPassesStepAside() {
        let up = (0..<4).map { ServicesShelf.shift(at: $0, from: 3, to: 1, pitch: 64) }
        #expect(up == [0, 64, 64, 0])
        let down = (0..<4).map { ServicesShelf.shift(at: $0, from: 0, to: 2, pitch: 64) }
        #expect(down == [0, -64, -64, 0])
        let still = (0..<4).map { ServicesShelf.shift(at: $0, from: 2, to: 2, pitch: 64) }
        #expect(still == [0, 0, 0, 0])
    }

    @Test func aDropPutsTheServiceInItsPlace() {
        let list = [service(1, "A"), service(2, "B"), service(3, "C")]

        #expect(ServicesShelf.dropped(list, id: 3, at: 0).map(\.id) == [3, 1, 2])
        #expect(ServicesShelf.dropped(list, id: 1, at: 2).map(\.id) == [2, 3, 1])
        #expect(ServicesShelf.dropped(list, id: 2, at: 1).map(\.id) == [1, 2, 3])
    }

    /// A second at an edge scrolls as far at 120 Hz as at 60 (it went twice
    /// as far, a step a frame), up near the top and down near the bottom.
    @Test(arguments: [(0.0, -600.0), (32, -300), (64, 0), (400, 0), (736, 0), (768, 300), (800, 600)])
    func theEdgeScrollsByTimeNotByFrame(_ finger: Double, _ aSecond: Double) {
        for rate in [60, 120] {
            let scrolled = (0..<rate).reduce(0.0) { sum, _ in
                sum + ServicesShelf.edgeScroll(finger: finger, visible: 800, seconds: 1 / Double(rate))
            }
            #expect(abs(scrolled - aSecond) < 0.001, "\(rate) Hz")
        }
    }

    /// The list may change while a row is up (the server's answer after the
    /// kept one, an earlier save settling, Undo): the drop takes the place
    /// it was over on the list as it is by then, moves no other service,
    /// and never traps. It moved whatever sat at the lifted row's old index.
    @Test(arguments: UInt64(0)..<200)
    func aDropOnAListThatChangedMovesOnlyTheLiftedRow(seed: UInt64) {
        var rng = SeededGenerator(seed: seed)
        let before = (1...Int.random(in: 1...8, using: &rng)).map { service($0, "Service \($0)") }
        let lifted = before.randomElement(using: &rng)!.id
        let to = Int.random(in: 0..<before.count, using: &rng)
        let now = Array((before + [service(20, "New")]).shuffled(using: &rng).prefix(Int.random(in: 0...before.count, using: &rng)))

        let after = ServicesShelf.dropped(now, id: lifted, at: to)

        #expect(after.filter { $0.id != lifted } == now.filter { $0.id != lifted }, "seed \(seed)")
        #expect(Set(after) == Set(now), "seed \(seed)")
        #expect(after.firstIndex { $0.id == lifted } == (now.contains { $0.id == lifted } ? min(to, now.count - 1) : nil), "seed \(seed)")
    }

    // MARK: The profile form

    @Test func theFormIsSavedUntilAFieldDiffers() {
        var draft = ProfileDraft(name: "Alex Example", username: "alex")
        #expect(!draft.isDirty)
        #expect(!draft.canSave(hint: nil))

        draft.name = "Alex"
        #expect(draft.isDirty)
        #expect(draft.canSave(hint: nil))

        draft.revert()
        #expect(draft.name == "Alex Example")
        #expect(!draft.isDirty)
    }

    @Test func aNewUsernameSavesOnlyWhenItsOwnHintAllows() {
        var draft = ProfileDraft(name: "Alex Example", username: "alex")
        draft.username = "avery"
        let taken = UsernameCheck(canSave: false, message: "tvseri.es/u/avery is taken", tone: .bad)
        let free = UsernameCheck(canSave: true, message: "tvseri.es/u/avery is available · your old link stops working", tone: .ok)

        #expect(!draft.canSave(hint: taken))
        #expect(draft.canSave(hint: free))
        // Not checked yet: the server still checks on Save, as the web's form
        #expect(draft.canSave(hint: nil))
    }

    /// The web's `usernameHint`: the saved username is where the profile
    /// is, the moment a rename saves (never "…is available" beside Saved).
    @Test func theSavedUsernameSaysWhereTheProfileIs() {
        var draft = ProfileDraft(name: "Alex Example", username: "alex")
        #expect(draft.localHint(taken: []) == UsernameCheck(canSave: true, message: "Your profile is at tvseri.es/u/alex", tone: .neutral))

        draft.username = "avery"
        #expect(draft.localHint(taken: []) == nil)

        draft.saved(name: "Alex Example", username: "avery")
        #expect(draft.localHint(taken: [])?.message == "Your profile is at tvseri.es/u/avery")
    }

    /// The web's `markTaken`: a 409 on Save says taken even when the
    /// recheck after it fails.
    @Test func aUsernameASaveFoundTakenSaysSo() {
        var draft = ProfileDraft(name: "Alex Example", username: "alex")
        draft.username = "gone"
        let hint = draft.localHint(taken: ["gone"])
        #expect(hint == UsernameCheck(canSave: false, message: "tvseri.es/u/gone is taken", tone: .bad))
        #expect(!draft.canSave(hint: hint))
    }

    // MARK: Writes

    @Test func savingTheProfileSendsBothFieldsAndHoldsTheSavedMember() async throws {
        let (h, model) = try await Harness.signedIn()
        let saved = try Contract.data("app/me/saved.json")
        await h.server.answerAPI { _ in (200, [:], saved) }

        let outcome = await model.saveProfile(name: "Rae Rivers", username: "rae-rivers")

        #expect(outcome == .saved)
        let request = try #require(await h.server.requests.last { $0.httpMethod == "PUT" })
        #expect(request.url?.path() == "/api/app/me")
        #expect(try Self.decoder.decode([String: String].self, from: request.httpBody ?? Data()) == ["name": "Rae Rivers", "username": "rae-rivers"])
        #expect(model.me?.username == "rae-rivers")
        #expect(model.stored(.me)?.username == "rae-rivers")
    }

    @Test(arguments: [(409, AppModel.ProfileSaveOutcome.taken), (400, .invalid), (502, .failed)])
    func aRefusedSaveKeepsTheMember(_ status: Int, _ expected: AppModel.ProfileSaveOutcome) async throws {
        let (h, model) = try await Harness.signedIn()
        await h.server.answerAPI { _ in (status, [:], Data(#"{"error":"Failed"}"#.utf8)) }

        #expect(await model.saveProfile(name: "Alex", username: "avery") == expected)
        #expect(model.me?.username == "alex")
        #expect(model.phase == .signedIn)
    }

    @Test func checkingAUsernameAsksWithTheDraftAndTheSavedOne() async throws {
        let (h, model) = try await Harness.signedIn()
        let saved = try #require(model.me?.username)
        let body = try Contract.data("app/username-check/available.json")
        await h.server.answerAPI { _ in (200, [:], body) }

        let hint = try await model.checkUsername("rae rivers")

        #expect(hint.tone == .ok)
        let request = try #require(await h.server.requests.last)
        #expect(request.url?.path() == "/api/app/me/username-check")
        #expect(Self.query(request) == [
            URLQueryItem(name: "username", value: "rae rivers"),
            URLQueryItem(name: "saved", value: saved),
        ])
    }

    @Test func changingTheRegionSendsItAndTheMemberFollows() async throws {
        let (h, model) = try await Harness.signedIn()
        let changed = try Contract.data("app/settings-services/region-changed.json")
        await h.server.answerAPI { _ in (200, [:], changed) }

        let services = try await model.changeRegion("NL", phoneRegion: "de")

        #expect(services.region.code == "NL")
        let request = try #require(await h.server.requests.last { $0.httpMethod == "PUT" })
        #expect(request.url?.path() == "/api/app/me/region")
        // Where the phone is: the server words the region line by it
        #expect(Self.query(request) == [URLQueryItem(name: "region", value: "DE")])
        #expect(try Self.decoder.decode([String: String].self, from: request.httpBody ?? Data()) == ["region": "NL"])
        #expect(model.me?.region == "NL")
        #expect(model.stored(.settingsServices(region: "DE"))?.region.code == "NL")
    }

    @Test func savingServicesKeepsThePagesListAsTheServerKeptIt() async throws {
        let h = Harness()
        try await h.signIn()
        let page = try Contract.data("app/settings-services/member.json")
        let updated = try Contract.data("app/profile-watch-providers/updated.json")
        await h.server.answerAPI { request in (200, [:], request.httpMethod == "PUT" ? updated : page) }
        let model = h.model()
        _ = try await model.load(.settingsServices(region: "GB"))

        _ = try await model.saveWatchProviders([8, 337], region: "GB")

        #expect(model.stored(.settingsServices(region: "GB"))?.selected.map(\.id) == [8, 337])
        #expect(model.stored(.settingsServices(region: "GB"))?.region.code == "GB")
    }

    @Test func savingServicesSendsThePicksAlone() async throws {
        let h = Harness()
        try await h.signIn()
        let updated = try Contract.data("app/profile-watch-providers/updated.json")
        await h.server.answerAPI { _ in (200, [:], updated) }
        let model = h.model()

        _ = try await model.saveWatchProviders([9001], region: "de")

        let request = try #require(await h.server.requests.last { $0.httpMethod == "PUT" })
        #expect(request.url?.path() == "/api/app/me/watch-providers")
        #expect(Self.query(request) == nil)
    }

    @Test func theCountsAndServicesAreTheMembersOwnScreens() {
        #expect(Screen<SettingsCounts>.settingsCounts.path == "/api/app/me/counts")
        let services = Screen<SettingsServices>.settingsServices(region: "nl")
        #expect(services.path == "/api/app/me/watch-providers")
        #expect(services.queryItems == [URLQueryItem(name: "region", value: "NL")])
        #expect(services.key == "settings-services-NL")
    }

    // Its own answer: the welcome's step reads the services alone and
    // never waits on the member's links
    @Test func theRowsThatCanSyncAreTheirOwnScreen() {
        let sync = Screen<ServicesSync>.servicesSync(region: "nl")
        #expect(sync.path == "/api/app/me/watch-providers/sync")
        #expect(sync.queryItems == [URLQueryItem(name: "region", value: "NL")])
        #expect(sync.key == "settings-services-sync-NL")
    }

    // MARK: Helpers

    private static func query(_ request: URLRequest) -> [URLQueryItem]? {
        request.url.flatMap { URLComponents(url: $0, resolvingAgainstBaseURL: false)?.queryItems }
    }

    private func service(_ id: Int, _ name: String, _ connection: String? = nil) -> StreamingService {
        StreamingService(connection: connection, id: id, logo: "", name: name)
    }

    private func decode<T: Decodable>(_ type: T.Type, _ path: String) throws -> T {
        try Self.decoder.decode(type, from: Contract.data(path))
    }
}
