import Core
import SwiftUI

/// A pass's How far back (spec §1.1, Scope): a 32 row with the title and
/// Since | Everything (176 × 32), the line saying what the choice reads,
/// the quick days as chips (two columns; four in a row on a pass 500 or
/// wider), then Sync now. Larger type has the switch on a line of its own,
/// the largest a chip a line. The days are the phone's own, each at its
/// start; every word is the server's.
struct PassScopeZone: View {
    let scope: SinceScope
    @Binding var pick: SyncScopeChoice?
    let now: Date
    /// Sync now's label
    let syncNow: String?
    var isStarting = false
    /// The pass just came to this face
    var isFresh = false
    let onSyncNow: () -> Void

    @Environment(\.dynamicTypeSize) private var typeSize
    @State private var wide = false

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if typeSize > .xLarge {
                title
                choice(width: nil)
                    .padding(.vertical, Spacing.s8)
            } else {
                HStack {
                    title
                    Spacer(minLength: Spacing.s8)
                    choice(width: 176)
                }
                .frame(height: 32)
            }
            Text(verbatim: SyncScope.line(shown, scope: scope))
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.85))
                .fixedSize(horizontal: false, vertical: true)
                .contentTransition(.opacity)
                .padding(.top, Spacing.s8)
            chips
                .padding(.top, Spacing.s12)
            if let syncNow {
                Button(action: onSyncNow) {
                    CapsuleLabel(verbatim: syncNow, glyph: .refresh18, size: .pass)
                        .opacity(isStarting ? 0 : 1)
                        .overlay { if isStarting { ProgressView().controlSize(.small).tint(Color(.ink)) } }
                }
                .buttonStyle(PrimaryCapsule(size: .pass, leadingIcon: true, fullWidth: false))
                .allowsHitTesting(!isStarting)
                .recordsSnapshotFrame("pass-sync-now")
                // Once, round Sync now, as the pass comes to it (spec §6)
                .flashOnce(when: isFresh, in: Capsule())
                .padding(.top, Spacing.s20)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .onGeometryChange(for: Bool.self) { $0.size.width >= 500 - 2 * Spacing.s16 } action: { wide = $0 }
        .animation(PassMotion.easeOut(0.2), value: shown == .everything)
    }

    private var title: some View {
        Text(verbatim: scope.words.title)
            .kitFont(.bodySm, weight: .semibold)
            .foregroundStyle(.white)
            .accessibilityAddTraits(.isHeader)
    }

    private func choice(width: CGFloat?) -> some View {
        SegmentedSwitch(
            items: [.init(id: "since", label: scope.words.since), .init(id: "everything", label: scope.words.everything)],
            selection: shown == .everything ? "everything" : "since",
            label: scope.words.title,
            look: .inset(width: width)
        ) { id in
            pick = id == "everything" ? .everything : .since(since)
        }
        .fixedSize(horizontal: false, vertical: true)
    }

    private var chips: some View {
        let columns = Array(repeating: GridItem(wide ? .flexible(minimum: 0) : .flexible(), spacing: Spacing.s8), count: typeSize.isAccessibilitySize ? 1 : wide ? 4 : 2)
        let off = shown == .everything
        let quicks = SyncScope.choices(scope, now: now)
        return LazyVGrid(columns: columns, spacing: Spacing.s8) {
            ForEach(quicks.indices, id: \.self) { index in
                let quick = quicks[index]
                let selected = !off && quick.day == since
                Button {
                    pick = .since(quick.day)
                } label: {
                    Text(verbatim: quick.choice.label)
                        .kitFont(.bodySm, weight: .medium)
                        .lineLimit(1)
                        .foregroundStyle(selected ? Color(.ink) : .white.opacity(0.85))
                        .frame(maxWidth: .infinity)
                        .frame(minHeight: 36)
                        .background(selected ? AnyShapeStyle(.white) : AnyShapeStyle(.black.opacity(0.26)), in: .capsule)
                        // 36 drawn, 44 pressed: 4 into the gap on each side
                        .contentShape(.capsule.inset(by: -4))
                }
                .buttonStyle(PassPress())
                .accessibilityValue(Text(verbatim: SyncScope.dayWords(quick.day)))
                .accessibilityAddTraits(selected ? .isSelected : [])
            }
        }
        .opacity(off ? 0.35 : 1)
        .disabled(off)
    }

    private var shown: SyncScopeChoice {
        SyncScope.shown(pick, scope: scope, now: now)
    }

    private var since: Date {
        if case let .since(day) = pick { return day }
        return SyncScope.defaultSince(scope, now: now)
    }
}

/// The passes' press (spec §3): capsules and chips scale to .96, 140 ms
/// ease-out; selection itself is instant. Reduce Motion: no scale.
struct PassPress: ButtonStyle {
    var scale: CGFloat = 0.96

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed && !reduceMotion ? scale : 1)
            .animation(PassMotion.easeOut(0.14), value: configuration.isPressed)
    }
}
