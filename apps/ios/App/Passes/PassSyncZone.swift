import Core
import SwiftUI

/// A pass's first sync under way (spec §1.1, Syncing): how far back it
/// reads (a 14 calendar, "From … to today."), the 3 bar, the counts as
/// two columns of big tabular numbers that roll, then what it brought in
/// so far: under 500 wide a row of overlapping 43 × 64 posters and
/// "Brought in · n" (its empty line before the first lands); at 500 or
/// more, 64 × 96 posters that wrap.
struct PassSyncZone: View {
    let sync: ConnectionCard.SyncRow
    let broughtIn: ConnectionCard.BroughtIn?

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var wide = false

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if let line = sinceLine {
                IconLine(.calendar13, size: 14, gap: Spacing.s6) {
                    Text(verbatim: line).kitFont(.meta)
                }
                .foregroundStyle(.white.opacity(0.85))
            }
            PassBar()
                .padding(.top, Spacing.s12)
            counts
                .padding(.top, Spacing.s16)
            if let broughtIn {
                arrivals(broughtIn)
                    .padding(.top, wide ? Spacing.s20 : 29)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .onGeometryChange(for: Bool.self) { $0.size.width >= 500 - 2 * Spacing.s16 } action: { wide = $0 }
    }

    /// "From {day} to today.", the day on the phone's calendar
    private var sinceLine: String? {
        guard let since = sync.since else { return nil }
        guard let at = since.at else { return since.line }
        return since.line.replacing("{day}", with: SyncScope.dayWords(Date(timeIntervalSince1970: at / 1000)))
    }

    private var counts: some View {
        HStack(alignment: .top, spacing: Spacing.s16) {
            ForEach(sync.counts) { count in
                VStack(alignment: .leading, spacing: 0) {
                    Text(verbatim: SyncScope.grouped(count.count ?? 0))
                        .kitFont(.numeralXL, size: 40, lineHeight: 48)
                        .monospacedDigit()
                        .foregroundStyle(.white)
                        .contentTransition(reduceMotion ? .identity : .numericText(value: Double(count.count ?? 0)))
                        .animation(.timingCurve(0.2, 0.9, 0.25, 1, duration: 0.32), value: count.count)
                    Text(verbatim: count.words)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.85))
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .accessibilityElement(children: .combine)
            }
        }
    }

    @ViewBuilder
    private func arrivals(_ broughtIn: ConnectionCard.BroughtIn) -> some View {
        let words = broughtIn.posters.isEmpty ? broughtIn.empty : broughtIn.title
        if wide {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                if !broughtIn.posters.isEmpty {
                    FlowLayout(spacing: Spacing.s8) {
                        ForEach(broughtIn.posters) { poster in
                            PassArrival(poster: poster, size: CGSize(width: 64, height: 96))
                        }
                    }
                }
                Text(verbatim: words).kitFont(.meta).foregroundStyle(.white.opacity(0.85))
            }
        } else {
            HStack(spacing: Spacing.s12) {
                HStack(spacing: -14) {
                    ForEach(broughtIn.posters.prefix(5)) { poster in
                        PassArrival(poster: poster, size: CGSize(width: 43, height: 64))
                    }
                }
                Text(verbatim: words).kitFont(.meta).foregroundStyle(.white.opacity(0.85))
            }
            .frame(height: 64, alignment: .leading)
        }
    }
}

/// A series landing in a pass: from 28 above at .9, onto its place
/// (`move`); Reduce Motion: a fade
struct PassArrival: View {
    let poster: PassPoster
    let size: CGSize

    var body: some View {
        // A 43 poster is too small to letter a missing one: its ground alone
        Picture(poster.poster ?? "", .poster, radius: 6, title: size.width < 60 ? "" : poster.title)
            .frame(width: size.width, height: size.height)
            .transition(.passArrival)
            .accessibilityLabel(Text(verbatim: poster.title))
    }
}

extension AnyTransition {
    static var passArrival: AnyTransition {
        .modifier(active: PassLanding(landed: false), identity: PassLanding(landed: true))
            .animation(PassMotion.move)
    }
}

private struct PassLanding: ViewModifier {
    let landed: Bool

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func body(content: Content) -> some View {
        content
            .opacity(landed ? 1 : 0)
            .scaleEffect(landed || reduceMotion ? 1 : 0.9)
            .offset(y: landed || reduceMotion ? 0 : -28)
    }
}
