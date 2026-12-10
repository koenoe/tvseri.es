import Foundation

/// Words the web links to a Discover landing (a series' genre, keyword,
/// country, language or network; What's on's "All on HBO"): `target` is the
/// landing, nil for plain words. Decoded lossily: a target this build can't
/// read or open leaves the words plain, and a bare string (an answer from
/// before the links, a keyword kept on the device) is plain words.
public struct LandingLink: Decodable, Sendable, Hashable {
    public var text: String
    /// The landing the words open; nil where the web has none or this build
    /// can't open it.
    public var target: LandingTarget?

    public init(text: String, target: LandingTarget? = nil) {
        self.text = text
        self.target = target.flatMap { $0.opens ? $0 : nil }
    }

    private enum CodingKeys: String, CodingKey {
        case target, text
    }

    public init(from decoder: any Decoder) throws {
        if let words = try? decoder.singleValueContainer().decode(String.self) {
            self.init(text: words)
            return
        }
        let c = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            text: try c.decode(String.self, forKey: .text),
            target: (try? c.decodeIfPresent(LandingTarget.self, forKey: .target)) ?? nil
        )
    }
}

extension KeyedDecodingContainer {
    /// A list of linked words: an item that doesn't decode is skipped, and a
    /// list that's missing or unreadable is empty, never a failed page.
    func landingLinks(forKey key: Key) -> [LandingLink] {
        lossySection([LandingLink].self, forKey: key) ?? []
    }
}
