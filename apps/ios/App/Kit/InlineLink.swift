import Core
import SwiftUI

/// Words that open a page in place: the web's text links in the series hero
/// (each genre) and Information (the country, each spoken language, the
/// network). At rest they read as the words around them, as the web draws
/// them (it marks them only under a pointer); pressed they dim to 60%, the
/// web's hover dim. The target reaches past the words to 44 pt tall without
/// moving the line: `top` and `bottom` say how far (the hero's genres reach
/// 17 up and 7 down, as the web's, so the progress line under them keeps
/// its own target), `side` how far past each end.
struct InlineLinkStyle: ButtonStyle {
    var top: CGFloat = 12
    var bottom: CGFloat = 12
    var side: CGFloat = Spacing.s8

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .opacity(configuration.isPressed ? 0.6 : 1)
            .padding(EdgeInsets(top: top, leading: side, bottom: bottom, trailing: side))
            .contentShape(.rect)
            .padding(EdgeInsets(top: -top, leading: -side, bottom: -bottom, trailing: -side))
    }
}

extension ButtonStyle where Self == InlineLinkStyle {
    static var inlineLink: InlineLinkStyle { InlineLinkStyle() }

    static func inlineLink(top: CGFloat, bottom: CGFloat) -> InlineLinkStyle {
        InlineLinkStyle(top: top, bottom: bottom)
    }
}

/// Linked words as one line of text, joined by ", " (the hero's genres,
/// Information's spoken languages): a part with a landing pushes it, one
/// without stays plain words. Each link is its own VoiceOver button named by
/// its words; the commas are silent. `wraps` lets a long list run onto more
/// lines (Information) instead of holding one (the hero's row).
struct LinkedWords: View {
    let parts: [LandingLink]
    /// Each word's type, so every part (and comma) keeps the token's line box.
    let token: KitFont
    var style = InlineLinkStyle()
    var wraps = false

    var body: some View {
        if wraps {
            FlowLayout(spacing: 0, lineSpacing: 0) { items }
        } else {
            HStack(spacing: 0) { items }
        }
    }

    private var items: some View {
        ForEach(Array(parts.enumerated()), id: \.offset) { index, part in
            HStack(spacing: 0) {
                word(part)
                if index < parts.count - 1 {
                    Text(verbatim: ", ")
                        .kitFont(token)
                        .accessibilityHidden(true)
                }
            }
        }
    }

    @ViewBuilder
    private func word(_ part: LandingLink) -> some View {
        if let target = part.target, let route = DiscoverRoute(target) {
            NavigationLink(value: route) {
                Text(verbatim: part.text)
                    .kitFont(token)
                    .lineLimit(1)
            }
            .buttonStyle(style)
            .accessibilityLabel(Text(verbatim: part.text))
        } else {
            Text(verbatim: part.text)
                .kitFont(token)
                .lineLimit(1)
        }
    }
}
