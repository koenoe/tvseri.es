/// How the season's stills are laid out (the web's `stillsLayout.ts`): rows
/// of equal tiles that differ by one at most, the longer last, so there is
/// never a hole. Beside the season picture (open wide) two rows up to eight,
/// three from nine; under it (closed, held tall) at most three across.
nonisolated enum StillsRows {
    static func beside(_ count: Int) -> [Int] {
        balanced(count, rows: count < 6 ? 1 : count <= 8 ? 2 : 3)
    }

    static func under(_ count: Int) -> [Int] {
        balanced(count, rows: (count + 2) / 3)
    }

    /// `count` tiles in `rows` rows, the longer ones last.
    static func balanced(_ count: Int, rows: Int) -> [Int] {
        guard count > 0, rows > 0 else { return [] }
        let base = count / rows
        let longer = count % rows
        return (0..<rows).map { $0 >= rows - longer ? base + 1 : base }
    }
}
