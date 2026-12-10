import Core
import SwiftUI

/// Discover's scrolling page: closed and held tall the name, its line and
/// the lens pills; in every pose the chosen lens's grid, then the sections
/// under it in the web's order (Essentials, All-time favourites, Go deeper,
/// Genre). Picking a lens in the open-wide panel brings its grid into view.
struct DiscoverPage: View {
    let discover: Discover
    @Binding var lens: LandingKind?
    /// Open wide: the name and the lenses are the panel's.
    let inPanel: Bool
    let loading: Bool
    let retry: () -> Void

    @Environment(\.pose) private var pose

    var body: some View {
        let shown = discover.lens(chosen: lens)
        ScrollViewReader { proxy in
            ScrollView {
                VStack(alignment: .leading, spacing: pose.sectionGap) {
                    VStack(alignment: .leading, spacing: Spacing.s16) {
                        if !inPanel {
                            DiscoverHeader(title: discover.title, subtitle: discover.subtitle)
                                .padding(.horizontal, Spacing.page)
                                .padding(.bottom, Spacing.s8)
                            PillRail(
                                pills: discover.lenses.map { .init(id: $0.id, label: $0.title) },
                                selection: shown?.id ?? .duration,
                                label: String(localized: .discoverLenses)
                            ) { lens = $0 }
                            .padding(.horizontal, Spacing.page)
                        }
                        if let shown {
                            DiscoverLensGrid(
                                tiles: shown.tiles,
                                calmGlyph: shown.id.rowGlyph,
                                failed: shown.failed,
                                title: shown.title,
                                retry: retry
                            )
                            .id(shown.id)
                            .transition(.opacity)
                            .padding(.horizontal, Spacing.page)
                            .ghostPulse(loading)
                            .recordsSnapshotFrame("lens-grid")
                        }
                    }
                    .id(Self.top)
                    .animation(.easeOut(duration: 0.2), value: shown?.id)

                    ForEach(discover.sections) { section in
                        DiscoverSectionView(section: section, retry: retry)
                            .ghostPulse(loading)
                            .recordsSnapshotFrame(section.kind.rawValue)
                    }
                }
                .padding(.top, Spacing.s32)
                .padding(.bottom, Spacing.s48)
                // The page's width, not its widest block's ideal one (the
                // pill rail's would otherwise set it held tall).
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            // Search's keyboard comes up over the page, never into it.
            .ignoresSafeArea(.keyboard)
            .scrollIndicators(.hidden)
            .onChange(of: lens) { _, _ in
                // Open wide the lens is picked in the panel, maybe far above
                // the page's scroll: its grid comes into view.
                guard inPanel else { return }
                withAnimation(.snappy) { proxy.scrollTo(Self.top, anchor: .top) }
            }
        }
    }

    private static let top = "discover-top"
}
