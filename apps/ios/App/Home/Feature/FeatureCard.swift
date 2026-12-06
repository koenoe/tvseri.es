import Core
import SwiftUI

/// Today's feature (Home · every other section, 9; the web's `Feature`):
/// the day's card, no section header (each card heads itself with its label,
/// as the web's `MomentLabel`), on the page margin. A Binge day draws
/// nothing until the server words its plan; a kind or a part the app can't
/// draw draws nothing, as the web leaves an empty one out.
struct FeatureCard: View {
    let feature: Home.Feature

    var body: some View {
        switch feature.kind {
        case .archive:
            if let archive = feature.archive {
                ArchiveCard(label: feature.label, archive: archive)
            }
        case .didYouKnow:
            if let facts = feature.didYouKnow?.facts, !facts.isEmpty {
                DidYouKnowCard(label: feature.label, facts: facts)
            }
        case .stills:
            if let stills = feature.stills, !stills.stills.isEmpty {
                StillsCard(label: feature.label, stills: stills)
            }
        case .countdown:
            if let items = feature.countdown?.items, !items.isEmpty {
                CountdownCard(label: feature.label, items: items)
            }
        case .binge, .unknown:
            EmptyView()
        }
    }
}
