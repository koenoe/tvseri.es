import Core

extension Home {
    /// The sections this build draws, so an empty section adds no orphan
    /// header or gap (matching web's `Sections.tsx` / `PosterRow.tsx`).
    var drawnSections: [Section] {
        sections.filter { section in
            switch section.kind {
            case .feature: section.failed || (section.feature?.isDrawn ?? false)
            case .toy: section.failed || (section.toy?.isDrawn ?? false)
            case .spotlight, .topPicks, .pickOne, .hiddenGems, .newThisWeek, .premieres:
                section.failed || !section.items.isEmpty
            case .unknown: false
            }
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
