import Core
import SwiftUI

/// The region's services to add (the board's tiles): "Popular in the
/// United Kingdom", or "Matching “sky”" while a filter is typed; folded at
/// seven by the app's rule (`ServicesShelf.popular`).
struct PopularServicesSection: View {
    let page: SettingsServices
    let onAdd: (StreamingService) -> Void

    @State private var query = ""
    @State private var showAll = false
    @FocusState private var findFocus: Bool

    var body: some View {
        let popular = ServicesShelf.popular(providers: page.providers, selected: page.selected, query: query, showAll: showAll)
        VStack(alignment: .leading, spacing: Spacing.s12) {
            Text(title)
                .kitFont(.title3)
                .foregroundStyle(.white)
                .frame(minHeight: 28)
                .accessibilityAddTraits(.isHeader)
            ProfileLibraryFindField(
                title: "",
                prompt: String(localized: .filterServices),
                query: $query,
                findFocus: $findFocus,
                onSubmitQuery: { _ in }
            )
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 84), spacing: Spacing.s8)], spacing: Spacing.s12) {
                ForEach(popular.tiles) { service in
                    tile(service)
                }
            }
            if popular.tiles.isEmpty, !query.isEmpty {
                Text(.noServiceMatches)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
            }
            fold(popular.fold)
        }
    }

    private var title: String {
        let typed = query.trimmingCharacters(in: .whitespacesAndNewlines)
        return typed.isEmpty ? String(localized: .popularIn(page.region.inSentence)) : String(localized: .matchingQuery(typed))
    }

    private func tile(_ service: StreamingService) -> some View {
        Button { onAdd(service) } label: {
            ServiceTileFace(service: service)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(Text(.addService(service.name)))
    }

    @ViewBuilder
    private func fold(_ fold: ServicesShelf.Fold) -> some View {
        switch fold {
        case .none:
            EmptyView()
        case let .showAll(count):
            FoldPill(label: String(localized: .showAllCount(count)), expanded: $showAll)
        case .showFewer:
            FoldPill(label: "", expanded: $showAll)
        }
    }
}

/// A service's tile: its 56 pt logo over its name (the web's `ServiceTile`),
/// in Settings' Popular grid and the welcome's services step, where a
/// corner badge says whether it's picked.
struct ServiceTileFace: View {
    let service: StreamingService
    /// The welcome's toggle: + while not picked, a check once picked; nil in
    /// Settings, whose tiles only add.
    var picked: Bool?
    /// Up to two lines in the welcome's grid (names stay whole); one in Settings.
    var nameLines = 1

    var body: some View {
        VStack(spacing: Spacing.s6) {
            ServiceLogo(service: service, size: 56)
                .overlay(alignment: .topTrailing) {
                    if let picked {
                        PickBadge(picked: picked)
                            .offset(x: Spacing.s6, y: -Spacing.s6)
                    }
                }
            // `ServiceTile`'s label: `text-caption font-medium text-white/80`.
            Text(verbatim: service.name)
                .kitFont(.caption, weight: .medium)
                .foregroundStyle(.white.opacity(0.8))
                .lineLimit(nameLines, reservesSpace: nameLines > 1)
                .multilineTextAlignment(.center)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, Spacing.s8)
        .padding(.horizontal, Spacing.s2)
        .contentShape(.rect(cornerRadius: 12))
    }
}

/// The corner badge of a toggling tile: + on glass, then a white check.
private struct PickBadge: View {
    let picked: Bool

    var body: some View {
        ZStack {
            Circle().fill(picked ? Color.white : Color.black.opacity(0.6))
            Circle().strokeBorder(.white.opacity(picked ? 0 : 0.3), lineWidth: 1)
            GlyphIcon(glyph: picked ? .check13 : .plus12, size: 12)
                .foregroundStyle(picked ? Color(.ink) : .white)
        }
        .frame(width: 22, height: 22)
        .animation(.snappy(duration: 0.2), value: picked)
        .accessibilityHidden(true)
    }
}
