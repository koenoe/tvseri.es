import Foundation

/// How a quick day of How far back is found (the server's
/// `sinceDefinitions`): back from today, the year's first, or where the
/// last sync reached.
public enum SinceBack: Decodable, Sendable, Equatable {
    case days(Int)
    case months(Int)
    case startOfYear
    /// Where the last sync reached; three months back without one
    case lastSync

    private enum CodingKeys: String, CodingKey {
        case count, kind
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        switch try c.decode(String.self, forKey: .kind) {
        case "days": self = .days(try c.decode(Int.self, forKey: .count))
        case "months": self = .months(try c.decode(Int.self, forKey: .count))
        case "start-of-year": self = .startOfYear
        case "last-sync": self = .lastSync
        case let kind:
            throw DecodingError.dataCorruptedError(forKey: .kind, in: c, debugDescription: "Not a way back: \(kind)")
        }
    }
}
