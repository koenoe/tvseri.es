import AuthenticationServices
import Core
import SwiftUI

/// The hero's glass circles beside the ★: watched (eye), favourite (heart)
/// and watchlist (bookmark), matching web `ActionButtons.tsx` + `CircleButton.tsx`:
/// closed and held tall 40 pt circles 8 apart with 20 pt glyphs; open wide
/// 48 pt circles 12 apart with 24 pt glyphs. Signed out each opens sign-in;
/// signed in each reflects live state (`me`) with pure white ring + filled
/// glyph when pressed, and triggers immediate optimistic actions with Undo
/// toasts (no confirmation dialogs).
struct HeroCircles: View {
    var seriesTitle: String = ""
    var me: SeriesMe? = nil
    var onToggleWholeSeries: (() -> Void)? = nil
    var onToggleFavourite: (() -> Void)? = nil
    var onToggleWatchlist: (() -> Void)? = nil

    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @Environment(\.kitWide) private var wide

    var body: some View {
        let gap = wide ? Spacing.s12 : Spacing.s8
        let signedIn = model.phase == .signedIn
        let allWatched = signedIn && (me?.allWatched == true)
        let hasAired = (me?.airedCount ?? 1) > 0
        let favourite = signedIn && (me?.lists.favourite == true)
        let watchlist = signedIn && (me?.lists.watchlist == true)

        GlassEffectContainer(spacing: gap) {
            HStack(spacing: gap) {
                circle(
                    .markWholeSeries,
                    systemName: allWatched ? "eye.fill" : "eye",
                    glyphSize: wide ? 24 : 20,
                    pressed: allWatched,
                    disabled: signedIn && !hasAired
                ) {
                    if !signedIn {
                        Task { await model.signIn(with: webAuthenticationSession) }
                    } else {
                        onToggleWholeSeries?()
                    }
                }
                .sensoryFeedback(.success, trigger: allWatched)

                circle(
                    .favourite,
                    glyph: favourite ? .heartFilled24 : .heart24,
                    pressed: favourite
                ) {
                    if !signedIn {
                        Task { await model.signIn(with: webAuthenticationSession) }
                    } else {
                        onToggleFavourite?()
                    }
                }
                .sensoryFeedback(.selection, trigger: favourite)

                circle(
                    .watchlist,
                    glyph: watchlist ? .bookmarkFilled24 : .bookmark24,
                    pressed: watchlist
                ) {
                    if !signedIn {
                        Task { await model.signIn(with: webAuthenticationSession) }
                    } else {
                        onToggleWatchlist?()
                    }
                }
                .sensoryFeedback(.selection, trigger: watchlist)
            }
        }
        .disabled(model.isSigningIn)
    }

    private func circle(
        _ title: LocalizedStringResource,
        glyph: Glyph,
        pressed: Bool,
        disabled: Bool = false,
        action: @escaping () -> Void
    ) -> some View {
        let size: CGFloat = wide ? 48 : 40
        return Button(action: action) {
            GlyphIcon(glyph: glyph, fitting: glyph.drawn(at: wide ? 24 : 20))
                .foregroundStyle(pressed ? .white : .white.opacity(0.75))
        }
        .buttonStyle(.glassCircle(size, roomy: wide))
        .overlay {
            if pressed {
                Circle()
                    .strokeBorder(.white, lineWidth: 1.5)
                    .frame(width: size, height: size)
                    .allowsHitTesting(false)
            }
        }
        .disabled(disabled)
        .accessibilityLabel(Text(title))
        .accessibilityAddTraits(pressed ? [.isToggle, .isSelected] : .isToggle)
    }

    private func circle(
        _ title: LocalizedStringResource,
        systemName: String,
        glyphSize: CGFloat,
        pressed: Bool,
        disabled: Bool = false,
        action: @escaping () -> Void
    ) -> some View {
        let size: CGFloat = wide ? 48 : 40
        return Button(action: action) {
            GlyphIcon(systemName: systemName, fitting: Glyph.eye24.drawn(at: glyphSize))
                .foregroundStyle(pressed ? .white : .white.opacity(0.75))
        }
        .buttonStyle(.glassCircle(size, roomy: wide))
        .overlay {
            if pressed {
                Circle()
                    .strokeBorder(.white, lineWidth: 1.5)
                    .frame(width: size, height: size)
                    .allowsHitTesting(false)
            }
        }
        .disabled(disabled)
        .accessibilityLabel(Text(title))
        .accessibilityAddTraits(pressed ? [.isToggle, .isSelected] : .isToggle)
    }
}
