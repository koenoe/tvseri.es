import Core
import SwiftUI

/// The opened picture's nights: how many episodes a night, the day that's
/// done, and Watchlist. On one line open wide, over two held tall, one
/// column closed and at the largest text.
struct BingeNightsPanel: View {
    let pick: Home.BingeWall.Pick
    /// The viewer's today.
    let day: String
    let isColumn: Bool
    private let pace: NightsPace

    @Environment(\.pose) private var pose
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var perNight: Int

    init(pick: Home.BingeWall.Pick, length: Home.BingeWall.Key, day: String, isColumn: Bool) {
        self.pick = pick
        self.day = day
        self.isColumn = isColumn
        pace = NightsPace(length, episodes: pick.episodes)
        _perNight = State(initialValue: pace.start)
    }

    var body: some View {
        let nights = min(max(perNight, 1), pace.most)
        let plan = NightsPlan(episodes: pick.episodes, minutes: pick.minutes, perNight: nights, today: day)
        Group {
            if isColumn {
                VStack(spacing: Spacing.s16) {
                    BingeNightsDone(plan: plan, isCentred: true)
                    stepper(nights, plan)
                    watchlist(fullWidth: true)
                }
                .padding(Spacing.s16)
            } else if pose == .wide {
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: Spacing.s40) {
                        stepper(nights, plan)
                        done(plan, inset: Spacing.s40)
                        watchlist(fullWidth: false)
                    }
                    twoLines(nights, plan)
                }
                .padding(Spacing.s20)
            } else {
                twoLines(nights, plan)
                    .padding(Spacing.s20)
            }
        }
        // The capsule fills what it's offered; the panel is as tall as its parts.
        .fixedSize(horizontal: false, vertical: true)
        .sensoryFeedback(.selection, trigger: perNight)
    }

    private func twoLines(_ nights: Int, _ plan: NightsPlan) -> some View {
        VStack(spacing: Spacing.s20) {
            HStack(spacing: Spacing.s24) {
                stepper(nights, plan)
                done(plan, inset: Spacing.s24)
            }
            watchlist(fullWidth: true)
        }
    }

    /// The day after its rule.
    private func done(_ plan: NightsPlan, inset: CGFloat) -> some View {
        BingeNightsDone(plan: plan, isCentred: false)
            .padding(.leading, inset)
            .overlay(alignment: .leading) {
                Rectangle().fill(.white.opacity(0.14)).frame(width: 1)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
    }

    /// A series they're in is no longer one to save for later.
    @ViewBuilder private func watchlist(fullWidth: Bool) -> some View {
        if pick.own != .watching {
            WatchlistCapsule(seriesID: pick.id, title: pick.show.title, fullWidth: fullWidth, solid: true, fallback: pick.own == .watchlist)
        }
    }

    private func stepper(_ nights: Int, _ plan: NightsPlan) -> some View {
        Group {
            if typeSize.isAccessibilitySize {
                // The largest words leave no room for a button on each side.
                VStack(spacing: Spacing.s12) {
                    count(nights, plan)
                    HStack(spacing: Spacing.s24) {
                        fewer(nights)
                        more(nights)
                    }
                }
            } else {
                HStack(spacing: Spacing.s8) {
                    fewer(nights)
                    count(nights, plan)
                        .frame(minWidth: 112, maxWidth: isColumn ? .infinity : nil)
                    more(nights)
                }
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(verbatim: "Episodes a night"))
        .accessibilityValue(Text(verbatim: "\(nights), \(plan.nightly)"))
        .accessibilityAdjustableAction { direction in
            switch direction {
            case .increment: perNight = min(nights + 1, pace.most)
            case .decrement: perNight = max(nights - 1, 1)
            @unknown default: break
            }
        }
    }

    private func fewer(_ nights: Int) -> some View {
        Button { perNight = nights - 1 } label: {
            GlyphIcon(systemName: "minus", size: 16)
        }
        .buttonStyle(.stepCircle(44))
        .disabled(nights <= 1)
    }

    private func more(_ nights: Int) -> some View {
        Button { perNight = nights + 1 } label: {
            GlyphIcon(systemName: "plus", size: 16)
        }
        .buttonStyle(.stepCircle(44))
        .disabled(nights >= pace.most)
    }

    private func count(_ nights: Int, _ plan: NightsPlan) -> some View {
        VStack(spacing: 0) {
            Text(verbatim: "\(nights) a night")
                .kitFont(.title3)
                .foregroundStyle(.white)
                .contentTransition(reduceMotion ? .opacity : .numericText(value: Double(nights)))
            Text(verbatim: plan.nightly)
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.8))
        }
        .monospacedDigit()
        .lineLimit(1)
        .fixedSize()
        .animation(.snappy(duration: 0.28), value: nights)
    }
}

/// "Done in 3 nights", and the last of them, which rolls to the next day a
/// step makes it: later from below, sooner from above.
private struct BingeNightsDone: View {
    let plan: NightsPlan
    let isCentred: Bool

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        VStack(alignment: isCentred ? .center : .leading, spacing: 0) {
            Text(verbatim: plan.done)
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.8))
            Text(verbatim: plan.finish)
                .kitFont(.numeral, size: 32, lineHeight: 40)
                .foregroundStyle(.white)
                .contentTransition(reduceMotion ? .opacity : .numericText(value: Double(plan.nights)))
                .minimumScaleFactor(0.7)
        }
        .monospacedDigit()
        .lineLimit(1)
        .animation(.snappy(duration: 0.28), value: plan.nights)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.updatesFrequently)
    }
}
