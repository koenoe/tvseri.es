import SwiftUI

/// The web's KeyButton (`KeyButton.tsx`): its icon over its label, and its
/// reason under that when it has one. `small` is one of two or three in a
/// `KeyRow` (at least 104, its reason kept at two lines so a row stays even
/// and still); `wide` is a key alone in its row (B), growing with its
/// reason. The words come with the key; `state` sets the look.
struct KeyButton: View {
    let title: LocalizedStringResource
    var glyph: Glyph? = nil
    var systemName: String? = nil
    /// The line under the label: the place a stop keeps, the reason it's
    /// off, the day it's back. The server's words.
    var meta: String?
    var kind = KeyKind.small
    var state = RemoteKeyState.ready
    /// Favourites and watchlist: VoiceOver hears a toggle, selected when on.
    /// A latched action (Watching again) isn't one: its label is the action.
    var isToggle = false
    let action: () -> Void

    @Environment(\.remoteDensity) private var density
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let hasMeta = meta != nil
        Button(action: press) {
            VStack(spacing: Spacing.s4) {
                if let systemName {
                    KeyIcon(systemName: systemName, state: state)
                } else if let glyph {
                    KeyIcon(glyph: glyph, state: state)
                }
                // Exact web KeyButton: 12/16 Inter 500 in full dark ink
                // (`var(--rk-text)`), while the icon carries `rk-w80` at rest.
                Text(title)
                    .kitFont(.caption, weight: .medium, lineHeight: 16)
                    .foregroundStyle(state == .off ? Color.rkW40 : Color.rkText)
                    .lineLimit(typeSize.isAccessibilitySize ? nil : 2)
                if let meta {
                    metaLine(meta)
                }
            }
            .multilineTextAlignment(.center)
            .padding(.horizontal, kind == .small ? Spacing.s8 : Spacing.s32)
            .padding(.top, hasMeta ? (kind == .small ? density.smallKeyTop : density.wideKeyTop) : Spacing.s12)
            .padding(.bottom, hasMeta ? density.smallKeyBottom : Spacing.s12)
            .frame(maxWidth: .infinity, minHeight: minHeight, maxHeight: .infinity, alignment: hasMeta ? .top : .center)
        }
        .buttonStyle(RemoteKeyStyle(isOff: state == .off))
        .disabled(state == .off)
        .accessibilityAddTraits(traits)
    }

    /// A small key always holds two lines of reason, so S and Q stay even
    /// whatever they say; a wide key grows with its reason.
    @ViewBuilder private func metaLine(_ meta: String) -> some View {
        let line = Text(meta)
            .kitFont(.caption, lineHeight: 16)
            .foregroundStyle(Color.rkMeta)
        if kind == .small {
            line.lineLimit(2, reservesSpace: true)
        } else {
            line
        }
    }

    private var minHeight: CGFloat {
        kind == .small ? density.smallKeyHeight : density.wideKeyHeight
    }

    private var traits: AccessibilityTraits {
        guard isToggle else { return [] }
        return state == .on ? [.isToggle, .isSelected] : .isToggle
    }

    private func press() {
        guard state != .pending else { return }
        action()
    }
}
