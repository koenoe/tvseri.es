import Core
import SwiftUI

/// A kind's index (`/api/app/discover/<kind>`, the web's `IndexPage`): the
/// crumb, the name, how many, a chip a landing, and the end card.
struct LandingIndexScreen: View {
    let kind: LandingKind

    @Environment(AppModel.self) private var model
    @Environment(DiscoverNavigator.self) private var navigator: DiscoverNavigator?
    @State private var index: LandingIndex?
    @State private var failed = false

    var body: some View {
        let answer = index ?? model.cached(.landingIndex(kind))
        let loading = answer == nil
        Group {
            if loading && failed {
                FullScreenMessage {
                    Text(.landingUnavailable)
                        .kitFont(.title1)
                        .foregroundStyle(.white)
                } action: {
                    Button { Task { await load() } } label: { Text(.tryAgain) }
                        .buttonStyle(.primaryCapsule)
                }
            } else {
                page(answer ?? .placeholder(kind), loading: loading)
                    .placeholderPage(loading)
                    .snapshotFramePrefix(loading ? "placeholder-" : "")
            }
        }
        .background(Color(.ground))
        .navigationTitle(Text(verbatim: answer?.title ?? ""))
        .toolbarTitleDisplayMode(.inline)
        .toolbar(removing: .title)
        .task { await load() }
    }

    private func page(_ index: LandingIndex, loading: Bool) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.s40) {
                VStack(alignment: .leading, spacing: Spacing.s12) {
                    Button { navigator?.backToDiscover() } label: {
                        Text(.tabDiscover).frame(minHeight: 44).contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
                    .padding(.vertical, -Spacing.s12)
                    Text(verbatim: index.title)
                        .kitFont(.display)
                        .foregroundStyle(.white)
                        .accessibilityAddTraits(.isHeader)
                    if let meta = index.meta {
                        MetaRow(items: [MetaItem(text: meta.text, glyph: meta.icon.glyph)])
                    }
                }
                .recordsSnapshotFrame("index-hero")
                Group {
                    if index.failed {
                        ZStack {
                            Ghost(shape: RoundedRectangle(cornerRadius: 14), look: .failed)
                            RetryLine(message: .homeSectionUnavailable(index.title)) { Task { await load() } }
                                .padding(.horizontal, Spacing.s16)
                        }
                        .frame(height: 160)
                    } else {
                        KeywordChips(chips: chips(index), label: .landingRelated)
                    }
                }
                .ghostPulse(loading)
                .recordsSnapshotFrame("index-chips")
                LandingEndCard(end: index.end)
                    .ghostPulse(loading)
                    .recordsSnapshotFrame("landing-end")
            }
            .padding(.horizontal, Spacing.page)
            .padding(.top, Spacing.s16)
            .padding(.bottom, Spacing.s48)
        }
        // Search's keyboard comes up over the page, never into it.
        .ignoresSafeArea(.keyboard)
        .scrollIndicators(.hidden)
    }

    private func chips(_ index: LandingIndex) -> [KeywordChips.Chip] {
        index.chips.compactMap { chip in
            guard let route = DiscoverRoute(chip.target) else { return nil }
            return KeywordChips.Chip(id: chip.target.slug ?? chip.label, label: chip.label) { navigator?.open(route) }
        }
    }

    private func load() async {
        failed = false
        if index == nil {
            index = await model.restore(.landingIndex(kind))
        }
        do {
            let fresh = try await model.load(.landingIndex(kind))
            if fresh != index {
                index = fresh
            }
        } catch {
            failed = index == nil
        }
    }
}
