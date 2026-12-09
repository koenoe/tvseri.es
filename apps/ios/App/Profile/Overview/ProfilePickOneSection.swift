import Artwork
import Core
import SwiftUI

/// Web `StartSomethingNew` (`sidebar/StartSomethingNew.tsx` + `DeckFan.tsx`):
/// `"Pick one"` fanned 5-poster roulette card (`132 × 198` scaled `0.8`), pink
/// radial glow, optional source pill, network wordmark + title + meta row, and
/// `44 pt` `Not now` / white `Pick again` or `Add to watchlist` / `Open` controls.
struct ProfilePickOneSection: View {
    let pickOne: ProfileOverview.PickOne
    let region: String
    let toast: ToastCenter
    var onOpenWatchlist: () -> Void = {}

    @Environment(AppModel.self) private var model
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @State private var orderedCards: [ProfileOverview.PickOneCard] = []
    @State private var addedIDs: Set<Int> = []
    @State private var busyID: Int?

    var body: some View {
        let deck = activeCards
        let front = deck.first

        VStack(alignment: .leading, spacing: Spacing.s16) {
            ProfileSectionHead(
                title: "Pick one",
                size: .side,
                trailing: {
                    if pickOne.watchlistCount > 0 {
                        ProfileHeadLink(title: "Watchlist", action: onOpenWatchlist)
                    } else {
                        Text("Watchlist")
                            .kitFont(.bodySm, weight: .medium)
                            .foregroundStyle(.white.opacity(0.6))
                    }
                }
            )

            if let front {
                deckFrame(front: front, deck: deck)
            } else {
                ProfileEmptyState(
                    glyph: .trending13,
                    title: "No picks yet",
                    subtitle: "Nothing to suggest right now.",
                    minHeight: 368,
                    cornerRadius: 16
                )
            }
        }
        .onAppear {
            if orderedCards.isEmpty {
                orderedCards = pickOne.cards
            }
        }
        .onChange(of: pickOne.cards) { _, next in
            orderedCards = next
        }
    }

    private var activeCards: [ProfileOverview.PickOneCard] {
        orderedCards.isEmpty ? pickOne.cards : orderedCards
    }

    private func deckFrame(
        front: ProfileOverview.PickOneCard,
        deck: [ProfileOverview.PickOneCard]
    ) -> some View {
        let shape = RoundedRectangle(cornerRadius: 16)
        let route = SeriesRoute(
            id: front.seriesId,
            source: "profile-pick-one",
            color: front.backdropColor
        )
        let hasBadge = pickOne.badge?.isEmpty == false

        return VStack(spacing: 18) {
            if let badge = pickOne.badge, !badge.isEmpty {
                sourceBadge(badge)
            }

            fannedDeck(deck, frontRoute: route)
                .padding(.vertical, -Spacing.s8)

            VStack(spacing: Spacing.s12) {
                NavigationLink(value: route) {
                    HStack(alignment: .firstTextBaseline, spacing: 10) {
                        if let logo = front.networkLogo, !logo.isEmpty {
                            LogoMark(url: logo, slot: .icon) {
                                EmptyView()
                            }
                            .frame(maxWidth: 64, maxHeight: 15)
                            .brightness(1)
                        } else if let network = front.networkName, !network.isEmpty {
                            Text(network)
                                .kitFont(.caption, weight: .semibold)
                                .foregroundStyle(.white.opacity(0.92))
                                .padding(.horizontal, Spacing.s6)
                                .frame(height: 18)
                                .background(.white.opacity(0.12), in: .rect(cornerRadius: 6))
                        }

                        Text(front.title)
                            .kitFont(.body, weight: .semibold)
                            .foregroundStyle(.white)
                            .lineLimit(1)
                    }
                }
                .buttonStyle(.plain)

                Text(front.metaLine)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
                    .lineLimit(1)
            }
            .frame(maxWidth: .infinity)

            controlsRow(front: front, deckCount: deck.count, route: route)
        }
        .frame(maxWidth: .infinity)
        .padding(.horizontal, Spacing.s16)
        .padding(.top, hasBadge ? Spacing.s20 : 26)
        .padding(.bottom, Spacing.s20)
        .background {
            ZStack {
                shape.fill(.black.opacity(0.22))
                RadialGradient(
                    stops: [
                        .init(color: .pink.opacity(0.10), location: 0),
                        .init(color: .clear, location: 0.70),
                    ],
                    center: UnitPoint(x: 0.5, y: 0.38),
                    startRadius: 10,
                    endRadius: 210
                )
            }
            .clipShape(shape)
        }
    }

    private func sourceBadge(_ label: String) -> some View {
        let glyph: Glyph = pickOne.source == .circle ? .users13 : .trending13
        return HStack(spacing: Spacing.s6) {
            GlyphIcon(glyph: glyph, size: 13)
            Text(label)
                .kitFont(.caption, weight: .medium)
                .lineLimit(1)
        }
        .foregroundStyle(.white.opacity(0.8))
        .padding(.horizontal, 10)
        .frame(height: 24)
        .background(.white.opacity(0.06), in: .capsule)
    }

    private func fannedDeck(_ deck: [ProfileOverview.PickOneCard], frontRoute: SeriesRoute) -> some View {
        let slots = Array(deck.prefix(6))
        return ZStack {
            ForEach(Array(slots.enumerated()), id: \.element.id) { index, card in
                let spec = FanSlot.spec(for: index)
                let cardShape = RoundedRectangle(cornerRadius: 14)

                Group {
                    if index == 0 {
                        NavigationLink(value: frontRoute) {
                            cardArtwork(card, shape: cardShape, dim: spec.dim)
                        }
                        .buttonStyle(TileButton())
                        .seriesZoomSource(frontRoute)
                    } else {
                        cardArtwork(card, shape: cardShape, dim: spec.dim)
                            .allowsHitTesting(false)
                    }
                }
                .frame(width: 132, height: 198)
                .shadow(color: .black.opacity(0.85), radius: 20, y: 12)
                .offset(x: spec.x, y: spec.y)
                .rotationEffect(.degrees(spec.degrees))
                .scaleEffect(0.8)
                .opacity(spec.opacity)
                .zIndex(Double(slots.count - index))
            }
        }
        .frame(width: 260, height: 184)
        .animation(reduceMotion ? nil : .spring(duration: 0.36, bounce: 0.14), value: activeCards.map(\.seriesId))
    }

    private func cardArtwork(
        _ card: ProfileOverview.PickOneCard,
        shape: RoundedRectangle,
        dim: Double
    ) -> some View {
        Picture(card.poster, .poster, radius: 14, title: card.title)
            .overlay {
                if dim > 0 {
                    shape.fill(.black.opacity(dim))
                }
            }
            .overlay {
                shape.strokeBorder(.white.opacity(0.1), lineWidth: 1)
            }
            .clipShape(shape)
    }

    private func controlsRow(
        front: ProfileOverview.PickOneCard,
        deckCount: Int,
        route: SeriesRoute
    ) -> some View {
        let isTrending = pickOne.source == .trending
        let onWatchlist = front.onWatchlist || addedIDs.contains(front.seriesId)

        return HStack(spacing: Spacing.s12) {
            CircleActionButton(
                glyph: .close16,
                size: 44,
                isDisabled: deckCount < 2,
                accessibilityLabel: "Not now"
            ) {
                sendFrontToBack()
            }

            if isTrending {
                Button {
                    toggleWatchlist(front, currentlyOn: onWatchlist)
                } label: {
                    HStack(spacing: Spacing.s8) {
                        GlyphIcon(glyph: onWatchlist ? .check16 : .plus16, size: 16)
                        Text(onWatchlist ? "On watchlist" : "Add to watchlist")
                            .kitFont(.bodySm, weight: .medium)
                    }
                    .foregroundStyle(Color.ink)
                    .padding(.leading, Spacing.s12)
                    .padding(.trailing, Spacing.s16)
                    .frame(height: 44)
                    .background(.white, in: .capsule)
                }
                .buttonStyle(.plain)
                .disabled(busyID == front.seriesId)
            } else {
                Button {
                    pickAnother(deckCount: deckCount)
                } label: {
                    HStack(spacing: Spacing.s8) {
                        GlyphIcon(glyph: .shuffle16, size: 16)
                        Text("Pick again")
                            .kitFont(.bodySm, weight: .medium)
                    }
                    .foregroundStyle(Color.ink)
                    .padding(.leading, 14)
                    .padding(.trailing, Spacing.s16)
                    .frame(height: 44)
                    .background(.white, in: .capsule)
                }
                .buttonStyle(.plain)
                .disabled(deckCount < 2)
                .opacity(deckCount < 2 ? 0.4 : 1)
            }

            NavigationLink(value: route) {
                ZStack {
                    Circle().strokeBorder(.white.opacity(0.2), lineWidth: 2)
                    GlyphIcon(glyph: .arrowRight16, size: 16)
                        .foregroundStyle(.white.opacity(0.8))
                }
                .frame(width: 44, height: 44)
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Open \(front.title)")
        }
    }

    private func sendFrontToBack() {
        var deck = activeCards
        guard deck.count > 1 else { return }
        let first = deck.removeFirst()
        deck.append(first)
        orderedCards = deck
    }

    private func pickAnother(deckCount: Int) {
        var deck = activeCards
        guard deckCount > 1 else { return }
        let shift = Int.random(in: 1..<deck.count)
        let prefix = Array(deck.prefix(shift))
        deck.removeFirst(shift)
        deck.append(contentsOf: prefix)
        orderedCards = deck
    }

    private func toggleWatchlist(_ card: ProfileOverview.PickOneCard, currentlyOn: Bool) {
        guard busyID == nil else { return }
        busyID = card.seriesId
        if currentlyOn {
            addedIDs.remove(card.seriesId)
        } else {
            addedIDs.insert(card.seriesId)
        }
        Task {
            defer { busyID = nil }
            do {
                _ = try await model.applyMutation(
                    card.seriesId,
                    region: region,
                    command: .setInList(list: .watchlist, value: !currentlyOn)
                )
            } catch {
                if currentlyOn {
                    addedIDs.insert(card.seriesId)
                } else {
                    addedIDs.remove(card.seriesId)
                }
                toast.show("Couldn’t update watchlist.", isError: true)
            }
        }
    }
}

private struct FanSlot {
    let x: CGFloat
    let y: CGFloat
    let degrees: Double
    let opacity: Double
    let dim: Double

    static func spec(for position: Int) -> FanSlot {
        switch position {
        case 0: FanSlot(x: 0, y: 0, degrees: 0, opacity: 1, dim: 0)
        case 1: FanSlot(x: -44, y: 6, degrees: -7, opacity: 1, dim: 0.25)
        case 2: FanSlot(x: 44, y: 6, degrees: 7, opacity: 1, dim: 0.25)
        case 3: FanSlot(x: -84, y: 22, degrees: -14, opacity: 1, dim: 0.45)
        case 4: FanSlot(x: 84, y: 22, degrees: 14, opacity: 1, dim: 0.45)
        default: FanSlot(x: 0, y: 24, degrees: 0, opacity: 0, dim: 0.45)
        }
    }
}
