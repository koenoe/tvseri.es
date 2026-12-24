import Core

extension SeriesMenu {
    /// The keys in order, without the sections.
    static func items(on surface: Surface, _ state: State) -> [Item] {
        sections(on: surface, state).flatMap(\.self)
    }
}

extension EpisodeState {
    static func open(_ ref: Episode.Ref) -> EpisodeState {
        EpisodeState(ref: ref, mark: .open)
    }
}
