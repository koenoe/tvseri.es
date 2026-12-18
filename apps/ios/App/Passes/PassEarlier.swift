import Artwork
import Core
import SwiftUI

/// What a service marked before the episode its pass shows, three and then
/// ten more at a time, under the days it was marked on, as this phone's
/// calendar words them. A day pressed on the pass's week swaps it for that
/// day's, with its count; pressed again, back. VoiceOver hears the
/// section's name.
struct PassEarlier: View {
    /// What it's called where it didn't load
    static let title = "Earlier episodes"

    let id: String
    let activity: ConnectionDetail.Activity
    /// The mark the pass itself shows
    let shown: PassLastWatched?
    let now: Date

    @Environment(\.passFlight) private var flight
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var room = 0

    var body: some View {
        let day = pressed
        let marks = day.map { day in activity.marks.filter { WeekBars.key(of: $0.at.date) == day.key } } ?? earlier
        let rows = marks.prefix((day == nil ? 3 : 4) + room)
        if !marks.isEmpty {
            VStack(alignment: .leading, spacing: 0) {
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(Array(rows.enumerated()), id: \.element.id) { index, mark in
                        if index == 0 || !sameDay(mark, rows[index - 1]) {
                            heading(day?.label ?? RelativeDate.when(mark.at.date, now: now, timeZone: .current), count: day == nil ? nil : marks.count)
                                .padding(.top, index == 0 ? 0 : Spacing.s20)
                                .transition(arrives(index))
                        }
                        row(mark)
                            .transition(arrives(index))
                    }
                }
                .id(day?.key)
                .transition(.opacity)
                if marks.count > rows.count {
                    PassShowMore(label: activity.words.showMore) {
                        withAnimation(reduceMotion ? nil : PassMotion.block) { room += 10 }
                    }
                    .padding(.top, Spacing.s12)
                }
            }
            .accessibilityElement(children: .contain)
            .accessibilityLabel(Text(verbatim: activity.words.earlier))
            .animation(reduceMotion ? PassMotion.reducedIn : PassMotion.easeOut(0.22), value: day?.key)
            .onChange(of: day?.key) { _, key in
                room = 0
                if let day { AccessibilityNotification.Announcement(WeekBars.dayName(day)).post() } else if key == nil {
                    AccessibilityNotification.Announcement(activity.words.earlier).post()
                }
            }
        }
    }

    private var earlier: [ConnectionDetail.Activity.Mark] {
        guard let shown, let first = activity.marks.first, first.at.at == shown.at.at else { return activity.marks }
        return Array(activity.marks.dropFirst())
    }

    private var pressed: WeekBars.Day? {
        guard let key = flight?.day(id) else { return nil }
        return WeekBars.week(marks: activity.marks.map(\.at.date), today: now).first { $0.key == key && $0.count > 0 }
    }

    /// 40 ms after the one above it
    private func arrives(_ index: Int) -> AnyTransition {
        reduceMotion ? .opacity : .asymmetric(
            insertion: .opacity.combined(with: .offset(y: 8)).animation(PassMotion.easeOut(0.22).delay(0.04 * Double(min(index, 5)))),
            removal: .opacity.animation(.easeOut(duration: 0.1))
        )
    }

    private func sameDay(_ mark: ConnectionDetail.Activity.Mark, _ other: ConnectionDetail.Activity.Mark) -> Bool {
        WeekBars.key(of: mark.at.date) == WeekBars.key(of: other.at.date)
    }

    private func heading(_ day: String, count: Int?) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: Spacing.s12) {
            Text(verbatim: day)
                .kitFont(.bodySm, weight: .semibold, size: 15, lineHeight: 22)
                .foregroundStyle(.white)
            Spacer(minLength: 0)
            if let count {
                Text(verbatim: WeekBars.episodes(count))
                    .kitFont(.meta)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.8))
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isHeader)
    }

    private func row(_ mark: ConnectionDetail.Activity.Mark) -> some View {
        HStack(spacing: Spacing.s12) {
            PassBlockPictures(id: id) { Picture(mark.poster ?? "", .poster, radius: 6, slot: .posterMark) }
                .frame(width: 36, height: 54)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: Spacing.s2) {
                HStack(alignment: .firstTextBaseline, spacing: Spacing.s12) {
                    Text(verbatim: mark.title)
                        .kitFont(.bodySm, weight: .medium, size: 15, lineHeight: 22)
                        .foregroundStyle(.white)
                        .lineLimit(2)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    Text(verbatim: RelativeDate.clock(mark.at.date))
                        .kitFont(.meta)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(0.8))
                        .fixedSize()
                }
                PassEpisodeLine(code: mark.code, name: mark.episodeTitle)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.top, Spacing.s12)
        .accessibilityElement(children: .combine)
    }
}
