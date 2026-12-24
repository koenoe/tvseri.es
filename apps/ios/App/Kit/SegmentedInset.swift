import SwiftUI

/// The passes' switch (spec §1.1, the frames' 176 × 32): equal halves on a
/// black/30 r9 track; the white/24 r7 thumb moves under the pressed one by
/// transform only, on the passes' 260 ms curve, at once under Reduce Motion. System words (SF), as the system's own
/// segmented control draws them.
struct SegmentedInset: View {
    let items: [SegmentedSwitch.Item]
    let selection: String
    let label: String
    /// Its own, else the room it's given
    var width: CGFloat?
    let select: (String) -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.isEnabled) private var isEnabled

    var body: some View {
        let index = items.firstIndex { $0.id == selection } ?? 0
        HStack(spacing: 0) {
            ForEach(items) { item in
                let pressed = item.id == selection
                Button {
                    if !pressed { select(item.id) }
                } label: {
                    Text(verbatim: item.label)
                        .font(.system(.footnote, weight: .semibold))
                        .lineLimit(1)
                        .minimumScaleFactor(0.8)
                        .foregroundStyle(.white.opacity(pressed ? 1 : 0.8))
                        .frame(maxWidth: .infinity, minHeight: 28)
                        // 40 tall to the finger, as the frames' 6 above and below
                        .padding(.vertical, 6)
                        .contentShape(.rect)
                        .padding(.vertical, -6)
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(pressed ? [.isSelected] : [])
            }
        }
        .background(alignment: .leading) {
            GeometryReader { proxy in
                let slot = proxy.size.width / CGFloat(max(items.count, 1))
                RoundedRectangle(cornerRadius: 7)
                    .fill(.white.opacity(0.24))
                    .shadow(color: .black.opacity(0.25), radius: 3, y: 2)
                    .frame(width: slot)
                    .offset(x: slot * CGFloat(index))
                    .animation(reduceMotion ? nil : .timingCurve(0.3, 1, 0.4, 1, duration: 0.26), value: index)
            }
            .accessibilityHidden(true)
        }
        .padding(2)
        .frame(width: width)
        .frame(minHeight: 32)
        .background(.black.opacity(0.3), in: .rect(cornerRadius: 9))
        .opacity(isEnabled ? 1 : 0.5)
        .accessibilityElement(children: .contain)
        .accessibilityLabel(Text(verbatim: label))
    }
}
