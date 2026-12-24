import Artwork
import Core
import SwiftUI

/// What a service marked before the episode its pass shows, three and then
/// ten more at a time: one line a row for the episode, each with its day, as
/// this phone's calendar words it. A day pressed on the pass's week swaps
/// them for that day's, with its count and their times; pressed again, back.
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
    @Environment(\.dynamicTypeSize) private var typeSize
    @State private var room = 0

    /// The marks it lists: the pressed day's, the pass's own among them,
    /// else those before the pass's own. With none there is no block
    static func marks(_ activity: ConnectionDetail.Activity, shown: PassLastWatched?, day: String?) -> [ConnectionDetail.Activity.Mark] {
        let ofDay = day.map { day in activity.marks.filter { WeekBars.key(of: $0.at.date) == day } } ?? []
        if !ofDay.isEmpty { return ofDay }
        guard let shown, let first = activity.marks.first, first.at.at == shown.at.at else { return activity.marks }
        return Array(activity.marks.dropFirst())
    }

    var body: some View {
        let day = pressed
        let marks = Self.marks(activity, shown: shown, day: day?.key)
        let rows = marks.prefix((day == nil ? 3 : 4) + room)
        VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: 0) {
                heading(day?.label ?? activity.words.earlier, count: day == nil ? nil : marks.count)
                    .padding(.bottom, Spacing.s4)
                ForEach(Array(rows.enumerated()), id: \.element.id) { index, mark in
                    row(mark, when: day == nil ? RelativeDate.when(mark.at.date, now: now, timeZone: .current) : RelativeDate.clock(mark.at.date))
                        .overlay(alignment: .top) {
                            if index > 0 { Color.white.opacity(0.08).frame(height: 1).padding(.leading, 36 + Spacing.s12).accessibilityHidden(true) }
                        }
                        .transition(arrives(index))
                }
            }
            // The last row's own room is the block's
            .padding(.bottom, -Spacing.s12)
            .id(day?.key)
            .transition(.opacity)
            if marks.count > rows.count {
                PassShowMore(label: activity.words.showMore) {
                    withAnimation(reduceMotion ? nil : PassMotion.block) { room += 10 }
                }
                .padding(.top, Spacing.s16)
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(Text(verbatim: activity.words.earlier))
        .animation(reduceMotion ? PassMotion.reducedIn : PassMotion.easeOut(0.22), value: day?.key)
        // From the start: a press can be what brings the block
        .onChange(of: day?.key, initial: true) { old, _ in
            room = 0
            if let day { AccessibilityNotification.Announcement(WeekBars.dayName(day)).post() } else if old != nil {
                AccessibilityNotification.Announcement(activity.words.earlier).post()
            }
        }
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

    private func row(_ mark: ConnectionDetail.Activity.Mark, when: String) -> some View {
        HStack(spacing: Spacing.s12) {
            PassBlockPictures(id: id) { Picture(mark.poster ?? "", .poster, radius: 6, slot: .posterMark) }
                .frame(width: 36, height: 54)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: Spacing.s2) {
                HStack(alignment: .firstTextBaseline, spacing: Spacing.s12) {
                    Text(verbatim: mark.title)
                        .kitFont(.bodySm, weight: .medium, size: 15, lineHeight: 22)
                        .foregroundStyle(.white)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    Text(verbatim: when)
                        .kitFont(.meta)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(0.8))
                        .fixedSize()
                }
                let episode = [mark.code, mark.episodeTitle].compactMap(\.self).joined(separator: " · ")
                if !episode.isEmpty {
                    Text(verbatim: episode)
                        .kitFont(.meta)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(0.8))
                }
            }
            .lineLimit(typeSize.isAccessibilitySize ? 2 : 1)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.vertical, Spacing.s12)
        .accessibilityElement(children: .combine)
    }
}
