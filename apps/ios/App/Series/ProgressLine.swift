import AuthenticationServices
import Core
import SwiftUI

/// The hero's progress line signed out (the web's `ProgressBar` with
/// `SizeFacts`; Guide · Components, Progress; Show · states, Signed out):
/// the web's signed-out track (aired share, the airing tick), then the series' size in `meta`
/// white/60, facts 6 apart around " · ", ending in an 11 pt chevron; laid
/// out by its own width as the web's `ProgressLineLayout`; one 44 pt
/// button which, signed out, asks to sign in (the web's `promptSignIn`).
/// The facts come from the server.
struct ProgressLine: View {
    let progress: Series.Progress

    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession

    var body: some View {
        Button {
            Task { await model.signIn(with: webAuthenticationSession) }
        } label: {
            ProgressLineLayout {
                ProgressTrack(aired: progress.aired, airing: progress.airing)
                HStack(spacing: Spacing.s4) {
                    Text(progress.facts.joined(separator: " · "))
                        .kitFont(.meta)
                        .monospacedDigit()
                        .lineLimit(1)
                    GlyphIcon(systemName: "chevron.right", size: 11)
                        .accessibilityHidden(true)
                }
                .foregroundStyle(.white.opacity(0.6))
            }
            .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .disabled(model.isSigningIn)
        .accessibilityLabel(progress.label)
    }
}

/// The web's `ProgressLineLayout`, by the line's own width (its container
/// query): from 28rem (448) one row, the track taking what the facts leave
/// (at least 80) in the facts' 20 pt line, the facts 16 after it, as
/// production draws it held tall; narrower the track over the facts, 8
/// apart (the boards' stack). Two subviews: the track, then the facts.
struct ProgressLineLayout: Layout {
    static let rowFrom: CGFloat = 448
    private static let trackMin: CGFloat = 80
    private static let rowGap = Spacing.s16
    private static let stackGap = Spacing.s8

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        guard subviews.count == 2 else { return .zero }
        let width = proposal.width ?? subviews[1].sizeThatFits(.unspecified).width
        if width >= Self.rowFrom {
            let facts = subviews[1].sizeThatFits(ProposedViewSize(width: factsRoom(width, subviews), height: nil))
            return CGSize(width: width, height: max(Self.row, facts.height))
        }
        let track = subviews[0].sizeThatFits(ProposedViewSize(width: width, height: nil))
        let facts = subviews[1].sizeThatFits(ProposedViewSize(width: width, height: nil))
        return CGSize(width: width, height: track.height + Self.stackGap + facts.height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        guard subviews.count == 2 else { return }
        if bounds.width >= Self.rowFrom {
            let room = factsRoom(bounds.width, subviews)
            let facts = subviews[1].sizeThatFits(ProposedViewSize(width: room, height: nil))
            let trackWidth = bounds.width - Self.rowGap - facts.width
            subviews[0].place(at: CGPoint(x: bounds.minX, y: bounds.midY), anchor: .leading, proposal: ProposedViewSize(width: trackWidth, height: nil))
            subviews[1].place(at: CGPoint(x: bounds.maxX - facts.width, y: bounds.midY), anchor: .leading, proposal: ProposedViewSize(facts))
        } else {
            let track = subviews[0].sizeThatFits(ProposedViewSize(width: bounds.width, height: nil))
            subviews[0].place(at: CGPoint(x: bounds.minX, y: bounds.minY), proposal: ProposedViewSize(width: bounds.width, height: track.height))
            subviews[1].place(
                at: CGPoint(x: bounds.minX, y: bounds.minY + track.height + Self.stackGap),
                proposal: ProposedViewSize(width: bounds.width, height: nil)
            )
        }
    }

    /// The web's `h-5` row the track centres in.
    private static let row: CGFloat = 20

    /// The facts' width in a row: their own, up to what leaves the track 80.
    private func factsRoom(_ width: CGFloat, _ subviews: Subviews) -> CGFloat {
        min(subviews[1].sizeThatFits(.unspecified).width, width - Self.rowGap - Self.trackMin)
    }
}

/// The web's signed-out track (`ShowProgressTrack` → `SlidingProgressTrack`,
/// nothing watched): the 4 pt track at white/12, r2, the aired share filled
/// at white/30 (`TrackAired`), and while a season airs a 2 pt white/70 tick
/// at the aired share, reaching 4 above and below the track (`TrackTick`).
/// Each part sets its own height: the fill once shared a ZStack with the
/// 12 pt tick and took the stack's 12, a thick bar with the track showing
/// through its middle (owner's Duo, 7 Dec). Edges land on whole pixels.
/// Decorative: the button's label says it all.
struct ProgressTrack: View {
    let aired: Double
    let airing: Bool

    static let height: CGFloat = 4
    /// How far the tick reaches past the track, above and below.
    static let tickReach: CGFloat = 4

    @Environment(\.displayScale) private var displayScale

    var body: some View {
        let share = min(1, max(0, aired / 100))
        RoundedRectangle(cornerRadius: 2)
            .fill(.white.opacity(0.12))
            .frame(height: Self.height)
            .overlay(alignment: .leading) {
                GeometryReader { proxy in
                    RoundedRectangle(cornerRadius: 2)
                        .fill(.white.opacity(0.3))
                        .frame(width: snapped(proxy.size.width * share), height: Self.height)
                }
            }
            .overlay(alignment: .leading) {
                if airing {
                    GeometryReader { proxy in
                        RoundedRectangle(cornerRadius: 1)
                            .fill(.white.opacity(0.7))
                            .frame(width: 2, height: Self.height + Self.tickReach * 2)
                            .offset(x: snapped(proxy.size.width * share) - 1, y: -Self.tickReach)
                    }
                }
            }
            .accessibilityHidden(true)
    }

    private func snapped(_ value: CGFloat) -> CGFloat {
        (value * displayScale).rounded() / displayScale
    }
}
