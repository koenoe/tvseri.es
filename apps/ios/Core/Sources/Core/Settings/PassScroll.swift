/// How far an opened page had scrolled, for the form Settings takes next: on
/// one column the pass scrolls with its blocks, open wide the blocks scroll
/// by themselves.
public struct PassScroll: Equatable, Sendable {
    public var offset: Double
    /// The pass over the blocks; nil open wide, where it stands beside them
    public var passHeight: Double?

    /// Between a pass and its blocks
    public static let gap = 12.0

    public init(offset: Double, passHeight: Double?) {
        self.offset = offset
        self.passHeight = passHeight
    }

    /// The same block at the top under a pass this tall, or beside it (nil);
    /// while the pass is still in sight, the same of it
    public func offset(under next: Double?) -> Double {
        let past = passHeight.map { offset - $0 - Self.gap } ?? offset
        guard let next else { return max(0, past) }
        guard past > 0 else { return passHeight == nil ? 0 : offset }
        return past + next + Self.gap
    }
}
