import Foundation

/// What the store asks of the server: a write, and the reads it makes only
/// when an answer left something out. `AppModel` is the live adapter; the
/// tests answer from the contract fixtures.
@MainActor
public protocol SeriesStoreBackend: AnyObject {
    func send(_ input: SeriesMarkInput, series id: Int, region: String) async throws(SeriesWriteError) -> SeriesMarkResult
    func reloadMe(series id: Int, region: String) async -> SeriesMe?
    func reloadSeason(_ number: Int, series id: Int) async -> Season?
    func reloadHistory(series id: Int) async -> SeriesHistory?
}

/// Why a write has no answer to take.
public enum SeriesWriteError: Error, Sendable, Equatable {
    /// Nothing was saved: the write is taken back.
    case failed(LoadError)
    /// It saved, then the server couldn't read the series back (502
    /// `Saved`): kept, and read again.
    case savedUnread
}
