import Core

extension Home {
    /// The sections this build draws for the viewer (`sections(for:)`), so
    /// an empty section adds no orphan header or gap (matching web's
    /// `Sections.tsx` / `PosterRow.tsx`). Signed in, an empty Spotlight stays as the place
    /// of the member's own rows under it (the web's separate Continue
    /// watching and This week slots), drawing no slides.
    func drawnSections(for me: HomeMe?, signedIn: Bool = false) -> [Section] {
        sections(for: me).filter { $0.isDrawn || (signedIn && $0.kind == .spotlight) }
    }
}

extension Home.Section {
    var isDrawn: Bool {
        if failed { return kind != .unknown }
        return switch kind {
        case .stills: !(stills?.stills.isEmpty ?? true)
        case .countdown: countdown?.items.contains { !$0.backdrop.isEmpty } ?? false
        case .whatsOn: !(whatsOn?.channels.isEmpty ?? true)
        case .bingeWall: !walls.isEmpty
        case .spotlight, .topPicks, .pickOne, .newThisWeek, .premieres: !items.isEmpty
        case .unknown: false
        }
    }
}
