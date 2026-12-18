import SwiftUI

/// Settings' header as an opened pass's bar: its back circle and what it
/// gains at the other end, on the pass's own numbers.

/// The leading circles on their way to the opened bar's line and the pass's
/// edge
struct PassBarMoves: ViewModifier {
    @Environment(\.passFlight) private var flight
    @Environment(\.passRoom) private var room

    func body(content: Content) -> some View {
        let open = flight?.openness ?? 0
        content.offset(x: (room.side - Spacing.s16) * open, y: room.barLift * open)
    }
}

/// What only the opened bar has stands in its place from the start
private struct PassBarStands: ViewModifier {
    @Environment(\.passRoom) private var room

    func body(content: Content) -> some View {
        content.offset(y: room.barLift)
    }
}

/// The leading circle's glyph turning into the opened pass's: the old one
/// gone by 0.4, the new one in from 0.5. One column, Back's chevron turns
/// down, the way the pass goes; open wide, Close turns into Back.
struct PassBackGlyph: View {
    @Environment(\.passFlight) private var flight
    @Environment(\.passRoom) private var room

    var body: some View {
        let open = flight?.openness ?? 0
        ZStack {
            Image(systemName: room.isBeside ? "xmark" : "chevron.left").opacity(1 - min(1, open / 0.4))
            Image(systemName: room.isBeside ? "chevron.left" : "chevron.down").opacity(max(0, open - 0.5) * 2)
        }
        .font(.system(size: SheetClose.iconPointSize, weight: .semibold))
        .foregroundStyle(.primary)
    }
}

/// Open wide the way back is named beside its circle
struct PassBackWords: View {
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(.connectedApps)
                .kitFont(.body, weight: .semibold, size: 17)
                .foregroundStyle(.white)
                .frame(minHeight: 44)
                .contentShape(.rect)
        }
        .buttonStyle(.plain)
        // The circle beside it says the same
        .accessibilityHidden(true)
        .modifier(PassBarEndFades())
    }
}

/// The opened bar's own: Sync now at the pass's right edge, spinning while
/// a run is under way, and the service's name once its pass has scrolled
/// away
struct PassBarEnd: View {
    @Environment(\.passFlight) private var flight
    @Environment(\.passRoom) private var room
    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        if let flight {
            ZStack {
                if flight.isPassAway, let name = flight.bar.name {
                    Text(verbatim: name)
                        .kitFont(.body, weight: .semibold, size: 17)
                        .foregroundStyle(.white)
                        .lineLimit(1)
                        .padding(.horizontal, pose == .closed ? 68 : 130)
                        .recordsSnapshotFrame("pass-bar-name")
                        .transition(.opacity)
                }
                HStack {
                    Spacer(minLength: 0)
                    if let sync = flight.bar.sync {
                        // Closed, the name needs the room: the icon alone
                        PassSyncNow(sync: sync, iconOnly: flight.isPassAway && pose == .closed)
                            .recordsSnapshotFrame("pass-bar-sync")
                    }
                }
                .padding(.trailing, room.pageTrailing - room.pageBleed.trailing)
            }
            .modifier(PassBarStands())
            .modifier(PassBarEndFades())
            .animation(reduceMotion ? nil : PassMotion.easeOut(0.2), value: flight.isPassAway)
        }
    }
}

private struct PassBarEndFades: ViewModifier {
    @Environment(\.passFlight) private var flight

    func body(content: Content) -> some View {
        content.opacity(max(0, (flight?.openness ?? 0) - 0.5) * 2)
    }
}

/// The bar's Sync now: a 44 glass capsule
private struct PassSyncNow: View {
    let sync: PassBarSync
    let iconOnly: Bool

    var body: some View {
        Button(action: sync.run) {
            HStack(spacing: Spacing.s8) {
                if sync.isRunning {
                    ProgressView().controlSize(.small).tint(.white)
                } else {
                    GlyphIcon(glyph: .refresh18, size: 16)
                }
                if !iconOnly {
                    Text(verbatim: sync.label)
                        .kitFont(.bodySm, weight: .medium)
                        .fixedSize()
                        .transition(.opacity)
                }
            }
            .foregroundStyle(.white)
            .padding(.horizontal, iconOnly ? 0 : Spacing.s16)
            .frame(minWidth: SheetClose.diameter, minHeight: SheetClose.diameter)
            .contentShape(.capsule)
        }
        .buttonStyle(.plain)
        .glassEffect(.regular.interactive(), in: .capsule)
        .disabled(sync.isRunning)
        .accessibilityLabel(Text(verbatim: sync.label))
    }
}
