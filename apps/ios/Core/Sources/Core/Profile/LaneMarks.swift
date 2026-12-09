/// What an Overview lane's own presses marked watched before the next answer
/// arrives: per series, the last episode marked from the lane. Keyed by
/// episode, not series, so once the Overview reloads with the series' next
/// episode, that one isn't drawn as watched too.
public struct LaneMarks: Sendable, Equatable {
    private var through: [Int: Episode.Ref] = [:]

    public init() {}

    /// The last episode of `seriesID` marked here, if any.
    public func marked(_ seriesID: Int) -> Episode.Ref? {
        through[seriesID]
    }

    /// Whether `ref` is at or before the last episode marked here.
    public func covers(_ seriesID: Int, _ ref: Episode.Ref) -> Bool {
        guard let last = through[seriesID] else { return false }
        return ref <= last
    }

    /// Records a press, or puts back what was there before it (`nil` clears).
    public mutating func set(_ seriesID: Int, through ref: Episode.Ref?) {
        through[seriesID] = ref
    }
}
