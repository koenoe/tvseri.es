import Core
import SwiftUI

/// How far back a first sync reads (the web's `ServiceScopeRow`): Since or
/// Everything, the day behind a button that opens the inline picker, and
/// the line that says what the choice reads.
struct ConnectionScopeRow: View {
    let card: ConnectionCard
    /// How far back's quick days and lines, as the server sent them with the card
    let scope: SinceScope
    let now: Date
    /// The member's choice, and whether the picker is open
    @Binding var pick: SyncPick

    @State private var shownMonth: Date
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    init(card: ConnectionCard, scope: SinceScope, now: Date, pick: Binding<SyncPick>) {
        self.card = card
        self.scope = scope
        self.now = now
        _pick = pick
        _shownMonth = State(initialValue: WatchDateCalendar.monthStart(for: pick.wrappedValue.scope?.sinceDay ?? SyncScope.defaultSince(
            scope: scope,
            now: now,
            resumeFrom: card.resumeFrom.map(Date.init(epochMs:)),
            zone: .current
        )))
    }

    private var resumeFrom: Date? {
        card.resumeFrom.map(Date.init(epochMs:))
    }

    /// The day shown: the member's pick, else the day the server's
    /// definitions name first
    private var day: Date {
        pick.scope?.sinceDay ?? SyncScope.defaultSince(scope: scope, now: now, resumeFrom: resumeFrom, zone: .current)
    }

    private var everything: Bool { pick.scope == .everything }

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            ConnectionOptionRow(title: Text(.howFarBack)) {
                Text(verbatim: SyncScope.line(pick.scope ?? .since(day), scope: scope, resumeFrom: resumeFrom, total: card.total, everything: card.everything, zone: .current))
            } control: {
                HStack(spacing: Spacing.s8) {
                    SegmentedSwitch(
                        items: [
                            .init(id: Self.since, label: String(localized: .since)),
                            .init(id: Self.everything, label: String(localized: .everything)),
                        ],
                        selection: everything ? Self.everything : Self.since,
                        label: String(localized: .howFarBack),
                        select: { picked in
                            pick.scope = picked == Self.everything ? .everything : .since(day)
                        }
                    )
                    if !everything {
                        dayButton
                    }
                }
            }
            if pick.picking {
                ConnectionSincePicker(
                    card: card,
                    scope: scope,
                    selected: day,
                    now: now,
                    shownMonth: $shownMonth,
                    onPick: { picked in
                        pick.scope = .since(picked)
                        close()
                    },
                    onClose: close
                )
                .transition(reduceMotion ? .opacity : .move(edge: .top).combined(with: .opacity))
            }
        }
    }

    /// The day, short ("Aug 19"): opens the picker.
    private var dayButton: some View {
        let words = SyncScope.buttonWords(day: day, now: now, zone: .current)
        return Button {
            withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) { pick.picking.toggle() }
        } label: {
            HStack(spacing: Spacing.s6) {
                GlyphIcon(glyph: .calendar18, textStyle: .subheadline)
                Text(verbatim: words)
                    .monospacedDigit()
            }
        }
        .buttonStyle(.borderedCapsule(.compact, active: pick.picking))
        .accessibilityLabel(Text(.syncSinceChange(words)))
    }

    private func close() {
        withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) { pick.picking = false }
    }

    private static let since = "since"
    private static let everything = "everything"
}

/// "Sync since" (the web's `SinceDialog`), inline in its card as the Date
/// panel is, never a sheet over a sheet: the quick days over the month grid.
/// Future days are off; a tap on a day applies it and closes.
struct ConnectionSincePicker: View {
    let card: ConnectionCard
    let scope: SinceScope
    let selected: Date
    let now: Date
    @Binding var shownMonth: Date
    let onPick: (Date) -> Void
    let onClose: () -> Void

    @State private var pickTick = 0

    var body: some View {
        let calendar = WatchDateCalendar.mondayCalendar()
        let columns = [
            GridItem(.flexible(), spacing: Spacing.s8),
            GridItem(.flexible(), spacing: Spacing.s8),
        ]
        VStack(alignment: .leading, spacing: Spacing.s12 + Spacing.s2) {
            Rectangle()
                .fill(.white.opacity(0.08))
                .frame(height: 0.5)

            InlinePanelHeader(
                title: String(localized: .syncSince),
                subtitle: String(localized: .syncSinceHint(card.name)),
                onClose: onClose
            )

            VStack(alignment: .leading, spacing: Spacing.s8) {
                Text(.from)
                    .kitFont(.overline)
                    .foregroundStyle(.white.opacity(0.6))
                LazyVGrid(columns: columns, spacing: Spacing.s8) {
                    ForEach(SyncScope.sinceChoices(scope: scope, now: now, resumeFrom: card.resumeFrom.map(Date.init(epochMs:)), zone: .current)) { choice in
                        DateQuickCard(
                            title: choice.label,
                            detail: SyncScope.choiceWords(choice.day, zone: .current),
                            isOn: calendar.isDate(choice.day, inSameDayAs: selected)
                        ) {
                            onPick(choice.day)
                        }
                    }
                }
            }

            MonthGrid(displayedMonth: $shownMonth, selected: selected, now: now, calendar: calendar) { day in
                pickTick += 1
                onPick(day)
            }
        }
        .padding(.top, Spacing.s8)
        .sensoryFeedback(.selection, trigger: pickTick)
    }
}
