import Core
import SwiftUI

/// A Countdown slide's words (the web's `CountdownBody`): the days away at
/// the web's 96/80 (150/118 open wide, 800, −0.06em) with "day to go" /
/// "days to go" 12 beside it in title2 (or "Tonight" at 56/80, 96/118), the 30-day line (2 pt, white/18, filled white to its share, a
/// 10 pt pink dot at the fill's end), the title art linking to the series,
/// and the day in pink words beside the season, 16 apart.
struct CountdownBody: View {
    let premiere: Home.Tile
    let now: Date
    let source: String

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var wide

    var body: some View {
        let days = RelativeDate.daysTo(airDate: premiere.airDate, now: now) ?? 0
        let route = SeriesRoute(id: premiere.id, source: "\(source)-\(premiere.id)", color: premiere.color, hasAired: premiere.inferredHasAired())
        VStack(alignment: .leading, spacing: Spacing.s16) {
            count(days)
                .foregroundStyle(.white)
            track(days)
            NavigationLink(value: route) {
                TitleArt(logo: premiere.logo, title: premiere.title, variant: .feature, box: logoBox, lines: 1)
            }
            .buttonStyle(.plain)
            .seriesZoomSource(route)
            MetaRow(items: facts)
        }
        .frame(maxWidth: Self.column, alignment: .leading)
    }

    /// The web's 420 pt column (`COUNTDOWN_TRACK`, `COUNTDOWN_FACTS`).
    private static let column: CGFloat = 420
    private static let dot: CGFloat = 10

    @ViewBuilder private func count(_ days: Int) -> some View {
        if days <= 0 {
            // `COUNTDOWN_TONIGHT`: smaller than the number, in its line box.
            Text(.countdownTonight)
                .kitFont(.numeralXL, weight: .heavy, size: wide ? 96 : 56, lineHeight: wide ? 118 : 80, tracking: -0.04)
        } else {
            HStack(alignment: .firstTextBaseline, spacing: Spacing.s12) {
                // `COUNTDOWN_NUMBER`.
                Text(verbatim: "\(days)")
                    .kitFont(.numeralXL, weight: .heavy, size: wide ? 150 : 96, lineHeight: wide ? 118 : 80, tracking: -0.06)
                    .monospacedDigit()
                // `COUNTDOWN_UNIT`: title2, on a 28 line from md.
                Text(days == 1 ? .countdownDayToGo : .countdownDaysToGo)
                    .kitFont(.title2, lineHeight: wide ? 28 : nil)
            }
        }
    }

    /// `countdownFill`: the last 30 days, never under 4%.
    private func track(_ days: Int) -> some View {
        let fill = Double(max(4, min(100, Int((100 - Double(days) / 30 * 100).rounded())))) / 100
        return Capsule()
            .fill(.white.opacity(0.18))
            .frame(height: Spacing.s2)
            .overlay(alignment: .leading) {
                GeometryReader { proxy in
                    Capsule().fill(.white)
                        .frame(width: proxy.size.width * fill)
                    // The web's 10 pt pink dot riding the line at the fill's end.
                    Circle().fill(Color.pink)
                        .frame(width: Self.dot, height: Self.dot)
                        .offset(x: proxy.size.width * fill - Self.dot / 2, y: -Spacing.s4)
                }
            }
            .accessibilityHidden(true)
    }

    /// The feature variant's logo box: 200 × 48, 260 × 64 open wide.
    private var logoBox: CGSize {
        pose == .wide ? CGSize(width: 260, height: 64) : CGSize(width: 200, height: 48)
    }

    /// The day in pink words, then the season ("Season 5", "New series").
    private var facts: [MetaItem] {
        var items: [MetaItem] = []
        if let day = premiere.facts.first {
            items.append(MetaItem(text: day, glyph: .calendar13, color: .pinkLight))
        }
        if premiere.facts.count > 1 {
            items.append(MetaItem(text: premiere.facts[1], glyph: .season13))
        }
        return items
    }
}
