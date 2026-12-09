/// One fact of an Up next card's facts line, worded and ordered by the
/// server (`AppUpNextFactSchema`, the web's `ownerFacts`): "Aired Oct 2026",
/// "58m", "Latest episode", "Next Tue Nov 17", "4 left · 3h 52m".
public struct UpNextFact: Decodable, Sendable, Equatable {
    public enum Kind: String, OpenEnum {
        case aired, finale, latest, left, next, runtime
        case unknown
    }

    /// The one fact the line draws in the highlight colour.
    public var highlight: Bool
    public var icon: AppIcon
    public var kind: Kind
    public var text: String
    /// Drawn only where the line is wide; a phone leaves it out.
    public var wideOnly: Bool

    public init(highlight: Bool = false, icon: AppIcon, kind: Kind, text: String, wideOnly: Bool = false) {
        self.highlight = highlight
        self.icon = icon
        self.kind = kind
        self.text = text
        self.wideOnly = wideOnly
    }
}
