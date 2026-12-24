@testable import Core
import Foundation

/// The store's server, answered by hand: each write waits until the test
/// answers it (`answer`, `fail`), so writes can overlap in any order.
@MainActor
final class FakeSeriesBackend: SeriesStoreBackend {
    struct Sent: Equatable {
        let input: SeriesMarkInput
        let series: Int
    }

    private(set) var sent: [Sent] = []
    private(set) var reads: [String] = []
    private var waiting: [CheckedContinuation<Result<SeriesMarkResult, SeriesWriteError>, Never>] = []
    var meAnswer: SeriesMe?
    var seasonAnswer: Season?
    var historyAnswer: SeriesHistory?
    /// Holds a season's reload until the test lets it through.
    var seasonGate: ManualGate?

    func send(_ input: SeriesMarkInput, series id: Int, region: String) async throws(SeriesWriteError) -> SeriesMarkResult {
        sent.append(Sent(input: input, series: id))
        let result = await withCheckedContinuation { waiting.append($0) }
        return try result.get()
    }

    func reloadMe(series id: Int, region: String) async -> SeriesMe? {
        reads.append("me")
        return meAnswer
    }

    func reloadSeason(_ number: Int, series id: Int) async -> Season? {
        reads.append("season \(number)")
        await seasonGate?.wait()
        return seasonAnswer
    }

    func reloadHistory(series id: Int) async -> SeriesHistory? {
        reads.append("history")
        return historyAnswer
    }

    /// Waits until `count` writes reached the server.
    func until(sent count: Int) async {
        while waiting.count < count { await Task.yield() }
    }

    /// Answers the oldest write still waiting.
    func answer(_ result: SeriesMarkResult) async {
        await until(sent: 1)
        waiting.removeFirst().resume(returning: .success(result))
        await settle()
    }

    func fail(_ error: SeriesWriteError = .failed(.api(.unexpectedStatus(500)))) async {
        await until(sent: 1)
        waiting.removeFirst().resume(returning: .failure(error))
        await settle()
    }

    /// Lets the store's tasks run past the answer.
    func settle() async {
        for _ in 0..<20 { await Task.yield() }
    }
}

/// Contract fixtures, read and edited for a test.
enum Fixture {
    static func decode<T: Decodable>(_ type: T.Type, _ path: String, edit: (inout [String: Any]) -> Void = { _ in }) throws -> T {
        try JSONDecoder().decode(T.self, from: data(path, edit: edit))
    }

    /// A contract fixture's bytes, edited.
    static func data(_ path: String, edit: (inout [String: Any]) -> Void = { _ in }) throws -> Data {
        var object = try JSONSerialization.jsonObject(with: Contract.data(path)) as? [String: Any] ?? [:]
        edit(&object)
        return try JSONSerialization.data(withJSONObject: object)
    }

    static func markResult(_ name: String, edit: (inout [String: Any]) -> Void = { _ in }) throws -> SeriesMarkResult {
        try decode(SeriesMarkResult.self, "app/series-marks/\(name).json", edit: edit)
    }
}
