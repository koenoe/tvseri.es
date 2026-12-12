import Core
import SwiftUI

/// Discover's scrolling page (the web's `discover/page.tsx`): the name, its
/// line and meta, then every section in the web's order, 48 apart closed
/// and held tall and 64 open wide.
struct DiscoverPage: View {
    let discover: Discover
    let loading: Bool
    let retry: () async -> Void

    @Environment(\.pose) private var pose
    @Environment(DiscoverNavigator.self) private var navigator: DiscoverNavigator?

    var body: some View {
        ScrollViewReader { reader in
            page
                .onChange(of: navigator?.section, initial: true) { _, section in
                    // A length's crumb: back at its section (`/discover#duration`).
                    guard let section, discover.sections.contains(where: { $0.id == section }) else { return }
                    reader.scrollTo(section, anchor: .top)
                    navigator?.section = nil
                }
        }
    }

    private var page: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: pose.sectionGap) {
                DiscoverHeader(discover: discover)
                    .padding(.horizontal, Spacing.page)
                ForEach(discover.sections) { section in
                    HubSectionView(section: section, retry: retry)
                        .id(section.id)
                        .ghostPulse(loading)
                        .recordsSnapshotFrame(section.kind.rawValue)
                }
            }
            .padding(.top, Spacing.s32)
            .padding(.bottom, Spacing.s48)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        // Search's keyboard comes up over the page, never into it.
        .ignoresSafeArea(.keyboard)
        .scrollIndicators(.hidden)
    }
}
