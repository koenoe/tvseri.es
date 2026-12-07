import Core

extension Home {
    /// The sections this build draws, so a section that draws nothing adds
    /// no gap: a feature or toy whose part is empty (the web draws those as
    /// nothing), and a Binge feature from an answer without its worded plan.
    var drawnSections: [Section] {
        sections.filter { section in
            switch section.kind {
            case .feature: section.failed || (section.feature?.isDrawn ?? false)
            case .toy: section.failed || (section.toy?.isDrawn ?? false)
            default: true
            }
        }
    }
}

extension Home.Feature {
    var isDrawn: Bool {
        switch kind {
        case .archive: archive != nil
        case .countdown: !(countdown?.items.isEmpty ?? true)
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
