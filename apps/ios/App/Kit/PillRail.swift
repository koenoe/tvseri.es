import SwiftUI

/// The web's `ShelfChips` rail (`ShelfLinks.tsx`): one row of 32 pt pills
/// (44 pt targets) running edge to edge, the chosen one under a white fill
/// that glides between them, scrolled into view when it changes. A
/// Library shelf's chips and Discover's lenses and a landing's switch are
/// all this rail (one component, owner 9 Dec), each pill a glyph, its name
/// and an optional count. Put it at the page margin: it runs out to the
/// screen's edges itself.
struct PillRail<ID: Hashable & Sendable>: View {
    struct Pill: Identifiable {
        let id: ID
        let label: String
        var glyph: Glyph?
        var count: Int?
        var disabled = false
    }

    let pills: [Pill]
    let selection: ID
    /// What VoiceOver calls the rail ("Lenses").
    var label: String = ""
    var onSelect: (ID) -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var glideAnimation: Animation? {
        reduceMotion ? nil : .spring(duration: 0.28, bounce: 0)
    }

    private var colorAnimation: Animation? {
        reduceMotion ? nil : .easeOut(duration: 0.16)
    }

    var body: some View {
        ScrollViewReader { scrollProxy in
            ScrollView(.horizontal) {
                HStack(spacing: Spacing.s8) {
                    ForEach(pills) { pill in
                        button(pill)
                    }
                }
                .glidingPillFill(
                    selection: selection,
                    shape: Capsule(),
                    fill: .white,
                    animation: glideAnimation
                )
                .animation(colorAnimation, value: selection)
                .padding(.vertical, Spacing.s6)
                .padding(.horizontal, Spacing.page)
            }
            .scrollIndicators(.hidden)
            .padding(.horizontal, -Spacing.page)
            .sensoryFeedback(.selection, trigger: selection)
            .onChange(of: selection) { _, next in
                if let glideAnimation {
                    withAnimation(glideAnimation) {
                        scrollProxy.scrollTo(next, anchor: .center)
                    }
                } else {
                    scrollProxy.scrollTo(next, anchor: .center)
                }
            }
        }
        .modifier(RailLabel(label: label))
    }

    private func button(_ pill: Pill) -> some View {
        let active = pill.id == selection
        return Button {
            onSelect(pill.id)
        } label: {
            HStack(spacing: Spacing.s6) {
                if let glyph = pill.glyph {
                    GlyphIcon(glyph: glyph, size: 13)
                        .foregroundStyle(active ? Color.ink.opacity(0.8) : .white.opacity(pill.disabled ? 0.35 : 0.7))
                        .accessibilityHidden(true)
                }

                Text(verbatim: pill.label)
                    .kitFont(.meta, weight: .medium)
                    .foregroundStyle(active ? Color.ink : .white.opacity(pill.disabled ? 0.35 : 0.8))
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)

                if let count = pill.count, count > 0 {
                    Text(count.formatted())
                        .kitFont(.meta, weight: .medium)
                        .monospacedDigit()
                        .foregroundStyle(active ? Color.ink.opacity(0.6) : .white.opacity(0.6))
                        .fixedSize(horizontal: true, vertical: false)
                }
            }
            .padding(.leading, pill.glyph == nil ? Spacing.s12 : 10)
            .padding(.trailing, Spacing.s12)
            .frame(height: 32)
            .background(.white.opacity(0.06), in: .capsule)
            .glidingPillTarget(id: pill.id)
            .frame(minHeight: 44)
            .contentShape(.capsule)
            .padding(.vertical, -Spacing.s6)
        }
        .id(pill.id)
        .buttonStyle(.plain)
        .disabled(pill.disabled)
        .accessibilityAddTraits(active ? .isSelected : [])
    }
}

/// A named rail is one group to VoiceOver ("Lenses"); an unnamed one leaves
/// its pills as they are.
private struct RailLabel: ViewModifier {
    let label: String

    func body(content: Content) -> some View {
        if label.isEmpty {
            content
        } else {
            content
                .accessibilityElement(children: .contain)
                .accessibilityLabel(Text(verbatim: label))
        }
    }
}
