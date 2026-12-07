import AuthenticationServices
import Core
import SwiftUI

/// The hero's progress line (`ProgressBar` in web):
/// - Signed out: aired track + series size facts (`Series.Progress`), tapping
///   asks to sign in.
/// - Signed in: segmented watched/skipped/open/unaired runs + percentage +
///   live facts (`SeriesMe.Progress`), tapping opens Watch History.
struct ProgressLine: View {
    let signedOut: Series.Progress?
    var signedIn: SeriesMe.Progress? = nil
    var onOpenHistory: (() -> Void)? = nil

    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @Environment(\.pose) private var pose

    /// Signed-out initializer kept for previews and snapshots.
    init(progress: Series.Progress) {
        self.signedOut = progress
        self.signedIn = nil
        self.onOpenHistory = nil
    }

    init(signedOut: Series.Progress?, signedIn: SeriesMe.Progress?, onOpenHistory: @escaping () -> Void) {
        self.signedOut = signedOut
        self.signedIn = signedIn
        self.onOpenHistory = onOpenHistory
    }

    var body: some View {
        if let signedIn {
            Button {
                onOpenHistory?()
            } label: {
                ProgressLineLayout {
                    MemberProgressTrack(progress: signedIn)
                    HStack(spacing: Spacing.s4) {
                        Text(memberFactsText(signedIn))
                            .kitFont(.meta)
                            .monospacedDigit()
                            .lineLimit(1)
                        GlyphIcon(systemName: "chevron.right", size: 11, textStyle: .footnote, weight: .semibold)
                            .accessibilityHidden(true)
                    }
                    .foregroundStyle(.white.opacity(0.65))
                }
                .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
                .contentShape(.rect)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(signedIn.label)
        } else if let progress = signedOut, !progress.facts.isEmpty {
            Button {
                if model.phase == .signedIn {
                    onOpenHistory?()
                } else {
                    Task { await model.signIn(with: webAuthenticationSession) }
                }
            } label: {
                ProgressLineLayout {
                    ProgressTrack(aired: progress.aired, airing: progress.airing)
                    HStack(spacing: Spacing.s4) {
                        Text(progress.facts.joined(separator: " · "))
                            .kitFont(.meta)
                            .monospacedDigit()
                            .lineLimit(1)
                        GlyphIcon(systemName: "chevron.right", size: 11, textStyle: .footnote, weight: .semibold)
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

    private func memberFactsText(_ progress: SeriesMe.Progress) -> String {
        let narrow = pose == .closed
        let texts = progress.facts.map { fact in
            if narrow, let short = fact.short, !short.isEmpty {
                return short
            }
            return fact.text
        }
        return texts.joined(separator: " · ")
    }
}

/// Signed-in segmented progress track (`ShowProgressTrack`): watched segments
/// in cyan, skipped in muted white/35, open aired in white/20, unaired in
/// white/10, with the airing tick when a season is airing.
struct MemberProgressTrack: View {
    let progress: SeriesMe.Progress

    @Environment(\.displayScale) private var displayScale

    var body: some View {
        let total = max(1, progress.runs.reduce(0) { $0 + max(0, $1.count) })
        let airedShare = min(1, max(0, progress.aired / 100))

        GeometryReader { proxy in
            let width = proxy.size.width
            ZStack(alignment: .leading) {
                RoundedRectangle(cornerRadius: 2)
                    .fill(.white.opacity(0.12))
                    .frame(height: ProgressTrack.height)

                HStack(spacing: 0) {
                    ForEach(Array(progress.runs.enumerated()), id: \.offset) { _, run in
                        let fraction = CGFloat(max(0, run.count)) / CGFloat(total)
                        Rectangle()
                            .fill(color(for: run.state))
                            .frame(width: max(0, width * fraction), height: ProgressTrack.height)
                    }
                }
                .clipShape(RoundedRectangle(cornerRadius: 2))

                if progress.airing {
                    RoundedRectangle(cornerRadius: 1)
                        .fill(.white.opacity(0.75))
                        .frame(width: 2, height: ProgressTrack.height + ProgressTrack.tickReach * 2)
                        .offset(x: snapped(width * airedShare) - 1)
                }
            }
            .frame(maxHeight: .infinity)
        }
        .frame(height: ProgressTrack.height + ProgressTrack.tickReach * 2)
        .accessibilityHidden(true)
    }

    private func color(for state: SeriesMe.RunState) -> Color {
        switch state {
        case .watched: .cyan
        case .skipped: .white.opacity(0.45)
        case .open: .white.opacity(0.24)
        case .unaired, .unknown: .white.opacity(0.08)
        }
    }

    private func snapped(_ value: CGFloat) -> CGFloat {
        (value * displayScale).rounded() / displayScale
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
