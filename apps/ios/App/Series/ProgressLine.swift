import Core
import SwiftUI

/// The hero's progress line (`ProgressBar` + `ShowProgressTrack` + `ProgressCaption`
/// in web):
/// - Signed out: aired track (`white/30` on `white/12`) + series size facts,
///   tapping asks to sign in.
/// - Signed in: white watched fill, dashed `white/75` skipped (3 pt on, 2 pt
///   off), `white/30` open aired, `white/12` unaired ground, `white/70` airing
///   tick; bold `white/80` percentage + `white/60` facts with subtle 11 pt
///   icons; tapping opens Watch History.
struct ProgressLine: View {
    let signedOut: Series.Progress?
    let signedIn: SeriesMe.Progress?
    let onOpenHistory: () -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.signInActions) private var signInActions

    var body: some View {
        if let signedIn {
            Button(action: onOpenHistory) {
                ProgressLineLayout {
                    MemberProgressTrack(progress: signedIn)
                        .recordsSnapshotFrame("progress-track")
                    MemberProgressPercent(percent: signedIn.percent)
                    MemberProgressCaption(progress: signedIn, showChevron: true)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.vertical, 10)
                .contentShape(.rect)
                .padding(.vertical, -10)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(signedIn.label)
        } else if let progress = signedOut, !progress.facts.isEmpty {
            Button {
                if model.phase == .signedIn {
                    onOpenHistory()
                } else {
                    signInActions.ask()
                }
            } label: {
                ProgressLineLayout {
                    ProgressTrack(aired: progress.aired, airing: progress.airing)
                        .recordsSnapshotFrame("progress-track")
                    HStack(spacing: Spacing.s4) {
                        Text(progress.facts.joined(separator: " · "))
                            .kitFont(.caption, weight: .medium)
                            .monospacedDigit()
                            .lineLimit(1)
                        GlyphIcon(systemName: "chevron.right", size: 11, textStyle: .footnote, weight: .semibold)
                            .accessibilityHidden(true)
                    }
                    .foregroundStyle(.white.opacity(0.6))
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.vertical, 10)
                .contentShape(.rect)
                .padding(.vertical, -10)
            }
            .buttonStyle(.plain)
            .disabled(model.isSigningIn)
            .accessibilityLabel(progress.label)
        }
    }
}

/// The member's line while their progress loads (the web's
/// `ProgressSkeleton`): the track, percentage and facts each in the real
/// line's box, in its layout, so the line lands without moving anything:
/// the bar on the percentage's 20 pt row, the facts' 20 pt line under it
/// closed, beside it from 448 pt. The caller pulses it.
struct ProgressLineGhost: View {
    var body: some View {
        ProgressLineLayout {
            Ghost(shape: RoundedRectangle(cornerRadius: 2))
                .frame(height: ProgressTrack.height)
                // `MemberProgressTrack`'s box: the airing tick's reach.
                .frame(height: ProgressTrack.height + ProgressTrack.tickReach * 2)
                .recordsSnapshotFrame("progress-track")
            GhostLine(.caption, weight: .medium, width: .points(32))
            GhostLine(.caption, weight: .medium, width: .points(128))
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityHidden(true)
    }
}

/// Bold tabular percentage placed beside the track on both narrow and wide layouts.
struct MemberProgressPercent: View {
    let percent: String

    var body: some View {
        if !percent.isEmpty {
            Text(percent)
                .kitFont(.caption, weight: .medium)
                .monospacedDigit()
                .foregroundStyle(.white.opacity(0.8))
                .lineLimit(1)
        }
    }
}

/// Facts caption (`ProgressCaption.tsx`): `"312 watched · 68 skipped · 46h left"`
/// in `white/60` with 11 pt 65% glyphs wherever `fact.icon` is set; the
/// percentage sits beside the track (`MemberProgressPercent`).
struct MemberProgressCaption: View {
    let progress: SeriesMe.Progress
    var showChevron = false

    @Environment(\.pose) private var pose
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        if typeSize.isAccessibilitySize {
            FlowLayout(spacing: Spacing.s4, lineSpacing: Spacing.s2) {
                ForEach(Array(progress.facts.enumerated()), id: \.offset) { index, fact in
                    HStack(spacing: Spacing.s4) {
                        if index > 0 { dot("·") }
                        words(of: fact)
                    }
                }
                if showChevron { chevron }
            }
        } else {
            HStack(spacing: 0) {
                ForEach(Array(progress.facts.enumerated()), id: \.offset) { index, fact in
                    if index > 0 { dot(" · ") }
                    words(of: fact)
                }
                if showChevron {
                    chevron
                        .padding(.leading, Spacing.s4)
                }
            }
            .lineLimit(1)
        }
    }

    private func dot(_ text: String) -> some View {
        Text(verbatim: text)
            .kitFont(.caption, weight: .medium)
            .foregroundStyle(.white.opacity(0.6))
    }

    private func words(of fact: SeriesMe.Fact) -> some View {
        HStack(spacing: Spacing.s4) {
            if fact.icon, let icon = Self.icon(for: fact.kind) {
                icon
                    .opacity(0.65)
                    .accessibilityHidden(true)
            }
            Text((pose == .closed ? fact.short : nil) ?? fact.text)
                .kitFont(.caption, weight: .medium)
                .monospacedDigit()
        }
        .foregroundStyle(.white.opacity(0.6))
    }

    private var chevron: some View {
        GlyphIcon(systemName: "chevron.right", size: 11, textStyle: .footnote, weight: .semibold)
            .foregroundStyle(.white.opacity(0.55))
            .accessibilityHidden(true)
    }

    private static func icon(for kind: SeriesMe.FactKind) -> GlyphIcon? {
        switch kind {
        case .left: GlyphIcon(glyph: .clock13, size: 11)
        case .next: GlyphIcon(glyph: .calendar13, size: 11)
        case .skipped: GlyphIcon(glyph: .skipped13, size: 11)
        case .stopped: GlyphIcon(systemName: "stop.circle", size: 11, textStyle: .caption2, weight: .medium)
        case .waiting: GlyphIcon(glyph: .binge13, size: 11)
        case .watched: GlyphIcon(glyph: .eye13, size: 11)
        default: nil
        }
    }
}

/// Signed-in progress bar matching web `ShowProgressTrack.tsx` + `skippedLook.ts`:
/// - `watched`: solid **pure white** (`Color.white`)
/// - `skipped`: dashed `white/75` (3 pt on, 2 pt off)
/// - `open` (aired unwatched): `white/30`
/// - `unaired`: ground itself (`white/12`)
/// - airing tick: `2 pt` `white/70` reaching `4 pt` above & below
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
                        let segWidth = max(0, width * fraction)
                        runSegment(state: run.state, width: segWidth)
                    }
                }
                .clipShape(RoundedRectangle(cornerRadius: 2))

                if progress.airing {
                    RoundedRectangle(cornerRadius: 1)
                        .fill(.white.opacity(0.7))
                        .frame(width: 2, height: ProgressTrack.height + ProgressTrack.tickReach * 2)
                        .offset(x: snapped(width * airedShare) - 1)
                }
            }
            .frame(maxHeight: .infinity)
        }
        .frame(height: ProgressTrack.height + ProgressTrack.tickReach * 2)
        .accessibilityHidden(true)
    }

    @ViewBuilder
    private func runSegment(state: SeriesMe.RunState, width: CGFloat) -> some View {
        switch state {
        case .watched:
            Rectangle()
                .fill(.white)
                .frame(width: width, height: ProgressTrack.height)
        case .open:
            Rectangle()
                .fill(.white.opacity(0.3))
                .frame(width: width, height: ProgressTrack.height)
        case .skipped:
            SkippedDashBar()
                .frame(width: width, height: ProgressTrack.height)
        case .unaired, .unknown:
            Color.clear
                .frame(width: width, height: ProgressTrack.height)
        }
    }

    private func snapped(_ value: CGFloat) -> CGFloat {
        (value * displayScale).rounded() / displayScale
    }
}

/// Web's `SKIPPED_LOOK`: repeating 3 pt `white/75`, 2 pt transparent.
private struct SkippedDashBar: View {
    var body: some View {
        Canvas { context, size in
            var x: CGFloat = 0
            while x < size.width {
                let w = min(3, size.width - x)
                context.fill(
                    Path(CGRect(x: x, y: 0, width: w, height: size.height)),
                    with: .color(.white.opacity(0.75))
                )
                x += 5
            }
        }
    }
}

/// The web's `ProgressLineLayout`, by the line's own width (its container
/// query):
/// - Wide (`width >= 448`): one row `[track] [16] [percent? 12] [facts]`.
/// - Narrow (`width < 448`): row 1 `[track] [12] [percent?]`, row 2 `[facts]`
///   8 pt below (matching web's `ProgressLineLayout.tsx`: `"━━━━━━ 76%"` on row 1,
///   facts on row 2 with no leading dot).
/// Its subviews: the track, a percentage when there is one, the facts.
struct ProgressLineLayout: Layout {
    static let rowFrom: CGFloat = 448
    private static let trackMin: CGFloat = 80
    private static let rowGap = Spacing.s16
    private static let percentGap = Spacing.s12
    private static let stackGap = Spacing.s8
    /// The web's `h-5` row the track centres in.
    private static let row: CGFloat = 20

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        guard let track = subviews.first, let facts = subviews.last else { return .zero }
        let percent = percentage(in: subviews)
        let width = proposal.width ?? facts.sizeThatFits(.unspecified).width
        if width >= Self.rowFrom {
            let factsSize = inRow(facts, width: width, reserve: percent.reserve)
            return CGSize(width: width, height: max(Self.row, percent.size.height, factsSize.height))
        }
        let trackSize = track.sizeThatFits(ProposedViewSize(width: max(0, width - percent.reserve), height: nil))
        let factsSize = facts.sizeThatFits(ProposedViewSize(width: width, height: nil))
        return CGSize(width: width, height: max(trackSize.height, percent.size.height) + Self.stackGap + factsSize.height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        guard let track = subviews.first, let facts = subviews.last else { return }
        let percent = percentage(in: subviews)
        if bounds.width >= Self.rowFrom {
            let factsSize = inRow(facts, width: bounds.width, reserve: percent.reserve)
            let trailing = percent.reserve + factsSize.width
            let trackWidth = max(Self.trackMin, bounds.width - Self.rowGap - trailing)
            track.place(at: CGPoint(x: bounds.minX, y: bounds.midY), anchor: .leading, proposal: ProposedViewSize(width: trackWidth, height: nil))
            percent.view?.place(at: CGPoint(x: bounds.maxX - trailing, y: bounds.midY), anchor: .leading, proposal: ProposedViewSize(percent.size))
            facts.place(at: CGPoint(x: bounds.maxX - factsSize.width, y: bounds.midY), anchor: .leading, proposal: ProposedViewSize(factsSize))
        } else {
            let trackWidth = max(0, bounds.width - percent.reserve)
            let trackHeight = track.sizeThatFits(ProposedViewSize(width: trackWidth, height: nil)).height
            let rowHeight = max(trackHeight, percent.size.height)
            let midY = bounds.minY + rowHeight / 2
            track.place(at: CGPoint(x: bounds.minX, y: midY), anchor: .leading, proposal: ProposedViewSize(width: trackWidth, height: trackHeight))
            percent.view?.place(at: CGPoint(x: bounds.maxX - percent.size.width, y: midY), anchor: .leading, proposal: ProposedViewSize(percent.size))
            facts.place(
                at: CGPoint(x: bounds.minX, y: bounds.minY + rowHeight + Self.stackGap),
                proposal: ProposedViewSize(width: bounds.width, height: nil)
            )
        }
    }

    /// The percentage, its size, and the room it and its gap take from the track.
    private func percentage(in subviews: Subviews) -> (view: LayoutSubview?, size: CGSize, reserve: CGFloat) {
        guard subviews.count == 3 else { return (nil, .zero, 0) }
        let size = subviews[1].sizeThatFits(.unspecified)
        return (subviews[1], size, size.width > 0 ? size.width + Self.percentGap : 0)
    }

    /// The facts' size in the one row: their own width, up to what leaves the track 80.
    private func inRow(_ facts: LayoutSubview, width: CGFloat, reserve: CGFloat) -> CGSize {
        let room = max(0, min(facts.sizeThatFits(.unspecified).width, width - Self.rowGap - reserve - Self.trackMin))
        return facts.sizeThatFits(ProposedViewSize(width: room, height: nil))
    }
}

/// The web's signed-out track (`ShowProgressTrack` → `SlidingProgressTrack`,
/// nothing watched): the 4 pt track at white/12, r2, the aired share filled
/// at white/30 (`TrackAired`), and while a season airs a 2 pt white/70 tick
/// at the aired share, reaching 4 above and below the track (`TrackTick`).
struct ProgressTrack: View {
    let aired: Double
    let airing: Bool
    var watched: Double? = nil

    static let height: CGFloat = 4
    /// How far the tick reaches past the track, above and below.
    static let tickReach: CGFloat = 4

    @Environment(\.displayScale) private var displayScale

    var body: some View {
        let airedShare = min(1, max(0, aired / 100))
        let watchedShare = watched.map { min(1, max(0, $0 / 100)) }
        RoundedRectangle(cornerRadius: 2)
            .fill(.white.opacity(0.12))
            .frame(height: Self.height)
            .overlay(alignment: .leading) {
                GeometryReader { proxy in
                    ZStack(alignment: .leading) {
                        RoundedRectangle(cornerRadius: 2)
                            .fill(.white.opacity(0.3))
                            .frame(width: snapped(proxy.size.width * airedShare), height: Self.height)

                        if let watchedShare {
                            RoundedRectangle(cornerRadius: 2)
                                .fill(.white)
                                .frame(width: snapped(proxy.size.width * watchedShare), height: Self.height)
                        }
                    }
                }
            }
            .overlay(alignment: .leading) {
                if airing, aired < 100 {
                    GeometryReader { proxy in
                        RoundedRectangle(cornerRadius: 1)
                            .fill(.white.opacity(0.7))
                            .frame(width: 2, height: Self.height + Self.tickReach * 2)
                            .offset(x: snapped(proxy.size.width * airedShare) - 1, y: -Self.tickReach)
                    }
                }
            }
            .accessibilityHidden(true)
    }

    private func snapped(_ value: CGFloat) -> CGFloat {
        (value * displayScale).rounded() / displayScale
    }
}
