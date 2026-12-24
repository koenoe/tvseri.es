import SwiftUI

/// The web's `Segmented` pill group: one dark track (black/22, 4 in, 4
/// apart, 38 tall), each item 30 tall in body-sm medium white/60; the
/// pressed one white on a white/15 fill that glides from the last one
/// pressed. A landing's switch (By kind, Next door, Made for, The best of)
/// and Language's script switch. The passes' own is `SegmentedInset`.
struct SegmentedSwitch: View {
    struct Item: Identifiable, Equatable {
        let id: String
        let label: String
        /// The words' language ("ja" for 日本語), so their glyphs are its own.
        var lang: String?
    }

    let items: [Item]
    let selection: String
    let label: String
    let select: (String) -> Void

    @Namespace private var fill
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        HStack(spacing: Spacing.s4) {
            ForEach(items) { item in
                let pressed = item.id == selection
                Button {
                    guard !pressed else { return }
                    withAnimation(reduceMotion ? nil : .snappy(duration: 0.25)) { select(item.id) }
                } label: {
                    Text(verbatim: item.label)
                        .kitFont(.bodySm, weight: .medium)
                        .lineLimit(1)
                        .fixedSize()
                        .typesettingLanguage(item.lang.map { Locale.Language(identifier: $0) } ?? Locale.current.language)
                        .foregroundStyle(.white.opacity(pressed ? 1 : 0.6))
                        .padding(.horizontal, Spacing.s12)
                        .frame(height: 30)
                        .background {
                            if pressed {
                                Capsule()
                                    .fill(.white.opacity(0.15))
                                    .matchedGeometryEffect(id: "fill", in: fill)
                            }
                        }
                        // A 44 target round the 30 item.
                        .padding(.vertical, 7)
                        .contentShape(.rect)
                        .padding(.vertical, -7)
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(pressed ? [.isSelected] : [])
            }
        }
        .padding(Spacing.s4)
        .background(.black.opacity(0.22), in: .capsule)
        .accessibilityElement(children: .contain)
        .accessibilityLabel(Text(verbatim: label))
    }
}
