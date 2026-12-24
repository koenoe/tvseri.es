@testable import Core
import Foundation
import Testing

/// Settings' Streaming services and the welcome's services step save
/// through one editor. Once every save has answered the page shows what the
/// server holds: the latest successful save's list, or the one before them
/// all when every save failed.
@MainActor
struct ServicesEditorTests {
    @MainActor
    final class Page: ServicesPageHolding {
        var services: SettingsServices?
        init(_ services: SettingsServices?) { self.services = services }
    }

    /// Writes the test answers by hand, in any order.
    @MainActor
    final class Server {
        private(set) var pendingServices: [(ids: [Int], answer: CheckedContinuation<Result<[StreamingService], LoadError>, Never>)] = []
        private(set) var pendingRegions: [(code: String, answer: CheckedContinuation<Result<SettingsServices, LoadError>, Never>)] = []

        var writes: ServicesWrites {
            ServicesWrites(
                saveServices: { [self] (ids: [Int]) throws(LoadError) -> [StreamingService] in
                    let result = await withCheckedContinuation { pendingServices.append((ids, $0)) }
                    return try result.get()
                },
                changeRegion: { [self] (code: String) throws(LoadError) -> SettingsServices in
                    let result = await withCheckedContinuation { pendingRegions.append((code, $0)) }
                    return try result.get()
                }
            )
        }

        /// Waits until `count` services saves have reached the server.
        func sent(_ count: Int) async {
            while pendingServices.count < count { await Task.yield() }
        }

        func regionsSent(_ count: Int) async {
            while pendingRegions.count < count { await Task.yield() }
        }

        func answerServices(_ index: Int, _ result: Result<[StreamingService], LoadError>) {
            pendingServices[index].answer.resume(returning: result)
        }

        func answerRegion(_ index: Int, _ result: Result<SettingsServices, LoadError>) {
            pendingRegions[index].answer.resume(returning: result)
        }
    }

    /// What a feedback closure saw.
    @MainActor
    final class Seen<Value> {
        var value: Value
        init(_ value: Value) { self.value = value }
    }

    static let catalogue = (1...8).map { StreamingService(connection: nil, id: $0, logo: "", name: "Service \($0)") }
    static let failure = LoadError.api(.unexpectedStatus(500))

    static func page(region: String = "GB", selected: [StreamingService]) -> SettingsServices {
        SettingsServices(
            countries: [
                .init(code: "GB", name: "United Kingdom"),
                .init(code: "NL", name: "Netherlands"),
                .init(code: "US", name: "United States"),
            ],
            providers: catalogue,
            region: .init(chosen: false, code: region, inSentence: region, line: "", name: region == "GB" ? "United Kingdom" : region),
            selected: selected
        )
    }

    private func setUp(_ selected: [StreamingService]) -> (ServicesEditor, Page, Server) {
        (ServicesEditor(), Page(Self.page(selected: selected)), Server())
    }

    @Test func aSavedListStandsAsTheServerKeptIt() async {
        let (editor, page, server) = setUp([Self.catalogue[0]])
        var saved = 0
        let next = [Self.catalogue[0], Self.catalogue[1], Self.catalogue[2]]

        let task = editor.save(next, on: page, writes: server.writes, feedback: .init(), message: nil) { saved += 1 }
        #expect(page.services?.selected == next)
        await server.sent(1)
        // The API keeps a connected service back and drops one it doesn't offer.
        server.answerServices(0, .success([Self.catalogue[0], Self.catalogue[1]]))
        await task?.value

        #expect(page.services?.selected == [Self.catalogue[0], Self.catalogue[1]])
        #expect(saved == 1)
    }

    @Test func aFailedSaveGoesBackAndSaysSo() async {
        let (editor, page, server) = setUp([Self.catalogue[0]])
        let failures = Seen(0)
        let feedback = ServicesFeedback(failed: { _ in failures.value += 1 })

        let task = editor.save([], on: page, writes: server.writes, feedback: feedback, message: nil)
        #expect(page.services?.selected == [])
        await server.sent(1)
        server.answerServices(0, .failure(Self.failure))
        await task?.value

        #expect(page.services?.selected == [Self.catalogue[0]])
        #expect(failures.value == 1)
    }

    /// The old editor's bug: B failing while A was out put back the list
    /// before both, though the server then held A.
    @Test func aLaterFailureNextToAnEarlierSuccessShowsTheEarlierOne() async {
        let (editor, page, server) = setUp([Self.catalogue[0]])
        let a = [Self.catalogue[0], Self.catalogue[1]]
        let b = [Self.catalogue[0], Self.catalogue[1], Self.catalogue[2]]

        let first = editor.save(a, on: page, writes: server.writes, feedback: .init(), message: nil)
        let second = editor.save(b, on: page, writes: server.writes, feedback: .init(), message: nil)
        await server.sent(2)
        server.answerServices(1, .failure(Self.failure))
        await second?.value
        // Still saving A: the latest change stays until it answers.
        #expect(page.services?.selected == b)
        server.answerServices(0, .success(a))
        await first?.value

        #expect(page.services?.selected == a)
    }

    @Test func anEditWhileASaveIsOutBuildsOnIt() async {
        let (editor, page, server) = setUp([])
        let one = [Self.catalogue[3]]

        let first = editor.save(one, on: page, writes: server.writes, feedback: .init(), message: nil)
        await server.sent(1)
        // The member taps again before the answer: the shown list is the base.
        let two = (page.services?.selected ?? []) + [Self.catalogue[4]]
        let second = editor.save(two, on: page, writes: server.writes, feedback: .init(), message: nil)
        server.answerServices(0, .success(one))
        await first?.value
        #expect(page.services?.selected == two)
        await server.sent(2)
        server.answerServices(1, .success(two))
        await second?.value

        #expect(page.services?.selected == two)
        #expect(server.pendingServices.map(\.ids) == [[4], [4, 5]])
    }

    @Test func aReorderThenAToggleSaveInOrder() async {
        let start = Array(Self.catalogue.prefix(3))
        let (editor, page, server) = setUp(start)
        let reordered = [start[2], start[0], start[1]]
        let toggled = reordered.filter { $0.id != 1 }

        let first = editor.save(reordered, on: page, writes: server.writes, feedback: .init(), message: nil)
        let second = editor.save(toggled, on: page, writes: server.writes, feedback: .init(), message: nil)
        await server.sent(2)
        #expect(server.pendingServices.map(\.ids) == [[3, 1, 2], [3, 2]])
        // The newer answer first, then the older: the older never rolls it back.
        server.answerServices(1, .success(toggled))
        await second?.value
        server.answerServices(0, .success(reordered))
        await first?.value

        #expect(page.services?.selected == toggled)
    }

    @Test func undoPutsTheListBack() async {
        let (editor, page, server) = setUp([Self.catalogue[0]])
        let undo = Seen<(@MainActor @Sendable () -> Void)?>(nil)
        let feedback = ServicesFeedback(announce: { _, action in undo.value = action })

        let task = editor.save([], on: page, writes: server.writes, feedback: feedback, message: "Removed Service 1")
        await server.sent(1)
        server.answerServices(0, .success([]))
        await task?.value
        undo.value?()
        #expect(page.services?.selected == [Self.catalogue[0]])
        await server.sent(2)
        #expect(server.pendingServices.last?.ids == [1])
    }

    // MARK: Region

    @Test func aRegionPickShowsAtOnceAndTakesTheNewRegionsPage() async {
        let (editor, page, server) = setUp([Self.catalogue[0]])
        let announced = Seen<String?>(nil)
        let feedback = ServicesFeedback(announce: { message, _ in announced.value = message })

        let task = editor.choose("NL", on: page, writes: server.writes, feedback: feedback, message: "Region: Netherlands")
        #expect(page.services?.region.code == "NL")
        #expect(page.services?.region.name == "Netherlands")
        #expect(announced.value == "Region: Netherlands")
        #expect(editor.switchingRegion)
        await server.regionsSent(1)
        let answer = Self.page(region: "NL", selected: [])
        server.answerRegion(0, .success(answer))
        await task?.value

        #expect(page.services == answer)
        #expect(!editor.switchingRegion)
    }

    @Test func aFailedRegionPickGoesBackToTheRegionTheServerHolds() async {
        let (editor, page, server) = setUp([Self.catalogue[0]])
        let before = page.services

        let task = editor.choose("US", on: page, writes: server.writes, feedback: .init(), message: nil)
        await server.regionsSent(1)
        server.answerRegion(0, .failure(Self.failure))
        await task?.value

        #expect(page.services == before)
        #expect(!editor.switchingRegion)
    }

    @Test func quickPicksSettleOnTheLatestTheServerTook() async {
        let (editor, page, server) = setUp([])
        let nl = Self.page(region: "NL", selected: [])
        var saved = 0

        let first = editor.choose("NL", on: page, writes: server.writes, feedback: .init(), message: nil) { saved += 1 }
        let second = editor.choose("US", on: page, writes: server.writes, feedback: .init(), message: nil) { saved += 1 }
        await server.regionsSent(2)
        server.answerRegion(0, .success(nl))
        await first?.value
        // US still out: the card keeps the pick.
        #expect(page.services?.region.code == "US")
        #expect(editor.switchingRegion)
        server.answerRegion(1, .failure(Self.failure))
        await second?.value

        #expect(page.services == nl)
        #expect(!editor.switchingRegion)
        // The server's region changed, so what follows it is read again.
        #expect(saved == 1)
    }

    @Test func aRegionPickTellsOnlyWhenTheServerHoldsAnother() async {
        let (editor, page, server) = setUp([])
        var saved: [String?] = []
        let tell: @MainActor () async -> Void = { saved.append(page.services?.region.code) }

        let failing = editor.choose("US", on: page, writes: server.writes, feedback: .init(), message: nil, onSaved: tell)
        await server.regionsSent(1)
        #expect(saved.isEmpty)
        server.answerRegion(0, .failure(Self.failure))
        await failing?.value
        #expect(saved.isEmpty)

        let taken = editor.choose("NL", on: page, writes: server.writes, feedback: .init(), message: nil, onSaved: tell)
        await server.regionsSent(2)
        #expect(saved.isEmpty)
        server.answerRegion(1, .success(Self.page(region: "NL", selected: [])))
        await taken?.value
        #expect(saved == ["NL"])
    }

    // MARK: Property

    /// Random edits and answers in random order. Whenever nothing is in
    /// flight the page shows what the server holds (the newest successful
    /// save's kept list, else the list before them all); while saves are
    /// out it shows the latest edit. Fails against the editor before this
    /// one (`writes`/`heldSelected`).
    @Test(arguments: UInt64(0)..<200)
    func thePageEndsOnWhatTheServerHolds(seed: UInt64) async {
        var rng = SeededGenerator(seed: seed)
        let start = Array(Self.catalogue.shuffled(using: &rng).prefix(Int.random(in: 0...4, using: &rng)))
        let (editor, page, server) = setUp(start)
        var tasks: [Int: Task<Void, Never>] = [:]
        var open: [Int] = []
        var lastEdit = start
        var held: (seq: Int, value: [StreamingService])?
        var sent = 0

        for _ in 0..<Int.random(in: 1...12, using: &rng) {
            if !open.isEmpty, Bool.random(using: &rng) {
                let index = open.remove(at: Int.random(in: 0..<open.count, using: &rng))
                let ids = server.pendingServices[index].ids
                if Bool.random(using: &rng) {
                    // Sometimes the API keeps less than it was sent.
                    var kept = ids.compactMap { id in Self.catalogue.first { $0.id == id } }
                    if !kept.isEmpty, Int.random(in: 0..<4, using: &rng) == 0 { kept.removeLast() }
                    server.answerServices(index, .success(kept))
                    if index + 1 > (held?.seq ?? 0) { held = (index + 1, kept) }
                } else {
                    server.answerServices(index, .failure(Self.failure))
                }
                await tasks[index]?.value
            } else {
                var next = page.services?.selected ?? []
                switch Int.random(in: 0..<3, using: &rng) {
                case 0 where !next.isEmpty:
                    next.remove(at: Int.random(in: 0..<next.count, using: &rng))
                case 1 where next.count > 1:
                    next.shuffle(using: &rng)
                default:
                    if let add = Self.catalogue.filter({ !next.contains($0) }).randomElement(using: &rng) {
                        next.append(add)
                    }
                }
                guard let task = editor.save(next, on: page, writes: server.writes, feedback: .init(), message: nil) else { continue }
                lastEdit = next
                tasks[sent] = task
                open.append(sent)
                sent += 1
                await server.sent(sent)
            }
            if open.isEmpty {
                #expect(page.services?.selected == (held?.value ?? start), "seed \(seed)")
                lastEdit = page.services?.selected ?? []
            } else {
                #expect(page.services?.selected == lastEdit, "seed \(seed)")
            }
        }
        for index in open.shuffled(using: &rng) {
            server.answerServices(index, .failure(Self.failure))
            await tasks[index]?.value
        }
        #expect(page.services?.selected == (held?.value ?? start), "seed \(seed)")
    }
}
