import Core

/// The episode each lane row's press marked since the lane's last answer:
/// taking it back removes only that episode (3b5878a23), and a fresh answer
/// clears them, as the server's state is the truth (e6922c6d8).
nonisolated struct LaneMarks: Equatable {
    private var refs: [String: Episode.Ref] = [:]

    mutating func marked(_ ref: Episode.Ref, row: String) { refs[row] = ref }

    /// The episode a take-back on `row` unmarks: the one its press marked.
    func takeBack(row: String) -> Episode.Ref? { refs[row] }

    mutating func answerArrived() { refs = [:] }

    /// Whether `row` draws as watched: its marked episode as the store
    /// has it; a row still finding its episode shows the press at once.
    func isWatched(row: String, busy: Bool, store: (Episode.Ref) -> Bool) -> Bool {
        guard let ref = refs[row] else { return busy }
        return store(ref)
    }
}
