import Core
import SwiftUI

/// A Countdown slide's words (the web's `CountdownBody`): the count in
/// numeralXL with its unit 12 beside it in title2 (or "Tonight"), the
/// 30-day line (2 pt, white/18, filled white to its share, a 10 pt pink dot
/// at the fill's end), the title art in one line, and the day in pink words
/// beside the season, 16 apart. The count and the fill are worded from the
/// air day by the app's rule (`countdownOf`), as the premiere tickets'.
struct CountdownBody: View {
    let premiere: Home.Tile
    let now: Date

    @Environment(\.pose) private var pose

    var body: some View {
        let days = RelativeDate.daysTo(airDate: premiere.airDate, now: now) ?? 0
        VStack(alignment: .leading, spacing: Spacing.s16) {
            count(days)
                .foregroundStyle(.white)
            track(days)
            TitleArt(logo: premiere.logo, title: premiere.title, variant: .card, box: logoBox, lines: 1)
            MetaRow(items: facts)
        }
        .frame(maxWidth: Self.column, alignment: .leading)
    }

    /// The web's 420 pt column (`COUNTDOWN_TRACK`, `COUNTDOWN_FACTS`).
    private static let column: CGFloat = 420
    private static let dot: CGFloat = 10

    @ViewBuilder private func count(_ days: Int) -> some View {
        let countdown = RelativeDate.countdownOf(daysToGo: days)
        if countdown.unit == .today {
            Text(.countdownTonight)
                .kitFont(.numeralXL)
        } else {
            HStack(alignment: .firstTextBaseline, spacing: Spacing.s12) {
                Text(verbatim: "\(countdown.count)")
                    .kitFont(.numeralXL)
                    .monospacedDigit()
                Text(unit(countdown))
                    .kitFont(.title2)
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
            items.append(MetaItem(text: day, glyph: .calendar13, wordsColor: .pinkLight))
        }
        if premiere.facts.count > 1 {
            items.append(MetaItem(text: premiere.facts[1], glyph: .season13))
        }
        return items
    }

    private func unit(_ countdown: RelativeDate.Countdown) -> LocalizedStringResource {
        switch countdown.unit {
        case .today: .countdownTonight
        case .day where countdown.count == 1: .countdownDay
        case .day: .countdownDays
        case .week: .countdownWeeks
        case .month: .countdownMonths
        }
    }
}
