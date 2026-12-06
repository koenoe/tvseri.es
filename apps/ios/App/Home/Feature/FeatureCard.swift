import Core
import SwiftUI

/// Today's feature (Home · every other section, 9; the web's `Feature`):
/// the day's card, no section header (each card heads itself). A Binge day
/// draws nothing until the server words its plan.
struct FeatureCard: View {
    let feature: Home.Feature

    var body: some View {
        EmptyView()
    }
}
