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
/// in Settings' Popular grid and the welcome's services step. When `picked` is
/// non-nil (Welcome), draws the rounded-16 card surface (`white/3` + `white/7`
/// rim, brightening to `white/8` + `1.5 pt white/55` rim with a top-right white
/// checkmark circle when picked).
struct ServiceTileFace: View {
    let service: StreamingService
    /// Welcome's toggle: `false` unpicked, `true` picked; `nil` in Settings.
    var picked: Bool?
    /// Up to two lines in the welcome's grid (names stay whole); one in Settings.
    var nameLines = 1

    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let isToggle = picked != nil
        let isPicked = picked == true
        let compactToggle = isToggle && pose == .closed
        let wideToggle = isToggle && pose == .wide
        let logoSize: CGFloat = compactToggle ? 52 : (wideToggle ? 48 : 56)
        let shape = RoundedRectangle(cornerRadius: 16)

        // Settings' tile keeps its 6; the welcome's held tall breathes at 8.
        let gap = isToggle && !compactToggle && !wideToggle ? Spacing.s8 : Spacing.s6

        VStack(spacing: gap) {
            ServiceLogo(service: service, size: logoSize)
                .opacity(isToggle && !isPicked ? 0.78 : 1)
            // `ServiceTile`'s label: `text-caption font-medium`.
            Text(verbatim: service.name)
                .kitFont(.caption, weight: .medium)
                .foregroundStyle(isPicked ? Color.white : .white.opacity(0.8))
                .lineLimit(nameLines)
                .multilineTextAlignment(.center)
        }
        .frame(maxWidth: .infinity, maxHeight: isToggle ? .infinity : nil, alignment: .center)
        .padding(.vertical, (compactToggle || wideToggle) ? Spacing.s12 : (isToggle ? Spacing.s16 : Spacing.s8))
        .padding(.horizontal, isToggle ? Spacing.s8 : Spacing.s2)
        .background {
            if isToggle {
                shape.fill(.white.opacity(isPicked ? 0.08 : 0.03))
            }
        }
        .overlay {
            if isToggle {
                shape.strokeBorder(
                    .white.opacity(isPicked ? 0.55 : 0.07),
                    lineWidth: isPicked ? 1.5 : 1
                )
            }
        }
        .overlay(alignment: .topTrailing) {
            if isPicked {
                PickCheckBadge()
                    .padding(compactToggle ? Spacing.s6 : Spacing.s8)
                    .transition(reduceMotion ? .opacity : .scale(scale: 0.7).combined(with: .opacity))
            }
        }
        .animation(reduceMotion ? nil : .snappy(duration: 0.18), value: isPicked)
        .contentShape(.rect(cornerRadius: isToggle ? 16 : 12))
    }
}

/// The white check disc of a picked service's tile, and of a poster counted
/// in the welcome.
struct PickCheckBadge: View {
    var diameter: CGFloat = 20
    var glyphSize: CGFloat = 11

    var body: some View {
        ZStack {
            Circle().fill(Color.white)
            GlyphIcon(glyph: .check13, size: glyphSize)
                .foregroundStyle(Color(.ink))
        }
        .frame(width: diameter, height: diameter)
        .accessibilityHidden(true)
    }
}
