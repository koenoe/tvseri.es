import Artwork
import Core
import SwiftUI

/// A decade's most-rated series (the web's `DecadeLandscape`). Open wide a
/// treemap 560 tall, each tile at the server's cell, 4 inside it, a tap
/// selecting it (a white ring) and the card under the map showing it.
/// Closed and held tall a ranked list with each one's vote bar; a tap
/// opens its card through the landing's overlay host.
struct DecadeLandscape: View {
    let items: [Landing.LandscapeItem]

    @Environment(\.pose) private var pose
    @Environment(OverlayPresenter<Landing.LandscapeItem>.self) private var presenter: OverlayPresenter<Landing.LandscapeItem>?
    @State private var selected = 0

    var body: some View {
        let shown = items.indices.contains(selected) ? items[selected] : items.first
        if pose == .wide {
            VStack(alignment: .leading, spacing: Spacing.s16) {
                Treemap(items: items, selected: $selected)
                if let shown {
                    DecadeCard(item: shown)
                }
            }
        } else {
            VStack(spacing: 2) {
                ForEach(Array(items.enumerated()), id: \.element.id) { index, item in
                    DecadeListRow(rank: index + 1, item: item, selected: index == selected) {
                        selected = index
                        presenter?.open(item)
                    }
                }
            }
            .padding(.horizontal, -Spacing.s8)
        }
    }
}

/// The map, 560 tall at the column's width: a tile a series at its cell.
private struct Treemap: View {
    let items: [Landing.LandscapeItem]
    @Binding var selected: Int

    @Environment(AppModel.self) private var model: AppModel?

    var body: some View {
        // Read once here, not per tile (`PosterRow`).
        let watched = model?.homeViewer.watchedIds ?? []
        GeometryReader { proxy in
            let size = proxy.size
            ForEach(Array(items.enumerated()), id: \.element.id) { index, item in
                let cell = item.cell
                let frame = CGRect(
                    x: size.width * cell.left / 100,
                    y: size.height * cell.top / 100,
                    width: size.width * cell.width / 100,
                    height: size.height * cell.height / 100
                )
                TreemapTile(item: item, selected: index == selected, watched: watched.contains(item.id)) {
                    selected = index
                }
                .padding(4)
                .frame(width: frame.width, height: frame.height)
                .position(x: frame.midX, y: frame.midY)
            }
        }
        .frame(height: 560)
        .accessibilityElement(children: .contain)
    }
}

/// A tile: the backdrop at 90% saturation under the scrim, the title (and
/// "24,000 votes" where it fits) 16 in from the sides, 12 up.
private struct TreemapTile: View {
    let item: Landing.LandscapeItem
    let selected: Bool
    let watched: Bool
    let select: () -> Void

    var body: some View {
        let scrim = Color(.sRGB, red: 10 / 255, green: 11 / 255, blue: 14 / 255)
        let votesLine = item.cell.votesLine
        Button(action: select) {
            ZStack(alignment: .bottomLeading) {
                Picture(item.backdrop, .hero, radius: 0, slot: .still)
                    .saturation(0.9)
                    .overlay {
                        LinearGradient(
                            stops: [
                                .init(color: scrim.opacity(0.92), location: 0),
                                .init(color: scrim.opacity(0.6), location: 0.34),
                                .init(color: scrim.opacity(0), location: 0.66),
                            ],
                            startPoint: .bottom,
                            endPoint: .top
                        )
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                VStack(alignment: .leading, spacing: Spacing.s4) {
                    Text(verbatim: item.title)
                        .kitFont(.body, weight: .semibold)
                        .foregroundStyle(.white)
                        .lineLimit(votesLine ? 1 : 2)
                        .multilineTextAlignment(.leading)
                    if votesLine {
                        MetaRow(items: [MetaItem(text: "\(item.votes) votes", glyph: .user13)])
                    }
                }
                .padding(.horizontal, Spacing.s16)
                .padding(.bottom, Spacing.s12)
            }
            .overlay(alignment: .topLeading) {
                if watched { WatchedBadge().padding(10) }
            }
            .background(Color(.sRGB, red: 0x1B / 255, green: 0x1D / 255, blue: 0x22 / 255))
            .clipShape(.rect(cornerRadius: 12))
            .overlay {
                RoundedRectangle(cornerRadius: 12)
                    .strokeBorder(selected ? .white : .white.opacity(0.1), lineWidth: selected ? 2 : 1)
            }
            .contentShape(.rect(cornerRadius: 12))
        }
        .buttonStyle(TileButton())
        .accessibilityLabel(Text(verbatim: "\(item.title), \(item.votes) votes\(watched ? ", watched" : "")"))
        .accessibilityAddTraits(selected ? .isSelected : [])
    }
}

/// The selected series' words, the mark pair at its end (the web's
/// `DecadeCard`): the card surface, 24 in, 32 between.
private struct DecadeCard: View {
    let item: Landing.LandscapeItem

    var body: some View {
        HStack(alignment: .center, spacing: Spacing.s32) {
            DecadeCardText(item: item)
                .id(item.id)
                .transition(.opacity)
                .frame(maxWidth: .infinity, alignment: .leading)
            LandingMarkPair(id: item.id, title: item.title, seasons: item.seasons, source: "landing-landscape")
                .padding(.top, Spacing.s4)
        }
        .animation(.easeOut(duration: 0.2), value: item.id)
        .padding(Spacing.s24)
        .cardSurface()
        .accessibilityElement(children: .contain)
    }
}

/// The kicker, the title (a link to the series), year · network · seasons
/// and the reason.
private struct DecadeCardText: View {
    let item: Landing.LandscapeItem
    /// The sheet's title can't be a link in the stack: it asks to open.
    var open: (() -> Void)?

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(verbatim: item.kicker.uppercased())
                .kitFont(.overline)
                .foregroundStyle(.white.opacity(0.6))
            Group {
                if let open {
                    Button(action: open) { title }
                } else {
                    NavigationLink(value: SeriesRoute(id: item.id, source: "landing-landscape")) { title }
                }
            }
            .buttonStyle(.plain)
            .padding(.top, Spacing.s8)
            if !item.meta.isEmpty {
                MetaRow(items: item.meta.map { MetaItem(text: $0.text, glyph: $0.icon.glyph) })
                    .padding(.top, Spacing.s8)
            }
            Text(verbatim: item.reason)
                .kitFont(.bodySm)
                .foregroundStyle(.white.opacity(0.8))
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, Spacing.s12)
        }
    }

    private var title: some View {
        Text(verbatim: item.title)
            .kitFont(.title3)
            .foregroundStyle(.white)
            .multilineTextAlignment(.leading)
    }
}

/// A place in the phone's list: the rank, the title over its vote bar
/// (white/70 on white/12, its share of the first's), the votes.
private struct DecadeListRow: View {
    let rank: Int
    let item: Landing.LandscapeItem
    let selected: Bool
    let open: () -> Void

    var body: some View {
        Button(action: open) {
            HStack(spacing: Spacing.s12) {
                Text(rank.grouped)
                    .kitFont(.title3)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
                    .frame(width: 32, alignment: .trailing)
                VStack(alignment: .leading, spacing: Spacing.s8) {
                    Text(verbatim: item.title)
                        .kitFont(.bodySm, weight: .semibold)
                        .foregroundStyle(.white)
                        .lineLimit(1)
                    Capsule()
                        .fill(.white.opacity(0.12))
                        .frame(height: 4)
                        .overlay(alignment: .leading) {
                            GeometryReader { proxy in
                                Capsule()
                                    .fill(.white.opacity(0.7))
                                    .frame(width: proxy.size.width * min(1, max(0, item.bar / 100)))
                            }
                        }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                Text(verbatim: item.votes)
                    .kitFont(.caption)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
            }
            .padding(.horizontal, Spacing.s8)
            .padding(.vertical, 10)
            .background(.white.opacity(selected ? 0.08 : 0), in: .rect(cornerRadius: 12))
            .contentShape(.rect(cornerRadius: 12))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(Text(verbatim: "\(rank). \(item.title), \(item.votes) votes"))
        .accessibilityAddTraits(selected ? .isSelected : [])
    }
}

/// The one overlay a landing shows: a decade's card from its ranked list,
/// the bottom card closed, a sheet held tall. Open wide the treemap draws the
/// card under the map, so it closes when the window turns wide.
extension Landing.LandscapeItem: @MainActor DuoOverlay {
    var wideForm: DuoWideForm { .none }

    var cardStyle: ClosedCardStyle { ClosedCardStyle(sizing: .fit) }
}

/// A decade's card in the landing's overlay: the words, then the mark pair
/// 24 under them. Its title and Continue open the series (closing the
/// overlay first).
struct DecadeOverlayBody: View {
    let item: Landing.LandscapeItem
    let onClose: () -> Void

    @Environment(DiscoverNavigator.self) private var navigator: DiscoverNavigator?

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            DecadeCardText(item: item, open: open)
            LandingMarkPair(id: item.id, title: item.title, seasons: item.seasons, source: "landing-landscape", open: open)
        }
        .padding(.horizontal, Spacing.page)
        .padding(.top, Spacing.s8)
        .padding(.bottom, Spacing.s40)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func open() {
        onClose()
        navigator?.open(SeriesRoute(id: item.id, source: "landing-landscape"))
    }
}

/// Held tall: the card in a sheet fitted to it, Close in its bar (rule 5).
/// In a scroll view as the other fitted sheets: past the screen's height
/// (the largest text sizes) the card scrolls instead of being cut off.
struct DecadeSheet: View {
    let item: Landing.LandscapeItem
    let onClose: () -> Void

    @Environment(\.toastCenter) private var toast
    @Environment(\.self) private var environment
    @State private var measuredHeight: CGFloat = 0
    @State private var estimate = SheetEstimate()
    @State private var bar = FittedSheet.barEstimate

    var body: some View {
        let card = DecadeOverlayBody(item: item, onClose: onClose)
        let height = measuredHeight > 0 ? measuredHeight : estimate.height(of: card, in: environment)

        NavigationStack {
            ScrollView {
                card.measuresSheetContent($measuredHeight)
            }
            .scrollBounceBehavior(.basedOnSize)
            .scrollIndicators(.hidden)
            .measuresSheetBar($bar)
            .sheetChrome()
            .toolbar {
                SheetClose(action: onClose)
            }
        }
        .presentationDetents([FittedSheet.detent(content: height, bar: bar)])
        .presentationDragIndicator(.visible)
        .duoSheetPlacement()
        // The landing's host hides its own under a sheet.
        .overlay {
            if let toast { ToastOverlay(center: toast) }
        }
    }
}
