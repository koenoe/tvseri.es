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
        switch kind {
        case .feature: failed || (feature?.isDrawn ?? false)
        case .toy: failed || (toy?.isDrawn ?? false)
        case .spotlight, .topPicks, .pickOne, .hiddenGems, .newThisWeek, .premieres:
            failed || !items.isEmpty
        case .unknown: false
        }
    }
}

extension Home.Feature {
    var isDrawn: Bool {
        switch kind {
        case .archive: archive != nil
        case .countdown: countdown?.items.contains { !$0.backdrop.isEmpty } ?? false
        case .didYouKnow: !(didYouKnow?.facts.isEmpty ?? true)
        case .stills: !(stills?.stills.isEmpty ?? true)
        case .binge: !(binge?.choices.isEmpty ?? true) && binge?.choices.first?.plans?.isEmpty == false && binge?.words != nil
        case .unknown: false
        }
    }
}

extension Home.Toy {
    var isDrawn: Bool {
        switch kind {
        case .connectedBy: !(connectedBy?.paths.isEmpty ?? true)
        case .versus: !(versus?.pairs.isEmpty ?? true)
        case .whatsOn: !(whatsOn?.channels.isEmpty ?? true)
        case .whereSet: !(whereSet?.places.isEmpty ?? true)
        case .unknown: false
        }
    }
}
