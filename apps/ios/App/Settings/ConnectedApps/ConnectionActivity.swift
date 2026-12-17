import Core
import SwiftUI

/// A live card's activity (the web's `LiveActivity`): the newest mark over
/// its series' art with the week beside it (open wide) or under it, then
/// the list. The week and the list share one choice, the pressed day.
struct ConnectionActivity: View {
    let activity: ConnectionDetail.Activity
    /// The brand's hairline between the list's rows
    let hairline: Color
    let now: Date

    /// The pressed day's key; nil: the latest marks
    @State private var selected: String?
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    /// The week goes beside the words only where both have room (the web's
    /// desktop panel): the words' 220 pt title art beside 224 pt of week.
    /// Open wide beside Settings' list the pane is a phone's width, so the
    /// week sits under the words there, as on a phone.
    private static let besideWidth: CGFloat = 560

    var body: some View {
        let zone = TimeZone.current
        let days = WeekBars.week(marks: activity.marks.map(\.at.date), today: now, zone: zone)
        VStack(alignment: .leading, spacing: Spacing.s16) {
            ViewThatFits(in: .horizontal) {
                spotlight(days, beside: true)
                    .frame(minWidth: Self.besideWidth)
                spotlight(days, beside: false)
            }
            let day = days.first { $0.key == selected }
            let shown = day.map { day in activity.marks.filter { WeekBars.dayKey($0.at.date, zone: zone) == day.key } }
                ?? Array(activity.marks.prefix(activity.latestCount))
            if !shown.isEmpty {
                // A new list for each choice, swapped in place
                ConnectionMarksList(
                    marks: shown,
                    label: day.map { activity.words.onDay($0.label) } ?? activity.words.latest,
                    hairline: hairline,
                    now: now
                )
                .id(selected ?? "latest")
                .transition(Swap.transition(reduceMotion: reduceMotion))
            }
        }
        .animation(Swap.arrive, value: selected)
    }

    private func spotlight(_ days: [WeekBars.Day], beside: Bool) -> some View {
        ConnectionSpotlight(activity: activity, now: now, wide: beside) {
            ConnectionWeek(days: days, label: activity.words.week, wide: beside, selected: $selected)
        }
    }
}

/// The spotlight (the web's `LastScrobble`): the series' backdrop under the
/// card shade, the overline top left, the title art and the episode at the
/// foot. A newer play swaps the art and the words; the overline and the
/// week stay put.
private struct ConnectionSpotlight<Week: View>: View {
    let activity: ConnectionDetail.Activity
    let now: Date
    let wide: Bool
    @ViewBuilder let week: Week

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let spotlight = activity.spotlight
        // The play, not the answer: a re-read with the same play swaps nothing
        let play = "\(activity.show.title)-\(spotlight.code)-\(spotlight.at.at)"
        let layout = wide
            ? AnyLayout(HStackLayout(alignment: .bottom, spacing: Spacing.s20))
            : AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.s16))
        layout {
            // The words at the foot, the overline pinned top left: in a
            // scroll view nothing stretches, so the column holds the
            // panel's floor itself and keeps the overline's room
            words(spotlight)
                .id(play)
                .transition(Swap.transition(reduceMotion: reduceMotion))
                .padding(.top, Self.overlineRoom)
                .frame(maxWidth: .infinity, minHeight: columnFloor, alignment: .bottomLeading)
                .overlay(alignment: .topLeading) {
                    FeatureLabel(title: activity.heading, glyph: .eye13)
                }
            week
        }
        .padding(padding)
        .background { art.id(activity.show.backdrop).transition(.opacity.animation(Swap.arrive)) }
        .clipShape(.rect(cornerRadius: 16))
        .overlay { RoundedRectangle(cornerRadius: 16).strokeBorder(.white.opacity(0.1), lineWidth: 1) }
        .animation(Swap.arrive, value: play)
    }

    /// The overline's line and the 12 under it
    private static var overlineRoom: CGFloat { 32 }

    private var padding: CGFloat { wide ? Spacing.s20 : Spacing.s16 }

    /// The web's panel floor (220, 320 on a phone) less its padding and,
    /// on a phone, the week under the words
    private var columnFloor: CGFloat {
        wide ? 220 - 2 * padding : 320 - 2 * padding - Spacing.s16 - ConnectionWeek.height(wide: false)
    }

    private var art: some View {
        GeometryReader { proxy in
            CardBackdrop(art: CardArt(backdrop: activity.show.backdrop, poster: "", color: "#161b1d"), size: proxy.size)
        }
        .accessibilityHidden(true)
    }

    private func words(_ spotlight: ConnectionDetail.Activity.Spotlight) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            TitleArt(
                logo: activity.show.logo,
                title: activity.show.title,
                variant: .card,
                box: wide ? CGSize(width: 220, height: 56) : CGSize(width: 180, height: 44),
                lines: 2
            )
            let episode = HStack(spacing: 10) {
                BadgePill(text: spotlight.code, variant: .code())
                if let title = spotlight.episodeTitle {
                    Text(verbatim: title)
                        .kitFont(.meta)
                        .lineLimit(1)
                }
            }
            let clock = MetaItem(text: spotlight.at.line(now: now), glyph: .clock13, color: .white.opacity(0.8))
            Group {
                if wide {
                    HStack(spacing: Spacing.metaGap) { episode; clock.fixedSize() }
                } else {
                    VStack(alignment: .leading, spacing: Spacing.s4) { episode; clock }
                }
            }
            .foregroundStyle(.white.opacity(0.8))
            .accessibilityElement(children: .combine)
        }
    }
}

/// The list under the spotlight (the web's `RecentList`): each mark's
/// series, its episode and when, on the brand's hairlines
private struct ConnectionMarksList: View {
    let marks: [ConnectionDetail.Activity.Mark]
    let label: String
    let hairline: Color
    let now: Date

    var body: some View {
        VStack(spacing: 0) {
            ForEach(Array(marks.enumerated()), id: \.element.id) { index, mark in
                HStack(spacing: Spacing.s12) {
                    GlyphIcon(glyph: .eye16, size: 14)
                        .foregroundStyle(.white.opacity(0.6))
                        .frame(width: 20)
                        .accessibilityHidden(true)
                    HStack(spacing: 10) {
                        Text(verbatim: mark.title)
                            .kitFont(.bodySm, weight: .medium)
                            .lineLimit(1)
                        BadgePill(text: mark.code, variant: .code())
                    }
                    Spacer(minLength: 0)
                    Text(verbatim: mark.at.line(now: now))
                        .kitFont(.bodySm)
                        .foregroundStyle(.white.opacity(0.6))
                        .lineLimit(1)
                        .fixedSize()
                }
                .foregroundStyle(.white.opacity(0.8))
                .padding(.vertical, Spacing.s12)
                .overlay(alignment: .top) {
                    if index > 0 { hairline.frame(height: 1) }
                }
                .accessibilityElement(children: .combine)
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(Text(verbatim: label))
    }
}
