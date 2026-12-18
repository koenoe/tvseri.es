import Core

/// What an opened pass keeps through a fold or a turn, when each form draws a
/// Settings of its own: how far its page had scrolled, the day pressed and How far back.
/// Held by the shell beside Settings' place (`SettingsPlace`), written on
/// every scrolled frame, so nothing watches it.
@MainActor
final class PassKeep {
    private(set) var id: String?
    var day: String?
    var scroll: PassScroll?
    /// Its first sync's How far back, picked and not yet sent
    var scope: SyncScopeChoice?

    /// `id` opened afresh, or none
    func open(_ id: String?) {
        self.id = id
        day = nil
        scroll = nil
        scope = nil
    }
}
