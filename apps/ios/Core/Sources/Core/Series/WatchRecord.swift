import Foundation

/// What the viewer did with an episode, in words. A dated watch says when
/// with `{when}`, worded here from `at` by the web's rule; every other record
/// is whole ("Skipped").
public struct WatchRecord: Decodable, Sendable, Equatable {
    /// Epoch ms of the watch; nil when the words are whole.
    public var at: Double?
    public var text: String

    /// The words with `{when}` filled in: "Watched yesterday".
    public func text(now: Date) -> String {
        guard let at, let range = text.range(of: "{when}") else { return text }
        let when = RelativeDate.when(Date(timeIntervalSince1970: at / 1000), now: now, capital: range.lowerBound == text.startIndex)
        return text.replacingCharacters(in: range, with: when)
    }
}
