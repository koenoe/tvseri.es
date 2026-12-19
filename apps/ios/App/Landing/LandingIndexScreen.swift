import Core
import SwiftUI

/// A kind's index (`/api/app/discover/<kind>`, the web's `LandingIndex`) on
/// its ground: the crumb, the name, how many, a chip a landing (24 under),
/// and the end card (32 under, 48 open wide).
struct LandingIndexScreen: View {
    let kind: LandingKind

    @Environment(AppModel.self) private var model
    @Environment(DiscoverNavigator.self) private var navigator: DiscoverNavigator?
    @Environment(\.pose) private var pose
    @State private var index: LandingIndex?
    @State private var failure: PageFailure?

    var body: some View {
        let answer = index ?? model.cached(.landingIndex(kind))
        let loading = answer == nil
        Group {
            if failure == .notFound {
                // The web's `notFound()` for an unknown slug or kind.
                PageFailureView(failure: .notFound) {}
            } else if loading && failure != nil {
                FullScreenMessage {
                    Text(.landingUnavailable)
                        .kitFont(.title1)
                        .foregroundStyle(.white)
                } action: {
                    TryAgainButton(.capsule(.md)) { await load() }
                }
            } else {
                page(answer ?? .placeholder(kind), loading: loading)
                    .placeholderPage(loading)
                    .snapshotFramePrefix(loading ? "placeholder-" : "")
            }
        }
        .offlinePage(failure == .offline && loading, needing: .offlinePage) { await load() }
        .background(ground(answer).ignoresSafeArea())
        .navigationTitle(Text(verbatim: answer?.title ?? ""))
        .toolbarTitleDisplayMode(.inline)
        .toolbar(removing: .title)
        .task { await load() }
    }

    private func page(_ index: LandingIndex, loading: Bool) -> some View {
        let wide = pose == .wide
        return ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                VStack(alignment: .leading, spacing: 0) {
                    LandingBackCrumb()
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
                    .padding(.vertical, -Spacing.s12)
                    Text(verbatim: index.title)
                        .kitFont(.display)
                        .foregroundStyle(.white)
                        .accessibilityAddTraits(.isHeader)
                        // `mt-2 mb-1` on a phone, none open wide.
                        .padding(.top, wide ? 0 : Spacing.s8)
                        .padding(.bottom, wide ? 0 : Spacing.s4)
                    if let meta = index.meta {
                        MetaRow(items: [MetaItem(text: meta.text, glyph: meta.icon.glyph)])
                            .padding(.top, Spacing.s8)
                    }
                }
                .recordsSnapshotFrame("index-hero")
                Group {
                    if index.failed {
                        SectionFailedSlot(title: index.title, height: 160, cornerRadius: 14, inset: false) {
                            await load()
                        }
                    } else {
                        KeywordChips(chips: chips(index), label: .landingRelated)
                    }
                }
                .padding(.top, Spacing.s24)
                .ghostPulse(loading)
                .recordsSnapshotFrame("index-chips")
                LandingEndCard(title: index.end.title, line: index.end.line)
                    .padding(.top, wide ? Spacing.s48 : Spacing.s32)
                    .ghostPulse(loading)
                    .recordsSnapshotFrame("landing-end")
            }
            .padding(.horizontal, Spacing.page)
            .padding(.top, wide ? 36 : Spacing.s16)
            .padding(.bottom, Spacing.s48)
        }
        // Search's keyboard comes up over the page, never into it.
        .ignoresSafeArea(.keyboard)
        .scrollIndicators(.hidden)
    }

    /// Every index's ground (`#121718`), the app's while it loads.
    private func ground(_ index: LandingIndex?) -> Color {
        guard let ground = index?.ground, !ground.isEmpty else { return Color(.ground) }
        return Color(ink: ground)
    }

    private func chips(_ index: LandingIndex) -> [KeywordChips.Chip] {
        index.chips.compactMap { chip in
            guard let route = DiscoverRoute(chip.target) else { return nil }
            return KeywordChips.Chip(id: chip.target.slug ?? chip.label, label: chip.label) { navigator?.open(route) }
        }
    }

    private func load() async {
        // The last failure stands until the answer, as Home's.
        failure = await model.loadPage(.landingIndex(kind), showing: index, failed: failure) { index = $0 }
        if failure == .notFound { index = nil }
    }
}
